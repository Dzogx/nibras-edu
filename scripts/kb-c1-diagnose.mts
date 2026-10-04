/* تشخيص الـC1w المتبقية: أين يقف كل استخراج؟ (قراءة فقط) */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { CURRICULUM_CONTENT } from "../src/data/curriculum-content";

const DIAC = /[\u064B-\u065F\u0670\u0640]/;
function normChar(ch: string): string {
  if (DIAC.test(ch)) return "";
  if (ch === "أ" || ch === "إ" || ch === "آ") return "ا";
  if (ch === "ى") return "ي";
  if (ch === "ة") return "ه";
  if (ch === "ؤ") return "و";
  if (ch === "ئ") return "ي";
  return ch.toLowerCase();
}
const normStr = (s: string) => [...s].map(normChar).join("");

const map = JSON.parse(readFileSync(resolve(process.cwd(), "src/data/curriculum-map.json"), "utf8")) as Record<
  string,
  Record<string, { units: { unitNumber: number; unitTitle: string; situations: { situationNumber: number; situationTitle: string; concepts?: string[] }[] }[] }>
>;
const LEVEL_AR: Record<string, string> = { "1AM": "السنة الأولى متوسط", "2AM": "السنة الثانية متوسط", "3AM": "السنة الثالثة متوسط", "4AM": "السنة الرابعة متوسط" };
const books = JSON.parse(readFileSync(resolve(process.cwd(),"docs/evidence/corpus-books.json"), "utf8")) as { level: string; text: string }[];
const bookNorm = new Map(books.map((b) => [b.level, normStr(b.text)]));

const report = JSON.parse(readFileSync(resolve(process.cwd(), "docs/evidence/kb-lint-report.json"), "utf8")) as { findings: { quadruple: string; code: string; field: string }[] };
const marker = normStr("المفاهيم الأساسية");
let hasLine = 0, noAnchor = 0;
for (const f of report.findings) {
  if (f.code !== "C1w") continue;
  const [lv, sb, un, sn] = f.quadruple.split("|");
  const unit = (map[LEVEL_AR[lv]!]?.[sb === "sub-hist" ? "التاريخ" : sb === "sub-geo" ? "الجغرافيا" : "التربية المدنية"]?.units ?? []).find((u) => u.unitNumber === Number(un));
  const sit = unit?.situations.find((s) => s.situationNumber === Number(sn));
  const bn = bookNorm.get(lv) ?? "";
  const anchorSit = bn.includes(normStr(sit?.situationTitle ?? "§§"));
  const anchorUnit = bn.includes(normStr(unit?.unitTitle ?? "§§"));
  const at = bn.indexOf(marker);
  const lineAnywhere = at >= 0;
  /* هل يوجد سطر مفاهيم بعد مرساة الوحدة/الوضعية ضمن 4000 محرف؟ */
  const anchorIdx = bn.indexOf(normStr(sit?.situationTitle ?? "§§"));
  const lineAfter = anchorIdx >= 0 ? bn.indexOf(marker, anchorIdx) >= 0 && bn.indexOf(marker, anchorIdx) - anchorIdx < 6000 : false;
  if (!anchorSit && !anchorUnit) { noAnchor++; console.log(`${f.quadruple} — العنوان/المقطع غير موجودين في كتاب المستوى`); }
  else if (!lineAfter) { hasLine++; console.log(`${f.quadruple} — مرساة موجودة لكن لا سطر «المفاهيم الأساسية» قريبًا منها`); }
  else console.log(`${f.quadruple} — سطر موجود والاستخراج فشل (تقسيم/توقف)`);
}
console.log(`خلاصة: بلا مرساة=${noAnchor} | بلا سطر قريب=${hasLine} | الباقي فشل تقسيم`);
void CURRICULUM_CONTENT;
