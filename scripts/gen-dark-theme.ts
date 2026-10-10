/* ============================================================
 * مولّد الطبقة الداكنة — يكتب كتلة CSS موسومة في globals.css
 * من جدول scripts/dark-theme-table.mts (المصدر الوحيد).
 *
 * الاستعمال: npx vite-node scripts/gen-dark-theme.mts
 * الكتلة بين وسمَي BEGIN/END تُستبدل كاملًا؛ وأي تحرير يدوي
 * داخلها يمحوه التشغيل التالي — وهذا مقصود.
 * ============================================================ */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { DARK_BG, DARK_BG_HOVER, DARK_TEXT, DARK_BORDER, DARK_BORDER_HOVER, DARK_SPECIAL } from "./dark-theme-table";

const CSS = resolve(process.cwd(), "src/app/globals.css");
const BEGIN = "/* BEGIN GENERATED DARK THEME (dark-theme-table) — لا تُحرَّر يدويًا */";
const END = "/* END GENERATED DARK THEME */";

const esc = (sel: string) => sel.replace(/\//g, "\\/");

const lines: string[] = [];
lines.push(BEGIN);
lines.push("/* أسطح مشبّعة شفافة فوق الخلفية الداكنة */");
for (const [k, v] of Object.entries(DARK_BG)) lines.push(`html.dark .${esc(`bg-${k}`)} { background-color: ${v}; }`);
lines.push("/* أسطح المرور (hover/focus) */");
for (const [k, v] of Object.entries(DARK_BG_HOVER)) {
  lines.push(`html.dark .hover\\:${esc(`bg-${k}`)}:hover { background-color: ${v}; }`);
  lines.push(`html.dark .focus\\:${esc(`bg-${k}`)}:focus { background-color: ${v}; }`);
}
lines.push("/* نصوص مُضاءة (WCAG AA على الأسطح الداكنة) */");
for (const [k, v] of Object.entries(DARK_TEXT)) lines.push(`html.dark .${esc(`text-${k}`)} { color: ${v}; }`);
lines.push("/* حدود مُعتمة */");
for (const [k, v] of Object.entries(DARK_BORDER)) lines.push(`html.dark .${esc(`border-${k}`)} { border-color: ${v}; }`);
lines.push("/* حدود المرور (hover/focus) */");
for (const [k, v] of Object.entries(DARK_BORDER_HOVER)) {
  lines.push(`html.dark .hover\\:${esc(`border-${k}`)}:hover { border-color: ${v}; }`);
  lines.push(`html.dark .focus\\:${esc(`border-${k}`)}:focus { border-color: ${v}; }`);
}
lines.push("/* حالات خاصة */");
for (const [sel, decl] of DARK_SPECIAL) lines.push(`${sel} { ${decl} }`);
lines.push(END);

const block = lines.join("\n");
let css = readFileSync(CSS, "utf8");

if (css.includes(BEGIN) && css.includes(END)) {
  const i = css.indexOf(BEGIN);
  const j = css.indexOf(END) + END.length;
  css = css.slice(0, i) + block + css.slice(j);
} else {
  /* أول تشغيل: استبدال الكتلة اليدوية القديمة كاملة */
  const startMarker = "/* ── تجاوزات دقيقة للوضع الداكن";
  const endMarker = "/* الطباعة تعود دائمًا للنمط الفاتح";
  const i = css.indexOf(startMarker);
  const j = css.indexOf(endMarker);
  if (i === -1 || j === -1 || j < i) {
    console.error("✗ لم أعثر على حدود الكتلة الداكنة القديمة — أوقف التنفيذ حمايةً.");
    process.exit(1);
  }
  css = css.slice(0, i) + block + "\n\n" + css.slice(j);
}

writeFileSync(CSS, css);
const rules = (block.match(/html\.dark/g) ?? []).length;
console.log(`✓ وُلّدت الطبقة الداكنة: ${rules} قاعدة بين الوسمين في src/app/globals.css`);
