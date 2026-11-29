import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ============================================================
 * حارس الربط — الدرس الأهم في هذا المشروع.
 *
 * مرّت جولات كاملة وأنا أُصلح تدقيقًا معزولًا: auditPaperQuality كان
 * يُستدعى من الاختبارات فقط، فلا يصل عيبُه إلى ورقة الأستاذ أبدًا.
 * والورقة 45656c46 حُفظت score=100 بينما التدقيق كان يقول «أربعة
 * أعطال جوهري» — لأن أحدًا لم يسأله.
 *
 * هذا الملف لا يفحص منطقًا بل يفحص **أن المنطق موصول**.
 * أي إصلاح مستقبلي في التدقيق بلا وصلٍ هنا سيفشل هذا الملف.
 * ============================================================ */

const ROUTE = readFileSync("src/app/api/generate/semester-exam/route.ts", "utf8");

describe("ربط تدقيق جودة الورقة بمسار التوليد", () => {
  it("المسار يستورد auditPaperQuality", () => {
    expect(ROUTE).toContain('import { auditPaperQuality } from "@/services/exam-paper-quality"');
  });

  it("نتائج التدقيق تدخل groundingIssues (التي ترفع needsReview)", () => {
    expect(ROUTE).toMatch(/const groundingIssues = \[\s*\.\.\.paperIssues/);
  });

  it("الأعطال الجوهرية وحدها هي التي تُمرَّر (لا اقتراحات التحسين)", () => {
    expect(ROUTE).toMatch(
      /paperAudit\.findings\s*\.filter\(\(f\) => f\.severity === "high" \|\| f\.severity === "blocker"\)/,
    );
  });

  it("المسار يُمرّر مواد الطلب ومقاطعه إلى التدقيق (وإلا عَمِيَ VE-11)", () => {
    expect(ROUTE).toMatch(/subject: examSubject[\s\S]{0,400}semesters: pickedSemesters/);
    expect(ROUTE).toMatch(/mode: "with-context"/);
  });

  it("needsReview يُضبط عند وجود أعطال", () => {
    expect(ROUTE).toMatch(/if \(groundingIssues\.length\)/);
    expect(ROUTE).toMatch(/needsReview: true/);
    expect(ROUTE).toMatch(/needsReview: groundingIssues\.length > 0/);
  });
});

describe("لا يعود التدقيق معزولًا", () => {
  it("عدا الاختبارات، auditPaperQuality مُستدعى من كود إنتاجي واحد على الأقل", async () => {
    const { readdirSync, statSync } = await import("node:fs");
    const { join } = await import("node:path");
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const p = join(dir, name);
        if (statSync(p).isDirectory()) walk(p);
        else if (/\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name)) files.push(p);
      }
    };
    walk("src");
    const callers = files.filter(
      (f) =>
        readFileSync(f, "utf8").includes("auditPaperQuality(") &&
        !f.endsWith("exam-paper-quality.ts"),
    );
    expect(callers.length).toBeGreaterThan(0);
  });
});
