import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";

/* ============================================================
 * P3.1 — F7 (طبقة المزود): JSON مقطوع/كامل/مرمّم — بلا أي mock
 * للمزود: fetch الحقيقي مستبدل بإجابة HTTP مضبوطة، والسلسلة
 * تُبنى من config كما هي.
 * ============================================================ */

const openaiResponse = (content: string) =>
  ({
    ok: true,
    status: 200,
    json: async () => ({
      choices: [{ message: { content } }],
      usage: { prompt_tokens: 100, completion_tokens: 500 },
    }),
  }) as unknown as Response;

const TRUNCATED = '{"kind":"exam","title":"الفرض الكتابي","instructions":"أجب","durationMin":90,"totalPoints":20,"questions":[{"type":"short","text":"اذكر أسباب اندلاع الثورة التحريرية","answer":"جواب وافٍ أول","points":5,"bloom":"remember","subject":"التاريخ","part":1},{"type":"short","text":"وضّح المقصود بـ«الثورة التحريرية»","an';

const COMPLETE = JSON.stringify({
  kind: "exam", title: "الفرض", instructions: "أجب", durationMin: 90, totalPoints: 10,
  questions: [
    { type: "short", text: "اذكر أسباب اندلاع «الثورة التحريرية».", answer: "جواب وافٍ أول", points: 5, bloom: "remember", subject: "التاريخ", part: 1 },
    { type: "short", text: "وضّح المقصود بـ«الثورة التحريرية».", answer: "جواب وافٍ ثانٍ", points: 5, bloom: "understand", subject: "التاريخ", part: 1 },
  ],
});

const PARTIAL_REPAIRED = '{"kind":"exam","title":"ترميم جزئي","questions":[]}';

describe("F7 — طبقة المزود: المقطوع لا يمر مهما كان السقف", () => {
  const originalFetch = globalThis.fetch;

  /* تفعيل المزود الحقيقي (openai-compatible) بمفتاح وهمي ومسار محلي —
     fetch مستبدل فلا شبكة إطلاقًا؛ الهدف اختبار مسار المعالجة نفسه */
  beforeEach(() => {
    process.env.OPENAI_API_KEY = "test-key-for-provider-path";
    process.env.OPENAI_BASE_URL = "http://localhost:0/v1";
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    delete process.env.OPENAI_API_KEY;
    delete process.env.OPENAI_BASE_URL;
    vi.resetModules();
  });

  it("JSON مقطوع (بتر عند سقف الرموز) → رفض لا وثيقة صالحة", async () => {
    globalThis.fetch = vi.fn(async () => openaiResponse(TRUNCATED)) as unknown as typeof fetch;
    const { resolveAIProvider } = await import("@/lib/ai");
    const provider = resolveAIProvider();
    const { assessmentContentSchema } = await import("@/schemas/assessment");
    await expect(
      provider.complete({ task: "assessment", system: "s", user: "u", schema: assessmentContentSchema, maxOutputTokens: 32000 }),
    ).rejects.toThrow();
  });

  it("JSON كامل → يمر عبر المخطط", async () => {
    globalThis.fetch = vi.fn(async () => openaiResponse(COMPLETE)) as unknown as typeof fetch;
    const { resolveAIProvider } = await import("@/lib/ai");
    const provider = resolveAIProvider();
    const { assessmentContentSchema } = await import("@/schemas/assessment");
    const result = await provider.complete({ task: "assessment", system: "s", user: "u", schema: assessmentContentSchema, maxOutputTokens: 32000 });
    expect((result.data as { questions: unknown[] }).questions.length).toBe(2);
  });

  it("ناتج مرمّم غير مطابق للمخطط → رفض (الترميم لا يتجاوز المخطط)", async () => {
    globalThis.fetch = vi.fn(async () => openaiResponse(PARTIAL_REPAIRED)) as unknown as typeof fetch;
    const { resolveAIProvider } = await import("@/lib/ai");
    const provider = resolveAIProvider();
    const { assessmentContentSchema } = await import("@/schemas/assessment");
    await expect(
      provider.complete({ task: "assessment", system: "s", user: "u", schema: assessmentContentSchema }),
    ).rejects.toThrow();
  });
});
