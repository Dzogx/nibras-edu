/* ============================================================
 * حملة إكمال الـ57 تحذيرًا — بمصدر رسمي فقط، بلا تأليف
 *  - G3w (نص مبتور بـ«...»): يُكمل من مذكرة المنهاج الرسمية إن كان
 *    البادئ فريدًا فيها؛ وإلا يُترك التحذير معلَنًا.
 *  - C1w (بلا مفاهيم): تُستخرج من سطر «المفاهيم الأساسية» في المذكرة
 *    الرسمية المطابقة؛ وإن غاب السطر يُترك التحذير.
 * الخرج: دفعات scripts/patches/kb-complete-*.json تُمرر على
 *        apply-patch-batch (حقول إثراء فقط — الرسمية مجمّدة).
 * ============================================================ */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { CURRICULUM_CONTENT } from "../src/data/curriculum-content";

interface Finding { quadruple: string; field: string; code: string; snippet: string }
interface Sit {
  situationNumber: number;
  situationTitle: string;
  instructions?: Record<string, { knowledge?: string }>;
  problemSituation?: { partial?: string };
  concepts?: string[];
}
type Unit = { unitNumber: number; unitTitle: string; situations: Sit[] };
type KbMap = Record<string, Record<string, Unit[]>>;

const map = JSON.parse(readFileSync(resolve(process.cwd(), "src/data/curriculum-map.json"), "utf8")) as KbMap;
const report = JSON.parse(readFileSync(resolve(process.cwd(), "docs/evidence/kb-lint-report.json"), "utf8")) as {
  findings: Finding[];
};

/* الفهرس الرباعي للوصول السريع (مفاتيح الخريطة بالعربية → نحوّلها رموزًا) */
const LEVEL_CODE: Record<string, string> = {
  "السنة الأولى متوسط": "1AM",
  "السنة الثانية متوسط": "2AM",
  "السنة الثالثة متوسط": "3AM",
  "السنة الرابعة متوسط": "4AM",
};
const SUBJECT_CODE: Record<string, string> = {
  "التاريخ": "sub-hist",
  "الجغرافيا": "sub-geo",
  "التربية المدنية": "sub-civ",
};
const byQuad = new globalThis.Map<string, Sit>();
const unitsByCode = new globalThis.Map<string, Unit>();
for (const [levelAr, subjects] of Object.entries(map)) {
  for (const [subjectAr, wrap] of Object.entries(subjects)) {
    const lv = LEVEL_CODE[levelAr] ?? levelAr;
    const sb = SUBJECT_CODE[subjectAr] ?? subjectAr;
    for (const u of (wrap as { units: Unit[] }).units) {
      unitsByCode.set(`${lv}|${sb}|${u.unitNumber}`, u);
      for (const s of u.situations) {
        byQuad.set(`${lv}|${sb}|${u.unitNumber}|${s.situationNumber}`, s);
      }
    }
  }
}

/* نصوص المذكرات الرسمية لكل مستوى+مادة + مصدر نظيف اختياري (--corpus file.json)
   الشكل: [{ "level": "1AM", "subject": "sub-hist", "text": "…نص الأستاذ النظيف…" }]
   حتى يصل مصدر نظيف من الأستاذ تبقى التحذيرات معلنة بلا لمس. */
const corpusArg = process.argv[process.argv.indexOf("--corpus") + 1];
let extra: { level: string; subject: string; text: string }[] = [];
if (corpusArg && corpusArg !== "undefined") {
  try {
    extra = JSON.parse(readFileSync(resolve(process.cwd(), corpusArg), "utf8"));
  } catch {
    extra = [];
  }
}
const memos = [
  ...CURRICULUM_CONTENT.map((c) => ({
    level: c.level,
    subject: c.subject === "تاريخ" ? "sub-hist" : c.subject === "جغرافيا" ? "sub-geo" : "sub-civ",
    title: c.fullText,
  })),
  ...extra.map((e) => ({ level: e.level, subject: e.subject, title: e.text })),
];

function memoTexts(level: string, subject: string): string[] {
  return memos
    .filter((m) => m.level === level && (m.subject === subject || m.subject === "*"))
    .map((m) => m.title);
}

/* مطبعة تطبيع مع خريطة فهارس إلى النص الأصلي (نصوص المذكرات ممسوحة ضوئيًا) */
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
interface NormText { norm: string; orig: number[] }
const normCache = new globalThis.Map<string, NormText>();
function normOf(text: string): NormText {
  const hit = normCache.get(text);
  if (hit) return hit;
  let norm = "";
  const orig: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const c = normChar(text[i]!);
    if (c) { norm += c; orig.push(i); }
  }
  const v = { norm, orig };
  normCache.set(text, v);
  return v;
}
function normStr(s: string): string {
  let out = "";
  for (const ch of s) out += normChar(ch);
  return out;
}

/** إكمال نص مبتور: بادئ فريد (مطبّع) في المصدر الرسمي ثم قطع عند نهاية الجملة */
function completeTruncated(value: string, texts: string[]): string | null {
  const prefix = value.replace(/\s*\.\.\.\s*$/, "").trim();
  if (prefix.length < 30) return null;
  const needle = normStr(prefix.slice(0, 70));
  const hits: { nt: NormText; text: string; idx: number }[] = [];
  for (const t of texts) {
    const nt = normOf(t);
    const idx = nt.norm.indexOf(needle);
    if (idx >= 0) hits.push({ nt, text: t, idx });
  }
  if (hits.length !== 1) return null; // غموض = لا لمس
  const { nt, text, idx } = hits[0]!;
  let endNorm = -1;
  const scanFrom = idx + needle.length;
  const limit = Math.min(nt.norm.length, scanFrom + 600);
  for (let i = scanFrom; i < limit; i++) {
    const ch = nt.norm[i];
    if ((ch === "." || ch === "!" || ch === "؟" || ch === "\n") && i > scanFrom + 20) { endNorm = i; break; }
  }
  if (endNorm < 0) endNorm = Math.min(nt.norm.length - 1, scanFrom + 400);
  const origStart = nt.orig[idx]!;
  const origEnd = nt.orig[endNorm]!;
  const out = text.slice(origStart, origEnd + 1).replace(/\s+/g, " ").trim();
  if (out.includes("...") || out.length <= prefix.length) return null;
  if (normStr(out).startsWith(normStr(prefix.slice(0, 40))) === false) return null;
  return out;
}

/** استخراج المفاهيم من سطر رسمي (مطبّع) في المذكرة المطابقة */
const STOP_WORDS = ["المنتوج", "التعليمه", "الكفاءه", "مرحله", "النشاط", "الوضعيه"].map(normStr);
function extractConcepts(level: string, subject: string, sitTitle: string, unitTitle: string): string[] {
  const marker = normStr("المفاهيم الأساسية");
  for (const t of memoTexts(level, subject)) {
    const nt = normOf(t);
    if (!nt.norm.includes(normStr(sitTitle)) && !nt.norm.includes(normStr(unitTitle))) continue;
    const at = nt.norm.indexOf(marker);
    if (at < 0) continue;
    let end = Math.min(nt.norm.length, at + marker.length + 400);
    for (let i = at + marker.length; i < end; i++) {
      if (nt.norm[i] === "\n" || STOP_WORDS.some((w) => nt.norm.startsWith(w, i))) { end = i; break; }
    }
    const raw = t.slice(nt.orig[at]!, nt.orig[Math.min(end, nt.norm.length - 1)]! + 1);
    const parts = raw
      .replace(/المفاهيم الأساسية[:：]?\s*/, "")
      .split(/[-–—،,;•*]+/)
      .map((x) => x.trim())
      .filter((x) => x.length >= 2 && x.length <= 50);
    const uniq = [...new Set(parts)];
    if (uniq.length >= 2) return uniq.slice(0, 8);
  }
  return [];
}

/* تجميع الإصلاحات لكل دفعة (مستوى+مادة+مقطع) */
interface Item { situationNumber: number; situationTitle: string; patch: Record<string, unknown> }
const batches = new Map<string, { level: string; subject: string; unitNumber: number; unitTitle: string; items: Map<number, Item> }>();

let g3Total = 0, g3Fixed = 0, c1Total = 0, c1Fixed = 0;
const skipped: string[] = [];

for (const f of report.findings) {
  const [level, subject, unitS, sitS] = f.quadruple.split("|");
  const unitNumber = Number(unitS);
  const sit = byQuad.get(f.quadruple);
  if (!sit) { skipped.push(`${f.quadruple} (لا وضعية)`); continue; }
  const key = `${level}|${subject}|${unitNumber}`;
  const getBatch = () => {
    let b = batches.get(key);
    if (!b) {
      const unit = unitsByCode.get(key);
      b = { level: level!, subject: subject!, unitNumber, unitTitle: unit?.unitTitle ?? "", items: new Map() };
      batches.set(key, b);
    }
    return b;
  };
  const getItem = () => {
    const b = getBatch();
    let it = b.items.get(sit.situationNumber);
    if (!it) {
      it = { situationNumber: sit.situationNumber, situationTitle: sit.situationTitle, patch: {} };
      b.items.set(sit.situationNumber, it);
    }
    return it;
  };

  if (f.code === "G3w") {
    g3Total++;
    const path = f.field.split("."); // instructions.second.knowledge | problemSituation.partial
    const current =
      path[0] === "instructions"
        ? sit.instructions?.[path[1]!]?.knowledge
        : path[0] === "problemSituation"
          ? sit.problemSituation?.partial
          : undefined;
    if (typeof current !== "string") { skipped.push(`${f.quadruple} ${f.field} (لا قيمة)`); continue; }
    const done = completeTruncated(current, memoTexts(level!, subject!));
    if (!done) { skipped.push(`${f.quadruple} ${f.field} (بادئ غير فريد/بلا مصدر)`); continue; }
    const it = getItem();
    if (path[0] === "instructions") {
      it.patch.instructions = { ...(it.patch.instructions as Record<string, unknown> ?? {}), [path[1]!]: { knowledge: done } };
    } else {
      it.patch.problemSituation = { ...(it.patch.problemSituation as Record<string, unknown> ?? {}), partial: done };
    }
    g3Fixed++;
  }

  if (f.code === "C1w" && f.field === "concepts") {
    c1Total++;
    const unit = unitsByCode.get(`${level}|${subject}|${unitNumber}`);
    const concepts = extractConcepts(level!, subject!, sit.situationTitle, unit?.unitTitle ?? "");
    if (concepts.length < 2) { skipped.push(`${f.quadruple} concepts (لا سطر مفاهيم رسمي)`); continue; }
    getItem().patch.concepts = concepts;
    c1Fixed++;
  }
}

let n = 0;
for (const [key, b] of batches) {
  n++;
  const name = `kb-complete-${key.replace(/\|/g, "-")}`;
  writeFileSync(
    resolve(process.cwd(), `scripts/patches/${name}.json`),
    JSON.stringify(
      {
        _readme: "حملة إكمال 2026-10-04: إكمال نصوص مبتورة واستخراج مفاهيم من المذكرات الرسمية فقط — بادئ فريد وإلا تُرك التحذير",
        batch: name,
        level: b.level,
        subject: b.subject,
        unitNumber: b.unitNumber,
        unitTitle: b.unitTitle,
        expectedCount: b.items.size,
        items: [...b.items.values()],
      },
      null,
      2,
    ),
  );
}

console.log(`G3w: ${g3Fixed}/${g3Total} قابل للإكمال من مصدر فريد`);
console.log(`C1w: ${c1Fixed}/${c1Total} لها سطر مفاهيم رسمي`);
console.log(`دفعات مكتوبة: ${n}`);
console.log(`تُركت معلنة: ${skipped.length}`);
writeFileSync("docs/evidence/kb-complete-skipped.json", JSON.stringify(skipped, null, 2));
