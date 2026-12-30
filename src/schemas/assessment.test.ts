import { describe, expect, it } from "vitest";
import { assessmentContentSchema, assessmentPaperSettingsSchema } from "./assessment";

describe("مخطط ورقة الاختبار — فصل الشكل عن المحتوى", () => {
  it("يحفظ إعدادات الورقة والبيانات التربوية غير المرئية عند التحرير", () => {
    const parsed = assessmentContentSchema.parse({
      kind: "exam", title: "اختبار", instructions: "أجب", durationMin: 60, totalPoints: 20,
      questions: [{
        type: "integration", text: "أجب", points: 8, answer: "حل نموذجي", subject: "التربية المدنية", part: 2,
        context: "سياق", sources: [{ label: "السند 1", text: "نص موثق", origin: "مرجع" }], instruction: "حلل",
        answerLines: 10, pageBreakBefore: true, answerTable: { headers: ["المعيار", "الإجابة"], rows: [["الحق", ""]] },
      }],
      examMeta: { level: "السنة الرابعة متوسط", subject: "التربية المدنية", unit: "الحياة الجماعية" },
      paperSettings: { institution: "متوسطة الشهيد العربي بن مهدي", marginsMm: 14, pageNumbers: true },
      sourceNote: "وضعيات رسمية", linkedLessons: ["lesson-1"], blueprint: { totalPoints: 20 },
      provenance: { matchingStatus: "confirmed" }, paperSource: "detector", needsReview: true, validationIssues: ["سند يحتاج مراجعة"],
      meta_info: {},
    });
    expect(parsed.examMeta?.unit).toBe("الحياة الجماعية");
    expect(parsed.paperSettings?.marginsMm).toBe(14);
    expect(parsed.questions[0]?.answerLines).toBe(10);
    expect(parsed.questions[0]?.pageBreakBefore).toBe(true);
    expect(parsed.questions[0]?.answerTable?.headers).toEqual(["المعيار", "الإجابة"]);
    expect(parsed.sourceNote).toBe("وضعيات رسمية");
    expect(parsed.linkedLessons).toEqual(["lesson-1"]);
    expect(parsed.paperSource).toBe("detector");
    expect(parsed.needsReview).toBe(true);
    expect(parsed.validationIssues).toContain("سند يحتاج مراجعة");
  });

  it("المذكرة القديمة تبقى قابلة للتحليل دون إعدادات ورقة", () => {
    const parsed = assessmentContentSchema.parse({ kind: "exam", questions: [{ type: "short", text: "س", points: 2 }], meta_info: {} });
    expect(parsed.paperSettings).toBeUndefined();
    expect(parsed.questions[0]?.text).toBe("س");
  });

  it("W2: paperSource=demo قيمة مشروعة تُحفظ عند التحليل (ورقة تجريبية مختومة خادميًا)", () => {
    const parsed = assessmentContentSchema.parse({
      kind: "exam", questions: [{ type: "short", text: "س", points: 2 }],
      paperSource: "demo",
      meta_info: { provider: "demo", note: "هذا المحتوى مولَّد في الوضع التجريبي" },
    });
    expect(parsed.paperSource).toBe("demo");
  });

  it("يقيد إعدادات التنسيق بقيم قابلة للطباعة", () => {
    expect(assessmentPaperSettingsSchema.parse({ marginsMm: 12, fontSizePt: 12 }).pageNumbers).toBe(true);
    expect(assessmentPaperSettingsSchema.safeParse({ marginsMm: 3 }).success).toBe(false);
    expect(assessmentPaperSettingsSchema.safeParse({ fontSizePt: 40 }).success).toBe(false);
  });
});
