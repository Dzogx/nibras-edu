/**
 * تطبيق دفعة patches على curriculum-map.json — ذرّي (all-or-nothing).
 *
 * ⚠️ المبادئ الحاكمة (من ميثاق المنهج):
 *   1. المفتاح الرباعي فقط: level + subject + unitNumber + situationNumber.
 *   2. لا مطابقة غامضة: عنوان الوضعية في _meta يجب أن يطابق عنوانها في
 *      الخريطة حرفيًا (بعد trim) — وإلا رُفضت الدفعة. هذا يمنع نقل عناصر
 *      بين المقاطع أو الترقيم الخاطئ.
 *   3. الإثراء إضافةٌ فقط: الحقول المسموحة هي حقول قاعدة المعرفة الثمانية.
 *      أي محاولة لتعديل حقل رسمي (competency، learningElements، sources،
 *      situationTitle…) تُرفض إلا بإقرار صريح:
 *        _meta.allowOfficialFieldEdit + _meta.justification
 *   4. الذرّية: تُفحص كل البatches وتُدمج في نسخة ذاكرة، ثم Zod للوضعية
 *      وللخريطة كاملة، ثم الكتابة مرة واحدة. إن فشل أيpatch → لا يُكتب شيء.
 *   5. لا انحراف بين النسختين: يُكتب curriculum-map/ و src/data/ معًا
 *      ويُتحقق من تطابقهما بايت ببايت.
 *
 * التشغيل:
 *   npx tsx scripts/apply-patch-batch.ts 4AM-batch-1
 *   npx tsx scripts/apply-patch-batch.ts 4AM-batch-1 --dry   (بلا كتابة)
 */
import { readFileSync, writeFileSync, copyFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  situationExtendedSchema,
  curriculumMapExtendedSchema,
  SITUATION_ENRICHMENT_FIELDS,
  SITUATION_OFFICIAL_FIELDS,
} from "../src/schemas/curriculum";
import { LEVEL_NAME, SUBJECT_NAME } from "./apply-patch";

/* ── المسارات ─────────────────────────────────────────────────────────── */
const CURRICULUM_PATH = resolve(
  process.cwd(),
  "curriculum-map/curriculum-map.json",
);
const MIRROR_PATH = resolve(process.cwd(), "src/data/curriculum-map.json");
const BACKUP_PATH = resolve(process.cwd(), "curriculum-map/curriculum-map.json.bak");

/* ── حقول قاعدة المعرفة والحقول الرسمية — من المخطط (مصدر حقيقة واحد) ── */
export const ENRICHABLE_FIELDS = SITUATION_ENRICHMENT_FIELDS;

/** الحقول الرسمية التي لا تُمسّ إلا بإقرار صريح */
export const OFFICIAL_FIELDS = SITUATION_OFFICIAL_FIELDS;

/* ── توحيد المفتاح الرباعي ───────────────────────────────────────────────
 * المرسل قد يكتب المادة بالاسم («التاريخ») أو بالرمز («sub-hist»).
 * التقرير والدليل يعتمدان الرمز دائمًا — مفتاح واحد لا لبس فيه. */
const SUBJECT_CODE: Record<string, string> = {
  "التاريخ": "sub-hist",
  "الجغرافيا": "sub-geo",
  "التربية المدنية": "sub-civ",
};

/** مفتاح رباعي موحّد: level|subjectCode|unit|situation */
export function quadrupleOf(m: PatchMeta): string {
  return `${m.level}|${SUBJECT_CODE[m.subject] ?? m.subject}|${m.unitNumber}|${m.situationNumber}`;
}

/* ── الأنواع ──────────────────────────────────────────────────────────── */
export interface PatchMeta {
  level: string;
  subject: string;
  unitNumber: number;
  situationNumber: number;
  situationTitle: string;
  unitTitle?: string;
  source?: string;
  /** إقرار صريح بتعديل حقل رسمي — لا يُقبل بلا justification */
  allowOfficialFieldEdit?: string[];
  justification?: string;
}

export interface BatchPatchEntry {
  _meta: PatchMeta;
  patch: Record<string, unknown>;
  /**
   * حقول إثراء تُحذف صراحةً (تصحيح منهجي مُقرَّر).
   * ⚠️ لا يجوز أن تمسّ حقلًا رسميًّا — الحرص نفسه الذي على الإضافة.
   */
  _remove?: string[];
}

export interface BatchFile {
  _batch?: { name?: string; source?: string; expectedCount?: number };
  patches: BatchPatchEntry[];
}

export interface ReportEntry {
  quadruple: string;
  situationTitle: string;
  unitTitle: string;
  enrichedFields: string[];
  officialFieldsEdited: string[];
  removedFields: string[];
  counts: {
    concepts: number;
    values: number;
    bloomTags: number;
    supports: number;
  };
  wasAlreadyEnriched: boolean;
}

export interface BatchResult {
  map: unknown;
  report: ReportEntry[];
}

type Situation = Record<string, unknown> & {
  situationNumber: number;
  situationTitle: string;
};
type Unit = { unitNumber: number; unitTitle?: string; situations: Situation[] };
type SubjectBlock = { units: Unit[] };
type CurriculumMap = Record<string, Record<string, SubjectBlock>>;

/* ── البحث بالمفتاح الرباعي (بلا أي includes) ─────────────────────────── */
function locate(
  map: CurriculumMap,
  meta: PatchMeta,
): { situation: Situation; unit: Unit } {
  const levelName = LEVEL_NAME[meta.level] ?? meta.level;
  const subjectName = SUBJECT_NAME[meta.subject] ?? meta.subject;

  const year = map[levelName];
  if (!year) throw new Error(`المستوى «${levelName}» غير موجود في الخريطة`);

  const subjectBlock = year[subjectName];
  if (!subjectBlock)
    throw new Error(`المادة «${subjectName}» غير موجودة تحت «${levelName}»`);

  const unit = subjectBlock.units.find(
    (u) => u.unitNumber === meta.unitNumber,
  );
  if (!unit)
    throw new Error(
      `المقطع ${meta.unitNumber} غير موجود في «${levelName} / ${subjectName}»`,
    );

  if (meta.unitTitle && (unit.unitTitle ?? "").trim() !== meta.unitTitle.trim())
    throw new Error(
      `عنوان المقطع لا يطابق: في _meta «${meta.unitTitle}» وفي الخريطة «${unit.unitTitle}»`,
    );

  const situation = unit.situations.find(
    (s) => s.situationNumber === meta.situationNumber,
  );
  if (!situation)
    throw new Error(
      `الوضعية ${meta.situationNumber} غير موجودة في المقطع ${meta.unitNumber}`,
    );

  /* الحارس الأهم: التطابق الحرفي للعنوان — يمنع الترقيم الخاطئ ونقل العناصر */
  if (situation.situationTitle.trim() !== meta.situationTitle.trim())
    throw new Error(
      `عنوان الوضعية لا يطابق المفتاح الرباعي — رُفضت الدفعة.\n` +
        `   المفتاح: ${meta.level}|${meta.subject}|م${meta.unitNumber}|و${meta.situationNumber}\n` +
        `   في _meta: «${meta.situationTitle}»\n` +
        `   في الخريطة: «${situation.situationTitle}»`,
    );

  return { situation, unit };
}

/* ── فحص قائمة الحذف الصريح ─────────────────────────────────────────────
 * الحذف أداة تصحيح منهجي للإثراء وحده: حقول KB الثمانية فقط.
 * حذف حقل رسمي (competency، learningElements، situationTitle…) مرفوض قطعًا —
 * البرنامج الرسمي لا يُمسّ، تمامًا كما في الإضافة.
 * ─────────────────────────────────────────────────────────────────────── */
export function auditRemovals(entry: BatchPatchEntry): string[] {
  const list = entry._remove ?? [];
  if (list.length === 0) return [];
  const illegal = list.filter(
    (f) => !(ENRICHABLE_FIELDS as readonly string[]).includes(f),
  );
  if (illegal.length > 0)
    throw new Error(
      `_remove لا يجوز أن يمسّ حقولًا رسمية أو غير معروفة: ${illegal.join("، ")} — ` +
        `المسموح حذفه: ${ENRICHABLE_FIELDS.join("، ")}`,
    );
  return [...new Set(list)];
}

/* ── فحص حقول الـ patch ───────────────────────────────────────────────── */
function auditPatchFields(entry: BatchPatchEntry): {
  enriched: string[];
  official: string[];
} {
  const { _meta, patch } = entry;
  const keys = Object.keys(patch);
  /* patch فارغ مقبول إن صاحبه حذف صريح (تصحيح منهجي بلا إضافة) */
  if (keys.length === 0 && (entry._remove ?? []).length === 0)
    throw new Error("patch فارغ — لا شيء ليُثري ولا _remove ليُحذف");

  const enriched: string[] = [];
  const official: string[] = [];
  const unknown: string[] = [];

  for (const k of keys) {
    if ((ENRICHABLE_FIELDS as readonly string[]).includes(k)) enriched.push(k);
    else if ((OFFICIAL_FIELDS as readonly string[]).includes(k)) official.push(k);
    else unknown.push(k);
  }

  if (unknown.length > 0)
    throw new Error(
      `حقول غير معروفة في الـ schema: ${unknown.join("، ")} — ` +
        `المسموح: ${[...ENRICHABLE_FIELDS, ...OFFICIAL_FIELDS].join("، ")}`,
    );

  if (official.length > 0) {
    const allowed = _meta.allowOfficialFieldEdit ?? [];
    const notAllowed = official.filter((f) => !allowed.includes(f));
    if (notAllowed.length > 0)
      throw new Error(
        `محاولة تعديل حقل رسمي (${notAllowed.join("، ")}) بلا إقرار. ` +
          `الإثراء إضافةٌ فقط — إن كان التعديل مقصودًا فأضف ` +
          `_meta.allowOfficialFieldEdit و _meta.justification.`,
      );
    if (!_meta.justification || _meta.justification.trim().length < 10)
      throw new Error(
        `تعديل حقل رسمي (${official.join("، ")}) يتطلب _meta.justification موثّقًا`,
      );
  }

  return { enriched, official };
}

/* ── التطبيق الذرّي ───────────────────────────────────────────────────── */
export function applyBatchToMap(
  mapInput: unknown,
  rawBatch: BatchFile | RawBatchFile,
): BatchResult {
  const batch = normalizeBatchFile(rawBatch);
  if (!Array.isArray(batch.patches))
    throw new Error("ملف الدفعة غير صالح: مصفوفة patches مفقودة");
  if (batch.patches.length === 0) throw new Error("الدفعة فارغة");

  const expected = batch._batch?.expectedCount;
  if (typeof expected === "number" && expected !== batch.patches.length)
    throw new Error(
      `عدد الـ patches (${batch.patches.length}) لا يطابق expectedCount (${expected})`,
    );

  /* لا مفتاح رباعي مكرر داخل الدفعة الواحدة */
  const seen = new Set<string>();
  for (const p of batch.patches) {
    const m = p._meta;
    const key = `${m.level}|${m.subject}|${m.unitNumber}|${m.situationNumber}`;
    if (seen.has(key))
      throw new Error(`مفتاح رباعي مكرر داخل الدفعة: ${key}`);
    seen.add(key);
  }

  /* نسخة عميقة — لا تلمس الأصل حتى تنجح الدفعة كلها */
  const map = JSON.parse(JSON.stringify(mapInput)) as CurriculumMap;
  const report: ReportEntry[] = [];

  /* 1) تحديد المواقع وفحص الحقول أولًا (فشل مبكر قبل أي دمج) */
  const located = batch.patches.map((entry) => {
    const { situation, unit } = locate(map, entry._meta);
    const fields = auditPatchFields(entry);
    const removals = auditRemovals(entry); /* فشل مبكر قبل أي دمج */
    return { entry, situation, unit, fields, removals };
  });

  /* 2) الدمج + تحقق Zod لكل وضعية */
  for (const { entry, situation, unit, fields, removals } of located) {
    const wasAlreadyEnriched = situation.problemSituation != null;
    Object.assign(situation, entry.patch);
    for (const f of removals) delete situation[f];
    situationExtendedSchema.parse(situation);

    const supports = situation.supports as Record<string, unknown> | undefined;
    report.push({
      quadruple: quadrupleOf(entry._meta),
      situationTitle: situation.situationTitle,
      unitTitle: unit.unitTitle ?? "",
      enrichedFields: fields.enriched,
      officialFieldsEdited: fields.official,
      removedFields: removals,
      counts: {
        concepts: Array.isArray(situation.concepts) ? situation.concepts.length : 0,
        values: Array.isArray(situation.values) ? situation.values.length : 0,
        bloomTags: Array.isArray(situation.bloomTags)
          ? situation.bloomTags.length
          : 0,
        supports: supports ? Object.keys(supports).length : 0,
      },
      wasAlreadyEnriched,
    });
  }

  /* 3) تحقق Zod للخريطة كاملة — قبل أي كتابة */
  curriculumMapExtendedSchema.parse(map);

  return { map, report };
}

/* ── صيغتا ملف الدفعة ───────────────────────────────────────────────────
 * أ) صيغة الأستاذ:  { batch, level, subject, unitNumber, unitTitle, items:[…] }
 *    حيث يحمل كل item: situationNumber, situationTitle, patch
 *    (وقيم المستوى/المادة/المقطع تُورَّث من رأس الدفعة إن لم تُذكر)
 * ب) صيغة القالب:   { _batch:{…}, patches:[{ _meta:{…}, patch:{…} }] }
 * كلتاهما تُطبَّع إلى BatchFile واحدة — لا فرق في الحرّاسات.
 * ─────────────────────────────────────────────────────────────────────── */
export interface RawBatchItem {
  level?: string;
  subject?: string;
  unitNumber?: number;
  unitTitle?: string;
  situationNumber: number;
  situationTitle: string;
  source?: string;
  patch: Record<string, unknown>;
  _remove?: string[];
}

export interface RawBatchFile {
  batch?: string;
  name?: string;
  source?: string;
  expectedCount?: number;
  level?: string;
  subject?: string;
  unitNumber?: number;
  unitTitle?: string;
  items?: RawBatchItem[];
  _batch?: BatchFile["_batch"];
  patches?: BatchPatchEntry[];
}

/** تطبيع أيّ من الصيغتين إلى BatchFile (المستعمل في كل الحرّاسات) */
export function normalizeBatchFile(raw: RawBatchFile | BatchFile): BatchFile {
  if (!raw || typeof raw !== "object")
    throw new Error("ملف الدفعة غير صالح");
  const r = raw as RawBatchFile;

  if (Array.isArray(r.patches)) {
    return {
      _batch: r._batch ?? {
        name: r.batch ?? r.name,
        source: r.source,
        expectedCount: r.expectedCount,
      },
      patches: r.patches,
    };
  }

  if (!Array.isArray(r.items))
    throw new Error("ملف الدفعة غير صالح: لا `items` ولا `patches`");
  if (r.items.length === 0) throw new Error("الدفعة فارغة");

  const patches: BatchPatchEntry[] = r.items.map((it, i) => ({
    _meta: {
      level: it.level ?? r.level ?? "",
      subject: it.subject ?? r.subject ?? "",
      unitNumber: it.unitNumber ?? r.unitNumber ?? 0,
      unitTitle: it.unitTitle ?? r.unitTitle,
      situationNumber: it.situationNumber,
      situationTitle: it.situationTitle,
      source: it.source ?? r.source,
    },
    patch: it.patch ?? {},
    _remove: it._remove,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  })) as any;

  return {
    _batch: {
      name: r.batch ?? r.name,
      source: r.source,
      expectedCount: r.expectedCount ?? r.items.length,
    },
    patches,
  };
}

/* ── القراءة والكتابة ─────────────────────────────────────────────────── */
export function loadBatch(name: string): BatchFile {
  const p = resolve(process.cwd(), `scripts/patches/${name}.json`);
  if (!existsSync(p)) throw new Error(`ملف الدفعة غير موجود: ${p}`);
  return normalizeBatchFile(JSON.parse(readFileSync(p, "utf-8")) as RawBatchFile);
}

export function loadMap(path: string = CURRICULUM_PATH): unknown {
  return JSON.parse(readFileSync(path, "utf-8")) as unknown;
}

async function main() {
  const batchName = process.argv[2] ?? "4AM-batch-1";
  const dry = process.argv.includes("--dry");
  const batch = loadBatch(batchName);
  const original = loadMap();

  const { map, report } = applyBatchToMap(original, batch);
  const json = JSON.stringify(map, null, 2);

  if (dry) {
    console.log("⏸  وضع --dry: لم تُكتب أي ملفات.");
  } else {
    copyFileSync(CURRICULUM_PATH, BACKUP_PATH);
    console.log("✓ نسخة احتياطية:", BACKUP_PATH);
    writeFileSync(CURRICULUM_PATH, json, "utf-8");
    writeFileSync(MIRROR_PATH, json, "utf-8");

    /* تحقق ما بعد الكتابة: تطابق النسختين + إعادة قراءة و Zod */
    const a = readFileSync(CURRICULUM_PATH, "utf-8");
    const b = readFileSync(MIRROR_PATH, "utf-8");
    if (a !== b) throw new Error("النسختان غير متطابقتين بعد الكتابة!");
    curriculumMapExtendedSchema.parse(JSON.parse(a));
    console.log("✓ كُتبت النسختان وتطابقتا بايت ببايت، وأُعيد التحقق بـ Zod");
  }

  console.log(`\nالدفعة: ${batch._batch?.name ?? batchName}`);
  if (batch._batch?.source) console.log(`المصدر: ${batch._batch.source}`);
  console.log(`عدد الوضعيات المُثراة: ${report.length}\n`);
  for (const r of report) {
    console.log(
      `  ${r.quadruple} — ${r.situationTitle} (${r.unitTitle})\n` +
        `     حقول: ${r.enrichedFields.length} إثراء` +
        (r.officialFieldsEdited.length
          ? ` + تعديل رسمي مُقرّ: ${r.officialFieldsEdited.join("، ")}`
          : "") +
        (r.removedFields.length
          ? ` − حُذف: ${r.removedFields.join("، ")}`
          : "") +
        ` | مفاهيم ${r.counts.concepts} | قيم ${r.counts.values} | Bloom ${r.counts.bloomTags} | سندات ${r.counts.supports}` +
        (r.wasAlreadyEnriched ? " | كانت مُثراة سابقًا (تحديث)" : ""),
    );
  }
  console.log("\n✓ الوضعيات الأخرى لم تُلمس.");
}

const isDirectRun =
  process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1]);

if (isDirectRun) {
  main().catch((e) => {
    console.error("✗ فشلت الدفعة (لم يُكتب شيء):", e instanceof Error ? e.message : e);
    process.exit(1);
  });
}
