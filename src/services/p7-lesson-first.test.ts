import { describe, expect, it, vi, beforeEach } from "vitest";

/* ============================================================
 * P7 «الدرس أولًا» — اختبارات سلوكية
 * 1. المذكرة خفيفة: لا شرح استراتيجية — سطر الربط فقط
 * 2. مراحل المذكرة تحمل عناصر التدريس الجديدة
 * 3. بطاقة الاستراتيجية: مرجع مستقل خاص بهذا الدرس + ختم نسب
 * 4. الترشيح حتمي من طبيعة الدرس (لا نداء AI)
 * 5. توافق خلفي: المذكرات والبطاقات القديمة تصلح
 * ============================================================ */

const repoMock = vi.hoisted(() => {
  const state = {
    lessons: [] as Record<string, unknown>[],
    resources: [] as Record<string, unknown>[],
  };
  const repo = {
    kind: "local" as const,
    getProfile: async () => null,
    listLessons: async (userId: string) => state.lessons.filter((l) => l.userId === userId),
    getLesson: async (userId: string, id: string) =>
      state.lessons.find((l) => l.userId === userId && l.id === id) ?? null,
    createLesson: async (_u: string, data: Record<string, unknown>) => {
      const lesson = {
        id: `lesson-${state.lessons.length + 1}`,
        userId: "p7-user",
        title: data.title,
        meta: data.meta,
        objectives: null,
        strategy: null,
        status: data.status,
        createdAt: new Date().toISOString(),
      };
      state.lessons.push(lesson);
      return lesson;
    },
    updateLesson: async (_u: string, id: string, patch: Record<string, unknown>) => {
      const l = state.lessons.find((x) => x.id === id);
      if (l) Object.assign(l, patch);
      return l;
    },
    listResources: async (userId: string, opts?: { lessonId?: string }) =>
      state.resources.filter(
        (r) => r.userId === userId && (!opts?.lessonId || r.lessonId === opts.lessonId),
      ),
    getResource: async (userId: string, type: string, id: string) =>
      state.resources.find((r) => r.userId === userId && r.type === type && r.id === id) ?? null,
    createResource: async (userId: string, data: Record<string, unknown>) => {
      const rec = { ...data, userId };
      state.resources.push(rec);
      return rec;
    },
    updateResource: async () => ({}),
    addVersion: async () => ({}),
    listVersions: async () => [],
    listBankTexts: async () => [],
    addLessonDocument: async () => ({}),
    logGeneration: async () => ({}),
  };
  return { repo, state, reset: () => { state.lessons = []; state.resources = []; } };
});

const providerMock = vi.hoisted(() => ({
  calls: [] as { task: string }[],
  responder: null as null | ((req: { task: string }) => unknown),
  provider: {
    name: "mock", model: "mock", isDemo: false,
    async complete(req: { task: string; schema?: { parse: (v: unknown) => unknown } }) {
      providerMock.calls.push(req as never);
      const raw = providerMock.responder ? providerMock.responder(req) : {};
      const data = req.schema ? req.schema.parse(raw) : raw;
      return { data, provider: "mock", model: "mock", isDemo: false, usage: { inputTokens: 1, outputTokens: 1 }, attempts: 1, durationMs: 1 };
    },
  },
}));

vi.mock("@/lib/ai", () => ({
  resolveAIProvider: () => providerMock.provider,
  generateStructured: vi.fn(async () => {
    throw new Error("P7: لا يجوز نداء AI لاختيار الاستراتيجية — الترشيح حتمي");
  }),
  AIError: class extends Error { code = "AI_ERROR"; },
}));
vi.mock("@/lib/data", () => ({ getRepository: async () => repoMock.repo }));
vi.mock("@/lib/auth/session", () => ({
  requireUser: async () => ({ id: "p7-user", fullName: "أستاذ" }),
  getSessionUser: async () => ({ id: "p7-user", fullName: "أستاذ" }),
  UnauthorizedError: class extends Error {},
}));
vi.mock("@/lib/rate-limit", () => ({ checkRateLimit: () => ({ allowed: true, resetInMs: 0 }) }));
vi.mock("@/lib/logger", () => ({ logger: { warn: () => {}, error: () => {}, info: () => {}, debug: () => {} } }));

import { generateLessonPackage } from "@/services/generation";
import { buildLessonPlanPrompt } from "@/prompts/lesson-plan";
import { buildActiveCardPrompt } from "@/prompts/resources";
import { lessonPlanContentSchema, lessonPhaseSchema, leanStrategyProfile } from "@/schemas/lesson";
import { activeCardContentSchema } from "@/schemas/active-learning";
import { topStrategyForMeta } from "@/lib/strategies/recommend";

/* العنوان يجب أن يكون مطابقًا تمامًا لوضعية رسمية (سياسة المطابقة التامة — 3e7ee51) */
const META = {
  country: "الجزائر",
  cycle: "التعليم المتوسط",
  level: "السنة الرابعة متوسط",
  subject: "التاريخ",
  unit: "التاريخ الوطني",
  sequence: "الثورة التحريرية",
  domain: "",
  title: "الثورة التحريرية",
  durationMin: 55,
  learnerCount: 40,
  situationType: "learning" as const,
};

describe("P7-1 — موجّه المذكرة: خفيفة بلا شرح استراتيجية", () => {
  it("لا يحتوي ملف الاستراتيجية الكامل ولا إلزام strategyProfile المفصل", async () => {
    const p = await buildLessonPlanPrompt({
      meta: META,
      objectives: { cognitive: [], skill: [], affective: [] },
      competency: { target: "تحليل" } as never,
      strategy: "jigsaw",
    });
    expect(p.user).not.toContain("استراتيجية التعلم النشط المعتمدة");
    expect(p.user).not.toContain("strategyProfile إلزامي");
    expect(p.user).not.toContain("يجسّدان دوري الأستاذ والمتعلم في هذه الاستراتيجية");
    /* سطر الربط موجود */
    expect(p.user).toContain("الاستراتيجية البيداغوجية المعتمدة: jigsaw");
    expect(p.user).toContain("الدرس أولًا");
    /* الحقول الجديدة في المراحل مطلوبة */
    expect(p.user).toContain("promptingQuestions");
    expect(p.user).toContain("expectedOutput");
    expect(p.user).toContain("remediationTips");
  });
});

describe("P7-2 — مخطط المراحل والبطاقة: توافق خلفي + حقول جديدة", () => {
  it("مرحلة قديمة (بلا الحقول الجديدة) تُقبل وتستكمل بالافتراضات", () => {
    const old = lessonPhaseSchema.safeParse({
      id: "x", title: "بناء التعلمات", durationMin: 25,
      teacherRole: "يوجه", learnerRole: "يستخرج", activity: "تحليل",
      tools: ["السبورة"], assessment: "ملاحظة",
    });
    expect(old.success).toBe(true);
    expect(old.success && old.data.promptingQuestions).toEqual([]);
    expect(old.success && old.data.expectedOutput).toBe("");
  });

  it("بطاقة قديمة (بلا الحقول الجديدة) تُقبل — وبالجديدة تُقبل", () => {
    const old = activeCardContentSchema.safeParse({
      strategy: "التعاونية", objective: "هدف", durationMin: 30, learnerCount: 30,
      grouping: "مجموعات", tools: [], teacherInstructions: [], learnerInstructions: [],
      steps: [], promptingQuestions: [], outcomes: [], assessment: "ملاحظة",
      meta_info: {},
    });
    expect(old.success).toBe(true);
    const enriched = activeCardContentSchema.safeParse({
      ...(old.success ? old.data : {}),
      whyThisLesson: "لأن الوضعية منهجية",
      lessonApplication: "توزيع رسالة بولينياك على المجموعات",
      watchouts: ["زمن العرض"],
    });
    expect(enriched.success).toBe(true);
    expect(enriched.success && enriched.data.whyThisLesson).toBe("لأن الوضعية منهجية");
  });

  it("leanStrategyProfile: خفيف وفارغ التفاصيل", () => {
    const p = leanStrategyProfile("دراسة الوثيقة", "لأن الوضعية وثائقية");
    expect(p.name).toBe("دراسة الوثيقة");
    expect(p.implementationSteps).toEqual([]);
    expect(p.teacherRole).toEqual([]);
  });
});

describe("P7-3 — موجّه البطاقة: مرجع مستقل خاص بالدرس", () => {
  it("يطلب الحقول الثلاثة الجديدة ويربطها بمضمون الدرس", () => {
    const p = buildActiveCardPrompt({ meta: META, strategy: "دراسة الوثيقة", objective: "تحليل" });
    expect(p.user).toContain("whyThisLesson");
    expect(p.user).toContain("lessonApplication");
    expect(p.user).toContain("watchouts");
    expect(p.user).toContain("يذكرا اسم الدرس ومضمونه تحديدًا");
  });
});

describe("P7-4 — الترشيح الحتمي: الدرس أولًا بلا نداء AI", () => {
  it("topStrategyForMeta يعيد استراتيجية بتسبيب لدرس تاريخ وثائقي", () => {
    const top = topStrategyForMeta({
      subject: "التاريخ",
      level: "السنة الرابعة متوسط",
      title: "الثورة التحريرية",
      situationType: "learning",
    });
    expect(top.strategy.length).toBeGreaterThan(0);
    expect(typeof top.rationale).toBe("string");
  });
});

describe("P7-5 — الحزمة الكاملة (محرك المنصة): المخرجات الثلاثة", () => {
  beforeEach(() => { repoMock.reset(); providerMock.calls.length = 0; providerMock.responder = null; });

  it("المذكرة خفيفة + البطاقة مستقلة بختم نسب + لا نداء AI للاختيار", async () => {
    /* المزود يجيب لكل المهام عدا strategy (المحظور) — قوالب صالحة */
    providerMock.responder = (req) => {
      switch (req.task) {
        case "objectives":
          return { cognitive: [{ text: "أن يحدد", bloom: "understand" }], skill: [], affective: [] };
        case "active_card":
          return {
            strategy: "دراسة الوثيقة", objective: "تحليل السند", durationMin: 20, learnerCount: 40,
            grouping: "مجموعات رباعية", tools: ["السند"], teacherInstructions: [], learnerInstructions: [],
            steps: [], promptingQuestions: [], outcomes: [], assessment: "ملاحظة",
            whyThisLesson: "تناسب استراتيجية دراسة الوثيقة درس الثورة التحريرية 1954 لأن وضعه قائم على سند تاريخي.",
            lessonApplication: "توزيع سند الثورة التحريرية 1954 على المجموعات مع أسئلة موجهة.",
            watchouts: ["احتفظ بزمن للعرض الختامي."],
          };
        default:
          return {};
      }
    };

    const noopReport = async () => undefined as never;
    const result = await generateLessonPackage("p7-user", {
      lazy: false,
      engine: "local",
      meta: { ...META },
      objectives: { cognitive: [], skill: [], affective: [] },
      competency: {
        target: "", finals: [], components: [],
        knowledgeResources: [], methodologicalResources: [],
      },
      strategyMode: "auto",
      strategy: "ai_choice",
      resources: { lessonPlan: true, activeCard: true },
      documentContext: undefined,
    } as never, noopReport as never);

    expect(result.lessonId).toBeTruthy();

    const planRes = repoMock.state.resources.find((r) => r.type === "lesson_plan") as {
      content: { strategyProfile: { name: string; teacherRole: string[] }; phases: { promptingQuestions: string[]; expectedOutput: string }[] };
    };
    /* 1. المذكرة خفيفة: strategyProfile بلا أدوار ولا خطوات */
    expect(planRes.content.strategyProfile.name.length).toBeGreaterThan(0);
    expect(planRes.content.strategyProfile.teacherRole).toEqual([]);
    /* مراحل القالب المحلي تحمل الحقول الجديدة */
    const buildPhase = planRes.content.phases.find((p) => (p.promptingQuestions ?? []).length > 0);
    expect(buildPhase).toBeTruthy();

    /* 2. البطاقة مستقلة ومختومة بالنسب إلى المذكرة */
    const cardRes = repoMock.state.resources.find((r) => r.type === "active_card") as {
      content: {
        chain?: { sourceType: string; sourceId: string; target: string };
        whyThisLesson?: string; lessonApplication?: string; watchouts?: string[];
      };
    };
    expect(cardRes).toBeTruthy();
    expect(cardRes.content.chain?.sourceType).toBe("lesson_plan");
    expect(cardRes.content.chain?.target).toBe("active_card");
    expect(cardRes.content.chain?.sourceId).toBeTruthy();
    /* القالب المحلي يملأ الحقول الجديدة بالدرس تحديدًا */
    expect(cardRes.content.whyThisLesson ?? "").toContain("الثورة التحريرية 1954");
    expect(cardRes.content.lessonApplication ?? "").toContain("الثورة التحريرية 1954");

    /* 3. لا نداء AI لاختيار الاستراتيجية إطلاقًا */
    expect(providerMock.calls.some((c: { task: string }) => c.task === "strategy")).toBe(false);

    /* المذكرة بأكملها تُطابق المخطط بعد التعديلات */
    const parsed = lessonPlanContentSchema.safeParse(planRes.content);
    expect(parsed.success).toBe(true);
  }, 60_000);
});
