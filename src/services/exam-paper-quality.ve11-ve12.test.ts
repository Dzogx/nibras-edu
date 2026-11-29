import { describe, expect, it } from "vitest";
import { auditPaperQuality, type Paper } from "./exam-paper-quality";

/* ============================================================
 * VE-11 — المادة الغائبة تمامًا
 * VE-12 — مجموع النقاط المعلن
 * العلامة الحمراء: requiresHumanReview
 *
 * الحالة المرجعية: طلب «التاريخ والجغرافيا» (فصلان) أنتج ورقةً تاريخية
 * محضة (7 أسئلة، 20 نقطة). VE-06أ لم يرصد شيئًا لأن الجغرافيا غائبة
 * تمامًا فلا كتلة لها تُقارن. هذا الملف يثبت أن الغياب صار مرئيًا.
 * ============================================================ */

const HISTORY_Q = {
  type: "short" as const,
  part: 1,
  points: 4,
  bloom: "remember" as const,
  text: "عرّف المصطلحات الآتية.",
  instruction: "عرّف المصطلحات الآتية.",
  subject: "التاريخ",
};

const INTEG_Q = {
  type: "integration" as const,
  part: 2,
  points: 8,
  bloom: "analyze" as const,
  text: "حلّل الوثيقة.",
  instruction: "حلّل الوثيقة الآتية اعتمادًا على السندين.",
  subject: "التاريخ",
};

function paper(qs: unknown[], totalPoints = 20): Paper {
  return { kind: "exam", title: "التقويم التحصيلي", totalPoints, questions: qs } as unknown as Paper;
}

describe("VE-11 — المادة المطلوبة الغائبة", () => {
  it("ورقة تاريخ فقط مع طلب «التاريخ والجغرافيا» ⇒ عيب جوهري", () => {
    const r = auditPaperQuality(paper([HISTORY_Q, INTEG_Q]), {
      level: "4AM",
      subject: "التاريخ والجغرافيا",
      semesters: [1, 2],
      mode: "with-context",
    });
    const f = r.findings.filter((x) => x.ruleId === "VE-11");
    expect(f).toHaveLength(1);
    expect(f[0]!.message).toContain("الجغرافيا");
    expect(f[0]!.severity).toBe("high");
    expect(r.requiresHumanReview).toBe(true);
    expect(r.blockingFindings).toContain("VE-11");
  });

  it("ورقة تحوي المادتين ⇒ لا عيب VE-11", () => {
    const geo = { ...HISTORY_Q, subject: "الجغرافيا" };
    const r = auditPaperQuality(paper([HISTORY_Q, geo, INTEG_Q]), {
      level: "4AM",
      subject: "التاريخ والجغرافيا",
      semesters: [1],
      mode: "with-context",
    });
    expect(r.findings.filter((x) => x.ruleId === "VE-11")).toHaveLength(0);
  });

  it("التربية المدنية ورقة مستقلة — لا تعدد مطلوب", () => {
    const r = auditPaperQuality(paper([{ ...HISTORY_Q, subject: "التربية المدنية" }, INTEG_Q]), {
      level: "1AM",
      subject: "التربية المدنية",
      semesters: [1],
      mode: "with-context",
    });
    expect(r.findings.filter((x) => x.ruleId === "VE-11")).toHaveLength(0);
  });
});

describe("VE-12 — مجموع النقاط المعلن", () => {
  it("المعلن 20 والموزَّع 12 ⇒ عيب جوهري", () => {
    const r = auditPaperQuality(paper([HISTORY_Q, INTEG_Q], 20), {
      level: "4AM",
      subject: "التاريخ",
      semesters: [1],
      mode: "with-context",
    });
    const f = r.findings.filter((x) => x.ruleId === "VE-12");
    expect(f).toHaveLength(1);
    expect(f[0]!.message).toContain("12");
    expect(f[0]!.message).toContain("20");
    expect(r.requiresHumanReview).toBe(true);
  });

  it("المطابق لا يُرصد", () => {
    const r = auditPaperQuality(paper([HISTORY_Q, INTEG_Q], 12), {
      level: "4AM",
      subject: "التاريخ",
      semesters: [1],
      mode: "with-context",
    });
    expect(r.findings.filter((x) => x.ruleId === "VE-12")).toHaveLength(0);
  });
});

describe("علامة المراجعة — score=100 ليس دليل جودة", () => {
  it("ورقة سليمة تمامًا لا توجب مراجعة", () => {
    /* المدنية ورقة مستقلة: لا تعدد مواد ⇒ لا VE-11.
       والسند مرفق لأن «حلّل الوثيقة» بلا سند عيب VE-02 حقيقي. */
    const integWithSource = {
      ...INTEG_Q,
      subject: "التربية المدنية",
      sources: [{ label: "السند 1", text: "وثيقة نصية عن المسؤولية المدنية." }],
    };
    const r = auditPaperQuality(paper([{ ...HISTORY_Q, subject: "التربية المدنية", points: 12 }, integWithSource], 20), {
      level: "1AM",
      subject: "التربية المدنية",
      semesters: [1],
      mode: "with-context",
    });
    // قد تبقى ملاحظات تحسين (low) لكن لا عيب جوهري
    expect(r.blockingFindings).toEqual([]);
    expect(r.requiresHumanReview).toBe(false);
  });

  it("عيب جوهري واحد يكفي لإيجاب المراجعة", () => {
    const r = auditPaperQuality(paper([HISTORY_Q, INTEG_Q, INTEG_Q], 20), {
      level: "4AM",
      subject: "التاريخ",
      semesters: [1],
      mode: "with-context",
    });
    expect(r.requiresHumanReview).toBe(true);
  });
});
