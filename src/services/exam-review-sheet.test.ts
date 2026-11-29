import { describe, expect, it } from "vitest";
import { buildReviewSheet } from "./exam-review-sheet";

/* ورقة مراجعة الأستاذ — اختبار إضافة فقط */

const q = (over: Partial<{ subject: string; type: string; bloom: string; points: number; instruction: string }>) => ({
  subject: "التاريخ",
  type: "short",
  bloom: "remember",
  points: 2,
  instruction: "أرّخ الوقائع المذكورة.",
  ...over,
});

describe("ورقة مراجعة الأستاذ", () => {
  it("تلخّص البنية بالأرقام: العدد والنقاط والمجموع لكل مادة", () => {
    const lines = buildReviewSheet({
      level: "السنة الرابعة متوسط",
      questions: [q({ points: 4 }), q({ points: 5 }), q({ subject: "الجغرافيا", points: 11 })],
      findings: [],
    });
    expect(lines[0]).toContain("3 وضعية");
    expect(lines[0]).toContain("20 نقطة");
    expect(lines[0]).toContain("التاريخ 9");
    expect(lines[0]).toContain("الجغرافيا 11");
  });

  it("تنبّه إلى اختلاف المجموع المعلن عن الفعلي", () => {
    const lines = buildReviewSheet({ level: "السنة الرابعة متوسط", questions: [q({ points: 3 })], findings: [], totalPoints: 20 });
    expect(lines[0]).toContain("المعلن 20");
  });

  it("تفصل ملاحظات التحسين عن الأعطال الحاجزة", () => {
    const lines = buildReviewSheet({
      level: "السنة الرابعة متوسط",
      questions: [q({})],
      findings: [
        { ruleId: "VE-04", severity: "medium", message: "الوسم أدنى من المطلب" },
        { ruleId: "VE-13", severity: "high", message: "لا جدول تصنيف في الورقة" },
      ],
    });
    const text = lines.join("\n");
    expect(text).toContain("ملاحظات تحسين");
    expect(text).toContain("[VE-04]");
    expect(text).toContain("أعطال حاجزة");
    expect(text).toContain("✗ [VE-13]");
    expect(text.indexOf("ملاحظات تحسين")).toBeLessThan(text.indexOf("أعطال حاجزة"));
  });

  it("تنبّه لسياسة المستويات 1–3 بوضوح أنها سياسة لا حكم منهاج", () => {
    const lines = buildReviewSheet({
      level: "السنة الثانية متوسط",
      questions: [q({ type: "integration", bloom: "synthesize", points: 8 })],
      findings: [],
    });
    const text = lines.join("\n");
    expect(text).toContain("تنبيه سياسة");
    expect(text).toContain("سياسة اعتماد داخلية لا حكمًا منهجيًا");
  });

  it("لا تنبيه سياسة في السنة الرابعة", () => {
    const lines = buildReviewSheet({
      level: "السنة الرابعة متوسط",
      questions: [q({ type: "integration", bloom: "synthesize", points: 4 })],
      findings: [],
    });
    expect(lines.join("\n")).not.toContain("تنبيه سياسة");
  });

  it("تضمّن رسائل التنويع إن وُجدت", () => {
    const lines = buildReviewSheet({ level: "السنة الرابعة متوسط", questions: [q({})], findings: [], varietyFindings: ["لا موقف قيمي في الورقة"] });
    expect(lines.join("\n")).toContain("تنويع: لا موقف قيمي في الورقة");
  });
});
