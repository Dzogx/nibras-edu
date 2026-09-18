import { describe, expect, it } from "vitest";
import {
  DOCUMENT_SPECS,
  validateAssessment,
  validateLessonPlanDoc,
  specPromptSection,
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
