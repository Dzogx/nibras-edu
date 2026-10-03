import { toCorrectionRecords, CORRECTION_CRITERIA, SUPPORT_THRESHOLD } from "@/services/class-diagnosis";
import { normalizeStudentName } from "@/schemas/gradebook";
import type { CorrectionRecord } from "@/prompts/correction";

/* ============================================================
 * P4.5 — اتجاهات القسم عبر الزمن
 *
 * حتمية بالكامل (صفر AI) من التصحيحات الأصلية نفسها:
 * الإحصاء نافذة على البيانات، لا بديلًا عنها — البيانات
 * الأصلية (lesson.meta.corrections) تبقى المصدر، وهذه الخدمة
 * تعيد اتجاهات مشتقة قابلة لإعادة الحساب دائمًا.
 * ============================================================ */

/** تصحيح معرف بدرسه (للتفريق بين المواد) */
export interface TaggedCorrection extends CorrectionRecord {
  lessonId: string;
  subject?: string;
  lessonTitle?: string;
}

export interface TrendPoint {
  /** مفتاح الشهر «2026-09» */
  month: string;
  /** «سبتمبر 2026» */
  label: string;
  /** متوسط العلامة على /20 */
  avg20: number;
  papers: number;
  /** نسبة الأوراق المتعثرة (أقل من نصف العلامة) */
  weakRate: number;
}

export interface CriterionTrend {
  key: string;
  label: string;
  first: number;
  last: number;
  delta: number;
}

export interface StudentTrend {
  name: string;
  papers: number;
  firstAvg20: number;
  lastAvg20: number;
  delta: number;
  /** آخر ورقة: أقل من نصف العلامة؟ */
  needsSupport: boolean;
  lastAt: string;
}

export interface ClassTrends {
  papers: number;
  students: number;
  monthsCount: number;
  monthly: TrendPoint[];
  criteria: CriterionTrend[];
  /** T5: متوسطات المعايير على كل التصحيحات + أضعف معيار عام */
  criteriaAvgs: { key: string; label: string; avg5: number }[];
  weakest: { key: string; label: string; avg5: number } | null;
  studentsTrend: StudentTrend[];
  /** أول وآخر متوسط شهري والفرق بينهما */
  overall: { firstAvg20: number; lastAvg20: number; delta: number } | null;
}

const MONTHS_AR = [
  "جانفي", "فيفري", "مارس", "أفريل", "ماي", "جوان",
  "جويلية", "أوت", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر",
];

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function scaleTo20(score: unknown, maxPoints: unknown): number {
  const s = Number(score);
  const m = Number(maxPoints);
  if (!Number.isFinite(s) || !Number.isFinite(m) || m <= 0) return 0;
  return Math.max(0, Math.min(20, (s / m) * 20));
}

function monthKeyOf(iso: string): { key: string; label: string } | null {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth();
  return { key: `${y}-${String(m + 1).padStart(2, "0")}`, label: `${MONTHS_AR[m]} ${y}` };
}

/**
 * بناء اتجاهات القسم من التصحيحات — حتمي:
 * - الشهور مرتبة تصاعديًا.
 * - متوسط الشهر على كل أوراق الشهر (سلم /20).
 * - اتجاه التلميذ: متوسط أول شهر ظهر فيه مقابل متوسط آخر شهر (لا أول/آخر ورقة).
 */
export function buildTrends(rawCorrections: unknown): ClassTrends | null {
  const records = toCorrectionRecords(rawCorrections);
  if (records.length === 0) return null;
  const tagged = records as TaggedCorrection[];

  /* شهريًا */
  const byMonth = new Map<string, { label: string; scores: number[]; weak: number }>();
  for (const c of tagged) {
    const mk = monthKeyOf(c.createdAt ?? "");
    if (!mk) continue;
    const entry = byMonth.get(mk.key) ?? { label: mk.label, scores: [], weak: 0 };
    const scaled = scaleTo20(
      (c.result as Record<string, unknown>).totalScore,
      c.maxPoints || 20,
    );
    entry.scores.push(scaled);
    if (scaled / 20 < SUPPORT_THRESHOLD) entry.weak += 1;
    byMonth.set(mk.key, entry);
  }
  const monthly: TrendPoint[] = [...byMonth.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([month, e]) => ({
      month,
      label: e.label,
      avg20: round1(e.scores.reduce((a, b) => a + b, 0) / e.scores.length),
      papers: e.scores.length,
      weakRate: round1((e.weak / e.scores.length) * 100),
    }));

  /* المعايير: أول شهر مقابل آخر شهر */
  const monthKeys = monthly.map((m) => m.month);
  const inMonth = (c: TaggedCorrection, keys: string[]) => {
    const mk = monthKeyOf(c.createdAt ?? "");
    return mk ? keys.includes(mk.key) : false;
  };
  const firstKeys = monthKeys.slice(0, 1);
  const lastKeys = monthKeys.slice(-1);
  const criteria: CriterionTrend[] = CORRECTION_CRITERIA.map((crit) => {
    const avgOver = (keys: string[]) => {
      const list = tagged.filter((c) => inMonth(c, keys));
      if (list.length === 0) return 0;
      return round1(
        list.reduce(
          (a, c) => a + Math.min(5, (Number((c.result as Record<string, unknown>)[crit.key]) || 0) / ((c.maxPoints || 20) / 4) * 5),
          0,
        ) / list.length,
      );
    };
    const first = avgOver(firstKeys);
    const last = avgOver(lastKeys);
    return { key: crit.key, label: crit.label, first, last, delta: round1(last - first) };
  });

  /* T5: متوسط كل معيار على كل التصحيحات (سلم 0←5) + الأضعف عامًّا */
  const criteriaAvgs = CORRECTION_CRITERIA.map((crit) => {
    const avg5 = round1(
      tagged.reduce(
        (a, c) =>
          a +
          Math.min(
            5,
            ((Number((c.result as Record<string, unknown>)[crit.key]) || 0) /
              ((c.maxPoints || 20) / 4)) *
              5,
          ),
        0,
      ) / tagged.length,
    );
    return { key: crit.key, label: crit.label, avg5 };
  });
  const weakest = [...criteriaAvgs].sort((a, b) => a.avg5 - b.avg5)[0] ?? null;

  /* التلاميذ: متوسط أول شهر مقابل متوسط آخر شهر */
  const byStudent = new Map<string, TaggedCorrection[]>();
  for (const c of tagged) {
    const key = normalizeStudentName(c.studentName);
    const list = byStudent.get(key) ?? [];
    list.push(c);
    byStudent.set(key, list);
  }
  const studentsTrend: StudentTrend[] = [...byStudent.entries()]
    .map(([name, list]) => {
      const avgOver = (keys: string[]) => {
        const l = list.filter((c) => inMonth(c, keys));
        if (l.length === 0) return null;
        return round1(l.reduce((a, c) => a + scaleTo20((c.result as Record<string, unknown>).totalScore, c.maxPoints || 20), 0) / l.length);
      };
      const firstAvg = avgOver(firstKeys);
      const lastAvg = avgOver(lastKeys);
      const lastPaper = list.reduce((a, b) =>
        new Date(b.createdAt ?? 0) >= new Date(a.createdAt ?? 0) ? b : a,
      );
      const lastScore = scaleTo20(
        (lastPaper.result as Record<string, unknown>).totalScore,
        lastPaper.maxPoints || 20,
      );
      return {
        name,
        papers: list.length,
        firstAvg20: firstAvg ?? 0,
        lastAvg20: lastAvg ?? 0,
        delta: round1((lastAvg ?? 0) - (firstAvg ?? 0)),
        needsSupport: lastScore / 20 < SUPPORT_THRESHOLD,
        lastAt: lastPaper.createdAt ?? "",
      };
    })
    /* الأكثر حاجة أولًا ثم الأكبر تراجعًا — حتمي */
    .sort(
      (a, b) =>
        Number(b.needsSupport) - Number(a.needsSupport) ||
        a.delta - b.delta ||
        a.name.localeCompare(b.name),
    );

  const overall =
    monthly.length >= 2
      ? {
          firstAvg20: monthly[0]!.avg20,
          lastAvg20: monthly[monthly.length - 1]!.avg20,
          delta: round1(monthly[monthly.length - 1]!.avg20 - monthly[0]!.avg20),
        }
      : null;

  return {
    papers: tagged.length,
    students: byStudent.size,
    monthsCount: monthly.length,
    monthly,
    criteria,
    criteriaAvgs,
    weakest,
    studentsTrend,
    overall,
  };
}
