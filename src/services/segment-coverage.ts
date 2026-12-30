import { normalizeAr } from "@/lib/arabic";

/* ============================================================
 * P1-3: تغطية المقاطع المطلوبة (حتمي، بلا AI)
 *
 * طلب الأستاذ مقطعين (مثلًا الأول والثاني) ثم ورقة كل أسئلتها من المقطع الأول كانت
 * تمرّ «validated/100». هنا: لكل مقطع مطلوب يجب أن يلمس سؤال واحد على الأقل
 * إحدى وضعياته المغذّاة للمولّد (عنوان الوضعية في نصّ السؤال أو تعليمته أو سياقه
 * أو سنداته). التغطية على مستوى الورقة لا على مستوى كل مادة: الجغرافيا قد تقتصر
 * على المقطع الأول عمدًا (السيناريو المرجعي: 13 تاريخ من مقطعين + 7 جغرافيا من الأول).
 *
 * القضية مبنية على ما غُذّي المولّد به (حزمة غير متاحة عند الاعتماد)، فتُخزَّن مع
 * قضايا التأصيل وتُحمَل عبر التعديل كما تُحمَل تلك (P0-3).
 * ============================================================ */

export interface FedSituation {
  title: string;
  /** ترتيب المقطع 1..3 */
  segmentOrder: number;
  subject?: string;
}

const STOP = new Set([
  "في", "من", "علي", "الي", "عن", "مع", "هذه", "هذا", "التي", "الذي", "بين", "حول", "او", "ثم", "كما",
  "عند", "بعد", "قبل", "دور", "اهم", "اهميته", "اهميتها", "مفهوم", "تحليل", "وثيقه",
]);

const str = (v: unknown): string => (typeof v === "string" ? v : "");

function tokens(s: string): string[] {
  return normalizeAr(s)
    .split(" ")
    .filter((t) => (t.length >= 3 || /^\d{4}$/.test(t)) && !STOP.has(t));
}

/** نصّ السؤال كله الذي قد يدلّ على وضعيته: النص والتعليمة والسياق والسندات */
function haystackOf(q: unknown): string {
  if (!q || typeof q !== "object") return "";
  const o = q as { text?: unknown; instruction?: unknown; context?: unknown; sources?: unknown };
  const sources = Array.isArray(o.sources)
    ? o.sources.map((s) => (s && typeof s === "object" ? `${str((s as { text?: unknown }).text)} ${str((s as { origin?: unknown }).origin)}` : "")).join(" ")
    : "";
  return normalizeAr(`${str(o.text)} ${str(o.instruction)} ${str(o.context)} ${sources}`);
}

/** هل يلمس السؤال هذه الوضعية؟ العنوان كاملًا، أو أغلب كلماته الدالّة */
function touches(hay: string, title: string): boolean {
  const normTitle = normalizeAr(title);
  if (normTitle.length >= 6 && hay.includes(normTitle)) return true;
  const ts = tokens(title);
  if (ts.length === 0) return false;
  const hits = ts.filter((t) => hay.includes(t)).length;
  return ts.length === 1 ? hits === 1 : hits / ts.length >= 0.6 && hits >= 2;
}

export function segmentCoverageIssues(args: {
  requested: number[];
  fed: FedSituation[];
  questions: unknown;
}): string[] {
  const requested = [...new Set((Array.isArray(args.requested) ? args.requested : []).filter((n) => Number.isInteger(n) && n >= 1 && n <= 9))].sort();
  const fed = (Array.isArray(args.fed) ? args.fed : []).filter((s) => s && str(s.title).trim() && Number.isInteger(s.segmentOrder));
  const questions = Array.isArray(args.questions) ? args.questions : [];
  if (requested.length === 0 || fed.length === 0) return [];

  const hays = questions.map(haystackOf);
  const issues: string[] = [];
  for (const order of requested) {
    const situations = fed.filter((s) => s.segmentOrder === order);
    if (situations.length === 0) {
      issues.push(`المقطع ${order} مطلوب لكن لم تُغذَّ أي وضعية منه للمولّد — لا يمكن أن تغطّيه الورقة؛ اختر وضعياته أو أزله من الطلب [SEGMENT_NOT_COVERED]`);
      continue;
    }
    const covered = situations.some((s) => hays.some((h) => h && touches(h, s.title)));
    if (!covered) {
      const sample = situations.slice(0, 3).map((s) => `«${s.title}»`).join("، ");
      issues.push(`المقطع ${order} مطلوب ولا سؤال في الورقة يلمس أيًّا من وضعياته (${sample}) — الورقة تغطي مقطعًا آخر فقط [SEGMENT_NOT_COVERED]`);
    }
  }
  return issues;
}
