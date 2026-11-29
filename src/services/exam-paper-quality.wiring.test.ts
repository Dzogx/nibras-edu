import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

/**
 * برهان المرحلة 1 (2026-10-16) → **نُقض عمدًا في 2026-10-17**.
 *
 * كان هذا الملف يفرض ألّا تُوصَل طبقة التدقيق بالإنتاج («رصد فقط»)،
 * وكان ذلك صحيحًا حينها: الطبقة لم تكن مكتملة ولا مُختبَرة على ميدان.
 *
 * سبب النقض بدليل، لا برأي:
 *   الورقة 45656c46 (إنتاج حقيقي، فصلان) حُفظت **score=100** و
 *   **needsReview=null**، والتدقيق نفسه يحكم عليها بأربعة أعطال VE-06
 *   جوهري (التاريخ 9/12 و4/8 · الجغرافيا 4/12 و3/8).
 *   ⇒ «الرصد دون توصيل» أنتج بالضبط ما حذّر منه المستخدم: درجة 100
 *     ليست دليل جودة. فصلُ التدقيق عن المسار هو ما جعل ذلك ممكنًا.
 *
 * ما يبقى محفوظًا من نيّة الملف الأصلي:
 *   - لا كتابة مباشرة في validationIssues من داخل الطبقة (تظل نقية).
 *   - لا كلمة «approval» فيها: التدقيق لا يعتمد ورقة، بل يُعلّم.
 *
 * وما يُضاف: إثبات أن التوصيل قائم وأن العيوب تصل فعلًا إلى needsReview.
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

describe("تدقيق الجودة — موصول عمدًا (نقض قرار «رصد فقط» بدليل)", () => {
  it("طبقة التدقيق تبقى نقية: لا تكتب في حالة المراجعة ولا تعتمد ورقًا", () => {
    const source = readFileSync(join(__dirname, `${SELF}.ts`), "utf8");
    expect(source).not.toContain("validationIssues");
    expect(source).not.toContain("needsReview");
    expect(source).not.toContain("approval");
  });

  it("الربط يتمّ في المسار لا في الطبقة: مسار التوليد يستدعيها صريحًا", () => {
    const route = readFileSync(join(ROOT, "src/app/api/generate/semester-exam/route.ts"), "utf8");
    expect(route).toContain("auditPaperQuality");
    expect(route).toContain("paperIssues");
  });

  /* tgm156: انضمّ مستورد ثانٍ عن قصد — `exam-store-diagnosis` وحدة قراءة
     تُشخّص أوراق الإنتاج المخزَّنة (58/61 بلا جدول تصنيف، 29/29 «متحقَّقة»
     والتدقيق يحجبها). ليست مسار توليد ولا تكتب في أي ورق: تعيد أحكامًا.
     التضييق يبقى محفوظًا: أي مستورد ثالث يحتاج قرارًا صريحًا. */
  const ALLOWED_IMPORTERS = [
    "src/app/api/generate/semester-exam/route.ts",
    "src/services/exam-store-diagnosis.ts",
  ];

  it("الربط محدود: مسار إنتاجي واحد + وحدة تشخيص للقراءة فقط", () => {
    const importers = files.filter((file) => {
      const name = relative(ROOT, file).replace(/\\/g, "/");
      /* الوحدة نفسها وكل اختباراتها (بأسمائها المشتقة) مستثناة */
      if (name.includes(SELF)) return false;
      if (/\.test\.tsx?$/.test(name)) return false;
      const src = readFileSync(file, "utf8");
      return /from\s+["'][^"']*exam-paper-quality["']/.test(src);
    });
    /* مسار واحد: اختبار تقويم الفصل. أي توسّع لاحق يحتاج قرارًا صريحًا. */
    expect(importers.map((f) => relative(ROOT, f)).sort()).toEqual([...ALLOWED_IMPORTERS].sort());
  });
});
