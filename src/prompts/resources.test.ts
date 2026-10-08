import { describe, expect, it } from "vitest";

describe("P-v1: التقويم بالمعايير الأربعة الرسمية", () => {
  it("أمر التوليد يوسم الأسئلة بالمعايير ويميز المستويات", async () => {
    const { buildAssessmentPrompt } = await import("./resources");
    const spec = await buildAssessmentPrompt({
      meta: { country: "الجزائر", cycle: "طور المتوسط", level: "السنة الرابعة متوسط", subject: "التاريخ", unit: "التاريخ الوطني", title: "الثورة التحريرية", durationMin: 55 } as never,
      options: { kind: "formative", totalPoints: 20, questionCount: 4, difficulty: "medium", durationMin: 20, bloom: "understand", types: [] } as never,
    });
    expect(spec.user).toContain("criterion");
    expect(spec.user).toContain("شهادة التعليم المتوسط");
  });
});
