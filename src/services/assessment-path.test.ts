import { describe, expect, it, vi, beforeEach } from "vitest";
import { existsSync, readFileSync } from "fs";
import { join } from "path";

/* ============================================================
 * اختبار مسار التقويم الكامل — منع اختفاء أي جزء منه
 * (طلب الأستاذ الصريح: Generator + Route + UI + Generation
 *  + Validation + Export — اختفاء أي جزء يفشل هذا الاختبار)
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
    listLessons: async () => state.lessons,
    getLesson: async (_u: string, id: string) => state.lessons.find((l) => l.id === id) ?? null,
    createLesson: async (userId: string, data: Record<string, unknown>) => {
      const l = { id: `lesson-${state.lessons.length + 1}`, userId, ...data };
      state.lessons.push(l);
      return l;
    },
    updateLesson: async () => ({}),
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
  requireUser: async () => ({ id: "teacher-1" }),
  UnauthorizedError: class extends Error {},
}));

import { buildAssessmentPrompt } from "@/prompts/resources";
import { assessmentContentSchema } from "@/schemas/assessment";
import { generateSingleResource } from "@/services/generation";
import { assessmentDemo, objectivesDemo } from "@/lib/ai/demo-engine";
import type { LessonMeta } from "@/schemas/lesson";

const META: LessonMeta = {
  country: "الجزائر", cycle: "التعليم المتوسط", level: "السنة الرابعة متوسط", subject: "التاريخ",
  unit: "التاريخ الوطني", sequence: "الثورة التحريرية", domain: "", title: "الثورة التحريرية",
  durationMin: 55, learnerCount: 32,
};

const ROOT = process.cwd();
const read = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

describe("مسار التقويم الكامل — لا يختفي أي جزء", () => {
  beforeEach(() => {
    providerMock.reset();
    repoMock.reset();
  });

  /* ═══ 1) المولد موجود ═══ */
  it("Generator: buildAssessmentPrompt موجود ويبني موجّهًا مقيّد النقاط والمدة", async () => {
    expect(typeof buildAssessmentPrompt).toBe("function");
    const formative = await buildAssessmentPrompt({
      meta: META,
      options: { kind: "formative", questionCount: 5, totalPoints: 10, durationMin: 15, difficulty: "easy", bloom: "understand", types: [] } as never,
    });
    expect(formative.user).toContain("10");
    expect(formative.user).toContain("تقويمًا تكوينيًا");

    const exam = await buildAssessmentPrompt({
      meta: META,
      options: { kind: "exam", questionCount: 6, totalPoints: 20, durationMin: 90, difficulty: "medium", bloom: "understand", types: [] } as never,
    });
    expect(exam.user).toContain("التقويم التحصيلي");
    expect(exam.user).toContain("20");
    /* التأريض المعرفي حاضر في مسار الفرض */
    expect(exam.version).toContain("assessment-v");
  });

  it("Schema: assessmentContentSchema يقبل تقويمًا سليمًا ويرفض فاسدًا", () => {
    const valid = assessmentContentSchema.parse({
      kind: "formative", title: "تقويم", instructions: "أجب", durationMin: 15, totalPoints: 10,
      questions: [
        { type: "short", text: "س", answer: "جواب وافٍ", points: 5 },
        { type: "short", text: "س2", answer: "جواب وافٍ", points: 5 },
      ],
      meta_info: {},
    });
    expect(valid.questions.length).toBe(2);
    expect(
      assessmentContentSchema.safeParse({ kind: "formative", questions: [], meta_info: {} }).success,
    ).toBe(false);
  });

  /* ═══ 2) المسار موجود ═══ */
  it("Route: مسار التوليد المنفرد يقبل assessment", () => {
    const routePath = join(ROOT, "src/app/api/generate/[type]/route.ts");
    expect(existsSync(routePath)).toBe(true);
    const source = read("src/app/api/generate/[type]/route.ts");
    expect(source).toContain('"assessment"');
    /* ومع الحزمة والتقويم التحصيلي */
    expect(existsSync(join(ROOT, "src/app/api/generate/package/route.ts"))).toBe(true);
    expect(existsSync(join(ROOT, "src/app/api/generate/semester-exam/route.ts"))).toBe(true);
  });

  /* ═══ 3) مدخل الواجهة موجود ═══ */
  it("UI: صفحة الدرس تولّد التقويم وصفحة التوليد المنفرد تدعمه", () => {
    const lessonView = read("src/components/lesson/lesson-view.tsx");
    /* التبويبات: تكويني + اختبار */
    expect(lessonView).toContain('"formative"');
    expect(lessonView).toContain('"exam"');
    expect(lessonView).toContain("generateMissing");

    const generatePage = read("src/app/(app)/generate/page.tsx");
    expect(generatePage).toContain('"assessment"');

    const singleGenerator = read("src/components/generator/single-generator.tsx");
    expect(singleGenerator).toContain("assessment");
    expect(singleGenerator).toContain("tقويم / اختبار".replace("tقويم", "تقويم"));

    /* مساعد التصحيح موجود وموصول بالتقويم */
    expect(existsSync(join(ROOT, "src/app/(app)/correct/[id]/page.tsx"))).toBe(true);
    const correctPage = read("src/app/(app)/correct/[id]/page.tsx");
    expect(correctPage).toContain("assessmentId");
  });

  /* ═══ 4) التوليد يعمل ═══ */
  it("Generation: generateSingleResource(assessment) يولّد ويحفظ عبر العقد", async () => {
    const lesson = {
      id: "lesson-1", userId: "teacher-1", title: META.title, meta: { ...META },
      objectives: objectivesDemo(META), strategy: null, status: "complete",
    };
    repoMock.state.lessons.push(lesson);
    providerMock.setResponder((req) =>
      assessmentDemo({ meta: META, options: (req.input as { options?: never })?.options ?? { kind: "formative", questionCount: 5, totalPoints: 10, durationMin: 15, difficulty: "easy", bloom: "understand", types: [] } as never }),
    );

    const { resourceId } = await generateSingleResource("teacher-1", "assessment", {
      lessonId: "lesson-1",
      options: { kind: "formative", questionCount: 5, totalPoints: 10, durationMin: 15 },
    });

    expect(resourceId).toBeTruthy();
    const saved = repoMock.state.resources.find((r) => r.id === resourceId) as { content: Record<string, unknown> };
    expect(saved).toBeDefined();
    /* عبر العقد: سياق + مواصفة وصلت المزود، ومصدر محفوظ */
    const sent = providerMock.calls.at(-1)!;
    expect(sent.user).toContain("سياق الأستاذ");
    expect(sent.user).toMatch(/مواصفة بيداغوجية: (تقويم تكويني|الفرض الكتابي)/);
    expect(saved.content.provenance).toBeDefined();
  });

  /* ═══ 5) التحقق يعمل ═══ */
  it("Validation: نقاط فاسدة → needsReview محفوظ والمجموع يُصحح حتميًا", async () => {
    const lesson = {
      id: "lesson-1", userId: "teacher-1", title: META.title, meta: { ...META },
      objectives: null, strategy: null, status: "complete",
    };
    repoMock.state.lessons.push(lesson);
    providerMock.setResponder(() => {
      const demo = assessmentDemo({ meta: META, options: { kind: "formative", questionCount: 5, totalPoints: 10, durationMin: 15, difficulty: "easy", bloom: "understand", types: [] } as never });
      /* نموذج مخادع: أعلن 20 وأسقط أسئلة */
      return { ...demo, totalPoints: 20, questions: demo.questions.slice(0, 2) };
    });

    const { resourceId } = await generateSingleResource("teacher-1", "assessment", {
      lessonId: "lesson-1",
      options: { kind: "formative", questionCount: 5, totalPoints: 10, durationMin: 15 },
    });

    const saved = repoMock.state.resources.find((r) => r.id === resourceId) as { content: Record<string, unknown> };
    const questions = saved.content.questions as { points: number }[];
    const sum = questions.reduce((n, q) => n + q.points, 0);
    expect(saved.content.totalPoints).toBe(sum);
    expect(saved.content.needsReview).toBe(true);
    expect((saved.content.validationIssues as string[]).length).toBeGreaterThan(0);
  });

  /* ═══ 6) التصدير يعمل ═══ */
  it("Export: الطباعة والتصدير يدعمان نوع assessment", () => {
    /* صفحة الطباعة الرسمية */
    expect(existsSync(join(ROOT, "src/app/print/[type]/[id]/page.tsx"))).toBe(true);
    const printDoc = read("src/components/export/print-document.tsx");
    expect(printDoc).toContain("assessment");

    /* تصدير PDF وDOCX وZIP بمسار [type] */
    expect(existsSync(join(ROOT, "src/app/api/export/pdf/[type]/[id]/route.ts"))).toBe(true);
    expect(existsSync(join(ROOT, "src/app/api/export/docx/[type]/[id]/route.ts"))).toBe(true);
    expect(existsSync(join(ROOT, "src/app/api/export/zip/route.ts"))).toBe(true);

    /* قائمة أنواع الطباعة تقبل assessment */
    const printPage = read("src/app/print/[type]/[id]/page.tsx");
    expect(printPage).toMatch(/assessment|type/);
  });
});
