/**
 * fixtures ديناميكية لاختبارات الخريطة — درس الاختبارات الهشّة.
 *
 * ════════════════════════════════════════════════════════════════════════
 * المشكلة التي وقعنا فيها ثلاث مرات:
 *   اختبار يكتب «الوضعية X غير مُثراة» أو «عدد المُثراة = 1» ثم تنكسر
 *   الاختبارات حين تُثري دفعة جديدة تلك الوضعية. الاختبار كان يصف لقطة
 *   من البيانات، لا قاعدة.
 *
 * القاعدة:
 *   1) الوقائع الملتزمة (committed facts) — كحقول وضعية معيّنة في دفعة
 *      مُودَعة في Git — يجوز اختبارها بالاسم.
 *   2) الحالات المتطورة («أعطني وضعية غير مُثراة») تُبحث وقت التشغيل.
 *   3) إن لم تعد الحالة موجودة (أُثريت الـ144 كلها مثلًا) فالاختبار يُتخطى
 *      بـ skipIf — لا يفشل ولا يُحذف بصمت.
 * ════════════════════════════════════════════════════════════════════════
 */
import curriculumMap from "@/data/curriculum-map.json";
import {
  situationExtendedSchema,
  type SituationExtended,
} from "@/schemas/curriculum";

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

export interface SituationRef {
  levelCode: string;
  subjectCode: string;
  levelNameAr: string;
  subjectNameAr: string;
  unitNumber: number;
  unitTitle: string;
  situationNumber: number;
  situationTitle: string;
  isIntegration: boolean;
  situation: SituationExtended;
}

type RawUnit = { unitNumber: number; unitTitle: string; situations: unknown[] };
type RawMap = Record<string, Record<string, { units: RawUnit[] }>>;

/** هل الوضعية تحمل أي حقل من حقول قاعدة المعرفة؟ */
export function isEnrichedSituation(s: SituationExtended): boolean {
  return Boolean(
    s.problemSituation ||
      s.supports ||
      s.instructions ||
      s.product ||
      s.partialIntegration ||
      (s.concepts && s.concepts.length > 0) ||
      (s.values && s.values.length > 0) ||
      (s.bloomTags && s.bloomTags.length > 0),
  );
}

/** كل الوضعيات الـ144 بمراجعها الرباعية — مُتحقَّق منها بـ Zod */
export function allSituationRefs(): SituationRef[] {
  const out: SituationRef[] = [];
  const map = curriculumMap as RawMap;
  for (const levelNameAr of Object.keys(map)) {
    for (const subjectNameAr of Object.keys(map[levelNameAr]!)) {
      for (const unit of map[levelNameAr]![subjectNameAr]!.units) {
        for (const raw of unit.situations) {
          const parsed = situationExtendedSchema.safeParse(raw);
          if (!parsed.success) continue;
          out.push({
            levelCode: LEVEL_CODE[levelNameAr] ?? levelNameAr,
            subjectCode: SUBJECT_CODE[subjectNameAr] ?? subjectNameAr,
            levelNameAr,
            subjectNameAr,
            unitNumber: unit.unitNumber,
            unitTitle: unit.unitTitle,
            situationNumber: parsed.data.situationNumber,
            situationTitle: parsed.data.situationTitle,
            isIntegration: parsed.data.isIntegration,
            situation: parsed.data,
          });
        }
      }
    }
  }
  return out;
}

const ALL = allSituationRefs();

/** الوضعيات المُثراة حاليًا (يتغير مع كل دفعة — لا تثبّت رقمه) */
export function enrichedRefs(): SituationRef[] {
  return ALL.filter((r) => isEnrichedSituation(r.situation));
}

/**
 * أول وضعية **غير مُثراة** — للحالات الاختبارية التي تحتاج fallback.
 * يعيد null إن أُثريت الخريطة كاملة (حينها تُتخطى الاختبارات المعنية).
 */
export function findPlainRef(): SituationRef | null {
  return ALL.find((r) => !isEnrichedSituation(r.situation)) ?? null;
}

/** أول وضعية **تعليمية** غير مُثراة (ليست إدماجًا كليًا) */
export function findPlainLearningRef(): SituationRef | null {
  return (
    ALL.find((r) => !r.isIntegration && !isEnrichedSituation(r.situation)) ??
    null
  );
}

/** أول وضعية **إدماج كلي** غير مُثراة */
export function findPlainIntegrationRef(): SituationRef | null {
  return (
    ALL.find((r) => r.isIntegration && !isEnrichedSituation(r.situation)) ??
    null
  );
}

/** مرجع بالمفتاح الرباعي — للحقائق الملتزمة (دفعات مُودَعة في Git) */
export function refByQuadruple(
  levelCode: string,
  subjectCode: string,
  unitNumber: number,
  situationNumber: number,
): SituationRef | null {
  return (
    ALL.find(
      (r) =>
        r.levelCode === levelCode &&
        r.subjectCode === subjectCode &&
        r.unitNumber === unitNumber &&
        r.situationNumber === situationNumber,
    ) ?? null
  );
}

/** عدد المُثراة الآن — للأساس الديناميكي في الاختبارات */
export function enrichedCount(): number {
  return enrichedRefs().length;
}
