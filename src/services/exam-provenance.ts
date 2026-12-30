import { normalizeAr } from "@/lib/arabic";

/* ============================================================
 * P1-4: مصدر الورقة المشتركة محسوبًا فعليًا
 *
 * كان مصدر ورقة التحصيلي يُؤخذ من سياق أول درس (مذكرة جغرافيا) بحالة «unmatched»
 * وثقة 0.3 ثابتة، فيُنسَب تاريخ + جغرافيا إلى مذكرة واحدة بلا أساس. الآن:
 * - حالة المطابقة = نسبة الوضعيات المغذّاة التي تطابق وضعيات رسمية (الرسمية منها بحكم المصدر).
 * - الثقة = تلك النسبة.
 * - العنوان والموضع يصفان ما غُذّي به المولّد فعلًا (الوضعيات الرسمية/مذكرات الأستاذ، المقاطع).
 * الحساب حتمي؛ لا يُحدَّث عند التعديل لأنه يصف أصل التوليد لا الحالة الراهنة للنص.
 * ============================================================ */

export interface ProvenanceSituation {
  title: string;
  subject?: string;
  segment?: string;
  source?: string;
}

export interface ExamProvenance {
  sourceTitle: string;
  sourceFile: string;
  sourceLocation: string;
  matchingStatus: "confirmed" | "probable_needs_review" | "unmatched";
  confidence: number;
  generatedAt: string;
  generator: string;
  model: string;
}

const str = (v: unknown): string => (typeof v === "string" ? v : "");
const key = (s: string): string => normalizeAr(s);

function matchesOfficial(title: string, officialKeys: string[]): boolean {
  const k = key(title);
  if (k.length < 4) return false;
  return officialKeys.some((o) => o === k || (Math.min(o.length, k.length) >= 6 && (o.includes(k) || k.includes(o))));
}

export function buildExamProvenance(args: {
  base: { generator?: string; model?: string; generatedAt?: string; sourceFile?: string };
  level: string;
  subject: string;
  situations: unknown;
  officialTitles: string[];
}): ExamProvenance {
  const situations = (Array.isArray(args.situations) ? args.situations : []).filter(
    (s): s is ProvenanceSituation => Boolean(s) && typeof s === "object" && str((s as ProvenanceSituation).title).trim() !== "",
  );
  const officialKeys = (Array.isArray(args.officialTitles) ? args.officialTitles : []).map((t) => key(str(t))).filter(Boolean);

  const matched = situations.filter((s) => s.source === "official" || matchesOfficial(s.title, officialKeys));
  const ratio = situations.length === 0 ? 0 : matched.length / situations.length;
  const matchingStatus: ExamProvenance["matchingStatus"] =
    situations.length === 0 ? "unmatched" : ratio === 1 ? "confirmed" : ratio >= 0.5 ? "probable_needs_review" : "unmatched";

  const allOfficial = situations.length > 0 && situations.every((s) => s.source === "official");
  const anyTaught = situations.some((s) => s.source === "taught");
  const kind = allOfficial ? "الوضعيات الرسمية" : anyTaught ? "وضعيات الأستاذ (مذكراته) مقابل الوضعيات الرسمية" : "الوضعيات المغذّاة";
  const sourceTitle =
    situations.length === 0
      ? ""
      : `${kind} — ${args.level} · ${args.subject} (${situations.length} وضعية)`;

  const segments = [...new Set(situations.map((s) => str(s.segment).trim()).filter(Boolean))];

  return {
    sourceTitle,
    sourceFile: str(args.base.sourceFile),
    sourceLocation: segments.length ? `المقاطع: ${segments.join(" + ")}` : "",
    matchingStatus,
    confidence: Math.round(ratio * 100) / 100,
    generatedAt: str(args.base.generatedAt) || new Date().toISOString(),
    generator: str(args.base.generator),
    model: str(args.base.model),
  };
}
