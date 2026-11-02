/* eslint-disable @typescript-eslint/no-explicit-any */
 /**
 * خريطة المناهج — الاستعلام بالمفتاح الرباعي (لا includes للانتماء)
 * المصدر: src/data/curriculum-map.json — 144 وضعية — 36 مقطع
 * كل معلومة موسومة: النص الرسمي / الاستنتاج المنظم / غير متوفر
 * المنهجية: المستوى+المادة+المقطع+الوضعية يحدد الوحدة وحدها
 */
import curriculumMap from "./curriculum-map.json";
import {
  situationExtendedSchema,
  type SituationExtended,
} from "@/schemas/curriculum";

type CurriculumMap = typeof curriculumMap;
type LevelName = keyof CurriculumMap;

export interface CurriculumSituation {
  levelCode: string;
  levelNameAr: LevelName;
  subjectCode: string;
  subjectNameAr: string;
  unitNumber: number;
  unitTitle: string;
  unitDuration: string;
  situationNumber: number;
  situationTitle: string;
  isIntegration: boolean;
  duration: string;
  competency: string;
  compositeCompetency: string;
  resources: string[];
  learningElements: string[];
  sources: string[];
  activity: string;
  relation: string;
  sourceRef: string;
  verifiedFrom: string;
  provenance: "النص الرسمي" | "الاستنتاج المنظم" | "غير متوفر في المرجع المستخدم";
}

const levelMap: Record<string, string> = {
  "السنة الأولى متوسط": "1AM",
  "السنة الثانية متوسط": "2AM",
  "السنة الثالثة متوسط": "3AM",
  "السنة الرابعة متوسط": "4AM",
};
const levelRev: Record<string, LevelName> = {
  "1AM": "السنة الأولى متوسط" as LevelName,
  "2AM": "السنة الثانية متوسط" as LevelName,
  "3AM": "السنة الثالثة متوسط" as LevelName,
  "4AM": "السنة الرابعة متوسط" as LevelName,
  "السنة الأولى متوسط": "السنة الأولى متوسط" as LevelName,
  "السنة الثانية متوسط": "السنة الثانية متوسط" as LevelName,
  "السنة الثالثة متوسط": "السنة الثالثة متوسط" as LevelName,
  "السنة الرابعة متوسط": "السنة الرابعة متوسط" as LevelName,
};
const subjMap: Record<string, string> = {
  "التاريخ": "sub-hist",
  "الجغرافيا": "sub-geo",
  "التربية المدنية": "sub-civ",
  "تاريخ": "sub-hist",
  "جغرافيا": "sub-geo",
  "تربية مدنية": "sub-civ",
  "مدنية": "sub-civ",
};
const subjRev: Record<string, string> = {
  "sub-hist": "التاريخ",
  "sub-geo": "الجغرافيا",
  "sub-civ": "التربية المدنية",
};

/**
 * تطبيع اسم المادة إلى الشكل القانوني المستعمل مفتاحًا في الخريطة.
 * «تاريخ» و«التاريخ» و«sub-hist» كلها ← «التاريخ».
 * ⚠️ هذا تطبيع **اسم مادة**، لا مطابقة انتماء: لا يُستعمل أبدًا لتقرير
 *    إلى أي مقطع تنتمي وضعية (تلك مطابقة حرفية حصرًا).
 */
function canonicalSubjectName(input: string): string | undefined {
  if (subjRev[input]) return subjRev[input];
  const key = Object.keys(subjMap).find((k) => input.includes(k));
  if (!key) return undefined;
  const code = subjMap[key];
  return (code && subjRev[code]) || key;
}

/** نظيره للمستوى: «4AM» و«السنة الرابعة متوسط» ← «السنة الرابعة متوسط» */
function canonicalLevelName(input: string): string | undefined {
  if (levelRev[input]) return levelRev[input] as string;
  const key = Object.keys(levelMap).find((k) => input.includes(k));
  if (!key) return undefined;
  const code = levelMap[key];
  return (code && (levelRev[code] as string)) || key;
}

function cleanSegment(title: string): string {
  return title
    .replace(/المقطع\s*\d*\s*:?\s*/g, "")
    .replace(/\s*\(\s*\d+.*سا.*\)\s*/g, "")
    .replace(/^\s*\d+\s*[:.]\s*/g, "")
    .trim();
}

/** جلب وضعية بالمفتاح الرباعي — مطابقة تامة حصرًا */
export function getCurriculumSituationByQuadruple(
  levelCode: string,
  subjectCode: string,
  unitNumber: number,
  situationNumber: number
): CurriculumSituation | null {
  const levelName = levelRev[levelCode] ?? (levelCode as LevelName);
  const subjectName = subjRev[subjectCode] ?? subjectCode;
  const levelData = (curriculumMap as any)[levelName as string]?.[subjectName as string];
  if (!levelData) return null;
  const unit = levelData.units.find((u: any) => u.unitNumber === unitNumber);
  if (!unit) return null;
  const sit = unit.situations.find((s: any) => s.situationNumber === situationNumber);
  if (!sit) return null;
  const hasRealSource = sit.sourceRef && !sit.sourceRef.includes("غير متوفر");
  return {
    levelCode,
    levelNameAr: levelName,
    subjectCode,
    subjectNameAr: subjectName as string,
    unitNumber,
    unitTitle: unit.unitTitle,
    unitDuration: unit.unitDuration,
    situationNumber: sit.situationNumber,
    situationTitle: sit.situationTitle,
    isIntegration: sit.isIntegration,
    duration: sit.duration,
    competency: sit.competency,
    compositeCompetency: sit.compositeCompetency,
    resources: sit.resources,
    learningElements: sit.learningElements,
    sources: sit.sources,
    activity: sit.activity,
    relation: sit.relation,
    sourceRef: sit.sourceRef,
    verifiedFrom: sit.verifiedFrom,
    provenance: hasRealSource ? "النص الرسمي" : "غير متوفر في المرجع المستخدم",
  };
}

const TITLE_STOP = new Set([
  "من", "في", "إلى", "على", "عن", "مع", "أو", "و",
  "دراسة", "مقتطف", "وضعية", "إدماج", "كلي", "تحليل",
  "واستنتاج", "استنتاج", "دلالاته", "دلالات",
]);

export function contentTitleTokens(title: string): string[] {
  return title
    .replace(/[«»:،]/g, " ")
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 3 && !TITLE_STOP.has(w));
}

/** درجة تشابه عنوان الأستاذ بعنوان الخريطة — ليست انتماء مقطع بـ includes. */
export function scoreSituationTitles(wanted: string, official: string): number {
  const a = wanted.trim();
  const b = official.trim();
  if (!a || !b) return 0;
  if (a === b) return 100;
  /* عنوان أطول بإضافة ذيل على الرسمي → رفض (لا includes). الأقصر بادئة للرسمي → اختصار مقبول. */
  if (a.startsWith(b) && a.length > b.length) return 0;
  const A0 = contentTitleTokens(a);
  if (b.startsWith(a) && A0.length >= 2) return 40;
  const A = contentTitleTokens(a);
  const B = contentTitleTokens(b);
  if (!A.length || !B.length) return 0;
  /* عنوان كلمة واحدة غير المطابق حرفيًا يبقى غامضًا (لا «الاحتلال» ≈ كل المقاومة). */
  if (A.length < 2 && a !== b) return 0;
  let score = 0;
  for (const w of A) {
    if (B.includes(w)) score += w.length >= 6 ? 3 : 1;
    else if (B.some((x) => x.includes(w) || w.includes(x))) score += 1;
  }
  return score;
}

export function situationTitleMatches(wanted: string, official: string): boolean {
  return scoreSituationTitles(wanted, official) >= 2;
}

function pickBestSituation<T extends { situationTitle: string; situationNumber: number; unitNumber: number; isIntegration?: boolean }>(
  wanted: string,
  sits: T[],
): T | null {
  const ranked = sits
    .map((s) => ({ s, n: scoreSituationTitles(wanted, s.situationTitle) }))
    .filter((x) => x.n >= 2)
    .sort((a, b) => b.n - a.n);
  if (!ranked.length) return null;
  if (ranked.length > 1 && ranked[0]!.n === ranked[1]!.n) {
    const learning = ranked.filter((x) => x.n === ranked[0]!.n && !x.s.isIntegration);
    if (learning.length === 1) return learning[0]!.s;
    return null;
  }
  return ranked[0]!.s;
}

/** جلب وضعية بعنوان المقطع والوضعية — تطابق تام أو أفضل عنوان مميّز في المقطع */
export function getCurriculumSituationByTitles(
  levelNameAr: string,
  subjectNameAr: string,
  unitTitle: string,
  situationTitle: string
): CurriculumSituation | null {
  const levelCode = levelMap[levelNameAr] ?? levelMap[cleanSegment(levelNameAr)] ?? "4AM";
  const subjectCode = subjMap[subjectNameAr] ?? "sub-hist";
  const cleanUnit = cleanSegment(unitTitle);
  const levelData = (curriculumMap as any)[levelNameAr as string]?.[subjectNameAr as string];
  if (!levelData) return null;
  const inUnit = levelData.units.find((u: { unitTitle: string }) => u.unitTitle === cleanUnit);
  const unitPool = inUnit?.situations ?? [];
  const best = pickBestSituation(situationTitle, unitPool);
  if (!best) return null;
  const owner = levelData.units.find((u: { situations: { situationTitle: string }[] }) =>
    u.situations.some((s: { situationTitle: string }) => s.situationTitle === best.situationTitle),
  );
  if (!owner) return null;
  return getCurriculumSituationByQuadruple(levelCode, subjectCode, owner.unitNumber, best.situationNumber);
}

/** جلب وضعية من LessonMeta — يحاول المطابقة التامة بعنوان الوضعية والمقطع */
export function getCurriculumSituationForMeta(meta: {
  level: string;
  subject: string;
  unit?: string;
  title: string;
  sequence?: string;
}): CurriculumSituation | null {
  const levelNameAr = canonicalLevelName(meta.level) ?? meta.level;
  const subjectNameAr = canonicalSubjectName(meta.subject) ?? meta.subject;
  const unitTitle = cleanSegment(meta.unit ?? "");
  const situationTitle = (meta.sequence || meta.title).trim();
  if (!unitTitle) {
    const levelData = (curriculumMap as any)[levelNameAr as string]?.[subjectNameAr as string];
    if (!levelData) return null;
    const pool = levelData.units.flatMap((u: { situations: { situationTitle: string; situationNumber: number }[]; unitNumber: number }) =>
      u.situations.map((s: { situationTitle: string; situationNumber: number }) => ({ ...s, unitNumber: u.unitNumber })),
    );
    const best = pickBestSituation(situationTitle, pool);
    if (!best) return null;
    const lc = levelMap[levelNameAr] ?? "1AM";
    const sc = subjMap[subjectNameAr] ?? "sub-hist";
    return getCurriculumSituationByQuadruple(lc, sc, best.unitNumber, best.situationNumber);
  }
  const inSegment = getCurriculumSituationByTitles(levelNameAr, subjectNameAr, unitTitle, situationTitle);
  if (inSegment) return inSegment;
  return getCurriculumSituationForMeta({ ...meta, unit: undefined });
}

/** هل الوضعية موجودة بخرائطنا؟ — للتحقق قبل التوليد */
export function hasCurriculumSituation(meta: { level: string; subject: string; unit?: string; title: string; sequence?: string }): boolean {
  return getCurriculumSituationForMeta(meta) !== null;
}


/* ═══════════════════════════════════════════
 * الطبقة الموسعة (Knowledge Base) — إضافات PR-3
 * الدوال أعلاه بقيت بلا تعديل (backward compatible)
 * ═══════════════════════════════════════════ */

/**
 * Mapping صريح: Zod field name → SQL column name.
 * يُستخدم في seed script وفي أي مزامنة مع Supabase.
 *
 * ⚠️ الاختلاف الوحيد: values (JSON/Zod) ↔ values_list (SQL)
 * لأن VALUES كلمة محجوزة في SQL.
 */
export const FIELD_MAPPING = {
  problemSituation: "problem_situation",
  supports: "supports",
  instructions: "instructions",
  product: "product",
  partialIntegration: "partial_integration",
  concepts: "concepts",
  values: "values_list",
  bloomTags: "bloom_tags",
} as const;

export type MappedField = keyof typeof FIELD_MAPPING;

/** جلب الوضعية الموسعة بالمفتاح الرباعي — مُتحقَّق منها بـ Zod */
export function getExtendedSituationByQuadruple(
  levelCode: string,
  subjectCode: string,
  unitNumber: number,
  situationNumber: number,
): SituationExtended | null {
  const raw = (curriculumMap as any)?.[levelRev[levelCode] as string]?.[
    subjRev[subjectCode] ?? subjectCode
  ];
  if (!raw) return null;
  const unit = (raw.units ?? []).find((u: any) => u.unitNumber === unitNumber);
  if (!unit) return null;
  const sit = (unit.situations ?? []).find(
    (s: any) => s.situationNumber === situationNumber,
  );
  if (!sit) return null;
  const parsed = situationExtendedSchema.safeParse(sit);
  if (!parsed.success) return null;
  return parsed.data;
}

/** جلب الوضعيات الشقيقة في نفس المقطع (للخرائط الذهنية وتخطيط المقطع) */
export function getSiblingSituations(
  levelCode: string,
  subjectCode: string,
  unitNumber: number,
): SituationExtended[] {
  const raw = (curriculumMap as any)?.[levelRev[levelCode] as string]?.[
    subjRev[subjectCode] ?? subjectCode
  ];
  if (!raw) return [];
  const unit = (raw.units ?? []).find((u: any) => u.unitNumber === unitNumber);
  if (!unit) return [];
  return ((unit.situations ?? []) as unknown[])
    .map((sit) => situationExtendedSchema.safeParse(sit))
    .filter((r) => r.success)
    .map((r) => (r as { success: true; data: SituationExtended }).data);
}

/** جلب الوضعية الموسعة: تطابق تام أو أعلى درجة عنوان داخل المستوى والمادة */
export function getExtendedSituationForMeta(meta: {
  level: string;
  subject: string;
  unit?: string;
  title: string;
  sequence?: string;
}): SituationExtended | null {
  const levelNameAr = canonicalLevelName(meta.level) ?? meta.level;
  const subjectNameAr = canonicalSubjectName(meta.subject) ?? meta.subject;
  const wanted = (meta.sequence || meta.title).trim();
  const levelData = (curriculumMap as any)[levelNameAr as string]?.[
    subjectNameAr as string
  ];
  if (!levelData) return null;
  const pool = levelData.units.flatMap((u: { situations: { situationTitle: string }[] }) => u.situations);
  const best = pickBestSituation(wanted, pool);
  if (!best) return null;
  const parsed = situationExtendedSchema.safeParse(best);
  return parsed.success ? parsed.data : null;
}

export interface CurriculumCatalogItem {
  subject: string;
  unitNumber: number;
  unitTitle: string;
  situationTitle: string;
  situationNumber: number;
  isIntegration: boolean;
  learningElements: string[];
  instructionTexts: string[];
}

/** فهرس وضعيات مادة واحدة من الخريطة — للأستاذ ليختار لا للمولّد وحده. */
export function listCurriculumCatalog(levelNameAr: string, subjectNameAr: string): CurriculumCatalogItem[] {
  const level = canonicalLevelName(levelNameAr) ?? levelNameAr;
  const subject = canonicalSubjectName(subjectNameAr) ?? subjectNameAr;
  const levelData = (curriculumMap as any)[level as string]?.[subject as string];
  if (!levelData) return [];
  const out: CurriculumCatalogItem[] = [];
  for (const u of levelData.units ?? []) {
    for (const s of u.situations ?? []) {
      const parsed = situationExtendedSchema.safeParse(s);
      const sit = parsed.success ? parsed.data : null;
      const instructions = sit?.instructions
        ? [sit.instructions.first, sit.instructions.second, sit.instructions.third, sit.instructions.fourth, sit.instructions.fifth]
            .map((item) => (typeof item === "string" ? item : item?.text ?? ""))
            .filter((x) => x.trim())
        : [];
      out.push({
        subject,
        unitNumber: Number(u.unitNumber) || 0,
        unitTitle: String(u.unitTitle ?? ""),
        situationTitle: String(sit?.situationTitle ?? s.situationTitle ?? ""),
        situationNumber: Number(sit?.situationNumber ?? s.situationNumber) || 0,
        isIntegration: Boolean(sit?.isIntegration ?? s.isIntegration),
        learningElements: (sit?.learningElements ?? s.learningElements ?? []).map((x: string) => String(x)).filter(Boolean),
        instructionTexts: instructions,
      });
    }
  }
  return out;
}

