import { describe, expect, it } from "vitest";
import {
  RESOURCE_BANK,
  suggestedBankResources,
  bankLevelFromName,
  bankSubjectFromName,
} from "./resource-bank";

/* ============================================================
 * اختبارات بنك السندات ومحرك الترشيح
 * ============================================================ */

describe("قاعدة البنك", () => {
  it("تضم أكثر من 60 موردًا كلها بروابط صحيحة", () => {
    expect(RESOURCE_BANK.length).toBeGreaterThan(60);
    for (const r of RESOURCE_BANK) {
      expect(r.url.startsWith("https://"), r.id).toBe(true);
      expect(r.title.length).toBeGreaterThan(4);
      expect(r.levels.length).toBeGreaterThan(0);
      expect(r.subjects.length).toBeGreaterThan(0);
    }
  });

  it("روابط Drive سليمة البنية", () => {
    const driveItems = RESOURCE_BANK.filter((r) => r.url.includes("drive.google.com"));
    expect(driveItems.length).toBeGreaterThan(40);
  });
});

describe("تحويل الأسماء", () => {
  it("المستوى والمادة", () => {
    expect(bankLevelFromName("السنة الأولى متوسط")).toBe("1AM");
    expect(bankLevelFromName("السنة الرابعة متوسط")).toBe("4AM");
    expect(bankLevelFromName("ابتدائي")).toBeNull();
    expect(bankSubjectFromName("التاريخ")).toBe("history");
    expect(bankSubjectFromName("الجغرافيا")).toBe("geography");
    expect(bankSubjectFromName("التربية المدنية")).toBe("civics");
  });
});

describe("محرك ترشيح السندات", () => {
  it("وضعية الثورة التحريرية 4AM ترشّح الصور والنصوص والخرائط التاريخية وBEM", () => {
    const recs = suggestedBankResources({
      level: "السنة الرابعة متوسط",
      subject: "التاريخ",
      title: "أسباب اندلاع الثورة التحريرية 1954",
    });
    const ids = recs.map((r) => r.id);
    expect(ids).toContain("t-hist-4"); // نصوص تاريخية
    expect(ids).toContain("p-hist-4"); // صور تاريخية
    expect(ids).toContain("m-hist-4"); // خرائط تاريخية
    expect(ids).toContain("e-bem-hg"); // امتحانات BEM
  });

  it("وضعية السكان 4AM جغرافيا ترشّح الخرائط البشرية وهرم الأعمار", () => {
    const recs = suggestedBankResources({
      level: "السنة الرابعة متوسط",
      subject: "الجغرافيا",
      title: "تطور السكان في الجزائر والهرم السكاني",
    });
    const ids = recs.map((r) => r.id);
    expect(ids).toContain("m-geo-hum-4");
    expect(ids).toContain("m-pyramid-4");
  });

  it("وضعية آسيا 2AM ترشّح خرائط القارة", () => {
    const recs = suggestedBankResources({
      level: "السنة الثانية متوسط",
      subject: "الجغرافيا",
      title: "الخصائص الطبيعية لقارة آسيا",
    });
    expect(recs.map((r) => r.id)).toContain("m-asia-2");
  });

  it("الدولة العثمانية 3AM ترشّح خرائطها", () => {
    const recs = suggestedBankResources({
      level: "السنة الثالثة متوسط",
      subject: "التاريخ",
      title: "الدولة العثمانية",
    });
    const ids = recs.map((r) => r.id);
    expect(ids.some((id) => id === "m-ottoman-3" || id === "m-ottoman-dz-3")).toBe(true);
  });

  it("بدون مستوى معروف: قائمة فارغة", () => {
    expect(suggestedBankResources({ level: "ابتدائي", subject: "التاريخ" })).toEqual([]);
  });
});
