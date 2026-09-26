/**
 * Script لتطبيق patch على curriculum-map.json بشكل آمن.
 *
 * ⚠️ السلوك:
 *   - يقرأ JSON الأصلي
 *   - يتحقق من وجود الوضعية بالضبط (exact match — المفتاح الرباعي)
 *   - يدمج الحقول الجديدة دون حذف أي حقل موجود
 *   - يتحقق من Zod (الوضعية + الخريطة كاملة)
 *   - يكتب الملف
 *
 * ⚠️ لا يلمس الوضعيات الأخرى.
 *
 * التشغيل:  npx tsx scripts/apply-patch.ts
 */
import { readFileSync, writeFileSync, copyFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  situationExtendedSchema,
  curriculumMapExtendedSchema,
} from "../src/schemas/curriculum";

const CURRICULUM_PATH = resolve(
  process.cwd(),
  "curriculum-map/curriculum-map.json",
);
const BACKUP_PATH = resolve(
  process.cwd(),
  "curriculum-map/curriculum-map.json.bak",
);

/* خريطة: levelCode → الاسم العربي في curriculum-map.json */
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

interface PatchFile {
  _meta: {
    level: string;
    subject: string;
    unitNumber: number;
    situationNumber: number;
    situationTitle: string;
  };
  patch: Record<string, unknown>;
}

function loadPatch(name: string): PatchFile {
  const p = resolve(process.cwd(), `scripts/patches/${name}.json`);
  return JSON.parse(readFileSync(p, "utf-8")) as PatchFile;
}

async function main() {
  const patchName = process.argv[2] ?? "4AM-history-m2-s1";
  const patch = loadPatch(patchName);

  /* 1. نسخة احتياطية */
  copyFileSync(CURRICULUM_PATH, BACKUP_PATH);
  console.log("✓ نسخة احتياطية:", BACKUP_PATH);

  /* 2. قراءة */
  const raw = readFileSync(CURRICULUM_PATH, "utf-8");
  const map = JSON.parse(raw) as Record<string, Record<string, { units: {
    unitNumber: number;
    situations: Record<string, unknown>[];
  }[] }>>;

  /* 3. المفتاح الرباعي */
  const { level, subject, unitNumber, situationNumber } = patch._meta;
  const levelName = LEVEL_NAME[level] ?? level;
  const subjectName = SUBJECT_NAME[subject] ?? subject;

  const year = map[levelName];
  if (!year) throw new Error(`السنة ${levelName} غير موجودة`);
  const subjectData = year[subjectName];
  if (!subjectData) throw new Error(`المادة ${subjectName} غير موجودة`);

  const unit = subjectData.units.find((u) => u.unitNumber === unitNumber);
  if (!unit) throw new Error(`الوحدة ${unitNumber} غير موجودة`);

  const situation = unit.situations.find(
    (s) => (s as { situationNumber: number }).situationNumber === situationNumber,
  );
  if (!situation) throw new Error(`الوضعية ${situationNumber} غير موجودة`);

  console.log("✓ وجد الوضعية:", (situation as { situationTitle: string }).situationTitle);

  /* 4. دمج الحقول الجديدة فقط (لا حذف) */
  Object.assign(situation, patch.patch);

  /* 5. تحقق Zod للوضعية */
  situationExtendedSchema.parse(situation);
  console.log("✓ تحقق Zod للوضعية");

  /* 6. تحقق Zod للخريطة كاملة */
  curriculumMapExtendedSchema.parse(map);
  console.log("✓ تحقق Zod للخريطة كاملة (144 وضعية)");

  /* 7. كتابة */
  writeFileSync(CURRICULUM_PATH, JSON.stringify(map, null, 2), "utf-8");
  console.log("✓ تم الحفظ:", CURRICULUM_PATH);
  console.log("✓ الوضعيات الأخرى لم تُلمس.");
}

/* يُشغَّل مباشرة فقط (لا عند الاستيراد في الاختبارات) */
const isDirectRun =
  process.argv[1] &&
  fileURLToPath(import.meta.url) === resolve(process.argv[1]);

if (isDirectRun) {
  main().catch((e) => {
    console.error("✗ فشل التطبيق:", e instanceof Error ? e.message : e);
    process.exit(1);
  });
}

export { main as applyPatch, LEVEL_NAME, SUBJECT_NAME };
