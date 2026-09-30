/**
 * gen-sample-docx — بناء عينة DOCX حقيقية محليًا (بلا شبكة، بلا حصة، بلا AI):
 *   المحرك المحلي (demo-engine) + قاعدة المعرفة (kb-memo) + المصدّر الفعلي (docx.ts).
 *
 * التشغيل:
 *   npx tsx scripts/gen-sample-docx.ts "1AM|sub-civ|3|2" docs/samples/docx/1AM-civ-m3-w2.docx
 *
 * الغرض: عينات مرجعية للمعلم والمراجعة دون دخول المنصة.
 */
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { Packer } from "docx";
import { lessonPlanDemo, objectivesDemo, competencyDemo } from "../src/lib/ai/demo-engine";
import { applyKnowledgeBaseToMemo } from "../src/services/kb-memo";
import { lessonPlanToDocx } from "../src/lib/export/docx";
import { getExtendedSituationByQuadruple } from "../src/data/curriculum-map-lookup";

const [quad, out] = process.argv.slice(2);
if (!quad || !out) {
  console.error('الاستعمال: npx tsx scripts/gen-sample-docx.ts "1AM|sub-civ|3|2" out.docx');
  process.exit(2);
}
const outPath: string = out;
const parts = quad.split("|");
if (parts.length !== 4) {
  console.error("المفتاح الرباعي يجب أن يكون level|subject|unit|situation:", quad);
  process.exit(2);
}
const [levelShort, subjectKey, unitS, sitS] = parts as [string, string, string, string];
const unitNumber = Number(unitS);
const situationNumber = Number(sitS);

const LEVEL_NAME: Record<string, string> = {
  "1AM": "السنة الأولى متوسط",
  "2AM": "السنة الثانية متوسط",
  "3AM": "السنة الثالثة متوسط",
  "4AM": "السنة الرابعة متوسط",
};
const SUBJECT_NAME: Record<string, string> = {
  "sub-hist": "التاريخ",
  "sub-geo": "الجغرافيا",
  "sub-civ": "التربية المدنية",
};

const kb = getExtendedSituationByQuadruple(levelShort, subjectKey, unitNumber, situationNumber);
if (!kb) {
  console.error("لا وضعية بهذا المفتاح الرباعي:", quad);
  process.exit(2);
}

const durationMin = (Number((kb.duration ?? "").slice(0, 2)) || 2) * 60;
const meta = {
  country: "الجزائر",
  cycle: "التعليم المتوسط",
  level: LEVEL_NAME[levelShort] ?? levelShort,
  subject: SUBJECT_NAME[subjectKey] ?? subjectKey,
  unit: String(unitNumber),
  domain: "",
  sequence: "",
  title: kb.situationTitle,
  durationMin,
  learnerCount: 30,
  situationType: kb.isIntegration ? ("integration" as const) : ("learning" as const),
};

const plan = lessonPlanDemo({
  meta,
  objectives: objectivesDemo(meta, kb.competency),
  competency: competencyDemo(meta),
  strategy: "brainstorming",
});

const report = applyKnowledgeBaseToMemo(plan, kb, {
  definitions: [],
  bankBlocks: [],
  cluster: kb.competency,
  subject: SUBJECT_NAME[subjectKey] ?? subjectKey,
  bankSourceLabel: "",
});

async function main() {
  const doc = lessonPlanToDocx(plan);
  const buf = await Packer.toBuffer(doc);
  writeFileSync(resolve(process.cwd(), outPath), buf);
  console.log(
    `✓ ${outPath} (${buf.length}B) — حقول KB المطبقة: ${report.applied.join(", ") || "لا شيء"}`,
  );
}
main();
