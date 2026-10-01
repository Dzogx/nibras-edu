/**
 * gen-sample-docx — بناء عينات DOCX حقيقية محليًا (بلا شبكة، بلا حصة، بلا AI):
 *   المحرك المحلي (demo-engine) + قاعدة المعرفة (kb-memo) + المصدّر الفعلي (docx.ts).
 *
 * التشغيل:
 *   npx tsx scripts/gen-sample-docx.ts "1AM|sub-civ|3|2" out.docx [type]
 *   type: lesson_plan (افتراضي) | active_card | mind_map | activities | assessment | rubric
 *
 * الغرض: معرض مرجعي للمعلم والمراجعة دون دخول المنصة.
 */
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { Packer, type Document } from "docx";
import {
  lessonPlanDemo,
  objectivesDemo,
  competencyDemo,
  activeCardDemo,
  mindMapDemo,
  activitiesDemo,
  assessmentDemo,
  rubricDemo,
} from "../src/lib/ai/demo-engine";
import { applyKnowledgeBaseToMemo, kbConceptsOr } from "../src/services/kb-memo";
import {
  lessonPlanToDocx,
  activeCardToDocx,
  mindMapToDocx,
  activitiesToDocx,
  assessmentToDocx,
  rubricToDocx,
} from "../src/lib/export/docx";
import { getExtendedSituationByQuadruple } from "../src/data/curriculum-map-lookup";

const [quad, out, typeArg] = process.argv.slice(2);
if (!quad || !out) {
  console.error('الاستعمال: npx tsx scripts/gen-sample-docx.ts "1AM|sub-civ|3|2" out.docx [type]');
  process.exit(2);
}
const outPath: string = out;
const type = (typeArg ?? "lesson_plan") as
  | "lesson_plan" | "active_card" | "mind_map" | "activities" | "assessment" | "rubric";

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

const kbOk = kb; /* ملتقط بعد حارس null ليصل مُضيَّقًا إلى الإغلاق */
const durationMin = (Number((kbOk.duration ?? "").slice(0, 2)) || 2) * 60;
const meta = {
  country: "الجزائر",
  cycle: "التعليم المتوسط",
  level: LEVEL_NAME[levelShort] ?? levelShort,
  subject: SUBJECT_NAME[subjectKey] ?? subjectKey,
  unit: String(unitNumber),
  domain: "",
  sequence: "",
  title: kbOk.situationTitle,
  durationMin,
  learnerCount: 30,
  situationType: kbOk.isIntegration ? ("integration" as const) : ("learning" as const),
};
const objectives = objectivesDemo(meta, kbOk.competency);
const concepts = kbConceptsOr(kbOk, []);

async function main() {
  let doc: Document;
  let applied = "n/a (مورد حزمة، لا dailyMemo)";
  if (type === "lesson_plan") {
    const plan = lessonPlanDemo({ meta, objectives, competency: competencyDemo(meta), strategy: "brainstorming" });
    const report = applyKnowledgeBaseToMemo(plan, kbOk, {
      definitions: [],
      bankBlocks: [],
      cluster: kbOk.competency,
      subject: SUBJECT_NAME[subjectKey] ?? subjectKey,
      bankSourceLabel: "",
    });
    applied = report.applied.join(", ") || "لا شيء";
    doc = lessonPlanToDocx(plan);
  } else if (type === "active_card") {
    doc = activeCardToDocx(activeCardDemo({
      meta, strategy: "brainstorming",
      objective: objectives.cognitive?.[0]?.text ?? kbOk.competency,
    }));
  } else if (type === "mind_map") {
    doc = mindMapToDocx(mindMapDemo({ meta, objectives }));
  } else if (type === "activities") {
    doc = activitiesToDocx(activitiesDemo({ meta, objectives }));
  } else if (type === "assessment") {
    doc = assessmentToDocx(assessmentDemo({
      meta, objectives,
      options: { kind: "formative", questionCount: 5, totalPoints: 10, difficulty: "medium", durationMin: 20, bloom: "understand", types: [] },
    }));
  } else {
    doc = rubricToDocx(rubricDemo({
      task: `إنجاز مهمة مركبة حول: ${kbOk.situationTitle}`,
      level: meta.level,
      competency: kbOk.competency,
      criteriaCount: 4,
    }));
  }
  const buf = await Packer.toBuffer(doc);
  writeFileSync(resolve(process.cwd(), outPath), buf);
  console.log(`✓ ${outPath} [${type}] (${buf.length}B) — مفاهيم KB: ${concepts.length} | KB المطبقة: ${applied}`);
}
main();
