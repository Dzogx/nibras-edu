import { describe, expect, it } from "vitest";
import { annualPosition, sectionLevelCode, matchingSlots, computePlacement, placementLabel } from "./placement";

/* ربط التحضير بالتوزيع السنوي والجدول الأسبوعي (قرار الأستاذ 2026-10-05) */

const META = {
  country: "الجزائر",
  cycle: "طور المتوسط",
  level: "السنة الرابعة متوسط",
  subject: "التاريخ",
  unit: "التاريخ الوطني",
  title: "الثورة التحريرية",
  durationMin: 55,
} as never;

const SLOTS = [
  { section: "4م1", subject: "التاريخ", day: 1, startTime: "09:00", endTime: "10:00", room: "ق1" },
  { section: "2م3", subject: "التاريخ", day: 0, startTime: "15:00", endTime: "16:00", room: "ق12" },
  { section: "4م2", subject: "الجغرافيا", day: 2, startTime: "11:00", endTime: "12:00", room: "ق2" },
];

describe("placement", () => {
  it("رمز القسم «4م1» → 4AM", () => {
    expect(sectionLevelCode("4م1")).toBe("4AM");
    expect(sectionLevelCode("2م3")).toBe("2AM");
  });
  it("الرتبة السنوية داخل مستوى+مادة", () => {
    const p = annualPosition("السنة الرابعة متوسط", "التاريخ", "التاريخ الوطني", "الثورة التحريرية");
    expect(p?.annualTotal).toBe(12);
    expect(p!.annualIndex).toBeGreaterThan(0);
    expect(p!.segmentTitle).toBe("التاريخ الوطني");
  });
  it("الحصص المطابقة: مادة + مستوى القسم فقط", () => {
    const m = matchingSlots(META, SLOTS);
    expect(m.length).toBe(1);
    expect(m[0]!.section).toBe("4م1");
  });
  it("الربط الكامل والتسمية", () => {
    const p = computePlacement(META, SLOTS);
    expect(p?.section).toBe("4م1");
    expect(p?.room).toBe("ق1");
    const label = placementLabel(p);
    expect(label).toContain("التوزيع السنوي");
    expect(label).toContain("الاثنين");
  });
});
