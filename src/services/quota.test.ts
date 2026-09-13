import { describe, expect, it, vi } from "vitest";

/* محاكاة المستودع قبل استيراد خدمة الحصة */
const now = new Date();
const iso = (year: number, month: number, day = 10) =>
  new Date(year, month, day).toISOString();

const lessons = [
  { id: "1", createdAt: iso(now.getFullYear(), now.getMonth(), 2) },   // هذا الشهر
  { id: "2", createdAt: iso(now.getFullYear(), now.getMonth(), 15) },  // هذا الشهر
  { id: "3", createdAt: iso(now.getFullYear(), now.getMonth() - 1, 5) || iso(now.getFullYear(), 0, 5) }, // شهر سابق
  { id: "4", createdAt: iso(now.getFullYear() - 1, now.getMonth(), 5) }, // سنة سابقة
];

vi.mock("@/lib/data", () => ({
  getRepository: async () => ({
    listLessons: async () => lessons,
  }),
}));

const { getPackageQuota, MONTHLY_PACKAGE_ALLOWANCE } = await import("./quota");

describe("حصة التوليد الشهرية", () => {
  it("تحسب دروس الشهر الجاري فقط (لا الشهور ولا السنوات السابقة)", async () => {
    const q = await getPackageQuota("user-1");
    expect(q.used).toBe(2);
  });

  it("المتبقي = الحصة − المستهلك، ولا ينزل تحت الصفر", async () => {
    const q = await getPackageQuota("user-1");
    expect(q.remaining).toBe(Math.max(0, MONTHLY_PACKAGE_ALLOWANCE - 2));
    expect(q.allowance).toBeGreaterThan(0);
  });

  it("تسمية الشهر جزائرية وأرقام غربية", async () => {
    const q = await getPackageQuota("user-1");
    expect(q.monthLabel).toMatch(/^(جانفي|فيفري|مارس|أفريل|ماي|جوان|جويلية|أوت|سبتمبر|أكتوبر|نوفمبر|ديسمبر) \d{4}$/);
  });
});
