import { describe, expect, it, vi, beforeEach } from "vitest";

/* ============================================================
 * اختبار الانحدار الجامع — التحقق البعدي لكل مولدات P0
 *
 * طلب الأستاذ الصريح: لا يعتبر P0 مكتملًا بالسياق والمواصفة فقط —
 * كل مولد من السبعة يجب أن يفحص ناتجه بعد التوليد، والوثيقة
 * الفاسدة تُحفظ بإشارة needsReview لا تُعرض كأنها سليمة.
 * هذا الملف يمنع فقدان هذه الطبقة في أي إصلاح مستقبلي.
 * ============================================================ */

const providerMock = vi.hoisted(() => {
  let responder: ((req: { task: string; input?: unknown }) => unknown) | null = null;
  return {
    setResponder(fn: typeof responder) { responder = fn; },
    reset() { responder = null; },
    provider: {
      name: "mock-provider", model: "mock-model-1", isDemo: false,
      async complete(req: { task: string; schema?: { parse: (v: unknown) => unknown }; input?: unknown }) {
        const raw = responder ? responder(req) : {};
        const data = req.schema ? req.schema.parse(raw) : raw;
        return { data, provider: "mock-provider", model: "mock-model-1", isDemo: false, usage: { inputTokens: 1, outputTokens: 1 }, attempts: 1, durationMs: 1 };
      },
    },
  };
});

vi.mock("@/lib/ai", () => ({
  resolveAIProvider: () => providerMock.provider,
  AIError: class MockAIError extends Error { code = "AI_ERROR"; },
}));
vi.mock("@/lib/data", () => ({
  getRepository: async () => ({
    getProfile: async () => null,
    listLessons: async () => [],
    logGeneration: async () => ({}),
  }),
}));

import { runDocumentGenerator, applyPipelineMeta } from "./generator-pipeline";
import { assessmentContentSchema } from "@/schemas/assessment";
import { activeCardContentSchema } from "@/schemas/active-learning";
import { mindMapContentSchema } from "@/schemas/mind-map";
import { rubricContentSchema } from "@/schemas/rubric";
import { activitiesContentSchema } from "@/schemas/activities";
import { lessonPlanContentSchema } from "@/schemas/lesson";
import { correctionResultSchema } from "@/prompts/correction";
import {
  lessonPlanDemo,
  objectivesDemo,
  competencyDemo,
  pickStrategy,
  activeCardDemo,
  mindMapDemo,
  activitiesDemo,
  rubricDemo,
} from "@/lib/ai/demo-engine";
import type { LessonMeta } from "@/schemas/lesson";

const META: LessonMeta = {
  country: "الجزائر", cycle: "التعليم المتوسط", level: "السنة الرابعة متوسط", subject: "التاريخ",
  unit: "التاريخ الوطني", sequence: "الثورة التحريرية", domain: "", title: "الثورة التحريرية",
  durationMin: 55, learnerCount: 32,
};

const ANCHOR = { level: META.level, subject: META.subject, lessonTitle: META.title, segment: META.unit };
const PROMPT = { system: "s", user: "u", version: "regression-v1" };

/* حالة كل مولد: الوثيقة السليمة والوثيقة الفاسدة ورسالة الخطأ المنتظرة */
const CASES = [
  {
    name: "semester_exam (التقويم التحصيلي)",
    documentType: "semester_exam" as const,
    schema: assessmentContentSchema,
    valid: () => ({
      kind: "exam", title: "التقويم التحصيلي", instructions: "أجب", durationMin: 90, totalPoints: 20,
      questions: [
        { type: "short", text: "اذكر أهم أسباب اندلاع الثورة التحريرية.", answer: "جواب نموذجي وافٍ", points: 3, bloom: "remember", subject: "التاريخ", part: 1 },
        { type: "short", text: "وضح المقصود بالمقاومة السياسية.", answer: "جواب نموذجي وافٍ", points: 3, bloom: "understand", subject: "التاريخ", part: 1 },
        { type: "short", text: "اذكر مظهرًا من مظاهر الثورة التحريرية.", answer: "جواب نموذجي وافٍ", points: 3, bloom: "remember", subject: "التاريخ", part: 1 },
        { type: "integration", text: "أجب عن التعليمة اعتمادًا على السياق والسند.", context: "سياق واقعي للوضعية الإدماجية حول الثورة التحريرية ومقاومة الاحتلال.", sources: [{ label: "السند 1", text: "نص موثق من درس الثورة التحريرية." }], instruction: "حرر فقرة من 8 أسطر حول مظاهر المقاومة.", answer: "عناصر الإجابة", points: 4, bloom: "synthesize", subject: "التاريخ", part: 2 },
        { type: "short", text: "اذكر معطى حول الواقع الديمغرافي في الجزائر.", answer: "جواب نموذجي وافٍ عن الواقع الديمغرافي في الجزائر", points: 2, bloom: "remember", subject: "الجغرافيا", part: 1 },
        { type: "short", text: "اشرح صلة التنمية الاقتصادية بالواقع الديمغرافي.", answer: "جواب نموذجي عن التنمية الاقتصادية بالجزائر والواقع الديمغرافي", points: 2, bloom: "understand", subject: "الجغرافيا", part: 1 },
        { type: "integration", text: "أجب عن التعليمة اعتمادًا على السياق والسند.", context: "سياق جغرافي حول الواقع الديمغرافي والتنمية الاقتصادية بالجزائر.", sources: [{ label: "السند 1", text: "بيانات موثقة حول الواقع الديمغرافي والتنمية الاقتصادية في الجزائر." }], instruction: "اعتمدًا على المعطيات، فسر العلاقة بين الواقع الديمغرافي والتنمية الاقتصادية.", answer: "عناصر الإجابة", points: 3, bloom: "synthesize", subject: "الجغرافيا", part: 2 },
      ],
      meta_info: {},
    }),
    invalid: (valid: unknown) => {
      const v = valid as { questions: { points: number }[] };
      return { ...v, questions: v.questions.slice(0, 2), totalPoints: 99 };
    },
    expectedIssue: /20|99|حتميًا/,
    extra: { expectedPoints: 20 },
  },
  {
    name: "active_card (بطاقة التعلم النشط)",
    documentType: "active_learning_strategy" as const,
    schema: activeCardContentSchema,
    valid: () => activeCardDemo({ meta: META, strategy: "cooperative_learning", objective: "هدف النشاط التعليمي" }),
    invalid: () => ({
      strategy: "تعلم تعاوني", objective: "هدف", durationMin: 30, learnerCount: 30,
      grouping: "مجموعات", tools: [], teacherInstructions: ["واحدة"], learnerInstructions: [],
      steps: [{ title: "وحيدة", description: "خطوة", durationMin: 30 }],
      promptingQuestions: [], outcomes: [], assessment: "",
      meta_info: {},
    }),
    expectedIssue: /خطوات التنفيذ|التقويم/,
    extra: {},
  },
  {
    name: "mind_map (الخريطة الذهنية)",
    documentType: "mind_map" as const,
    schema: mindMapContentSchema,
    valid: () => mindMapDemo({ meta: META }),
    invalid: () => ({
      title: "خريطة", root: "الثورة",
      branches: [{ title: "هذا محور طويل جدًا يتجاوز ست كلمات بمراحل كثيرة", children: [] }],
      meta_info: {},
    }),
    expectedIssue: /كلمات|محاور|محور بلا/,
    extra: {},
  },
  {
    name: "activities (الأنشطة)",
    documentType: "activity" as const,
    schema: activitiesContentSchema,
    valid: () => activitiesDemo({ meta: META, options: { count: 4, difficulty: "medium" } as never }),
    invalid: () => ({
      items: [{ type: "group", title: "نشاط وحيد", objective: "هدف", difficulty: "medium", durationMin: 15, grouping: "مجموعات", materials: [], instructions: "قصيرة", answerKey: "" }],
      meta_info: {},
    }),
    expectedIssue: /قصيرة جدًا|نشاطان/,
    extra: {},
  },
  {
    name: "rubric (شبكة التقييم)",
    documentType: "rubric" as const,
    schema: rubricContentSchema,
    valid: () => rubricDemo({ task: "وضعية إدماجية حول الثورة", level: META.level, competency: "", criteriaCount: 4 }),
    invalid: () => ({
      task: "مهمة", level: META.level, competency: "",
      criteria: [{ name: "معيار مختلق", weight: 1, levels: { excellent: "", very_good: "", good: "", needs_improvement: "" } }],
      meta_info: {},
    }),
    expectedIssue: /المعايير الرسمية|مستويات ناقصة|معايير/,
    extra: { criteriaCount: 4 },
  },
  {
    name: "correction (التصحيح بالمعايير)",
    documentType: "correction" as const,
    schema: correctionResultSchema,
    valid: () => ({
      relevanceScore: 4, relevanceNote: "", toolsScore: 4, toolsNote: "",
      coherenceScore: 4, coherenceNote: "", masteryScore: 4, masteryNote: "",
      totalScore: 16, feedback: "", strengths: [], improvements: [], teacherPrivateNote: "",
    }),
    invalid: () => ({
      relevanceScore: 6.5, relevanceNote: "", toolsScore: 5, toolsNote: "",
      coherenceScore: 5, coherenceNote: "", masteryScore: 5, masteryNote: "",
      totalScore: 25, feedback: "", strengths: [], improvements: [], teacherPrivateNote: "",
    }),
    expectedIssue: /الوجاهة|حتميًا|سقف/,
    extra: { maxPoints: 20 },
  },
  {
    name: "remediation (مذكرة المعالجة)",
    documentType: "remediation" as const,
    schema: lessonPlanContentSchema,
    valid: () => lessonPlanDemo({ meta: META, objectives: objectivesDemo(META), competency: competencyDemo(META), strategy: pickStrategy(META as never) }),
    invalid: (valid: unknown) => {
      const v = JSON.parse(JSON.stringify(valid)) as { phases: { title: string }[] };
      /* مذكرة بلا أي مرحلة تقويم — ترفضها مواصفة المعالجة */
      v.phases = v.phases.filter((p) => !/تقويم|تحقق/.test(p.title));
      return v;
    },
    expectedIssue: /تقويم تحقق/,
    extra: { durationMin: 55 },
  },
];

describe("انحدار P0 الجامع — التحقق البعدي إلزامي لكل مولد", () => {
  beforeEach(() => providerMock.reset());

  for (const c of CASES) {
    it(`${c.name}: وثيقة سليمة تُقبل — ووثيقة فاسدة تُختم needsReview بقضايا محددة`, async () => {
      /* 1) السليمة تجتاز */
      providerMock.setResponder(() => c.valid());
      const okRun = await runDocumentGenerator({
        task: "assessment",
        documentType: c.documentType,
        prompt: PROMPT,
        schema: c.schema as never,
        userId: "t1",
        anchor: ANCHOR,
        validationExtra: c.extra,
      });
      expect(
        okRun.validation.passed,
        `الوثيقة السليمة رُفضت: ${JSON.stringify(okRun.validation.issues)}`,
      ).toBe(true);
      const okContent = applyPipelineMeta(okRun.data as object, okRun);
      expect(okContent.needsReview).toBeUndefined();
      expect(okContent.provenance).toBeDefined();

      /* 2) الفاسدة تُرفض وتُختم */
      const validFixture = c.valid();
      providerMock.setResponder(() => c.invalid(validFixture));
      const badRun = await runDocumentGenerator({
        task: "assessment",
        documentType: c.documentType,
        prompt: PROMPT,
        schema: c.schema as never,
        userId: "t1",
        anchor: ANCHOR,
        validationExtra: c.extra,
      });
      expect(badRun.validation.passed).toBe(false);
      expect(badRun.validation.issues.some((i) => c.expectedIssue.test(i))).toBe(true);

      const badContent = applyPipelineMeta(badRun.data as object, badRun);
      expect(badContent.needsReview).toBe(true);
      expect((badContent.validationIssues as string[]).length).toBeGreaterThan(0);
      /* المصدر يُحفظ حتى على الوثيقة المحتاجة مراجعة — نسبها معروف */
      expect(badContent.provenance).toBeDefined();
    });
  }

  it("لا مولد خارج هذا الجدول: السبعة مغطاة بأسمائها", () => {
    const covered = CASES.map((c) => c.documentType);
    expect(covered).toEqual(
      expect.arrayContaining([
        "semester_exam",
        "active_learning_strategy",
        "mind_map",
        "activity",
        "rubric",
        "correction",
        "remediation",
      ]),
    );
    expect(CASES.length).toBe(7);
  });
});
