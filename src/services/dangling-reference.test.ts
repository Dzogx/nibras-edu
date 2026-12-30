import { describe, expect, it } from "vitest";
import { goldenExam } from "./p0-golden-exam.fixture";
import { findDanglingReferences } from "./dangling-reference";
import { freshExamIssues } from "./exam-revalidation";
import { validateDocument } from "./pedagogical-spec";

/* ============================================================
 * P1-1 (تدقيق 28 نوفمبر 2026، المجسّ B1): تعليمة تحيل إلى «الوثيقة المرفقة»
 * أو «السند الثالث» أو «الخريطة المرفقة» دون مورد مقابل في الورقة كانت تمرّ
 * «validated/100». القاعدة حتمية: إحالة بلا مورد → قضية تستلزم مراجعة الأستاذ.
 * ============================================================ */

const src = (n: number) => ({ label: `السند ${n}`, text: "نص وثائقي كافٍ الطول لاعتباره سندًا حقيقيًا في الاختبار.", origin: "كتاب التاريخ ص 10" });

describe("findDanglingReferences", () => {
  it("B1: «الوثيقة المرفقة أدناه» بلا أي مورد → قضية", () => {
    const issues = findDanglingReferences([
      { text: "مؤتمر الصومام (1956)", instruction: "اعتمادًا على الوثيقة المرفقة أدناه، اشرح دور مؤتمر الصومام." },
    ]);
    expect(issues).toHaveLength(1);
    expect(issues[0]).toContain("الوضعية 1");
    expect(issues[0]).toContain("[DANGLING_REFERENCE]");
  });

  it("الإحالة الترتيبية: «السند الثالث» وفي الوضعية سندان فقط → قضية", () => {
    const issues = findDanglingReferences([
      { instruction: "قارن بين السند الأول والسند الثالث.", sources: [src(1), src(2)] },
    ]);
    expect(issues).toHaveLength(1);
    expect(issues[0]).toContain("الثالث");
  });

  it("المثنّى: «السندين» مع سند واحد → قضية؛ مع سندين → سليم", () => {
    const one = findDanglingReferences([{ instruction: "اعتمادًا على السندين، حلّل.", sources: [src(1)] }]);
    expect(one).toHaveLength(1);
    expect(findDanglingReferences([{ instruction: "اعتمادًا على السندين، حلّل.", sources: [src(1), src(2)] }])).toEqual([]);
  });

  it("«الخريطة المرفقة» بلا مورد → قضية؛ ومع سند أو سياق → سليم", () => {
    expect(findDanglingReferences([{ instruction: "استعن بالخريطة المرفقة لتحديد الأقاليم." }])).toHaveLength(1);
    expect(findDanglingReferences([{ instruction: "استعن بالخريطة المرفقة لتحديد الأقاليم.", sources: [src(1)] }])).toEqual([]);
    expect(findDanglingReferences([{ instruction: "استعن بالخريطة المرفقة.", context: "سياق واقعي طويل بما يكفي لاعتباره موردًا مقابلًا للإحالة." }])).toEqual([]);
  });

  it("لا إنذار زائف: صياغة لا تحيل إلى مورد مرفق", () => {
    expect(
      findDanglingReferences([
        { instruction: "وظّف مفهوم «الفكرة العامة» في صياغة الفكرة العامة لوثيقة تاريخية درستها." },
        { instruction: "عدّد أنواع الوثائق التاريخية." },
        { instruction: "اشرح دور مؤتمر الصومام في تنظيم الثورة التحريرية." },
        {},
      ]),
    ).toEqual([]);
  });

  it("لا إنذار زائف: نصّ مُدرَج داخل السؤال نفسه بين علامتي اقتباس", () => {
    expect(
      findDanglingReferences([
        { instruction: "اقرأ النص الآتي: «قال المؤرخ إن الثورة التحريرية انطلقت من الأوراس ثم عمّت التراب الوطني» ثم أجب." },
      ]),
    ).toEqual([]);
  });

  it("يتحمّل بنى مشوّهة دون رمي", () => {
    expect(() => findDanglingReferences([null, 5, { instruction: 3 }, { sources: "x" }] as never)).not.toThrow();
  });
});

describe("التكامل مع التحقق (semester_exam)", () => {
  const extra = { level: "السنة الرابعة متوسط", subject: "التاريخ والجغرافيا", expectedPoints: 20 };

  it("ورقة ذهبية سليمة بلا قضية إحالة", () => {
    const issues = validateDocument("semester_exam", goldenExam(), extra).issues;
    expect(issues.filter((i) => i.includes("DANGLING_REFERENCE"))).toEqual([]);
  });

  it("B1: وضعية بسيطة تحيل إلى وثيقة مرفقة بلا مورد → القضية تظهر في التحقق وتخفض الدرجة", () => {
    const exam = goldenExam() as { questions: { instruction?: string }[] };
    exam.questions[1]!.instruction = "اعتمادًا على الوثيقة المرفقة أدناه، اشرح دور مؤتمر الصومام.";
    const clean = validateDocument("semester_exam", goldenExam(), extra);
    const dirty = validateDocument("semester_exam", exam, extra);
    expect(dirty.issues.some((i) => i.includes("DANGLING_REFERENCE"))).toBe(true);
    expect(dirty.score).toBeLessThan(clean.score);
  });

  it("إعادة التحقق عند الاعتماد/التعديل تلتقطها أيضًا (المسار نفسه)", () => {
    const exam = {
      ...(goldenExam() as Record<string, unknown>),
      kind: "exam",
      examMeta: { level: "السنة الرابعة متوسط", subject: "التاريخ والجغرافيا" },
      provenance: { generator: "semester_exam" },
    } as unknown as { questions: { instruction?: string }[] };
    exam.questions[1]!.instruction = "اعتمادًا على الوثيقة المرفقة أدناه، اشرح دور مؤتمر الصومام.";
    expect(freshExamIssues(exam).issues.some((i) => i.includes("DANGLING_REFERENCE"))).toBe(true);
  });
});
