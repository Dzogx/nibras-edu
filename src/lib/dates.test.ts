import { describe, expect, it } from "vitest";
import {
  gregorianDateAr,
  hijriDateAr,
  dualDateLine,
  dualDateCompact,
  hasWesternDigitsOnly,
} from "./dates";

/* تواريخ ثابتة بمنتصف النهار UTC — لا تتأثر بمنطقة زمنية */
const D = (iso: string) => new Date(`${iso}T12:00:00Z`);

describe("التاريخ المزدوج — هجري وميلادي", () => {
  it("الميلادي بأسماء الأشهر الجزائرية والأرقام الغربية", () => {
    const g = gregorianDateAr(D("2026-09-13"));
    expect(g).toContain("سبتمبر");
    expect(g).toContain("2026");
    expect(g).toContain("13");
    expect(hasWesternDigitsOnly(g)).toBe(true);
  });

  it("الهجري بمراسيق التحويل المدني المعروفة", () => {
    /* 1 جانفي 2025 = 1 رجب 1446 هـ (التقويم الهجري المدني) */
    expect(hijriDateAr(D("2025-01-01"))).toBe("1 رجب 1446 هـ");
    /* 13 سبتمبر 2026 = 2 ربيع الآخر 1448 هـ (تقويم أم القرى — كما في الجزائر) */
    expect(hijriDateAr(D("2026-09-13"))).toBe("2 ربيع الآخر 1448 هـ");
  });

  it("الهجري بأرقام غربية دائمًا (هوية المنصة)", () => {
    for (const iso of ["2026-09-13", "2024-03-10", "2025-12-31"]) {
      const h = hijriDateAr(D(iso));
      expect(h).not.toBeNull();
      expect(hasWesternDigitsOnly(h!)).toBe(true);
    }
  });

  it("السطر المزدوج: ميلادي + هجري بلا تكرار اللاحقة", () => {
    const line = dualDateLine(D("2026-09-13"));
    expect(line).toContain("م —");
    expect(line.endsWith("هـ")).toBe(true);
    expect(line.match(/هـ/g)?.length).toBe(1);
    expect(hasWesternDigitsOnly(line)).toBe(true);
  });

  it("السطر المضغوط بلا يوم الأسبوع", () => {
    const line = dualDateCompact(D("2026-09-13"));
    expect(line).not.toContain("الأحد");
    expect(line).toContain("م ·");
    expect(line.endsWith("هـ")).toBe(true);
  });
});
