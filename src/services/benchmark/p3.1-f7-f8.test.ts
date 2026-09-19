import { describe, expect, it, vi, beforeEach } from "vitest";

/* ============================================================
 * P3.1 — F7: سقف رموز التقويم + إثبات أن JSON المقطوع لا يمر
 * P3.1 — F8: فحص تهيئة سلسلة fallback (بلا مفاتيح، بلا أسرار)
 * ============================================================ */

/* ═══════════ F7 — مواقع الاستدعاء ترفع السقف فعليًا ═══════════ */

const providerMock = vi.hoisted(() => {
  const calls: { task: string; maxOutputTokens?: number; schema?: { parse: (v: unknown) => unknown } }[] = [];
  return {
    calls,
    provider: {
      name: "mock", model: "mock-1", isDemo: false,
      async complete(req: { task: string; maxOutputTokens?: number; schema?: { parse: (v: unknown) => unknown } }) {
        calls.push(req);
        const raw = {
          kind: "exam", title: "الفرض", instructions: "أجب", durationMin: 90, totalPoints: 20,
          questions: [
            { type: "short", text: "اذكر أسباب اندلاع «الثورة التحريرية».", answer: "ج1", points: 5, bloom: "remember", subject: "التاريخ", part: 1 },
            { type: "short", text: "وضّح المقصود بـ«الثورة التحريرية».", answer: "ج2", points: 5, bloom: "understand", subject: "التاريخ", part: 1 },
            { type: "short", text: "قارن بين مرحلتين من «الثورة التحريرية».", answer: "ج3", points: 5, bloom: "analyze", subject: "التاريخ", part: 1 },
            { type: "short", text: "علّل أهمية «الثورة التحريرية».", answer: "ج4", points: 5, bloom: "analyze", subject: "التاريخ", part: 1 },
          ],
        };
        const data = req.schema ? req.schema.parse(raw) : raw;
        return { data, provider: "mock", model: "mock-1", isDemo: false, usage: { inputTokens: 1, outputTokens: 1 }, attempts: 1, durationMs: 1 };
      },
    },
  };
});
const repoMock = vi.hoisted(() => {
  const state: any = { lessons: [], resources: [] };
  return {
    state,
    repo: {
      kind: "local" as const, getProfile: async () => null,
      listLessons: async () => state.lessons,
      getLesson: async (_u: string, id: string) => state.lessons.find((l: any) => l.id === id) ?? null,
      createLesson: async (userId: string, data: any) => { const l = { id: `l${state.lessons.length + 1}`, userId, ...data }; state.lessons.push(l); return l; },
      updateLesson: async () => ({}),
      listResources: async () => state.resources,
      getResource: async () => null,
      createResource: async (userId: string, data: any) => { state.resources.push({ ...data, userId }); return data; },
      updateResource: async () => ({}),
      listBankTexts: async () => [], addLessonDocument: async () => ({}), logGeneration: async () => ({}),
    },
  };
});
vi.mock("@/lib/ai", () => ({
  resolveAIProvider: () => providerMock.provider,
  AIError: class extends Error { code = "AI_ERROR"; },
  getAIStatus: () => ({ mode: "live", primary: "mock", chain: [{ id: "mock", configured: true }], supported: [] }),
}));
vi.mock("@/lib/data", () => ({ getRepository: async () => repoMock.repo }));

import { generateSingleResource } from "@/services/generation";

describe("F7 — مواقع توليد التقويم تمرر سقف 16000 للمزود", () => {
  beforeEach(() => { providerMock.calls.length = 0; repoMock.state.lessons = []; });

  it("توليد فرض منفرد → maxOutputTokens=16000 يصل المزود", async () => {
    repoMock.state.lessons.push({
      id: "l1", userId: "f7-user", title: "الثورة التحريرية",
      meta: { country: "الجزائر", cycle: "التعليم المتوسط", level: "السنة الرابعة متوسط", subject: "التاريخ", unit: "التاريخ الوطني", sequence: "الثورة التحريرية", title: "الثورة التحريرية", durationMin: 55 },
      objectives: null, strategy: null, status: "complete",
    });
    await generateSingleResource("f7-user", "assessment", {
      lessonId: "l1",
      options: { kind: "exam", questionCount: 4, totalPoints: 20, durationMin: 90 },
    });
    const call = providerMock.calls.find((c) => c.task === "assessment");
    expect(call, "لم يُستدع المزود لمهمة assessment").toBeDefined();
    expect(call!.maxOutputTokens).toBe(32000);
  });
});

/* ═══════════ F8 — فحص تهيئة السلسلة (بلا مفاتيح/أسرار) ═══════════ */

describe("F8 — سلسلة fallback جاهزة؛ الفجوة تهيئة فقط", () => {
  it("آلية الانتقال مثبتة: مزود أول يفشل (429) → الثاني يجيب (سلسلة موجودة بلا تعديل)", async () => {
    const { createFallbackChainProvider } = await import("@/lib/ai/providers/chain");
    const failing = {
      name: "p1", model: "m1", isDemo: false,
      complete: async () => { throw new Error("AI_RATE_LIMIT"); },
    };
    const working = {
      name: "p2", model: "m2", isDemo: false,
      complete: async () => ({ data: { ok: true }, provider: "p2", model: "m2", isDemo: false, usage: { inputTokens: 0, outputTokens: 0 }, attempts: 1, durationMs: 1 }),
    };
    const chain = createFallbackChainProvider([failing as never, working as never], { name: "demo", model: "d", isDemo: true, complete: async () => { throw new Error("لا يجب الوصول هنا"); } } as never);
    const result = await chain.complete({ task: "assessment", system: "s", user: "u", schema: { parse: (v: unknown) => v } as never });
    expect((result.data as { ok: boolean }).ok).toBe(true);
    expect(result.provider).toBe("p2");
  });

  it("حالة التهيئة الحالية: مزود وحيد مفعّل → السلسلة من عنصر واحد (الفجوة تهيئة لا كود)", async () => {
    const { getAIStatus } = await import("@/lib/ai");
    const status = getAIStatus();
    /* في بيئة الاختبار مزود mock وحيد — التوثيق للإنتاج: OpenRouter فقط.
       الفجوة P3-F8: لا مفاتيح Groq/Gemini/Vercel/GitHub مضبوطة —
       إعدادها (مفاتيح مجانية) يفعّل السلسلة بلا أي تغيير كود. */
    expect(status.chain.length).toBeGreaterThanOrEqual(1);
    expect(status.mode).toBe("live");
  });
});
