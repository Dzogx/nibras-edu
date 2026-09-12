import { describe, expect, it } from "vitest";
import { LAB_SETS, labYearLabel, labDocBankUrl } from "./lab-documents";
import { RESOURCE_BANK } from "./resource-bank";

describe("مختبر الوثائق — بنك الوثائق", () => {
  it("يغطي المستويات الأربعة بمقاطع الاجتماعيات", () => {
    const levels = LAB_SETS.map((s) => s.level);
    expect(levels).toEqual(["1AM", "2AM", "3AM", "4AM"]);
  });

  it("كل وثيقة لها حدث مطابق على الخط الزمني (خطأ النسخة القديمة مستحيل)", () => {
    for (const set of LAB_SETS) {
      const years = new Set(set.events.map((e) => e.year));
      for (const doc of set.docs) {
        expect(
          years.has(doc.correctYear),
          `${set.level}: الوثيقة «${doc.label}» (${doc.correctYear}) بلا حدث مطابق`,
        ).toBe(true);
      }
    }
  });

  it("كل حدث له وثيقة واحدة على الأقل (لا نقاط فارغة بلا معنى)", () => {
    for (const set of LAB_SETS) {
      for (const e of set.events) {
        expect(
          set.docs.some((d) => d.correctYear === e.year),
          `${set.level}: الحدث «${e.label}» بلا وثيقة`,
        ).toBe(true);
      }
    }
  });

  it("التواريخ مرتبة تصاعديًا في كل مجموعة", () => {
    for (const set of LAB_SETS) {
      const years = set.events.map((e) => e.year);
      const sorted = [...years].sort((a, b) => a - b);
      expect(years).toEqual(sorted);
    }
  });

  it("كل وصف وكل تسمية غير فارغة ومفيدة", () => {
    for (const set of LAB_SETS) {
      expect(set.title.length).toBeGreaterThan(5);
      for (const e of set.events) {
        expect(e.label.length).toBeGreaterThan(3);
        expect(e.description.length).toBeGreaterThan(5);
      }
      for (const d of set.docs) {
        expect(d.label.length).toBeGreaterThan(3);
        expect(d.description.length).toBeGreaterThan(10);
      }
    }
  });

  it("روابط البنك صالحة — كل bankId موجود فعلًا في بنك السندات", () => {
    const ids = new Set(RESOURCE_BANK.map((r) => r.id));
    for (const set of LAB_SETS) {
      for (const d of set.docs) {
        if (d.bankId) expect(ids.has(d.bankId), `bankId غير معروف: ${d.bankId}`).toBe(true);
        const bank = labDocBankUrl(d);
        if (d.bankId) {
          expect(bank).not.toBeNull();
          expect(bank!.url).toMatch(/^https:\/\//);
        }
      }
    }
  });

  it("تنسيق القبل والميلادي سليم", () => {
    expect(labYearLabel(-3200)).toBe("3200 ق.م");
    expect(labYearLabel(1954)).toBe("1954 م");
    expect(labYearLabel(100)).toBe("100 م");
  });
});
