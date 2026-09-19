import { describe, expect, it } from "vitest";

/* ============================================================
 * اختبارات خدمة التشخيص الموحدة — P4.2
 * دالة حتمية (صفر شبكة، صفر ذكاء اصطناعي) تُبنى منها:
 * لوحة النتائج في مساحة العمل + لوحة القسم في صفحة التصحيح.
 * ============================================================ */

import {
  buildClassDiagnosis,
  toCorrectionRecords,
  CORRECTION_CRITERIA,
  SUPPORT_THRESHOLD,
  type ClassDiagnosis,
} from "@/services/class-diagnosis";
import type { CorrectionRecord } from "@/prompts/correction";

/* ═══ بناة بيانات الاختبار ═══ */

function correction(overrides: Partial<CorrectionRecord> = {}): CorrectionRecord {
  return {
    id: overrides.id ?? `c-${Math.random().toString(36).slice(2, 8)}`,
    assessmentId: overrides.assessmentId ?? "a-1",
    assessmentTitle: overrides.assessmentTitle ?? "الفرض الكتابي 1",
    studentName: overrides.studentName ?? "أحمد",
    maxPoints: overrides.maxPoints ?? 20,
    result: overrides.result ?? {
      relevanceScore: 4,
      toolsScore: 3,
      coherenceScore: 3,
      masteryScore: 2,
      relevanceNote: "",
      toolsNote: "",
      coherenceNote: "",
      masteryNote: "",
      totalScore: 12,
      feedback: "محاولة جيدة",
      strengths: [],
      improvements: [],
      teacherPrivateNote: "",
    },
    createdAt: overrides.createdAt ?? "2026-09-10T10:00:00.000Z",
  };
}

const weakResult = {
  relevanceScore: 1,
  toolsScore: 1,
  coherenceScore: 1,
  masteryScore: 1,
  relevanceNote: "",
  toolsNote: "",
  coherenceNote: "",
  masteryNote: "",
  totalScore: 4,
  feedback: "",
  strengths: [] as string[],
  improvements: [] as string[],
  teacherPrivateNote: "",
};

describe("class-diagnosis — toCorrectionRecords (تنظيف المدخلات)", () => {
  it("يعيد [] لغير المصفوفات", () => {
    expect(toCorrectionRecords(null)).toEqual([]);
    expect(toCorrectionRecords(undefined)).toEqual([]);
    expect(toCorrectionRecords({})).toEqual([]);
    expect(toCorrectionRecords("نص")).toEqual([]);
  });

  it("يستبعد السجلات التالفة (بلا معرف/اسم/نتيجة)", () => {
    const valid = correction();
    const out = toCorrectionRecords([
      valid,
      null,
      { id: "x" }, // بلا اسم ولا نتيجة
      { id: "y", studentName: "ب", result: { totalScore: "ليس رقمًا" } },
      { id: "z", studentName: "ج", result: null },
    ]);
    expect(out).toHaveLength(1);
    expect(out[0]!.id).toBe(valid.id);
  });

  it("يقبل النتيجة 0 كسجل صالح (تلميذ حصل على صفر)", () => {
    const zero = correction({ result: { ...weakResult, totalScore: 0 } });
    expect(toCorrectionRecords([zero])).toHaveLength(1);
  });
});

describe("class-diagnosis — buildClassDiagnosis (الأساسيات)", () => {
  it("يعيد null بدون تصحيحات", () => {
    expect(buildClassDiagnosis([])).toBeNull();
    expect(buildClassDiagnosis(null)).toBeNull();
    expect(buildClassDiagnosis([null, { id: "x" }])).toBeNull();
  });

  it("يحسب العدد والمتوسطات بدقة (تقريب عُشر واحدة)", () => {
    const d = buildClassDiagnosis([
      correction({ result: { ...weakResult, totalScore: 10 } as never }),
      correction({ result: { ...weakResult, totalScore: 15 } as never }),
      correction({ result: { ...weakResult, totalScore: 20 } as never }),
    ])!;
    expect(d.count).toBe(3);
    expect(d.totalAvg).toBe(15);
    expect(d.maxAvg).toBe(20);
  });

  it("يحسب متوسطات المعايير الأربعة وسقوفها", () => {
    const d = buildClassDiagnosis([correction()])!;
    expect(d.criteriaAvgs).toHaveLength(4);
    expect(d.criteriaAvgs.map((c) => c.key)).toEqual(CORRECTION_CRITERIA.map((c) => c.key));
    /* سقف كل معيار = السقف الكلي ÷ 4 */
    expect(d.criteriaAvgs[0]!.max).toBe(5);
    /* أول تصحيح: وجاهة 4 من 5 */
    expect(d.criteriaAvgs[0]!.avg).toBe(4);
  });

  it("يحدد أضعف معيار بنسبة المتوسط إلى السقف", () => {
    const d = buildClassDiagnosis([
      correction({
        result: {
          relevanceScore: 5,
          toolsScore: 5,
          coherenceScore: 5,
          masteryScore: 1,
          relevanceNote: "",
          toolsNote: "",
          coherenceNote: "",
          masteryNote: "",
          totalScore: 16,
          feedback: "",
          strengths: [],
          improvements: [],
          teacherPrivateNote: "",
        },
      }),
    ])!;
    expect(d.weakest?.key).toBe("masteryScore");
    expect(d.weakest?.label).toContain("الإتقان");
  });
});

describe("class-diagnosis — آخر تصحيح لكل تلميذ هو المعتمد", () => {
  it("يعتمد آخر تصحيح (زمنيًا) لكل تلميذ في كل تقويم", () => {
    const d = buildClassDiagnosis([
      correction({ studentName: "أمين", createdAt: "2026-09-01T08:00:00.000Z", result: { ...weakResult, totalScore: 6 } as never }),
      correction({ studentName: "أمين", createdAt: "2026-09-05T08:00:00.000Z", result: { ...weakResult, totalScore: 14 } as never }),
    ])!;
    const amin = d.byStudent.find((s) => s.name === "أمين")!;
    expect(amin.totalScore).toBe(14);
    expect(amin.correctionsCount).toBe(2);
    expect(amin.ratio).toBe(0.7);
  });

  it("يفصل نتائج التلميذ الواحد حسب التقويم (آخر تصحيح لكل تقويم)", () => {
    const d = buildClassDiagnosis([
      correction({ studentName: "سارة", assessmentId: "a-1", assessmentTitle: "تكويني", createdAt: "2026-09-01T08:00:00.000Z", result: { ...weakResult, totalScore: 8 } as never }),
      correction({ studentName: "سارة", assessmentId: "a-1", assessmentTitle: "تكويني", createdAt: "2026-09-02T08:00:00.000Z", result: { ...weakResult, totalScore: 10 } as never }),
      correction({ studentName: "سارة", assessmentId: "a-2", assessmentTitle: "الفرض", createdAt: "2026-09-03T08:00:00.000Z", result: { ...weakResult, totalScore: 16 } as never }),
    ])!;
    const sara = d.byStudent.find((s) => s.name === "سارة")!;
    expect(sara.byAssessment).toHaveLength(2);
    const formative = sara.byAssessment.find((a) => a.assessmentId === "a-1")!;
    expect(formative.totalScore).toBe(10); // الأحدث داخل التقويم نفسه
    expect(sara.totalScore).toBe(16); // آخر تصحيح إجمالًا (الفرض)
  });

  it("weakStudents فريدة وتُحدد من آخر تصحيح معتمد فقط", () => {
    const d = buildClassDiagnosis([
      /* أمين: ضعيف ثم تحسن — لا يبقى في قائمة الدعم */
      correction({ studentName: "أمين", createdAt: "2026-09-01T08:00:00.000Z", result: { ...weakResult, totalScore: 4 } as never }),
      correction({ studentName: "أمين", createdAt: "2026-09-05T08:00:00.000Z", result: { ...weakResult, totalScore: 15 } as never }),
      /* سمير: لم يتحسن — يبقى */
      correction({ studentName: "سمير", createdAt: "2026-09-01T08:00:00.000Z", result: { ...weakResult, totalScore: 4 } as never }),
      correction({ studentName: "سمير", createdAt: "2026-09-06T08:00:00.000Z", result: { ...weakResult, totalScore: 5 } as never }),
    ])!;
    expect(d.weakStudents).toEqual(["سمير"]);
    expect(d.byStudent[0]!.name).toBe("سمير"); // الأكثر حاجة أولًا
  });

  it("حد الدعم = أقل من نصف العلامة (10/20 خارج، 9.75/20 داخل)", () => {
    expect(SUPPORT_THRESHOLD).toBe(0.5);
    const d = buildClassDiagnosis([
      correction({ studentName: "على الحد", result: { ...weakResult, totalScore: 10 } as never }),
      correction({ studentName: "تحت الحد", result: { ...weakResult, totalScore: 9.75 } as never }),
    ])!;
    expect(d.weakStudents).toEqual(["تحت الحد"]);
  });
});

describe("class-diagnosis — التجميع حسب التقويم", () => {
  it("يجمع الأوراق والمتوسطات وعدد المتعثرين لكل تقويم", () => {
    const d = buildClassDiagnosis([
      correction({ studentName: "أ", assessmentId: "a-1", result: { ...weakResult, totalScore: 16 } as never }),
      correction({ studentName: "ب", assessmentId: "a-1", result: { ...weakResult, totalScore: 8 } as never }),
      correction({ studentName: "أ", assessmentId: "a-2", assessmentTitle: "الفرض", result: { ...weakResult, totalScore: 12 } as never }),
    ])!;
    expect(d.byAssessment).toHaveLength(2);
    const a1 = d.byAssessment.find((x) => x.assessmentId === "a-1")!;
    expect(a1.count).toBe(2);
    expect(a1.avg).toBe(12);
    expect(a1.weakCount).toBe(1);
    const a2 = d.byAssessment.find((x) => x.assessmentId === "a-2")!;
    expect(a2.assessmentTitle).toBe("الفرض");
  });

  it("يتعامل مع سقوف مختلفة بين التقويمات (10 و 20)", () => {
    const d = buildClassDiagnosis([
      correction({ studentName: "أ", assessmentId: "a-10", maxPoints: 10, result: { ...weakResult, totalScore: 8 } as never }),
      correction({ studentName: "ب", assessmentId: "a-20", maxPoints: 20, result: { ...weakResult, totalScore: 8 } as never }),
    ])!;
    /* ب (8/20) يحتاج دعمًا، أ (8/10) لا */
    expect(d.weakStudents).toEqual(["ب"]);
    const s10 = d.byStudent.find((s) => s.name === "أ")!;
    expect(s10.ratio).toBe(0.8);
  });
});

describe("class-diagnosis — عقد الواجهة (ما تحتاجه مساحة العمل)", () => {
  it("كل تلميذ يحمل معاييره الأربعة وملاحظته وعدد أوراقه", () => {
    const d: ClassDiagnosis | null = buildClassDiagnosis([correction({ studentName: "ليلى" })]);
    expect(d).not.toBeNull();
    const s = d!.byStudent[0]!;
    expect(s.criteria).toHaveLength(4);
    expect(s.criteria[0]!.score).toBe(4);
    expect(s.criteria[0]!.max).toBe(5);
    expect(s.feedback).toBe("محاولة جيدة");
    expect(s.lastAssessmentTitle).toBe("الفرض الكتابي 1");
    expect(s.needsSupport).toBe(false);
  });

  it("حتمية: نفس المدخلات ← نفس المخرجات", () => {
    const input = [
      correction({ studentName: "أ" }),
      correction({ studentName: "ب", assessmentId: "a-2" }),
    ];
    expect(buildClassDiagnosis(input)).toEqual(buildClassDiagnosis(input));
  });
});
