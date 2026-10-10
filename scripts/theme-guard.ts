/* ============================================================
 * حارس الثيم — بوابة ضد كسر الوضع الداكن بالصمت
 * ------------------------------------------------------------
 * يفحص كل أصناف الثيم الملوّنة المستعملة في src (خلفيات/نصوص/
 * حدود بعائلات brand/amber/emerald/red/teal/gold/stone) ويتحقق
 * أن لكل صنف بديلًا داكنًا في الطبقة المولّدة من
 * dark-theme-table.ts (وموجودة فعلًا في globals.css).
 *
 * العائلتان sand وink موصولتان بمتغيرات --nb-* فتقلبان تلقائيًا
 * ولا تحتاجان إدراجًا. شفافية الأبيض ونحوها مسموحة عن قصد
 * (DARK_ALLOWLIST_PATTERNS). أي صنف جديد بلا تغطية = بوابة حمراء.
 *
 * الاستعمال: npx vite-node scripts/theme-guard.ts
 * ============================================================ */
import { readFileSync } from "node:fs";
import { readdirSync, statSync } from "node:fs";
import { join, extname } from "node:path";
import { resolve } from "node:path";
import { DARK_BG, DARK_BG_HOVER, DARK_TEXT, DARK_BORDER, DARK_BORDER_HOVER, DARK_ALLOWLIST_PATTERNS } from "./dark-theme-table";

const ROOT = resolve(process.cwd(), "src");
const css = readFileSync(resolve(process.cwd(), "src/app/globals.css"), "utf8");

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const e of readdirSync(dir)) {
    const p = join(dir, e);
    const st = statSync(p);
    if (st.isDirectory()) out.push(...walk(p));
    else if ([".ts", ".tsx"].includes(extname(p)) && !p.endsWith(".test.ts") && !p.endsWith(".test.tsx")) out.push(p);
  }
  return out;
}

const TOKEN_FAMILIES = new Set(["sand", "ink"]);
const RE =
  /(?:^|[\s"'`])((?:hover|focus|active):)?(bg|text|border)-(brand|amber|emerald|red|teal|gold|stone|sand|ink|violet|purple|sky|blue|rose|lime|orange|gray|slate|indigo|cyan|zinc|neutral|fuchsia)-(50|100|200|300|400|500|600|700|800|900)(\/\d+)?/g;

const missing = new Map<string, { file: string; why: string }>();
let scanned = 0;
let covered = 0;

for (const file of walk(ROOT)) {
  const text = readFileSync(file, "utf8");
  for (const m of text.matchAll(RE)) {
    const [, stateRaw, kind = "", fam = "", lvl = "", alpha] = m;
    const state = (stateRaw ?? "").replace(":", "");
    scanned++;
    const cls = `${state ? state + ":" : ""}${kind}-${fam}-${lvl}${alpha ?? ""}`;
    if (TOKEN_FAMILIES.has(fam)) { covered++; continue; }
    if (DARK_ALLOWLIST_PATTERNS.some((r) => r.test(cls))) { covered++; continue; }
    if (alpha) {
      missing.set(cls, { file, why: "سطح ملوّن بنسخة شفافية — وحِّده (بلا /NN) أو أضف مفتاحه للجدول" });
      continue;
    }
    const key = `${fam}-${lvl}`;
    let inTable = false;
    let selector = "";
    if (kind === "bg" && !state) { inTable = key in DARK_BG; selector = `html.dark .bg-${key} {`; }
    else if (kind === "bg" && state) { inTable = key in DARK_BG_HOVER; selector = `html.dark .${state}\\:bg-${key}:`; }
    else if (kind === "text") { inTable = key in DARK_TEXT; selector = `html.dark .text-${key} {`; }
    else if (kind === "border" && !state) { inTable = key in DARK_BORDER; selector = `html.dark .border-${key} {`; }
    else if (kind === "border" && state) { inTable = key in DARK_BORDER_HOVER; selector = `html.dark .${state}\\:border-${key}:`; }
    if (!inTable) { missing.set(cls, { file, why: "لا مفتاح في جدول الثيم الداكن" }); continue; }
    if (!css.includes(selector)) { missing.set(cls, { file, why: "المفتاح في الجدول لكن القاعدة غائبة عن globals.css — أعد تشغيل gen-dark-theme" }); continue; }
    covered++;
  }
}

/* حالات خاصة تُفحص بوجود قواعدها */
for (const sel of ["html.dark .bg-white {", "html.dark .from-brand-50.to-sand-50"]) {
  if (!css.includes(sel)) missing.set(sel, { file: "globals.css", why: "قاعدة خاصة غائبة — أعد التوليد" });
}

console.log(`theme-guard: فُحص ${scanned} صنفًا · مغطّى ${covered} · ناقص ${missing.size}`);
if (missing.size) {
  for (const [cls, info] of [...missing].slice(0, 20)) console.log(`  ✗ ${cls} ← ${info.why} (${info.file.replace(ROOT, "src")})`);
  console.error("❌ حارس الثيم: الوضع الداكن سينكسر بصمت في المواضع أعلاه.");
  process.exit(1);
}
console.log("✓ حارس الثيم: كل الأصناف الملوّنة مغطاة في الداكن.");
