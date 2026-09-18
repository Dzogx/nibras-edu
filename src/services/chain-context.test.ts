import { describe, expect, it, vi, beforeEach } from "vitest";

/* ============================================================
 * اختبارات محرك سياق التسلسل — P1
 * يثبت أن السياق يُحفظ عبر السلسلة، وأن تعديل الأستاذ
 * يعيد بناءه (لا يُحتفظ بسياق قديم)، وأن الوثيقة المولَّدة
 * تحمل ختم نسبها إلى مصدرها.
 * ============================================================ */

const providerMock = vi.hoisted(() => {
  const calls: { task: string; user: string; schema?: { parse: (v: unknown) => unknown }; input?: unknown }[] = [];
  let responder: ((req: { task: string; input?: unknown }) => unknown) | null = null;
  return {
    calls,
    setResponder(fn: typeof responder) { responder = fn; },
    reset() { calls.length = 0; responder = null; },
    provider: {
      name: "mock-provider", model: "mock-model-1", isDemo: false,
      async complete(req: { task: string; user: string; schema?: { parse: (v: unknown) => unknown }; input?: unknown }) {
        calls.push(req);
        const raw = responder ? responder(req) : {};
        const data = req.schema ? req.schema.parse(raw) : raw;
        return { data, provider: "mock-provider", model: "mock-model-1", isDemo: false, usage: { inputTokens: 1, outputTokens: 1 }, attempts: 1, durationMs: 1 };
      },
    },
  };
});

const repoMock = vi.hoisted(() => {
  const state = { lessons: [] as Record<string, unknown>[], resources: [] as Record<string, unknown>[] };
  const repo = {
    kind: "local" as const,
    getProfile: async () => null,
    listLessons: async (userId: string) => state.lessons.filter((l) => l.userId === userId),
    getLesson: async (userId: string, id: string) => state.lessons.find((l) => l.userId === userId && l.id === id) ?? null,
    createLesson: async (userId: string, data: Record<string, unknown>) => {
      const lesson = { id: `lesson-${state.lessons.length + 1}`, userId, title: data.title, meta: data.meta, objectives: null, strategy: null, status: data.status, createdAt: new Date().toISOString() };
      state.lessons.push(lesson);
      return lesson;
    },
    updateLesson: async (_u: string, id: string, patch: Record<string, unknown>) => {
      const l = state.lessons.find((x) => x.id === id);
      if (l) Object.assign(l, patch);
      return l;
    },
    listResources: async (userId: string, opts?: { lessonId?: string }) =>
      state.resources.filter((r) => r.userId === userId && (!opts?.lessonId || r.lessonId === opts.lessonId)),
    getResource: async (userId: string, type: string, id: string) =>
      state.resources.find((r) => r.userId === userId && r.type === type && r.id === id) ?? null,
    createResource: async (userId: string, data: Record<string, unknown>) => {
      state.resources.push({ ...data, userId });
      return { ...data, userId };
    },
    updateResource: async () => ({}),
    listBankTexts: async () => [],
    addLessonDocument: async () => ({}),
    logGeneration: async () => ({}),
  };
  return { repo, state, reset: () => { state.lessons = []; state.resources = []; } };
});

vi.mock("@/lib/ai", () => ({
  resolveAIProvider: () => providerMock.provider,
  AIError: class MockAIError extends Error { code = "AI_ERROR"; },
}));
vi.mock("@/lib/data", () => ({ getRepository: async () => repoMock.repo }));
vi.mock("@/lib/auth/session", () => ({
  requireUser: async () => ({ id: "teacher-1", fullName: "أستاذ التجربة" }),
  UnauthorizedError: class extends Error {},
}));

import { resolveChainContext } from "./chain-context";
import { generateSingleResource } from "./generation";
import { chainContextSchema } from "@/schemas/chain";
import { chainRequestSchema as reqSchema } from "@/schemas/chain";
import {
  lessonPlanDemo,
  objectivesDemo,
  competencyDemo,
  pickStrategy,
  activeCardDemo,
  assessmentDemo,
} from "@/lib/ai/demo-engine";
import type { LessonMeta } from "@/schemas/lesson";
import type { CorrectionRecord } from "@/prompts/correction";

const META: LessonMeta = {
  country: "الجزائر", cycle: "التعليم المتوسط", level: "السنة الرابعة متوسط", subject: "التاريخ",
  unit: "التاريخ الوطني", sequence: "الثورة التحريرية", domain: "", title: "الثورة التحريرية",
  durationMin: 55, learnerCount: 32, situationType: "learning", situationKind: "cognitive",
};

const VALID_ASSESSMENT = {
  kind: "exam" as const, title: "الفرض", instructions: "أجب", durationMin: 60, totalPoints: 20,
  questions: [
    { type: "short", text: "س1", answer: "جواب نموذجي أول", points: 6, bloom: "remember" },
    { type: "short", text: "س2", answer: "جواب نموذجي ثانٍ", points: 6, bloom: "understand" },
    { type: "short", text: "س3", answer: "جواب نموذجي ثالث", points: 8, bloom: "apply" },
  ],
  meta_info: {},
};

function seedLesson(overrides: Record<string, unknown> = {}) {
  const lesson = {
    id: `lesson-${repoMock.state.lessons.length + 1}`, userId: "teacher-1",
    title: META.title, meta: { ...META }, objectives: null, strategy: null,
    status: "complete", createdAt: new Date().toISOString(), ...overrides,
  };
  repoMock.state.lessons.push(lesson);
  return lesson;
}

function seedResource(resource: Record<string, unknown>) {
  const record = { id: `res-${repoMock.state.resources.length + 1}`, userId: "teacher-1", isFavorite: false, tags: [], kind: null, ...resource };
  repoMock.state.resources.push(record);
  return record;
}

function seedPlanWithProvenance(lessonId: string) {
  const plan = lessonPlanDemo({ meta: META, objectives: objectivesDemo(META), competency: competencyDemo(META), strategy: pickStrategy(META as never) });
  (plan as unknown as Record<string, unknown>).provenance = {
    sourceTitle: "مذكرة رقم 48 (التاريخ)", sourceFile: "", sourceLocation: "المقطع: التاريخ الوطني",
    matchingStatus: "confirmed", confidence: 0.95, generatedAt: new Date().toISOString(),
    generator: "lesson_plan", model: "local_grounded",
  };
  return seedResource({ lessonId, type: "lesson_plan", title: `مذكرة: ${META.title}`, content: plan });
}

function seedCorrections(lesson: Record<string, unknown>, assessmentId: string) {
  const corrections: CorrectionRecord[] = [];
  for (let i = 0; i < 3; i++) {
    corrections.push({
      id: `c${i}`, assessmentId, assessmentTitle: "الفرض", studentName: `تلميذ ${i + 1}`, maxPoints: 20,
      result: {
        /* الوجاهة أضعف عمدًا — يجب أن يكتشفها التشخيص */
        relevanceScore: 1.5, relevanceNote: "", toolsScore: 3.5, toolsNote: "",
        coherenceScore: 3, coherenceNote: "", masteryScore: 3, masteryNote: "",
        totalScore: 11, feedback: "", strengths: [], improvements: [], teacherPrivateNote: "",
      },
      createdAt: new Date().toISOString(),
    });
  }
  (lesson.meta as Record<string, unknown>).corrections = corrections;
}

describe("محرك سياق التسلسل — resolveChainContext", () => {
  beforeEach(() => {
    providerMock.reset();
    repoMock.reset();
  });

  it("من المذكرة: يحفظ المستوى/المادة/الدرس/الكفاءة/الأهداف/المصدر ويُعبّئ التقويم مسبقًا", async () => {
    const lesson = seedLesson();
    const plan = seedPlanWithProvenance(lesson.id as string);

    const ctx = await resolveChainContext("teacher-1", {
      from: "lesson_plan", id: plan.id as string, target: "assessment",
    });

    /* المخطط يتحقق أولًا — سياق مهيكل لا معاملات URL */
    expect(() => chainContextSchema.parse(ctx)).not.toThrow();
    expect(ctx.anchor.level).toBe(META.level);
    expect(ctx.anchor.subject).toBe(META.subject);
    expect(ctx.anchor.lessonTitle).toBe(META.title);
    expect(ctx.competency.length).toBeGreaterThan(0);
    expect(ctx.objectives.length).toBeGreaterThan(0);
    /* المصدر الأصلي يرافق السلسلة */
    expect(ctx.provenance?.matchingStatus).toBe("confirmed");
    expect(ctx.provenance?.sourceTitle).toContain("مذكرة");
    /* التعبئة المسبقة للتقويم جاهزة */
    expect(ctx.prefill.kind).toBe("formative");
    expect(ctx.prefill.totalPoints).toBe(10);
    /* خلاصة TeacherContext طازجة */
    expect(ctx.contextSnapshot.isOfficialLesson).toBe(true);
    expect(ctx.contextSnapshot.memoAvailable).toBe(true);
    expect(ctx.contextSnapshot.matchingStatus).toBe("confirmed");
    expect(ctx.warnings).toEqual([]);
  });

  it("من المذكرة إلى استراتيجية/نشاط/خريطة/وضعية تعليمية: كل هدف له تعبئته", async () => {
    const lesson = seedLesson();
    const plan = seedPlanWithProvenance(lesson.id as string);

    const strategy = await resolveChainContext("teacher-1", { from: "lesson_plan", id: plan.id as string, target: "active_card" });
    expect(strategy.prefill.objective).toBeTruthy();
    expect(strategy.prefill.durationMin).toBeLessThanOrEqual(30);

    const activities = await resolveChainContext("teacher-1", { from: "lesson_plan", id: plan.id as string, target: "activities" });
    expect(activities.prefill.count).toBe(4);

    const ls = await resolveChainContext("teacher-1", { from: "lesson_plan", id: plan.id as string, target: "learning_situation" });
    expect(ls.prefill.competency).toBeTruthy();
    expect(ls.prefill.objectives).toBeTruthy();
  });

  it("تعديل المادة يعيد بناء السياق — لا يُحتفظ بسياق قديم + تحذير واضح", async () => {
    const lesson = seedLesson();
    const plan = seedPlanWithProvenance(lesson.id as string);

    const ctx = await resolveChainContext("teacher-1", {
      from: "lesson_plan", id: plan.id as string, target: "assessment",
      overrides: { subject: "الجغرافيا" },
    });

    /* المادة الجديدة مطبقة، والدرس التاريخي لم يعد رسميًا في الجغرافيا */
    expect(ctx.anchor.subject).toBe("الجغرافيا");
    expect(ctx.contextSnapshot.isOfficialLesson).toBe(false);
    expect(ctx.contextSnapshot.matchingStatus).toBe("unmatched");
    expect(ctx.warnings.some((w) => w.includes("أُعيد بناؤه"))).toBe(true);
    expect(ctx.warnings.some((w) => w.includes("غير موجود في البرنامج الرسمي"))).toBe(true);
  });

  it("من النتائج: يحسب أضعف معيار حتميًا ويوجه تقويم التحقق إليه", async () => {
    const lesson = seedLesson();
    const assessment = seedResource({ lessonId: lesson.id, type: "assessment", kind: "exam", title: "الفرض", content: VALID_ASSESSMENT });
    seedCorrections(lesson, assessment.id as string);

    const ctx = await resolveChainContext("teacher-1", { from: "results", id: lesson.id as string, target: "reassessment" });

    /* أضعف معيار = الوجاهة (1.5 متوسطًا مقابل 3+ للبقية) */
    expect(ctx.weakestCriterion).toContain("الوجاهة");
    /* تقويم التحقق قصير ومركز */
    expect(ctx.prefill.questionCount).toBe(4);
    expect(ctx.prefill.totalPoints).toBe(10);
    expect(String(ctx.prefill.lessonContext)).toContain("تقويم تحقق");
    expect(String(ctx.prefill.lessonContext)).toContain("الوجاهة");
  });

  it("وثيقة مصدر مفقودة → خطأ واضح لا سياق فارغ", async () => {
    await expect(
      resolveChainContext("teacher-1", { from: "lesson_plan", id: "غير-موجود", target: "assessment" }),
    ).rejects.toThrow("غير موجودة");
  });

  it("طلب تسلسل فاسد → يرفضه المخطط قبل أي معالجة", () => {
    expect(reqSchema.safeParse({ from: "", id: "x", target: "assessment" }).success).toBe(false);
    expect(reqSchema.safeParse({ from: "lesson_plan", id: "x", target: "هدف-مخترع" }).success).toBe(false);
    expect(reqSchema.safeParse({ from: "lesson_plan", id: "x", target: "assessment" }).success).toBe(true);
  });
});

describe("السلسلة حتى التوليد — ختم النسب على الوثيقة المولَّدة", () => {
  beforeEach(() => {
    providerMock.reset();
    repoMock.reset();
  });

  it("generateSingleResource مع options.chain: الوثيقة تُخزَّن بختم مصدرها ومصدرها البيداغوجي", async () => {
    const lesson = seedLesson();
    providerMock.setResponder((req) => {
      if (req.task === "assessment") {
        return assessmentDemo({ meta: META, options: { kind: "formative", questionCount: 5, totalPoints: 10, durationMin: 15, difficulty: "easy", bloom: "understand", types: [] } as never });
      }
      return activeCardDemo({ meta: META, strategy: "cooperative_learning", objective: "هدف" });
    });

    const { resourceId } = await generateSingleResource("teacher-1", "assessment", {
      lessonId: lesson.id as string,
      options: {
        kind: "formative", questionCount: 5, totalPoints: 10, durationMin: 15,
        chain: { sourceType: "lesson_plan", sourceId: "res-plan-1", lessonId: lesson.id, target: "assessment" },
      },
    });

    const saved = repoMock.state.resources.find((r) => r.id === resourceId) as { content: Record<string, unknown> };
    /* ختم السلسلة: نسب الوثيقة إلى المذكرة المصدر */
    const chain = saved.content.chain as { sourceType: string; sourceId: string; target: string; resolvedAt: string };
    expect(chain.sourceType).toBe("lesson_plan");
    expect(chain.sourceId).toBe("res-plan-1");
    expect(chain.target).toBe("assessment");
    expect(chain.resolvedAt).toBeTruthy();
    /* والمصدر البيداغوجي من العقد ما زال حاضرًا — السلسلة لا تُفقده */
    expect(saved.content.provenance).toBeDefined();

    /* الموجّه الذي وصل للمزود حمل السياق والمواصفة (العقد) */
    const sent = providerMock.calls.at(-1)!;
    expect(sent.user).toContain("سياق الأستاذ");
    expect(sent.user).toContain("مواصفة بيداغوجية: تقويم تكويني");
  });

  it("توليد وضعية تعليمية من سلسلة مذكرة: مخطط خاص + مواصفة learning_situation + تخزين بأنشطة موسومة", async () => {
    const lesson = seedLesson();
    providerMock.setResponder(() => ({
      docType: "learning_situation",
      title: "وضعية سوق الأحد",
      context: "خرج جده معه إلى سوق الأحد فلاحظ غلاء الأسعار وتغير أنواع الخضر عبر الفصول",
      problem: "لماذا تختلف الأسعار والكميات من موسم إلى آخر؟",
      instruction: "حدد العوامل المؤثرة واقترح حلًا لتقليل الهدر",
      expectedOutput: "جدول عوامل + فقرة اقتراح",
      objectives: ["أن يوظف المتعلم مفهوم الموسمية"],
      competency: competencyDemo(META).target,
      durationMin: 25,
      successCriteria: ["تحديد عاملين على الأقل", "تماسك الفقرة"],
      meta_info: {},
    }));

    const { resourceId } = await generateSingleResource("teacher-1", "learning_situation", {
      lessonId: lesson.id as string,
      options: {
        competency: competencyDemo(META).target,
        objectives: ["أن يوظف المتعلم مفهوم الموسمية"],
        durationMin: 25,
        chain: { sourceType: "lesson_plan", sourceId: "res-plan-9", lessonId: lesson.id, target: "learning_situation" },
      },
    });

    /* تخزين كأنشطة (قيود قاعدة البيانات) مع وسم docType داخل المحتوى */
    const saved = repoMock.state.resources.find((r) => r.id === resourceId) as { type: string; content: Record<string, unknown> };
    expect(saved.type).toBe("activities");
    expect(saved.content.docType).toBe("learning_situation");
    expect(saved.content.chain).toBeDefined();
    expect(saved.content.provenance).toBeDefined();

    /* الموجّه حمل مواصفة الوضعية التعليمية */
    const sent = providerMock.calls.at(-1)!;
    expect(sent.user).toContain("مواصفة بيداغوجية: وضعية تعليمية تعلمية");
    expect(sent.user).toContain("واقع المتعلم");
  });
});
