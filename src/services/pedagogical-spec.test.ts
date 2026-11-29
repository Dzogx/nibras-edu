import { describe, expect, it } from "vitest";
import {
  DOCUMENT_SPECS,
  validateAssessment,
  validateLessonPlanDoc,
  specPromptSection,
  validateActiveCard,
  validateMindMap,
  validateActivities,
  validateRubric,
  validateChallenge,
  validateDocument,
  normalizeCorrectionScores,
  normalizeAssessmentPoints,
  normalizeSituationCorrection,
} from "./pedagogical-spec";
import { buildTeacherContext, teacherContextPromptSection } from "./teacher-context";

/* ============================================================
 * اختبارات محرك المواصفات البيداغوجية وسياق الأستاذ
 * ============================================================ */

describe("TeacherContext Engine", () => {
  it("يبني سياقًا كاملًا لوضعية رسمية (الثورة التحريرية)", async () => {
    const ctx = await buildTeacherContext("test-user", {
      level: "السنة الرابعة متوسط",
      subject: "التاريخ",
      lessonTitle: "الثورة التحريرية",
    });
    expect(ctx.levelShort).toBe("4AM");
    expect(ctx.subjectKey).toBe("history");
    expect(ctx.isOfficialLesson).toBe(true);
    expect(ctx.segment).toBe("التاريخ الوطني");
    expect(ctx.officialSituations.length).toBeGreaterThan(0);
    expect(ctx.officialSituations).toContain("الثورة التحريرية");
    /* الكفاءة من المخطط السنوي */
    expect(ctx.competency.length).toBeGreaterThan(10);
    /* المذكرة المرجعية */
    expect(ctx.memoAvailable).toBe(true);
    expect(ctx.memoSource).toContain("مذكرة");
    expect(ctx.keyConcepts.length).toBeGreaterThan(0);
  });

  it("درس غير رسمي: matchingStatus = probable_needs_review", async () => {
    const ctx = await buildTeacherContext("test-user", {
      level: "السنة الرابعة متوسط",
      subject: "التاريخ",
      lessonTitle: "درس مختلق لا وجود له",
    });
    expect(ctx.isOfficialLesson).toBe(false);
    expect(ctx.provenance?.matchingStatus).toBe("unmatched");
  });

  it("الموجّه يعرض السياق والتحذير للدرس غير الرسمي", async () => {
    const ctx = await buildTeacherContext("test-user", {
      level: "السنة الأولى متوسط",
      subject: "الجغرافيا",
      lessonTitle: "درس غير موجود",
    });
    const prompt = teacherContextPromptSection(ctx);
    expect(prompt).toContain("غير موجود في البرنامج الرسمي");
    expect(prompt).toContain("يحتاج مراجعة");
  });
});

describe("Pedagogical Specification Engine", () => {
  it("مواصفات كل نوع وثيقة موجودة", () => {
    const types = Object.keys(DOCUMENT_SPECS);
    expect(types.length).toBeGreaterThanOrEqual(12);
    for (const type of types) {
      const spec = DOCUMENT_SPECS[type as keyof typeof DOCUMENT_SPECS]!;
      expect(spec.label).toBeTruthy();
      expect(spec.constraints.length).toBeGreaterThan(0);
      expect(spec.validationRules.length).toBeGreaterThan(0);
    }
  });

  it("التقويم التحصيلي: بنية مختلفة عن الفرض", () => {
    const sem = DOCUMENT_SPECS.semester_exam!;
    const exam = DOCUMENT_SPECS.exam!;
    expect(sem.constraints).not.toEqual(exam.constraints);
    expect(sem.label).toContain("التحصيلي");
    expect(exam.label).toContain("الفرض");
  });

  it("الفرض: قيد صريح بعدم الوضعية الإدماجية للمستويات 1-3", () => {
    const exam = DOCUMENT_SPECS.exam!;
    expect(exam.constraints.join(" ")).toContain("لا وضعية إدماجية");
    expect(exam.constraints.join(" ")).toContain("1-3");
  });
});

describe("Validation Engine — التقويمات", () => {
  it("يكتشف مجموع نقاط خاطئ", () => {
    const result = validateAssessment(
      { questions: [{ points: 5, type: "short", answer: "جواب" }, { points: 10, type: "short", answer: "جواب" }] },
      DOCUMENT_SPECS.exam!,
    );
    expect(result.passed).toBe(false);
    expect(result.issues.some((i) => i.includes("15"))).toBe(true);
  });

  it("يكتشف سؤالًا بلا جواب", () => {
    const result = validateAssessment(
      {
        questions: [
          { points: 10, type: "short", answer: "جواب" },
          { points: 10, type: "short", answer: "" },
        ],
      },
      DOCUMENT_SPECS.exam!,
    );
    expect(result.passed).toBe(false);
    expect(result.issues.some((i) => i.includes("بلا جواب"))).toBe(true);
  });

  it("التقويم التحصيلي يتحقق من نقاط كل مادة والجزأين والسند والتعليمة", () => {
    const subjects = ["التاريخ", "الجغرافيا"];
    const questions = subjects.flatMap((subject) => [
      { subject, part: 1, points: 3, type: "short", text: "اشرح المفهوم الوارد في الوضعية", answer: "إجابة مفصلة", bloom: "understand" },
      { subject, part: 1, points: 3, type: "short", text: "اذكر أبرز الخصائص الواردة", answer: "إجابة مفصلة", bloom: "remember" },
      { subject, part: 2, points: 4, type: "integration", text: "أنجز المطلوب اعتمادًا على السند", context: "سياق تعليمي واقعي يربط الوضعية بموضوع المقطع", sources: [{ text: "معطى موثق من وثيقة المقطع" }], instruction: "فسر النتائج في فقرة من ستة أسطر", answer: "منتوج يجيب عن المطلوب", bloom: "analyze" },
    ]);
    const valid = validateAssessment(
      { questions, totalPoints: 20 },
      DOCUMENT_SPECS.semester_exam!,
      { level: "السنة الأولى متوسط", subject: "التاريخ" },
    );
    expect(valid.issues.filter((i) => /مجموع (التاريخ|الجغرافيا)|نقاط الوضعيات|نقاط الإدماج|عدد الوضعيات البسيطة|وضعية إدماج واحدة|بلا سند|تعليمة الوضعية|بلا جزء/.test(i))).toEqual([]);

    const malformed = validateAssessment(
      { questions: questions.map((q) => q.subject === "الجغرافيا" ? { ...q, subject: "التاريخ" } : q), totalPoints: 20 },
      DOCUMENT_SPECS.semester_exam!,
      { level: "السنة الأولى متوسط", subject: "التاريخ" },
    );
    expect(malformed.issues.some((i) => i.includes("مجموع التاريخ"))).toBe(true);
    expect(malformed.issues.some((i) => i.includes("لا توجد أسئلة لمادة الجغرافيا"))).toBe(true);
  });

  it("السند الذي ولّده النموذج من عناوين فقط يُوسم غير موثق ولا يمر جاهزًا", () => {
    const questions = [
      { subject: "التاريخ", part: 1, points: 9, type: "short", text: "اذكر حدثًا تاريخيًا", answer: "إجابة صحيحة" },
      { subject: "التاريخ", part: 2, points: 4, type: "integration", text: "أجب عن التعليمة", context: "سياق تاريخي مناسب للمقطع", sources: [{ text: "نص اقتباس اخترعه النموذج", origin: "الكتاب ص. 51" }], instruction: "حلل ذلك في فقرة من خمسة أسطر", answer: "منتوج صحيح" },
      { subject: "الجغرافيا", part: 1, points: 4, type: "short", text: "اذكر مفهومًا جغرافيًا", answer: "إجابة صحيحة" },
      { subject: "الجغرافيا", part: 2, points: 3, type: "integration", text: "أجب عن التعليمة", context: "سياق جغرافي مناسب للمقطع", sources: [{ text: "جدول إحصائي مولّد", origin: "الكتاب ص. 72" }], instruction: "فسر المعطيات في فقرة من خمسة أسطر", answer: "منتوج صحيح" },
    ];
    const result = validateAssessment(
      { questions, totalPoints: 20 },
      DOCUMENT_SPECS.semester_exam!,
      { level: "السنة الرابعة متوسط", subject: "التاريخ", sourceAvailability: "titles_only" },
    );
    expect(result.passed).toBe(false);
    expect(result.issues.some((i) => i.includes("UNVERIFIED_GENERATED_SOURCES"))).toBe(true);
  });

  it("التقويم المدني يُتحقق مستقلًا من 12 بسيط + 8 إدماج", () => {
    const questions = [
      ...[3, 3, 3, 3].map((points, i) => ({ subject: "التربية المدنية", part: 1, points, type: "short", text: `اشرح الحق المدني رقم ${i + 1}`, answer: "إجابة مدنية صحيحة", bloom: "understand" })),
      { subject: "التربية المدنية", part: 2, points: 8, type: "integration", text: "اعتمادًا على السياق والسند، عالج المشكلة", context: "موقف مدني واقعي داخل المؤسسة التربوية يستدعي حلًا بالحوار", sources: [{ text: "مقتطف موثق من النظام الداخلي للمؤسسة" }], instruction: "اقترح حلًا معللًا في فقرة من ثمانية أسطر", answer: "حل منسجم ومعلل", bloom: "analyze" },
    ];
    const result = validateAssessment(
      { questions, totalPoints: 20 },
      DOCUMENT_SPECS.semester_exam!,
      { level: "السنة الثانية متوسط", subject: "التربية المدنية" },
    );
    expect(result.issues.filter((i) => /مجموع التربية المدنية|نقاط الوضعيات|نقاط الإدماج|عدد الوضعيات البسيطة|وضعية إدماج واحدة/.test(i))).toEqual([]);
  });

  it("تقويم تحصيلي بلا وضعية إدماجية: يُرفض", () => {
    const result = validateAssessment(
      {
        questions: [
          { points: 5, type: "short", answer: "ج" },
          { points: 5, type: "mcq", answer: "ج" },
          { points: 5, type: "short", answer: "ج" },
          { points: 5, type: "short", answer: "ج" },
        ],
      },
      DOCUMENT_SPECS.semester_exam!,
    );
    expect(result.passed).toBe(false);
    expect(result.issues.some((i) => i.includes("إدماجية"))).toBe(true);
  });

  it("فرض سليم: يقبل", () => {
    const result = validateAssessment(
      {
        questions: [
          { points: 5, type: "short", answer: "جواب", bloom: "remember" },
          { points: 5, type: "mcq", answer: "جواب", bloom: "understand" },
          { points: 5, type: "fill_blank", answer: "جواب", bloom: "understand" },
          { points: 5, type: "short", answer: "جواب", bloom: "apply" },
        ],
      },
      DOCUMENT_SPECS.exam!,
    );
    expect(result.passed).toBe(true);
    expect(result.score).toBe(100);
  });

  it("توزيع بلوم يُحسب", () => {
    const result = validateAssessment(
      {
        questions: [
          { points: 10, type: "short", answer: "ج", bloom: "remember" },
          { points: 10, type: "short", answer: "ج", bloom: "analyze" },
        ],
      },
      DOCUMENT_SPECS.exam!,
    );
    expect(result.bloomDistribution).toBeDefined();
    expect(result.bloomDistribution!.remember).toBe(1);
    expect(result.bloomDistribution!.analyze).toBe(1);
  });
});

describe("Validation Engine — المذكرات", () => {
  it("يكتشف عدم تطابق أزمنة المراحل", () => {
    const result = validateLessonPlanDoc(
      { phases: [{ durationMin: 20 }, { durationMin: 20 }] },
      55,
    );
    expect(result.passed).toBe(false);
    expect(result.issues[0]).toContain("40");
  });

  it("يكتشف وضعية انطلاقية قصيرة", () => {
    const result = validateLessonPlanDoc(
      {
        phases: [{ durationMin: 55 }],
        dailyMemo: { entrySituation: "قصيرة", instructions: [{ sources: "س", knowledge: "م" }, { sources: "س", knowledge: "م" }] },
      },
      55,
    );
    expect(result.passed).toBe(false);
    expect(result.issues.some((i) => i.includes("قصيرة"))).toBe(true);
  });

  it("مذكرة سليمة: يقبل", () => {
    const result = validateLessonPlanDoc(
      {
        phases: [{ durationMin: 20 }, { durationMin: 25 }, { durationMin: 10 }],
        dailyMemo: {
          entrySituation: "وضعية انطلاقية كاملة بموقف حياتي ينتهي بطلب مساعدة من المتعلم",
          instructions: [
            { sources: "الكتاب ص 10", knowledge: "محتوى" },
            { sources: "الكتاب ص 12", knowledge: "محتوى" },
          ],
        },
      },
      55,
    );
    expect(result.passed).toBe(true);
  });
});

describe("Spec Prompt Injection", () => {
  it("يحقن القيود في الموجّه", () => {
    const spec = DOCUMENT_SPECS.semester_exam!;
    const prompt = specPromptSection(spec);
    expect(prompt).toContain("التقويم التحصيلي");
    expect(prompt).toContain("قيود إلزامية");
    expect(prompt).toContain("الجزء الثاني");
    expect(prompt).toContain("مجموع النقاط: 20");
  });
});

/* ═══════════ محركات التحقق الجديدة — سلبية وإيجابية ═══════════ */

describe("Validation Engine — البطاقة والخريطة والأنشطة والشبكة والتحدي", () => {
  const validCard = {
    strategy: "التعلم التعاوني", objective: "هدف", durationMin: 30,
    teacherInstructions: ["أ", "ب"], learnerInstructions: ["ج"],
    steps: [{ title: "1", description: "", durationMin: 10 }, { title: "2", description: "", durationMin: 10 }, { title: "3", description: "", durationMin: 10 }],
    assessment: "تقويم ختامي",
  };
  it("بطاقة سليمة تقبل وبطاقة بلا تقويم ترفض", () => {
    expect(validateActiveCard(validCard).passed).toBe(true);
    const bad = { ...validCard, assessment: "", steps: validCard.steps.slice(0, 1) };
    const r = validateActiveCard(bad);
    expect(r.passed).toBe(false);
    expect(r.issues.some((i) => i.includes("3"))).toBe(true);
    expect(r.issues.some((i) => i.includes("التقويم"))).toBe(true);
  });

  it("خريطة هرمية سليمة تقبل ومحاور ناقصة ترفض", () => {
    const ok = validateMindMap({ root: "الثورة", branches: [
      { title: "الأسباب", children: ["أ", "ب"] },
      { title: "المراحل", children: ["أ"] },
      { title: "النتائج", children: ["أ"] },
    ] });
    expect(ok.passed).toBe(true);
    const bad = validateMindMap({ root: "", branches: [{ title: "وحيد", children: [] }] });
    expect(bad.passed).toBe(false);
    expect(bad.issues.some((i) => i.includes("مركزي"))).toBe(true);
  });

  it("أنشطة بتعليمات قابلة للتوزيع تقبل وقصيرة ترفض", () => {
    const long = "تعليمات كاملة قابلة للتوزيع على المتعلمين بخطوات واضحة ومحددة المعالم تمامًا";
    const ok = validateActivities({ items: [
      { title: "نشاط 1", objective: "هدف واضح", instructions: long, durationMin: 15 },
      { title: "نشاط 2", objective: "هدف ثانٍ", instructions: long, durationMin: 15 },
    ] });
    expect(ok.passed).toBe(true);
    const bad = validateActivities({ items: [{ title: "نشاط", objective: "هدف", instructions: "قصيرة", durationMin: 15 }] });
    expect(bad.passed).toBe(false);
  });

  it("شبكة بالمعايير الرسمية تقبل وشبكة مختلقة ترفض", () => {
    const mk = (name: string) => ({ name, weight: 1, levels: { excellent: "وصف ممتاز كامل ومحدد", very_good: "وصف جيد جدًا مع سهو بسيط", good: "وصف جيد جزئي الاكتمال", needs_improvement: "وصف يحتاج تحسينًا كبيرًا" } });
    const ok = validateRubric({ criteria: [mk("الملاءمة مع الوضعية"), mk("الاستعمال السليم لأدوات المادة"), mk("الانسجام"), mk("الإتقان")] });
    expect(ok.passed).toBe(true);
    const bad = validateRubric({ criteria: [mk("معيار أول"), mk("معيار ثانٍ"), mk("معيار ثالث")] });
    expect(bad.passed).toBe(false);
    expect(bad.issues.some((i) => i.includes("المعايير الرسمية"))).toBe(true);
  });

  it("تحدٍ سليم البنية يقبل وتحدٍ بلا مؤشر صحيح يرفض", () => {
    const ok = validateChallenge({
      situation: "وضعية تحدٍ من واقع التلميذ تتطلب توظيف مكتسبات الدرس كاملة بذكاء",
      questions: [
        { type: "mcq", text: "سؤال", options: ["أ", "ب", "ج"], correctIndex: 0 },
        { type: "open", text: "سؤال مفتوح", answer: "إجابة نموذجية" },
      ],
    });
    expect(ok.passed).toBe(true);
    const bad = validateChallenge({ situation: "قصير", questions: [{ type: "mcq", text: "س", options: ["أ"], correctIndex: 5 }] });
    expect(bad.passed).toBe(false);
  });
});

describe("الحسابات الحتمية — النقاط لا تُترك للنموذج", () => {
  it("علامات التصحيح تُخفض لسقوفها والمجموع يُعاد من المعايير", () => {
    const { data, issues } = normalizeCorrectionScores(
      { relevanceScore: 7, toolsScore: 5, coherenceScore: 4, masteryScore: 5, totalScore: 30 },
      20,
    );
    expect(data.relevanceScore).toBe(5);
    expect(data.totalScore).toBe(19);
    expect(issues.some((i) => i.includes("الوجاهة"))).toBe(true);
    expect(issues.some((i) => i.includes("حتميًا"))).toBe(true);
  });

  it("تقويم لا يجمع جيدًا: المعلن يُصحح من مجموع الأسئلة", () => {
    const { data, issues } = normalizeAssessmentPoints({
      totalPoints: 20,
      questions: [{ points: 4 }, { points: 4 }, { points: 5 }],
    });
    expect(data.totalPoints).toBe(13);
    expect(issues.some((i) => i.includes("13"))).toBe(true);
  });

  it("تصحيح وضعية: معايير بأسقف خاصة ومجموع عام ≤ 20", () => {
    const { data, issues } = normalizeSituationCorrection({
      criteriaScores: [
        { criterion: "الوجاهة", score: 7, max: 5 },
        { criterion: "الإتقان", score: 4, max: 5 },
      ],
      overallScore: 25,
    });
    expect(data.criteriaScores?.[0]?.score).toBe(5);
    expect(data.overallScore).toBe(20);
    expect(issues.length).toBe(2);
  });

  it("موزّع التحقق: remediation بلا مرحلة تقويم يرفض — وlesson_plan العادي لا", () => {
    const plan = {
      phases: [{ title: "تقديم", durationMin: 20 }, { title: "بناء", durationMin: 20 }, { title: "خلاصة", durationMin: 15 }],
      dailyMemo: { entrySituation: "وضعية انطلاق طويلة بما يكفي للاختبار هنا", instructions: [{ sources: "سند", knowledge: "مضمون" }, { sources: "سند 2", knowledge: "مضمون 2" }] },
    };
    expect(validateDocument("lesson_plan", plan, { durationMin: 55 }).passed).toBe(true);
    const rem = validateDocument("remediation", plan, { durationMin: 55 });
    expect(rem.passed).toBe(false);
    expect(rem.issues.some((i) => i.includes("تقويم تحقق"))).toBe(true);
  });

  it("موزّع التحقق: expectedPoints يستبدل سقف المواصفة (تكويني 10ن داخل الحزمة)", () => {
    const content = {
      questions: [
        { type: "short", text: "اذكر نتيجتين من نتائج مؤتمر برلين.", answer: "جواب نموذجي أول", points: 2, bloom: "remember" },
        { type: "short", text: "وضّح المقصود بسياسة الاستيعاب.", answer: "جواب نموذجي ثانٍ", points: 3, bloom: "understand" },
        { type: "short", text: "قارن بين سياسة الإدماج وسياسة الإبادة.", answer: "جواب نموذجي ثالث", points: 2, bloom: "analyze" },
        { type: "short", text: "علّل تركز السكان في التل.", answer: "جواب نموذجي رابع", points: 3, bloom: "analyze" },
      ],
      totalPoints: 10,
    };
    /* بلا override: المواصفة تقول 20 → يرفض */
    expect(validateDocument("formative", content).passed).toBe(false);
    /* مع override (سقف الحزمة 10): يقبل — لا needsReview زائف */
    expect(validateDocument("formative", content, { expectedPoints: 10 }).passed).toBe(true);
  });

  it("نوع وثيقة مجهول: يرفض بوضوح لا يتجاهل", () => {
    const r = validateDocument("مجهول" as never, {});
    expect(r.passed).toBe(false);
    expect(r.issues[0]).toContain("غير معروف");
  });
});

/* ═══ قرار الأستاذ المرتقب 6ب — استثناء الإدماج الكلي من قاعدة «تعليمتان» ═══ */
describe("6ب — استثناء بطاقة الإدماج الكلي (تعليمة واحدة شاملة)", () => {
  it("6ب-1. مع الاستثناء: تعليمة واحدة شاملة لا تولد قضية «أقل من تعليمتين»", () => {
    const result = validateLessonPlanDoc(
      {
        phases: [{ durationMin: 60 }],
        dailyMemo: {
          entrySituation: "السياق: في دردشة عبر الانترنت لاحظت قلة معلومات أحد الأصدقاء عن الجزائر مما دفعك الفضول لتزويده بمعلومات",
          instructions: [{ sources: "مكتسبات المتعلم القبلية", knowledge: "فقرة نموذجية عن الدولة الجزائرية وسلطاتها" }],
        },
      },
      60,
      { singleInstructionExpected: true },
    );
    expect(result.issues.some((i) => i.includes("أقل من تعليمتين"))).toBe(false);
  });

  it("6ب-2. بلا استثناء: تعليمة واحدة ما تزال مرفوضة (الحارس قائم)", () => {
    const result = validateLessonPlanDoc(
      {
        phases: [{ durationMin: 60 }],
        dailyMemo: {
          entrySituation: "وضعية انطلاقية كاملة بموقف حياتي جزائري ينتهي بطلب مساعدة واضحة",
          instructions: [{ sources: "سند", knowledge: "مضمون" }],
        },
      },
      60,
    );
    expect(result.issues.some((i) => i.includes("أقل من تعليمتين"))).toBe(true);
  });
});

describe("مبدأ التقويم: السؤال لا يحمل إجابته", () => {
  it("سؤال يحوي «اسم: تعريف» داخل الاقتباس → ANSWER_IN_QUESTION مرة واحدة لا أكثر", () => {
    const result = validateAssessment(
      {
        questions: [
          { points: 10, type: "short", answer: "جواب", text: "سمِّ المقصود بـ«تعريف الآثار: مجموع مخلفات الإنسان القديم» من مكتسباتك." },
          { points: 10, type: "short", answer: "جواب", text: "اشرح «الآثار» بأسلوبك." },
        ],
      },
      DOCUMENT_SPECS.exam!,
    );
    const hits = result.issues.filter((i) => i.includes("ANSWER_IN_QUESTION"));
    expect(hits.length).toBe(1);
  });

  it("اقتباس بلا نقطتين لا يُنبّه — والعناوين ذات النقطتين أسماء صحيحة لا إجابات", () => {
    const result = validateAssessment(
      {
        questions: [
          { points: 10, type: "short", answer: "جواب", text: "سمِّ المقصود بـ«الآثار» من مكتسباتك." },
          { points: 10, type: "short", answer: "جواب", text: "اشرح «إدماج كلي: الصلح والوساطة وأجهزة القضاء» بأسلوبك." },
          { points: 10, type: "short", answer: "جواب", text: "علّل أهمية «المفاهيم: العدالة، الأمن، الاستقرار» في محيطك." },
        ],
      },
      DOCUMENT_SPECS.exam!,
    );
    expect(result.issues.filter((i) => i.includes("ANSWER_IN_QUESTION")).length).toBe(0);
  });
});

/* ═══════════════════════════════════════════════════════════════
 * ثغرة VE-10 في validateDocument — قياس 2026-11-28
 * التعليمة كانت تُفحص في الوضعية الإدماجية وحدها، فسؤال بسيط نصّه
 * معطًى بلا مطلب يمر بلا خصم ويصل 100. هذه الاختبارات تثبّت الفحص
 * الجديد وحدوده: لا يعاقب ورقة تضع الطلب في نص السؤال.
 * ═══════════════════════════════════════════════════════════════ */
describe("VE-10 — تعليمة مفقودة في أسئلة الجزء الأول", () => {
  const base = (qs: unknown[]) => ({
    kind: "exam",
    title: "التقويم التحصيلي الأول",
    totalPoints: 20,
    durationMin: 60,
    questions: qs,
  });

  const q = (over: Record<string, unknown>) => ({
    type: "short", part: 1, points: 5, bloom: "remember",
    text: "", instruction: "", answer: "جواب", subject: "التاريخ", ...over,
  });

  it("سؤال معطًى بلا تعليمة وبلا فعل ⇒ يُرصد", () => {
    const v = validateDocument("exam", base([
      q({ text: "المعطى: 5 جويلية 1830 و1 نوفمبر 1954.", points: 8 }),
      q({ text: "عرّف المصطلح.", bloom: "remember", points: 6 }),
      q({ text: "صنّف العبارات.", bloom: "understand", points: 6 }),
    ]) as never, { expectedPoints: 20 });
    /* ليست 100 رغم أن السؤالين الآخرين سليمان — الثغرة كانت تمنحها */
    expect(v.issues.some((x) => x.includes("بلا تعليمة"))).toBe(true);
    expect(v.score).toBeLessThan(100);
  });

  it("ورقة الأستاذ الميدانية (الطلب في نص السؤال) ⇒ لا تُعاقب", () => {
    const v = validateDocument("exam", base([
      q({ text: "عرّف المصطلحات التالية: التنوع الثقافي، التمييز العنصري.", points: 4 }),
      q({ text: "صنّف الكلمات التالية في الجدول حسب نوعها.", points: 6, bloom: "understand" }),
      q({ text: "حدّد قيمة كل من المعطيين الآتيين.", points: 5, bloom: "remember" }),
      q({ type: "integration", part: 2, points: 5, bloom: "synthesize",
          text: "الوضعية الإدماجية", context: "سياق الوضعية المطلوب هنا ليكون كافيًا للتحقق.",
          instruction: "اعتمادًا على السندين اكتب فقرة من 8 أسطر.",
          sources: [{ text: "نص السند الأول الكافي للتحقق." }] }),
    ]) as never, { expectedPoints: 20 });
    expect(v.issues.filter((x) => x.includes("بلا تعليمة"))).toEqual([]);
  });

  it("سؤال له تعليمة صريحة ⇒ لا يُرصد حتى لو كان نصّه معطًى", () => {
    const v = validateDocument("exam", base([
      q({ text: "المعطى: 5 جويلية 1830.", instruction: "حدّد الحدث المرتبط بهذا التاريخ.", points: 8 }),
      q({ text: "عرّف الاستعمار.", points: 6 }),
      q({ text: "صنّف العبارات.", points: 6 }),
    ]) as never, { expectedPoints: 20 });
    expect(v.issues.filter((x) => x.includes("بلا تعليمة"))).toEqual([]);
  });
});
