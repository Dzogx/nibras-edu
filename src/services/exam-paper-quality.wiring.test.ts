import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

/**
 * برهان المرحلة 1: طبقة التدقيق **غير موصولة** بمسار الإنتاج.
 *
 * هذا الاختبار يفشل فور ربطها بأي مسار توليد أو حفظ أو عرض،
 * فيجبر على تغيير نطاق المرحلة صراحةً (ويحمي قرار «رصد فقط»).
 */

const ROOT = join(__dirname, "..", "..");
const SELF = "exam-paper-quality";

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    if (entry === "node_modules" || entry.startsWith(".next")) continue;
    const full = join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) walk(full, out);
    else if (/\.(ts|tsx)$/.test(entry)) out.push(full);
  }
  return out;
}

const files = walk(join(ROOT, "src"));

describe("المرحلة 1 — لا توصيل بالإنتاج", () => {
  it("لا ملف إنتاج يستورد exam-paper-quality", () => {
    const importers = files.filter((file) => {
      const name = relative(ROOT, file).replace(/\\/g, "/");
      if (name.includes(SELF)) return false; // الوحدة واختباراتها
      const src = readFileSync(file, "utf8");
      return /from\s+["'][^"']*exam-paper-quality["']/.test(src) || /require\([^)]*exam-paper-quality/.test(src);
    });
    expect(importers.map((f) => relative(ROOT, f))).toEqual([]);
  });

  it("مسار توليد التقويم لا يعرف الحقل الجديد", () => {
    const route = readFileSync(join(ROOT, "src/app/api/generate/semester-exam/route.ts"), "utf8");
    expect(route).not.toContain("qualityFindings");
    expect(route).not.toContain("auditPaperQuality");
  });

  it("لا كتابة في validationIssues من هذه الطبقة (لأنها تُشعل needsReview)", () => {
    const source = readFileSync(join(__dirname, `${SELF}.ts`), "utf8");
    expect(source).not.toContain("validationIssues");
    expect(source).not.toContain("needsReview");
    expect(source).not.toContain("approval");
  });
});
