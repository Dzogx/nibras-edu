import { describe, expect, it } from "vitest";
import { backupFileSchema, backupFileName } from "./backup";

describe("مخطط النسخة الاحتياطية", () => {
  it("يقبل نسخة صحيحة كاملة", () => {
    const file = {
      format: "nibras-backup",
      version: 1,
      exportedAt: "2026-09-05T00:00:00Z",
      counts: { lessons: 1, resources: 1, gradebooks: 1, documents: 0 },
      data: {
        lessons: [{ id: "l1", title: "درس", meta: { title: "درس" }, status: "complete" }],
        resources: [{ id: "r1", lessonId: "l1", type: "assessment", title: "تقويم", content: {} }],
        gradebooks: [{ id: "g1", className: "4/1", level: "4AM", semester: 1, content: {} }],
        documents: [],
      },
    };
    const parsed = backupFileSchema.safeParse(file);
    expect(parsed.success).toBe(true);
  });

  it("يرفض ملفًا من تطبيق آخر أو بنية فاسدة", () => {
    expect(backupFileSchema.safeParse({ format: "other-app" }).success).toBe(false);
    expect(backupFileSchema.safeParse("نص عادي").success).toBe(false);
    expect(backupFileSchema.safeParse({ format: "nibras-backup", version: 99 }).success).toBe(false);
  });

  it("يقبل نسخة بلا counts/profile (مخططة قديمة مثلا) ويملأ الافتراضات", () => {
    const parsed = backupFileSchema.safeParse({
      format: "nibras-backup",
      version: 1,
      exportedAt: "t",
      data: {},
    });
    expect(parsed.success).toBe(true);
    expect(parsed.data?.data.lessons).toEqual([]);
    expect(parsed.data?.data.documents).toEqual([]);
  });

  it("اسم ملف التنزيل بتاريخ اليوم", () => {
    expect(backupFileName(new Date(2026, 8, 5))).toBe("نبراس-نسخة-احتياطية-2026-09-05.json");
  });
});
