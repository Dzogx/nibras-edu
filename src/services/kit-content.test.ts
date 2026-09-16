import { describe, expect, it } from "vitest";
import { buildKitFacts, subjectKeyOf, levelShortOf } from "./kit-content";

describe("محرك محتوى العدة", () => {
  it("مطابقة المواد والمستويات (إصلاح خلل «التاريخ»/«الجغرافيا»)", () => {
    expect(subjectKeyOf("التاريخ")).toBe("history");
    expect(subjectKeyOf("الجغرافيا")).toBe("geography");
    expect(subjectKeyOf("التربية المدنية")).toBe("civics");
    expect(levelShortOf("السنة الرابعة متوسط")).toBe("4AM");
  });

  it("الجغرافيا تجد مذكرتها (كانت تفشل قبل إصلاح اسم المادة)", () => {
    const f = buildKitFacts("السنة الرابعة متوسط", "الجغرافيا", "المخاطر الكبرى بالجزائر", "السكان والبيئة");
    expect(f.found).toBe(true);
    expect(f.concepts.length).toBeGreaterThanOrEqual(3);
    expect(f.concepts.some((c) => /زلزال|زلازل|التصحر|فيضان|حرائق/.test(c))).toBe(true);
  });

  it("التاريخ: التواريخ الموثقة للثورة التحريرية", () => {
    const f = buildKitFacts("السنة الرابعة متوسط", "التاريخ", "الثورة التحريرية", "التاريخ الوطني");
    expect(f.found).toBe(true);
    expect(f.dates.some((d) => d.year === "1954")).toBe(true);
    expect(f.dates.some((d) => d.year === "1962")).toBe(true);
    expect(f.dates.find((d) => d.year === "1954")!.wrong).toContain("1919");
    expect(f.instructions.length).toBeGreaterThanOrEqual(1);
  });

  it("التربية المدنية: مفاهيم وتعريفات المؤسسات القضائية", () => {
    const f = buildKitFacts("السنة الرابعة متوسط", "التربية المدنية", "المؤسسات القضائية", "الحياة الجماعية");
    expect(f.concepts.some((c) => c.includes("القضاء") || c.includes("التقاضي"))).toBe(true);
    expect(f.definitions.length).toBeGreaterThanOrEqual(1);
  });

  it("لا ضجيج OCR في المخرجات المعروضة", () => {
    const f = buildKitFacts("السنة الأولى متوسط", "التاريخ", "دراسة الآثار", "الوثائق التاريخية");
    const text = [f.concepts, f.instructions, f.keyPoints, f.definitions.map((d) => `${d.term} ${d.text}`)]
      .flat()
      .join(" ");
    expect(/األ|اإل|اآل/.test(text)).toBe(false);
  });
});
