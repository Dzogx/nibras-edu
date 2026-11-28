import { describe, expect, it, vi, beforeEach } from "vitest";

/* ============================================================
 * اختبارات عقد التوليد الموحد (Generator Pipeline)
 * مزود وهمي يلتقط الموجّهات — يثبت أن السياق والمواصفة
 * والتحقق والمصدر تصل فعليًا، لا مجرد وجود imports.
 * ============================================================ */

const providerMock = vi.hoisted(() => {
  const calls: {
    task: string;
    system: string;
    user: string;
    schema?: { parse: (v: unknown) => unknown };
    images?: string[];
    input?: unknown;
  }[] = [];
  let responder: ((req: { task: string; input?: unknown }) => unknown) | null = null;
  return {
    calls,
    setResponder(fn: ((req: { task: string; input?: unknown }) => unknown) | null) {
      responder = fn;
    },
    reset() {
      calls.length = 0;
      responder = null;
    },
    provider: {
      name: "mock-provider",
      model: "mock-model-1",
      isDemo: false,
      async complete(req: {
        task: string;
        system: string;
        user: string;
        schema?: { parse: (v: unknown) => unknown };
        images?: string[];
        input?: unknown;
      }) {
        calls.push(req);
        const raw = responder ? responder(req) : {};
        const data = req.schema ? req.schema.parse(raw) : raw;
        return {
          data,
          provider: "mock-provider",
          model: "mock-model-1",
          isDemo: false,
          usage: { inputTokens: 10, outputTokens: 10 },
          attempts: 1,
          durationMs: 1,
        };
      },
    },
  };
});

const repoMock = vi.hoisted(() => {
  const state = { lessons: [] as Record<string, unknown>[] };
  const repo = {
    kind: "local" as const,
    getProfile: async () => null,
    listLessons: async () => state.lessons,
    logGeneration: async () => ({}),
  };
  return { repo, state, reset: () => { state.lessons = []; } };
});

vi.mock("@/lib/ai", () => ({
  resolveAIProvider: () => providerMock.provider,
  AIError: class MockAIError extends Error {
    code = "AI_ERROR";
  },
}));
vi.mock("@/lib/data", () => ({
  getRepository: async () => repoMock.repo,
}));

import { runDocumentGenerator, applyPipelineMeta, localProvenance } from "./generator-pipeline";
import { assessmentContentSchema } from "@/schemas/assessment";
import { activeCardContentSchema } from "@/schemas/active-learning";
import { mindMapContentSchema } from "@/schemas/mind-map";
import { rubricContentSchema } from "@/schemas/rubric";
import { assessmentDemo } from "@/lib/ai/demo-engine";
import { activitiesContentSchema } from "@/schemas/activities";

const ANCHOR = {
  level: "السنة الرابعة متوسط",
  subject: "التاريخ",
  lessonTitle: "الثورة التحريرية",
  segment: "التاريخ الوطني",
};

/* مدخل خام يُمرر عبر schema.parse في المزود الوهمي — لا يحتاج نوع المخرج */
const assessment20 = {
  kind: "exam",
  title: "التقويم التحصيلي الأول في التاريخ والجغرافيا",
  instructions: "أجب عن كل الوضعيات",
  durationMin: 90,
  totalPoints: 20,
  questions: [
    { type: "short", text: "اذكر حدثًا مرتبطًا بالثورة التحريرية.", answer: "اندلاع الثورة التحريرية في أول نوفمبر 1954", points: 3, bloom: "remember", subject: "التاريخ", part: 1 },
    { type: "short", text: "وضح مفهوم المقاومة الشعبية.", answer: "مقاومة الأمير عبد القادر ولالة فاطمة نسومر", points: 3, bloom: "understand", subject: "التاريخ", part: 1 },
    { type: "short", text: "اذكر مظهرًا من مظاهر الثورة التحريرية.", answer: "مشاركة الشعب الجزائري في الكفاح", points: 3, bloom: "remember", subject: "التاريخ", part: 1 },
    {
      type: "integration", text: "اعتمادًا على السياق والسند، أجب عن التعليمة.",
      context: "سياق تعليمي حول الثورة التحريرية ومظاهر نضال الشعب الجزائري.",
      sources: [{ label: "السند 1", text: "معطى موثق حول مقاومة الشعب الجزائري", origin: "مرجع دراسي" }],
      instruction: "حرر فقرة من 8 أسطر تصف فيها السياسة الاستعمارية.",
      answer: "عناصر الإجابة المتوقعة عن السياسة الاستعمارية ومقاومتها.", points: 4, bloom: "synthesize", subject: "التاريخ", part: 2,
    },
    { type: "short", text: "عرف مفهوم التنمية في الجغرافيا.", answer: "تحسين الظروف الاقتصادية والاجتماعية للسكان", points: 2, bloom: "remember", subject: "الجغرافيا", part: 1 },
    { type: "short", text: "علل تركز السكان في الشمال الجزائري.", answer: "لتوفر المناخ الملائم وفرص العمل والخدمات", points: 2, bloom: "analyze", subject: "الجغرافيا", part: 1 },
    {
      type: "integration", text: "اعتمادًا على السياق والسند، أجب عن التعليمة.",
      context: "سياق جغرافي حول توزيع السكان والموارد في الجزائر.",
      sources: [{ label: "السند 1", text: "معطيات موثقة حول توزيع السكان في الجزائر", origin: "مرجع دراسي" }],
      instruction: "اعتمدًا على المعطيات، فسر أثر العوامل الطبيعية والبشرية في توزيع السكان.",
      answer: "تفسير يربط المعطيات بالعوامل الطبيعية والبشرية.", points: 3, bloom: "synthesize", subject: "الجغرافيا", part: 2,
    },
  ],
  meta_info: {},
};

describe("عقد التوليد الموحد — الوحدة", () => {
  beforeEach(() => {
    providerMock.reset();
    repoMock.reset();
  });

  it("يحقن سياق الأستاذ ومواصفة النوع في الموجّه فعليًا (تقويم تحصيلي)", async () => {
    providerMock.setResponder(() => assessment20);
    const run = await runDocumentGenerator({
      task: "assessment",
      documentType: "semester_exam",
      prompt: { system: "sys", user: "أنشئ الاختبار", version: "test-v1" },
      schema: assessmentContentSchema,
      userId: "t1",
      anchor: ANCHOR,
    });

    const sent = providerMock.calls.at(-1)!;
    expect(sent.user).toContain("سياق الأستاذ");
    expect(sent.user).toContain("مواصفة بيداغوجية: التقويم التحصيلي");
    expect(sent.user).toContain("قيود إلزامية");
    expect(sent.user).toContain("الجزء الثاني");
    expect(sent.user).toContain("الثورة التحريرية");
    expect(sent.user).toContain("مذكرة مرجعية");

    expect(run.validation.passed).toBe(true);
    expect(run.validation.issues).toEqual([]);
    expect(run.provenance.generator).toBe("semester_exam");
    expect(run.provenance.model).toBe("mock-model-1");
    expect(run.provenance.matchingStatus).toBe("confirmed");
    expect(run.provenance.confidence).toBeGreaterThan(0.8);
  });

  it("يرفض نوع وثيقة غير معروف — لا مولد خارج المواصفات", async () => {
    await expect(
      runDocumentGenerator({
        task: "assessment",
        documentType: "unknown_doc" as never,
        prompt: { system: "s", user: "u", version: "v" },
        schema: assessmentContentSchema,
        userId: "t1",
        anchor: ANCHOR,
      }),
    ).rejects.toThrow("نوع وثيقة غير معروف");
    expect(providerMock.calls.length).toBe(0);
  });

  it("التحقق الحتمي: النقاط المعلنة تُعاد من مجموع الأسئلة والخلل يُعلن", async () => {
    const tampered = { ...assessment20, totalPoints: 25, questions: assessment20.questions.slice(0, 4) };
    providerMock.setResponder(() => tampered);
    const run = await runDocumentGenerator({
      task: "assessment",
      documentType: "semester_exam",
      prompt: { system: "s", user: "u", version: "v" },
      schema: assessmentContentSchema,
      userId: "t1",
      anchor: ANCHOR,
      validationExtra: { expectedPoints: 20 },
    });

    /* المجموع أعيد حسابه من الأسئلة (13) لا من إعلان النموذج (25) */
    expect((run.data as { totalPoints: number }).totalPoints).toBe(13);
    expect(run.validation.passed).toBe(false);
    expect(run.validation.issues.some((i) => i.includes("صُحِّحت حتميًا"))).toBe(true);
    expect(run.validation.issues.some((i) => i.includes("13") && i.includes("20"))).toBe(true);
  });

  it("التصحيح: العلامات تُخفض لسقوفها والمجموع يُحسب من المعايير", async () => {
    providerMock.setResponder(() => ({
      relevanceScore: 6.5, relevanceNote: "",
      toolsScore: 4, toolsNote: "",
      coherenceScore: 3.7, coherenceNote: "",
      masteryScore: 5, masteryNote: "",
      totalScore: 25, feedback: "", strengths: [], improvements: [], teacherPrivateNote: "",
    }));
    const run = await runDocumentGenerator({
      task: "assessment",
      documentType: "correction",
      prompt: { system: "s", user: "u", version: "v" },
      schema: (await import("@/prompts/correction")).correctionResultSchema,
      userId: "t1",
      anchor: ANCHOR,
      validationExtra: { maxPoints: 20 },
    });

    expect(run.data.relevanceScore).toBe(5); /* 6.5 خُفضت للسقف 5 */
    expect(run.data.masteryScore).toBe(5);
    expect(run.data.coherenceScore).toBe(3.5); /* 3.7 قُرّبت لنصف نقطة */
    expect(run.data.totalScore).toBe(17.5); /* 5+4+3.5+5 — لا جمع النموذج (25) */
    expect(run.validation.passed).toBe(false);
    expect(run.validation.issues.some((i) => i.includes("الوجاهة"))).toBe(true);
    expect(run.validation.issues.some((i) => i.includes("أُعيد حسابه حتميًا"))).toBe(true);
  });

  it("بطاقة تعلم نشط فاسدة (خطوة واحدة بلا تقويم) → needsReview عبر applyPipelineMeta", async () => {
    providerMock.setResponder(() => ({
      strategy: "التعلم التعاوني", objective: "هدف", durationMin: 30, learnerCount: 30,
      grouping: "مجموعات", tools: [],
      teacherInstructions: ["خطوة"], learnerInstructions: [],
      steps: [{ title: "وحيدة", description: "خطوة واحدة", durationMin: 30 }],
      promptingQuestions: [], outcomes: [], assessment: "",
      meta_info: {},
    }));
    const run = await runDocumentGenerator({
      task: "active_card",
      documentType: "active_learning_strategy",
      prompt: { system: "s", user: "u", version: "v" },
      schema: activeCardContentSchema,
      userId: "t1",
      anchor: ANCHOR,
    });
    expect(run.validation.passed).toBe(false);

    const content = applyPipelineMeta(run.data as Record<string, unknown>, run);
    expect(content.needsReview).toBe(true);
    expect((content.validationIssues as string[]).length).toBeGreaterThan(0);
    expect(content.provenance).toBeDefined();
    expect((content.provenance as { generator: string }).generator).toBe("active_learning_strategy");
  });

  it("خريطة ذهنية بعقد طويلة → إشكالات محددة، وخريطة سليمة → يقبل", async () => {
    providerMock.setResponder(() => ({
      title: "خريطة", root: "الثورة التحريرية",
      branches: [
        { title: "هذا محور طويل جدًا يتجاوز ست كلمات بمراحل كثيرة", children: ["فكرة"] },
        { title: "الأسباب", children: [] },
      ],
      meta_info: {},
    }));
    const run = await runDocumentGenerator({
      task: "mind_map",
      documentType: "mind_map",
      prompt: { system: "s", user: "u", version: "v" },
      schema: mindMapContentSchema,
      userId: "t1",
      anchor: ANCHOR,
    });
    expect(run.validation.passed).toBe(false);
    expect(run.validation.issues.some((i) => i.includes("6 كلمات"))).toBe(true);
    expect(run.validation.issues.some((i) => i.includes("محور بلا أفكار"))).toBe(true);

    providerMock.setResponder(() => ({
      title: "خريطة", root: "الثورة التحريرية",
      branches: [
        { title: "الأسباب", children: ["الاستعمار", "التجريد"] },
        { title: "المراحل", children: ["1954", "1962"] },
        { title: "النتائج", children: ["الاستقلال"] },
      ],
      meta_info: {},
    }));
    const okRun = await runDocumentGenerator({
      task: "mind_map",
      documentType: "mind_map",
      prompt: { system: "s", user: "u", version: "v" },
      schema: mindMapContentSchema,
      userId: "t1",
      anchor: ANCHOR,
    });
    expect(okRun.validation.passed).toBe(true);
  });

  it("شبكة تقييم بلا معايير رسمية → إشكالية، وسليمة → يقبل", async () => {
    providerMock.setResponder(() => ({
      task: "وصف الوضعية", level: "4AM", competency: "",
      criteria: [
        { name: "معيار مختلق أول", weight: 1, levels: { excellent: "و1", very_good: "و2", good: "و3", needs_improvement: "و4" } },
        { name: "معيار مختلق ثانٍ", weight: 1, levels: { excellent: "و1", very_good: "و2", good: "و3", needs_improvement: "و4" } },
        { name: "معيار مختلق ثالث", weight: 1, levels: { excellent: "و1", very_good: "و2", good: "و3", needs_improvement: "و4" } },
        { name: "معيار مختلق رابع", weight: 1, levels: { excellent: "و1", very_good: "و2", good: "و3", needs_improvement: "و4" } },
      ],
      meta_info: {},
    }));
    const run = await runDocumentGenerator({
      task: "rubric",
      documentType: "rubric",
      prompt: { system: "s", user: "u", version: "v" },
      schema: rubricContentSchema,
      userId: "t1",
      anchor: ANCHOR,
    });
    expect(run.validation.passed).toBe(false);
    expect(run.validation.issues.some((i) => i.includes("المعايير الرسمية"))).toBe(true);
  });

  it("الصور تمر عبر العقد إلى المزود (تصحيح الأوراق المصورة)", async () => {
    providerMock.setResponder(() => ({
      relevanceScore: 3, relevanceNote: "", toolsScore: 3, toolsNote: "",
      coherenceScore: 3, coherenceNote: "", masteryScore: 3, masteryNote: "",
      totalScore: 12, feedback: "", strengths: [], improvements: [], teacherPrivateNote: "",
    }));
    await runDocumentGenerator({
      task: "assessment",
      documentType: "correction",
      prompt: { system: "s", user: "u", version: "v" },
      schema: (await import("@/prompts/correction")).correctionResultSchema,
      userId: "t1",
      anchor: ANCHOR,
      images: ["data:image/png;base64,xxx"],
      validationExtra: { maxPoints: 20 },
    });
    expect(providerMock.calls.at(-1)!.images).toEqual(["data:image/png;base64,xxx"]);
  });

  it("يحفظ وسم بلوم المخالف كما هو ويُبقي المخالفة ظاهرة للتحقق", async () => {
    const assessment = assessmentDemo({
      meta: {
        country: "الجزائر", cycle: "التعليم المتوسط", level: "السنة الرابعة متوسط",
        subject: "التاريخ", unit: "المقطع الأول", sequence: "وضعية تاريخية",
        domain: "", title: "وضعية تاريخية", durationMin: 90, learnerCount: 32,
      },
      options: { kind: "exam", questionCount: 8, totalPoints: 20, difficulty: "medium", durationMin: 90, bloom: "understand", types: [] },
    });
    const target = assessment.questions.filter((q) => q.type !== "integration").at(-1);
    expect(target).toBeDefined();
    target!.bloom = "synthesize";
    providerMock.setResponder(() => assessment);
    const run = await runDocumentGenerator({
      task: "assessment",
      documentType: "exam",
      prompt: { system: "s", user: "u", version: "bloom-audit-v1" },
      schema: assessmentContentSchema,
      userId: "t1",
      anchor: ANCHOR,
      validationExtra: { expectedPoints: 20 },
    });
    expect(run.validation.passed).toBe(false);
    expect(run.validation.issues.some((issue) => issue.includes("بلوم"))).toBe(true);
    expect((run.data as { questions: { bloom?: string }[] }).questions.find((q) => q.bloom === "synthesize")).toBeDefined();
  });

  it("postProcess الحتمي يعمل داخل العقد قبل التحقق", async () => {
    providerMock.setResponder(() => ({
      items: [
        { type: "group", title: "نشاط", objective: "هدف النشاط التعليمي", difficulty: "medium", durationMin: 15, grouping: "مجموعات", materials: [], instructions: "قصيرة", answerKey: "" },
      ],
      meta_info: {},
    }));
    const run = await runDocumentGenerator({
      task: "activities",
      documentType: "activity",
      prompt: { system: "s", user: "u", version: "v" },
      schema: activitiesContentSchema,
      userId: "t1",
      anchor: ANCHOR,
      postProcess: (data) => ({
        ...data,
        items: data.items.map((a) => ({ ...a, instructions: `${a.instructions} تعليمات موسعة كافية للتنفيذ داخل القسم مع خطوات واضحة للمتعلمين والمجموعات.` })),
      }),
    });
    /* التعليمات قُبلت بعد التوسعة الحتمية — التحقق يجري على الناتج النهائي */
    expect(run.validation.issues.some((i) => i.includes("قصيرة جدًا"))).toBe(false);
  });

  it("localProvenance: مصدر محلي معلن للمولدات بلا AI", () => {
    const prov = localProvenance("lesson_plan", { sourceTitle: "مذكرة الوضعية", matchingStatus: "confirmed", confidence: 0.95 });
    expect(prov.generator).toBe("lesson_plan");
    expect(prov.model).toBe("local_grounded");
    expect(prov.matchingStatus).toBe("confirmed");
    expect(prov.confidence).toBe(0.95);
  });
});

/* ═══════════════════════════════════════════════════════════════
 * صدق المصدر — قياس 2026-11-28
 * ورقة كتبها المحرك الاحتياطي كانت تخرج score=100 وneedsReview غائب،
 * فتُقرأ كأنها توليد لغوي متحقّق. هذه الاختبارات تثبّت أن الوسم صريح
 * ومستقل، وأن المحتوى المدعوم بنموذج حقيقي لا يُمَس.
 * ═══════════════════════════════════════════════════════════════ */
describe("applyPipelineMeta — التمييز بين التوليد اللغوي والقوالب", () => {
  const passedValidation = { passed: true, score: 100, issues: [], suggestions: [] };
  const failedValidation = { passed: false, score: 55, issues: ["مجموع النقاط 15 ≠ 20"], suggestions: [] };
  const prov = {
    sourceTitle: "", sourceFile: "", sourceLocation: "",
    matchingStatus: "confirmed" as const, confidence: 0.9,
    generatedAt: "2026-11-28T00:00:00.000Z", generator: "semester_exam", model: "local_grounded",
  };

  it("محرك القوالب: وسم صريح + مراجعة + سقف 69 حتى مع نجاح المخطط", () => {
    const out = applyPipelineMeta(
      { questions: [] },
      { validation: passedValidation, provenance: prov, provider: "demo", model: "template-engine-v1" },
    );
    expect(out.generationMode).toBe("template_fallback");
    expect(out.needsReview).toBe(true);
    expect(out.validationScore).toBe(69);
    const issues = out.validationIssues as string[];
    expect(issues[0]).toContain("محرك القوالب الاحتياطي");
  });

  it("نموذج لغوي: وسم language_model ولا مساس بالنتيجة", () => {
    const out = applyPipelineMeta(
      { questions: [] },
      { validation: passedValidation, provenance: prov, provider: "gemini", model: "gemini-3.5-flash" },
    );
    expect(out.generationMode).toBe("language_model");
    expect(out.needsReview).toBeUndefined();
    expect(out.validationScore).toBeUndefined();
  });

  it("نموذج لغوي فاشل التحقق: يبقى needsReview بسبب الفشل لا بسبب القوالب", () => {
    const out = applyPipelineMeta(
      { questions: [] },
      { validation: failedValidation, provenance: prov, provider: "gemini", model: "gemini-3.5-flash" },
    );
    expect(out.generationMode).toBe("language_model");
    expect(out.needsReview).toBe(true);
    expect(out.validationScore).toBe(55);
    expect((out.validationIssues as string[])[0]).toContain("مجموع النقاط");
  });

  it("مزود غير معروف الهوية: لا يُوسَم لغويًا ولا احتياطيًا (لا ادعاء)", () => {
    const out = applyPipelineMeta({ questions: [] }, { validation: passedValidation, provenance: prov });
    expect(out.generationMode).toBeUndefined();
  });
});
