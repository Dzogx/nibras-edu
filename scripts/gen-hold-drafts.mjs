/**
 * gen-hold-drafts — يبني مسودات معلّقة (لا تُطبَّق) لقراري الأستاذ 1ج و12ب:
 *   1ج: قيم لكل وضعية مشتقة من مسودة القيم الرسمية (docs/evidence/values-proposal.md نفس المفاتيح).
 *   12ب: إضافة علامة الاستفهام لتعليمة استفهامية فقدتها في الأصل (1AM تاريخ م2 و2 تع2).
 * التشغيل: node scripts/gen-hold-drafts.mjs   ( idempotent )
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const map = JSON.parse(readFileSync(resolve(process.cwd(), "src/data/curriculum-map.json"), "utf-8"));
const LEVEL_CODE = { "السنة الأولى متوسط": "1AM", "السنة الثانية متوسط": "2AM", "السنة الثالثة متوسط": "3AM", "السنة الرابعة متوسط": "4AM" };

const VALUES = [
  ["الهوية الوطنية", ["الهوية", "الوطني", "وطنه"]],
  ["الاعتزاز بالانتماء", ["اعتزاز", "افتخار", "الانتماء"]],
  ["المواطنة", ["المواطنة", "المواطن الصالح"]],
  ["سيادة القانون", ["القانون"]],
  ["الديمقراطية والمشاركة", ["الديمقراط", "الانتخاب"]],
  ["حقوق الإنسان", ["حقوق"]],
  ["أداء الواجب", ["الواجب"]],
  ["التضامن والتكافل", ["التضامن", "تكافل"]],
  ["التسامح وتقبل الآخر", ["التسامح", "تقبل"]],
  ["تثمين التنوع الثقافي", ["التنوع"]],
  ["حماية البيئة", ["البيئة", "المستدامة"]],
  ["الحس التنموي", ["التنمية"]],
  ["قيمة العمل والإتقان", ["الإتقان"]],
  ["الحوار وحل الخلاف", ["الحوار"]],
  ["المسؤولية", ["المسؤولية"]],
  ["الذاكرة الوطنية", ["الذاكرة", "الشهداء", "المقاومة"]],
  ["السيادة الوطنية", ["السيادة"]],
];

/* ── 1ج: قيم لكل وضعية من نص كفاءتها ── */
const items1 = [];
for (const [level, subjects] of Object.entries(map))
  for (const [subject, wrap] of Object.entries(subjects))
    for (const unit of wrap.units) {
      const blob = unit.situations.map((s) => (s.competency || "") + " " + (s.compositeCompetency || "")).join(" ");
      const vals = [];
      for (const [name, keys] of VALUES)
        if (keys.some((k) => blob.includes(k))) vals.push(name);
      if (!vals.length) continue;
      for (const s of unit.situations)
        items1.push({
          level: LEVEL_CODE[level], subject, unitNumber: unit.unitNumber,
          situationNumber: s.situationNumber, situationTitle: s.situationTitle,
          patch: { values: vals.slice(0, 4) },
        });
    }
writeFileSync(resolve(process.cwd(), "scripts/patches/drafts/HOLD-teacher-1c-values.json"), JSON.stringify({
  _readme: [
    "مسودة معلّقة لقرار الأستاذ 1ج: قيم مشتقة بمفاتيح معتمدة من نصوص الكفاءات الرسمية (اقتباسات في docs/evidence/values-proposal.md).",
    "إن قال «1ج»: npx tsx scripts/apply-patch-batch.ts drafts/HOLD-teacher-1c-values ثم بذر وتحقق حي.",
    "القيم تُضاف لحقل values لكل وضعية (لا تُطبع في P9؛ تغذي سياق الأستاذ واقتراحات التحقق).",
  ],
  batch: "HOLD-teacher-1c", level: "MULTI", subject: "MULTI", expectedCount: items1.length, items: items1,
}, null, 2));
console.log("✓ HOLD-teacher-1c-values.json —", items1.length, "وضعية");

/* ── 12ب: علامة استفهام ناقصة ── */
const s22 = map["السنة الأولى متوسط"]["التاريخ"].units[1].situations[1];
const ins = JSON.parse(JSON.stringify(s22.instructions));
let fixed = 0;
for (const k of Object.keys(ins)) {
  const t = typeof ins[k] === "string" ? ins[k] : ins[k]?.text;
  if (t && (t.includes("ماهي") || t.includes("ما هي")) && !t.includes("؟")) {
    if (typeof ins[k] === "string") ins[k] = t.trim() + "؟";
    else ins[k].text = t.trim() + "؟";
    fixed++;
  }
}
writeFileSync(resolve(process.cwd(), "scripts/patches/drafts/HOLD-teacher-12b-question-mark.json"), JSON.stringify({
  _readme: [
    "مسودة معلّقة لقرار الأستاذ 12ب: إضافة «؟» لتعليمة استفهامية فقدت علامتها في الأصل (1AM تاريخ م2 و2، التعليمة الثانية).",
    "إن قال «12ب»: npx tsx scripts/apply-patch-batch.ts drafts/HOLD-teacher-12b-question-mark ثم بذر وتحقق حي.",
    "الدمج سطحي لذا يحمل الملف كائن التعليمات كاملًا بلا تغيير في بقية التعليمات.",
  ],
  batch: "HOLD-teacher-12b", level: "1AM", subject: "التاريخ", expectedCount: fixed,
  items: [{
    level: "1AM", subject: "التاريخ", unitNumber: 2, situationNumber: 2,
    situationTitle: s22.situationTitle, patch: { instructions: ins },
  }],
}, null, 2));
console.log("✓ HOLD-teacher-12b-question-mark.json — تعليمات مصححة:", fixed);
