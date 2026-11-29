import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ============================================================
 * حارس ربط VE-13 — إضافة فقط، لا يعدّل الحارس القائم.
 *
 * عيب الماضي: قاعدة تُكتب وتُختبر ولا تُوصَل، فتبقى الورقة 31095332
 * «متحقَّقة 100». هذا الملف يفشل إن أُزيل تفعيل VE-13 من مسار التوليد
 * أو إن عاد مسار النص الكامل بلا تدقيق.
 * ============================================================ */

const ROUTE = readFileSync("src/app/api/generate/semester-exam/route.ts", "utf8");

describe("ربط VE-13 (الأدوار البنيوية) بمسار التوليد", () => {
  it("المسار يطلب صراحةً فحص الأدوار البنيوية", () => {
    expect(ROUTE).toMatch(/expectStructuralRoles:\s*true/);
  });

  it("الطلب داخل استدعاء auditPaperQuality نفسه (لا في موضع آخر)", () => {
    const i = ROUTE.indexOf("auditPaperQuality(");
    expect(i).toBeGreaterThan(-1);
    const block = ROUTE.slice(i, i + 600);
    expect(block).toContain("expectStructuralRoles: true");
  });

  it("أعطال VE-13 الحاجزة تدخل مسار المراجعة (نفس مصفاة high/blocker)", () => {
    expect(ROUTE).toMatch(/paperAudit\.findings\s*\.filter\(\(f\) => f\.severity === "high" \|\| f\.severity === "blocker"\)/);
    expect(ROUTE).toMatch(/needsReview: true/);
  });
});
