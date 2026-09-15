import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync, existsSync } from "fs";
import { join, relative } from "path";

/* ============================================================
 * حارس استقرار المنتقيات — يمنع قنابل React #185
 * منتقي zustand يعيد مرجعًا جديدًا (?? []) في كل استدعاء
 * يفجر حلقة لا نهائية في React 19 (useSyncExternalStore).
 * ============================================================ */

const ROOT = new URL("..", import.meta.url).pathname;

function* walk(dir: string): Generator<string> {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      if (["node_modules", ".next", "__pycache__"].includes(name)) continue;
      yield* walk(full);
    } else if (/\.(tsx|ts)$/.test(name) && !/\.test\.(ts|tsx)$/.test(name)) {
      yield full;
    }
  }
}

const DANGEROUS = /use(?:Auth|Wizard)Store\(\s*\(?\s*[a-z]\s*=>\s*[^)]*\?\?\s*\[\]/;

describe("حارس استقرار منتقيات المتاجر", () => {
  it("لا يوجد منتقي يعيد مصفوفة جديدة في كل استدعاء (React #185)", () => {
    const violations: string[] = [];
    const srcDir = join(ROOT, "src");
    if (!existsSync(srcDir)) return;
    for (const file of walk(srcDir)) {
      const lines = readFileSync(file, "utf-8").split("\n");
      for (let i = 0; i < lines.length; i++) {
        if (DANGEROUS.test(lines[i]!)) {
          violations.push(`${relative(ROOT, file)}:${i + 1}`);
        }
      }
    }
    if (violations.length > 0) {
      throw new Error(
        `قنابل منتقيات (React #185 — انهيار العميل):\n${violations.join("\n")}\n\nالإصلاح: اختر المرجع المستقر ثم اشتق في العرض:\n  const user = useAuthStore((s) => s.user);\n  const levels = user?.levels ?? [];`,
      );
    }
    expect(violations).toHaveLength(0);
  });
});
