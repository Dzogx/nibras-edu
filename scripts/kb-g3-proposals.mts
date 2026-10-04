/* مقترحات استبدال النصوص المبتورة (G3w) بجمل الكتاب الرسمية — فروق للاطلاع، بلا تطبيق */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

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
interface NT { norm: string; orig: number[] }
function normOf(text: string): NT {
  let norm = "";
  const orig: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const c = normChar(text[i]!);
    if (c) { norm += c; orig.push(i); }
  }
  return { norm, orig };
}

const map = JSON.parse(readFileSync(resolve(process.cwd(), "src/data/curriculum-map.json"), "utf8")) as Record<
  string,
  Record<string, { units: { unitNumber: number; situations: { situationNumber: number; instructions?: Record<string, { knowledge?: string }>; problemSituation?: { partial?: string } }[] }[] }>
>;
const LEVEL_AR: Record<string, string> = { "1AM": "السنة الأولى متوسط", "2AM": "السنة الثانية متوسط", "3AM": "السنة الثالثة متوسط", "4AM": "السنة الرابعة متوسط" };
const SUBJ_AR: Record<string, string> = { "sub-hist": "التاريخ", "sub-geo": "الجغرافيا", "sub-civ": "التربية المدنية" };
const books = JSON.parse(readFileSync(resolve(process.cwd(),"docs/evidence/corpus-books.json"), "utf8")) as { level: string; text: string }[];
const bookNT = new Map(books.map((b) => [b.level, normOf(b.text)]));

const report = JSON.parse(readFileSync(resolve(process.cwd(), "docs/evidence/kb-lint-report.json"), "utf8")) as { findings: { quadruple: string; code: string; field: string }[] };
const out: { quadruple: string; field: string; current: string; proposed: string; quality: string; overlap: number }[] = [];
let ok = 0;
for (const f of report.findings) {
  if (f.code !== "G3w") continue;
  const [lv, sb, un, sn] = f.quadruple.split("|");
  const sit = (map[LEVEL_AR[lv]!]?.[SUBJ_AR[sb]!]?.units ?? [])
    .find((u) => u.unitNumber === Number(un))
    ?.situations.find((s) => s.situationNumber === Number(sn));
  const path = f.field.split(".");
  const current =
    path[0] === "instructions" ? sit?.instructions?.[path[1]!]?.knowledge : path[0] === "problemSituation" ? sit?.problemSituation?.partial : undefined;
  if (typeof current !== "string") continue;
  /* الرأس: ما قبل أول نقطتين أو أول 25 محرفًا — مرساة فريدة في الكتاب */
  const head = (current.split(":")[0] ?? current.slice(0, 25)).trim().slice(0, 40);
  if (head.length < 8) continue;
  const nt = bookNT.get(lv);
  if (!nt) continue;
  const needle = normStr(head);
  const first = nt.norm.indexOf(needle);
  if (first < 0 || nt.norm.indexOf(needle, first + 1) >= 0) continue; // غير فريد
  let end = Math.min(nt.norm.length, first + needle.length + 600);
  for (let i = first + needle.length; i < end; i++) {
    const ch = nt.norm[i];
    if ((ch === "." || ch === "!" || ch === "؟" || ch === "\n") && i > first + needle.length + 20) { end = i; break; }
  }
  const proposed = nt ? nt.orig && books.find((b) => b.level === lv)!.text.slice(nt.orig[first]!, nt.orig[Math.min(end, nt.norm.length - 1)]! + 1).replace(/\s+/g, " ").trim() : "";
  if (proposed.length <= head.length || proposed.includes("...")) continue;
  /* جودة: تداخل المجموعات الكلميّة بين الحالي والمقترح — ضجيج استخراج القوائم يُعلم للمراجعة */
  const toks = (s: string) => new Set(s.split(/\s+/).map((w) => w.replace(/[^\u0600-\u06FF]/g, "")).filter((w) => w.length > 2));
  const a = toks(current);
  const b = toks(proposed);
  const inter = [...a].filter((w) => b.has(w)).length;
  const overlap = inter / Math.max(1, Math.min(a.size, b.size));
  out.push({ quadruple: f.quadruple, field: f.field, current, proposed, quality: overlap >= 0.6 ? "ok" : "review-manual", overlap: Math.round(overlap * 100) / 100 });
  ok++;
}
writeFileSync(resolve(process.cwd(), "docs/evidence/kb-g3-proposals.json"), JSON.stringify(out, null, 2));
console.log(`مقترحات G3w جاهزة للاطلاع: ${ok}/29`);
