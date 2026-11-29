import { describe, expect, it } from "vitest";
import { varietyMessagesForReview } from "./exam-paper-variety";

/* ============================================================
 * ملاحظات التنويع المتوسطة تصل إلى الأستاذ (tgm155)
 *
 * كان مسار التوليد يلتقط `high` وحدها، فعيوبٌ متوسطة في `auditPaperVariety`
 * — موقف قيمي بصيغة «اذكر/عدّد» (لا موقف!)، وجدول تصنيف تُنتزع إجابته من
 * ترتيب الصفوف — تُحسب ثم تُرمى قبل وصولها إلى `validationIssues`.
 * ============================================================ */

const level = "السنة الرابعة متوسط";

describe("varietyMessagesForReview", () => {
  it("الافتراضي يبقى `high` فقط (سلوك المسار القديم)", () => {
    const qs = [
      { subject: "التاريخ", type: "short", bloom: "remember", instruction: "اذكر ثلاثة أحداث.", points: 4 },
      { subject: "الجغرافيا", type: "short", bloom: "remember", instruction: "عرّف الموقع الفلكي.", points: 4 },
    ];
    const onlyHigh = varietyMessagesForReview(qs, level, "التاريخ والجغرافيا");
    const withMedium = varietyMessagesForReview(qs, level, "التاريخ والجغرافيا", ["high", "medium"]);
    expect(withMedium.length).toBeGreaterThanOrEqual(onlyHigh.length);
    for (const m of onlyHigh) expect(withMedium).toContain(m);
  });

  it("كل رسالة تحمل بادئة VE-13 — صيغة validationIssues نفسها", () => {
    const qs = [
      { subject: "التاريخ", type: "short", bloom: "remember", instruction: "اذكر أحداثًا.", points: 9 },
      { subject: "التاريخ", type: "short", bloom: "remember", instruction: "عرّف مصطلحًا.", points: 9 },
    ];
    for (const m of varietyMessagesForReview(qs, level, "التاريخ", ["high", "medium", "low"])) {
      expect(m.startsWith("VE-13: ")).toBe(true);
    }
  });

  it("ورقة سليمة البنية: لا رسائل حاجزة", () => {
    const qs = [
      { subject: "التاريخ", type: "short", bloom: "remember", instruction: "حدّد التواريخ المذكورة.", points: 4 },
      { subject: "التاريخ", type: "matching", bloom: "understand", instruction: "صنّف العناصر في الجدول.", points: 4, pairs: [
        { left: "أ", right: "فئة 1" }, { left: "ب", right: "فئة 2" }, { left: "ج", right: "فئة 1" },
      ] },
      { subject: "التاريخ", type: "analytical", bloom: "evaluate", instruction: "خذ موقفًا معلَّلًا من العبارة.", points: 1 },
      { subject: "التاريخ", type: "integration", part: 2, bloom: "synthesize", instruction: "حرّر فقرة من 8 أسطر.", points: 4 },
    ];
    expect(varietyMessagesForReview(qs as never, level, "التاريخ")).toEqual([]);
  });
});
