import { describe, expect, it } from "vitest";
import {
  DOCUMENT_SPECS,
  validateAssessment,
  validateLessonPlanDoc,
  specPromptSection,
} from "./pedagogical-spec";
import { buildTeacherContext, teacherContextPromptSection } from "./teacher-context";

/* ============================================================
 * PEDAGOGICAL QUALITY AUDIT — 20 سيناريو + قيود سلبية
 * ============================================================ */

/* ═══════════ بيانات رسمية من المشروع ═══════════ */

const REAL_SITUATIONS = {
  hist4: "الثورة التحريرية",
  hist4b: "الاحتلال الفرنسي ومقاومته",
  geo4: "المخاطر الكبرى في الجزائر وآثارها",
  civ4: "المؤسسات القضائية",
  hist1: "دراسة الآثار",
  geo1: "المعالم والإحداثيات الجغرافية",
  civ1: "تقبل الآخر",
  geo2: "الواقع الديمغرافي في الصين واليابان",
};

/* ═══════════ A. السيناريوهات العشرون ═══════════ */

describe("السيناريوهات العشرون — سياقات واقعية", () => {
  /* 1-3: مذكرات حسب المادة */
  it("1. مذكرة تاريخ (4AM): سياق + مواصفة + كفاءة", async () => {
    const ctx = await buildTeacherContext("t", {
      level: "السنة الرابعة متوسط", subject: "التاريخ",
      lessonTitle: REAL_SITUATIONS.hist4,
    });
    expect(ctx.isOfficialLesson).toBe(true);
    expect(ctx.segment).toBe("التاريخ الوطني");
    expect(ctx.competency.length).toBeGreaterThan(10);
    expect(ctx.memoAvailable).toBe(true);
    const spec = DOCUMENT_SPECS.lesson_plan!;
    const prompt = teacherContextPromptSection(ctx) + specPromptSection(spec, ctx);
    expect(prompt).toContain("التاريخ");
    expect(prompt).toContain("قيود إلزامية");
    expect(prompt).toContain("مذكرة");
  });

  it("2. مذكرة جغرافيا (4AM): سياق مختلف عن التاريخ", async () => {
    const ctx = await buildTeacherContext("t", {
      level: "السنة الرابعة متوسط", subject: "الجغرافيا",
      lessonTitle: REAL_SITUATIONS.geo4,
    });
    expect(ctx.subjectKey).toBe("geography");
    expect(ctx.segment).toBe("السكان والبيئة");
    expect(ctx.keyConcepts.length).toBeGreaterThan(0);
  });

  it("3. مذكرة مدنية (4AM)", async () => {
    const ctx = await buildTeacherContext("t", {
      level: "السنة الرابعة متوسط", subject: "التربية المدنية",
      lessonTitle: REAL_SITUATIONS.civ4,
    });
    expect(ctx.subjectKey).toBe("civics");
    expect(ctx.segment).toBe("الحياة الجماعية");
  });

  /* 4-7: أنواع النشاط والاستراتيجية */
  it("4. استراتيجية تعلم نشط: مواصفة مرتبطة بالوضعية", () => {
    const spec = DOCUMENT_SPECS.active_learning_strategy!;
    expect(spec.constraints.join(" ")).toContain("نوع الوضعية");
    expect(spec.constraints.join(" ")).toContain("دور الأستاذ");
    expect(spec.constraints.join(" ")).toContain("دور المتعلم");
  });

  it("5. نشاط تحليل وثيقة تاريخية: قيد مرتبط بالوثيقة", () => {
    const spec = DOCUMENT_SPECS.activity!;
    expect(spec.constraints.join(" ")).toContain("مرتبط بالدرس");
    expect(spec.requiredFields).toContain("items[].objective");
    expect(spec.requiredFields).toContain("items[].expectedOutput");
  });

  it("6. نشاط دراسة خريطة: يختلف عن تحليل وثيقة", () => {
    const spec = DOCUMENT_SPECS.activity!;
    expect(spec.subjectSpecific).toBe(true);
  });

  it("7. خريطة ذهنية: عقد قصيرة هرمية", () => {
    const spec = DOCUMENT_SPECS.mind_map!;
    expect(spec.constraints.join(" ")).toContain("≤ 6 كلمات");
    expect(spec.constraints.join(" ")).toContain("هرمية");
    expect(spec.validationRules.join(" ")).toContain("مركز واحد");
  });

  /* 8-11: التقويمات */
  it("8. فرض 1AM: لا وضعية إدماجية (قيد صريح)", () => {
    const spec = DOCUMENT_SPECS.exam!;
    expect(spec.constraints.join(" ")).toContain("1-3");
    expect(spec.constraints.join(" ")).toContain("لا وضعية إدماجية");
  });

  it("9. فرض 4AM: وضعية إدماجية واحدة (BEM)", () => {
    const spec = DOCUMENT_SPECS.exam!;
    expect(spec.constraints.join(" ")).toContain("4AM");
    expect(spec.constraints.join(" ")).toContain("BEM");
  });

  it("10. تقويم تحصيلي: بنية مختلفة عن الفرض", () => {
    const sem = DOCUMENT_SPECS.semester_exam!;
    const exam = DOCUMENT_SPECS.exam!;
    expect(sem.constraints).not.toEqual(exam.constraints);
    expect(sem.constraints.join(" ")).toContain("الجزء الثاني");
    expect(sem.constraints.join(" ")).toContain("السياق");
    expect(sem.constraints.join(" ")).toContain("السندات");
  });

  it("11. تقويم تكويني: أقصر وأبسط", () => {
    const spec = DOCUMENT_SPECS.formative!;
    expect(spec.constraints.join(" ")).toContain("لا وضعية إدماجية");
    expect(spec.pointsTotal).toBe(20);
  });

  /* 12-13: الوضعيات */
  it("12. وضعية تعليمية تعلمية: قيود البنية", () => {
    const spec = DOCUMENT_SPECS.learning_situation!;
    expect(spec.constraints.join(" ")).toContain("معنى");
    expect(spec.constraints.join(" ")).toContain("مرتبطة بالدرس");
    expect(spec.constraints.join(" ")).toContain("قابلة للإنجاز");
  });

  it("13. وضعية إدماجية: السياق + السندات + التعليمة", () => {
    const spec = DOCUMENT_SPECS.integration_situation!;
    expect(spec.constraints.join(" ")).toContain("السياق");
    expect(spec.constraints.join(" ")).toContain("السند");
    expect(spec.constraints.join(" ")).toContain("التعليمة");
    expect(spec.constraints.join(" ")).toContain("تركيب من وضعيات متعددة");
  });

  /* 14-16: التصحيح والتشخيص والمعالجة */
  it("14. تصحيح نموذجي: سلم + أخطاء شائعة", () => {
    const spec = DOCUMENT_SPECS.answer_key!;
    expect(spec.requiredFields).toContain("scoringRubric");
    expect(spec.requiredFields).toContain("commonErrors");
    expect(spec.validationRules.join(" ")).toContain("مجموع سلم");
  });

  it("15. تشخيص: مهارة ← خطأ ← علاج ← تحقق", () => {
    const spec = DOCUMENT_SPECS.diagnostic!;
    expect(spec.requiredFields).toContain("skill");
    expect(spec.requiredFields).toContain("errorPattern");
    expect(spec.requiredFields).toContain("remediation");
    expect(spec.requiredFields).toContain("reassessment");
  });

  it("16. معالجة: تغيير النشاط لا إعادة الشرح", () => {
    const spec = DOCUMENT_SPECS.remediation!;
    expect(spec.constraints.join(" ")).toContain("يغير");
    expect(spec.constraints.join(" ")).toContain("≠");
  });

  /* 17-18: تقويم تكويني ونشاط علاجي */
  it("17. تقويم تكويني ≠ فرض ≠ تحصيلي (حدود الأنواع)", () => {
    const f = DOCUMENT_SPECS.formative!;
    const e = DOCUMENT_SPECS.exam!;
    const s = DOCUMENT_SPECS.semester_exam!;
    expect(f.constraints).not.toEqual(e.constraints);
    expect(e.constraints).not.toEqual(s.constraints);
    expect(f.label).not.toBe(e.label);
    expect(e.label).not.toBe(s.label);
  });

  it("18. نشاط علاجي: مرتبط بالتشخيص", () => {
    const spec = DOCUMENT_SPECS.remediation!;
    expect(spec.requiredFields).toContain("targetSkill");
    expect(spec.requiredFields).toContain("verification");
  });

  /* 19-20: سند وسيناريو كامل */
  it("19. سند تعليمي: غرض تعلمي محدد", () => {
    const spec = DOCUMENT_SPECS.learning_situation!;
    expect(spec.constraints.join(" ")).toContain("وظيفة تعليمية");
  });

  it("20. سيناريو كامل: سياق → مذكرة → تقويم → تشخيص → معالجة", async () => {
    const ctx = await buildTeacherContext("t", {
      level: "السنة الرابعة متوسط", subject: "التاريخ",
      lessonTitle: REAL_SITUATIONS.hist4,
    });
    /* المذكرة */
    const planPrompt = teacherContextPromptSection(ctx) + specPromptSection(DOCUMENT_SPECS.lesson_plan!, ctx);
    expect(planPrompt).toContain(ctx.competency);
    expect(planPrompt).toContain(ctx.lessonTitle);
    /* التقويم */
    const examPrompt = specPromptSection(DOCUMENT_SPECS.exam!, ctx);
    expect(examPrompt).toContain("الفرض");
    /* التشخيص */
    const diagPrompt = specPromptSection(DOCUMENT_SPECS.diagnostic!, ctx);
    expect(diagPrompt).toContain("تشخيص");
    /* المعالجة */
    const remPrompt = specPromptSection(DOCUMENT_SPECS.remediation!, ctx);
    expect(remPrompt).toContain("معالجة");
  });
});

/* ═══════════ B. القيود السلبية ═══════════ */

describe("القيود السلبية — هل يرفض النظام الوثائق الفاسدة؟", () => {
  it("N1. فرض 1AM-3AM بوضعية إدماجية: يرفض", () => {
    const result = validateAssessment(
      { questions: [{ points: 20, type: "integration", answer: "ج" }] },
      DOCUMENT_SPECS.exam!,
    );
    expect(result.passed).toBe(false);
    expect(result.issues.length).toBeGreaterThan(0);
  });

  it("N2. مجموع نقاط ≠ 20: يرفض", () => {
    const result = validateAssessment(
      { questions: [{ points: 15, type: "short", answer: "ج" }, { points: 2, type: "short", answer: "ج" }] },
      DOCUMENT_SPECS.exam!,
    );
    expect(result.passed).toBe(false);
    expect(result.issues.some((i) => i.includes("17"))).toBe(true);
  });

  it("N3. سؤال بدون جواب: يرفض", () => {
    const result = validateAssessment(
      { questions: [
        { points: 10, type: "short", answer: "ج" },
        { points: 10, type: "short", answer: "" },
      ] },
      DOCUMENT_SPECS.exam!,
    );
    expect(result.issues.some((i) => i.includes("بلا جواب"))).toBe(true);
  });

  it("N4. زمن المراحل > مدة الحصة: يرفض", () => {
    const result = validateLessonPlanDoc(
      { phases: [{ durationMin: 30 }, { durationMin: 40 }] },
      55,
    );
    expect(result.passed).toBe(false);
    expect(result.issues.some((i) => i.includes("70"))).toBe(true);
  });

  it("N5. وضعية انطلاق قصيرة بلا وظيفة: يرفض", () => {
    const result = validateLessonPlanDoc(
      {
        phases: [{ durationMin: 55 }],
        dailyMemo: { entrySituation: "قصيرة", instructions: [{ sources: "س", knowledge: "م" }] },
      },
      55,
    );
    expect(result.passed).toBe(false);
    expect(result.issues.some((i) => i.includes("قصيرة"))).toBe(true);
  });

  it("N6. أقل من تعليمتين: يرفض", () => {
    const result = validateLessonPlanDoc(
      {
        phases: [{ durationMin: 55 }],
        dailyMemo: { entrySituation: "وضعية انطلاقية كاملة بموقف حياتي جزائري ينتهي بطلب مساعدة", instructions: [] },
      },
      55,
    );
    expect(result.issues.some((i) => i.includes("تعليمتين"))).toBe(true);
  });

  it("N7. تعليمة بلا نص أو سند أو مضمون: يرفض", () => {
    const result = validateLessonPlanDoc(
      {
        phases: [{ durationMin: 55 }],
        dailyMemo: {
          entrySituation: "وضعية انطلاقية كاملة بموقف حياتي جزائري ينتهي بطلب مساعدة من المتعلم",
          instructions: [
            { sources: "", knowledge: "م" },
            { sources: "", knowledge: "م" },
            { sources: "الكتاب ص 10", knowledge: "م" },
          ],
        },
      },
      55,
    );
    expect(result.issues.some((i) => i.includes("تفتقر إلى نص واضح أو سند"))).toBe(true);
  });

  it("N8. تقويم تحصيلي بلا وضعية إدماجية: يرفض", () => {
    const result = validateAssessment(
      { questions: [
        { points: 5, type: "short", answer: "ج" },
        { points: 5, type: "short", answer: "ج" },
        { points: 5, type: "short", answer: "ج" },
        { points: 5, type: "short", answer: "ج" },
      ] },
      DOCUMENT_SPECS.semester_exam!,
    );
    expect(result.issues.some((i) => i.includes("إدماجية"))).toBe(true);
  });

  it("N9. درس غير موجود: matchingStatus = unmatched", async () => {
    const ctx = await buildTeacherContext("t", {
      level: "السنة الرابعة متوسط", subject: "التاريخ",
      lessonTitle: "درس مختلق تمامًا",
    });
    expect(ctx.isOfficialLesson).toBe(false);
    expect(ctx.provenance?.matchingStatus).toBe("unmatched");
    const prompt = teacherContextPromptSection(ctx);
    expect(prompt).toContain("غير موجود");
    expect(prompt).toContain("مراجعة");
  });

  it("N10. مستوى مختلف: يرفض الوضعية من مستوى آخر", async () => {
    /* درس "دراسة الآثار" هو 1AM — جرّبه في 4AM */
    const ctx = await buildTeacherContext("t", {
      level: "السنة الرابعة متوسط", subject: "التاريخ",
      lessonTitle: REAL_SITUATIONS.hist1,
    });
    /* يجب ألا يكون confirmed في 4AM */
    expect(ctx.isOfficialLesson).toBe(false);
  });

  it("N11. صفر نقاط: يرفض", () => {
    const result = validateAssessment(
      { questions: [{ points: 0, type: "short", answer: "ج" }] },
      DOCUMENT_SPECS.exam!,
    );
    expect(result.passed).toBe(false);
  });

  it("N12. نقطة عشرية: يقبل (مجموع صحيح)", () => {
    const result = validateAssessment(
      { questions: [
        { points: 2.5, type: "short", answer: "جواب نموذجي", bloom: "remember" },
        { points: 2.5, type: "short", answer: "جواب نموذجي", bloom: "understand" },
        { points: 2.5, type: "short", answer: "جواب نموذجي", bloom: "apply" },
        { points: 2.5, type: "short", answer: "جواب نموذجي", bloom: "analyze" },
        { points: 5, type: "short", answer: "جواب نموذجي", bloom: "evaluate" },
        { points: 5, type: "short", answer: "جواب نموذجي", bloom: "create" },
      ] },
      DOCUMENT_SPECS.exam!,
    );
    expect(result.score).toBe(100);
  });

  it("N13. زمن 59 ≠ 60: يرفض لأن مجموع المراحل يجب أن يطابق زمن الحصة", () => {
    const result = validateLessonPlanDoc(
      {
        phases: [{ durationMin: 59 }],
        dailyMemo: {
          entrySituation: "وضعية انطلاقية كاملة بموقف حياتي جزائري ينتهي بطلب مساعدة من المتعلم",
          instructions: [
            { text: "التعليمة الأولى", sources: "الكتاب ص 10", knowledge: "مضمون أول" },
            { text: "التعليمة الثانية", sources: "الكتاب ص 12", knowledge: "مضمون ثانٍ" },
          ],
        },
      },
      60,
    );
    expect(result.issues.some((i) => i.includes("59"))).toBe(true);
    expect(result.passed).toBe(false);
  });

  it("N14. زمن 65 ≠ 60: يرفض (خارج التسامح)", () => {
    const result = validateLessonPlanDoc(
      { phases: [{ durationMin: 65 }] },
      60,
    );
    expect(result.passed).toBe(false);
  });
});

/* ═══════════ C. حدود أنواع الوثائق ═══════════ */

describe("حدود أنواع الوثائق — كل نوع مختلف فعليًا", () => {
  const types = [
    "lesson_plan", "exam", "semester_exam", "formative",
    "activity", "active_learning_strategy", "mind_map",
    "learning_situation", "integration_situation",
    "diagnostic", "remediation", "answer_key",
    "rubric", "correction", "challenge",
  ] as const;

  it("كل نوع له قيود مختلفة", () => {
    const constraintSets = types.map((t) => DOCUMENT_SPECS[t]!.constraints.join("|"));
    const unique = new Set(constraintSets);
    expect(unique.size).toBe(types.length);
  });

  it("كل نوع له حقول مطلوبة مختلفة", () => {
    const fieldSets = types.map((t) => DOCUMENT_SPECS[t]!.requiredFields.join("|"));
    const unique = new Set(fieldSets);
    expect(unique.size).toBeGreaterThanOrEqual(types.length - 3); /* بعض التداخل في الحقول الأساسية */
  });

  it("كل نوع له قواعد تحقق مختلفة", () => {
    const ruleSets = types.map((t) => DOCUMENT_SPECS[t]!.validationRules.join("|"));
    const unique = new Set(ruleSets);
    expect(unique.size).toBeGreaterThanOrEqual(types.length - 2); /* بعض التداخل مسموح */
  });
});

/* ═══════════ D. Source of Truth ═══════════ */

describe("Source of Truth Audit", () => {
  it("A: درس مطابق تمامًا → confirmed", async () => {
    const ctx = await buildTeacherContext("t", {
      level: "السنة الرابعة متوسط", subject: "التاريخ",
      lessonTitle: "الثورة التحريرية",
    });
    expect(ctx.provenance?.matchingStatus).toBe("confirmed");
    expect(ctx.provenance?.confidence).toBeGreaterThan(0.8);
  });

  it("B: درس غير موجود → unmatched (لا يتحول إلى confirmed)", async () => {
    const ctx = await buildTeacherContext("t", {
      level: "السنة الرابعة متوسط", subject: "التاريخ",
      lessonTitle: "درس غير موجود في البرنامج",
    });
    expect(ctx.provenance?.matchingStatus).toBe("unmatched");
    expect(ctx.provenance?.confidence).toBeLessThan(0.5);
    /* النظام لا يسمح بتحويل unmatched إلى confirmed */
    const prompt = teacherContextPromptSection(ctx);
    expect(prompt).toContain("مراجعة");
  });

  it("C: درس قريب (عنوان جزئي) → unmatched (المطابقة التامة حصرًا)", async () => {
    const ctx = await buildTeacherContext("t", {
      level: "السنة الرابعة متوسط", subject: "التاريخ",
      lessonTitle: "الثورة", /* عنوان جزئي من «الثورة التحريرية» */
    });
    /* سياسة 3e7ee51: لا تشابه لغوي — الجزئي لا يُنسب لوضعية رسمية */
    expect(ctx.isOfficialLesson).toBe(false);
    expect(ctx.provenance?.matchingStatus).toBe("unmatched");
  });

  it("D: مادة مختلفة → لا يجد المذكرة", async () => {
    const ctx = await buildTeacherContext("t", {
      level: "السنة الرابعة متوسط", subject: "الجغرافيا",
      lessonTitle: "الثورة التحريرية", /* درس تاريخ في مادة جغرافيا */
    });
    expect(ctx.memoAvailable).toBe(false);
  });
});
