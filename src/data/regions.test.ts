import { describe, expect, it } from "vitest";
import { REGIONS, getRegion, regionPromptText } from "./regions";

describe("قاعدة الولايات", () => {
  it("تضم الـ58 ولاية بمرتكزات محلية لكل واحدة", () => {
    expect(REGIONS.length).toBe(58);
    const codes = new Set(REGIONS.map((r) => r.code));
    expect(codes.size).toBe(58); // لا تكرار في الرموز
    for (const r of REGIONS) {
      expect(r.context.length, `مرتكزات ${r.name}`).toBeGreaterThan(25);
    }
    // أسماء أساسية موجودة
    for (const name of ["وهران", "الجزائر العاصمة", "تمنراست", "غرداية", "قسنطينة", "تندوف"]) {
      expect(REGIONS.some((r) => r.name === name), name).toBe(true);
    }
  });

  it("جلب الولاية بالاسم مع تحمل صيغة «ولاية X»", () => {
    expect(getRegion("وهران")?.code).toBe(31);
    expect(getRegion("ولاية وهران")?.code).toBe(31);
    expect(getRegion("غير موجودة")).toBeUndefined();
    expect(getRegion(undefined)).toBeUndefined();
  });

  it("نص المطالبة المحلي يذكر الولاية ومرتكزاتها", () => {
    const text = regionPromptText("وهران");
    expect(text).toContain("وهران");
    expect(text).toContain("مرجاجو");
    expect(text).toContain("واقع المتعلمين");
    expect(regionPromptText(null)).toBe("");
  });

  it("خصوصيات الأستاذ تتصدر المرتكزات العامة", () => {
    const text = regionPromptText("وهران", "مدينة ساحلية، تلاميذ من عائلات صيادين قرب الميناء");
    expect(text).toContain("أولوية قصوى");
    expect(text).toContain("عائلات صيادين");
    expect(text).toContain("مرجاجو"); // المرتكزات العامة تبقى موجودة
    // خصوصيات بلا ولاية تعمل أيضًا
    const text2 = regionPromptText(null, "قرية ريفية زراعية");
    expect(text2).toContain("قرية ريفية");
    expect(text2).toContain("أولوية قصوى");
    // لا شيء = نص فارغ
    expect(regionPromptText(null, "  ")).toBe("");
  });
});
