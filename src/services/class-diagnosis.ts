import type { CorrectionRecord } from "@/prompts/correction";

/* ============================================================
 * تشخيص القسم من التصحيحات — مصدر واحد للحقيقة
 *
 * قبل P4.2 كان حساب التشخيص مكررًا (صفحة التصحيح + مسار المعالجة).
 * الآن: دالة حتمية واحدة (صفر ذكاء اصطناعي، صفر شبكة)
 * تستعملها: مساحة العمل البيداغوجية + لوحة القسم + (لاحقًا أي عرض).
 *
 * القواعد التربوية المعتمدة:
 * - آخر تصحيح لكل تلميذ هو المعتمد (نفس قاعدة التسجيل الجماعي).
 * - «يحتاج دعمًا» = أقل من نصف العلامة في آخر تصحيح معتمد.
 * - المعايير الأربعة الرسمية: الوجاهة، الاستعمال السليم، الانسجام، الإتقان.
 * ============================================================ */

export const CORRECTION_CRITERIA = [
  { key: "relevanceScore", label: "الوجاهة (فهم التعليمة)" },
  { key: "toolsScore", label: "الاستعمال السليم لأدوات المادة" },
  { key: "coherenceScore", label: "الانسجام (التسلسل واللغة)" },
  { key: "masteryScore", label: "الإتقان (الاكتمال والشكل)" },
] as const;

export type CriterionKey = (typeof CORRECTION_CRITERIA)[number]["key"];

export interface CriterionAverage {
  key: CriterionKey;
  label: string;
  /** متوسط المعيار على كل التصحيحات */
  avg: number;
  /** السقف المتوسط للمعيار (متوسط سقف التقويم ÷ 4) */
  max: number;
}

/** نتيجة تلميذ واحد في تقويم واحد (آخر تصحيح معتمد) */
export interface StudentAssessmentResult {
  assessmentId: string;
  assessmentTitle: string;
  totalScore: number;
  maxPoints: number;
  ratio: number;
  at: string;
}

/** تشخيص تلميذ واحد — آخر حالة معتمدة + تاريخه الكامل في الدرس */
export interface StudentDiagnosis {
  name: string;
  /** آخر علامة معتمدة */
  totalScore: number;
  maxPoints: number;
  ratio: number;
  /** أقل من نصف العلامة في آخر تصحيح */
  needsSupport: boolean;
  /** عدد أوراقه المصححة في الدرس */
  correctionsCount: number;
  lastAt: string;
  lastAssessmentTitle: string;
  /** علاماته في كل تقويم صُحّح فيه (الأحدث أولًا) */
  byAssessment: StudentAssessmentResult[];
  /** معايير آخر تصحيح معتمد */
  criteria: { key: CriterionKey; label: string; score: number; max: number }[];
  /** ملاحظة التغذية الراجعة لآخر تصحيح (للأستاذ) */
  feedback: string;
}

/** تشخيص تقويم واحد داخل الدرس */
export interface AssessmentDiagnosis {
  assessmentId: string;
  assessmentTitle: string;
  count: number;
  avg: number;
  maxAvg: number;
  weakCount: number;
}

export interface ClassDiagnosis {
  /** كل التصحيحات المحفوظة في الدرس */
  count: number;
  /** عدد التلاميذ المختلفين */
  studentsCount: number;
  totalAvg: number;
  maxAvg: number;
  criteriaAvgs: CriterionAverage[];
  weakest: CriterionAverage | null;
  /** أسماء التلاميذ الذين يحتاجون دعمًا (آخر تصحيح معتمد) */
  weakStudents: string[];
  /** تشخيص كل تلميذ — مرتب: الأكثر حاجة للدعم أولًا */
  byStudent: StudentDiagnosis[];
  /** تشخيص كل تقويم صُحّحت أوراق منه */
  byAssessment: AssessmentDiagnosis[];
}

/** قاعدة «يحتاج دعمًا» — أقل من نصف العلامة */
export const SUPPORT_THRESHOLD = 0.5;

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function ratioOf(score: unknown, maxPoints: unknown): number {
  const s = Number(score);
  const m = Number(maxPoints);
  if (!Number.isFinite(s) || !Number.isFinite(m) || m <= 0) return 0;
  return Math.max(0, Math.min(1.5, s / m));
}

function totalScoreOf(c: CorrectionRecord): number {
  return Number((c.result as Record<string, unknown>)?.totalScore) || 0;
}

/**
 * تنظيف السجلات المخزنة (JSONB) — يستبعد كل سجل تالف أو ناقص
 * بدل الانهيار. التصحيح الصالح = معرف + اسم + نتيجة رقمية.
 */
export function toCorrectionRecords(raw: unknown): CorrectionRecord[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((c): c is CorrectionRecord => {
    if (!c || typeof c !== "object") return false;
    const r = c as Record<string, unknown>;
    return (
      typeof r.id === "string" &&
      r.id.length > 0 &&
      typeof r.studentName === "string" &&
      r.studentName.trim().length > 0 &&
      !!r.result &&
      typeof r.result === "object" &&
      typeof Number((r.result as Record<string, unknown>).totalScore) === "number" &&
      !Number.isNaN(Number((r.result as Record<string, unknown>).totalScore))
    );
  });
}

/**
 * بناء تشخيص القسم من التصحيحات المحفوظة.
 * حتمية بالكامل: نفس المدخلات ← نفس المخرجات (لا توقيت ولا عشوائية).
 * تعيد null إذا لم توجد تصحيحات صالحة.
 */
export function buildClassDiagnosis(rawCorrections: unknown): ClassDiagnosis | null {
  const corrections = toCorrectionRecords(rawCorrections);
  if (corrections.length === 0) return null;

  const n = corrections.length;
  const avg = (pick: (c: CorrectionRecord) => number) =>
    round1(corrections.reduce((a, c) => a + pick(c), 0) / n);

  /* متوسطات المعايير الأربعة — على كل التصحيحات */
  const criteriaAvgs: CriterionAverage[] = CORRECTION_CRITERIA.map((c) => ({
    key: c.key,
    label: c.label,
    avg: avg((x) => Number((x.result as Record<string, unknown>)[c.key]) || 0),
    max: round1(avg((x) => x.maxPoints) / 4),
  }));
  const weakest =
    [...criteriaAvgs].sort((a, b) => a.avg / (a.max || 1) - b.avg / (b.max || 1))[0] ?? null;

  /* آخر تصحيح لكل (تلميذ × تقويم) هو المعتمد */
  const latestKey = (c: CorrectionRecord) => `${c.studentName}::${c.assessmentId}`;
  const latest = new Map<string, CorrectionRecord>();
  for (const c of corrections) {
    const prev = latest.get(latestKey(c));
    if (!prev || new Date(c.createdAt ?? 0) >= new Date(prev.createdAt ?? 0)) {
      latest.set(latestKey(c), c);
    }
  }

  /* تجميع حسب التلميذ */
  const byStudentMap = new Map<string, CorrectionRecord[]>();
  for (const c of corrections) {
    const list = byStudentMap.get(c.studentName) ?? [];
    list.push(c);
    byStudentMap.set(c.studentName, list);
  }

  const byStudent: StudentDiagnosis[] = [...byStudentMap.entries()].map(([name, list]) => {
    const last = list.reduce((a, b) =>
      new Date(b.createdAt ?? 0) >= new Date(a.createdAt ?? 0) ? b : a,
    );
    const perAssessment = [...latest.values()]
      .filter((c) => c.studentName === name)
      .sort((a, b) => new Date(b.createdAt ?? 0).getTime() - new Date(a.createdAt ?? 0).getTime())
      .map((c) => ({
        assessmentId: c.assessmentId,
        assessmentTitle: c.assessmentTitle || "تقويم",
        totalScore: totalScoreOf(c),
        maxPoints: c.maxPoints || 20,
        ratio: ratioOf(totalScoreOf(c), c.maxPoints || 20),
        at: c.createdAt,
      }));
    return {
      name,
      totalScore: totalScoreOf(last),
      maxPoints: last.maxPoints || 20,
      ratio: ratioOf(totalScoreOf(last), last.maxPoints || 20),
      needsSupport: ratioOf(totalScoreOf(last), last.maxPoints || 20) < SUPPORT_THRESHOLD,
      correctionsCount: list.length,
      lastAt: last.createdAt,
      lastAssessmentTitle: last.assessmentTitle || "تقويم",
      byAssessment: perAssessment,
      criteria: CORRECTION_CRITERIA.map((c) => ({
        key: c.key,
        label: c.label,
        score: round1(Number((last.result as Record<string, unknown>)[c.key]) || 0),
        max: round1((last.maxPoints || 20) / 4),
      })),
      feedback: String((last.result as Record<string, unknown>)?.feedback ?? ""),
    };
  });

  /* الأكثر حاجة للدعم أولًا ثم الأقل علامة */
  byStudent.sort((a, b) => {
    if (a.needsSupport !== b.needsSupport) return a.needsSupport ? -1 : 1;
    return a.ratio - b.ratio;
  });

  const weakStudents = byStudent.filter((s) => s.needsSupport).map((s) => s.name);

  /* تجميع حسب التقويم (على آخر تصحيح معتمد لكل تلميذ فيه) */
  const byAssessmentMap = new Map<string, CorrectionRecord[]>();
  for (const c of latest.values()) {
    const list = byAssessmentMap.get(c.assessmentId) ?? [];
    list.push(c);
    byAssessmentMap.set(c.assessmentId, list);
  }
  const byAssessment: AssessmentDiagnosis[] = [...byAssessmentMap.entries()]
    .map(([assessmentId, list]) => ({
      assessmentId,
      assessmentTitle: list[0]?.assessmentTitle || "تقويم",
      count: list.length,
      avg: round1(list.reduce((a, c) => a + totalScoreOf(c), 0) / list.length),
      maxAvg: round1(list.reduce((a, c) => a + (c.maxPoints || 20), 0) / list.length),
      weakCount: list.filter((c) => ratioOf(totalScoreOf(c), c.maxPoints || 20) < SUPPORT_THRESHOLD)
        .length,
    }))
    .sort((a, b) => b.count - a.count);

  return {
    count: n,
    studentsCount: byStudent.length,
    totalAvg: avg((c) => totalScoreOf(c)),
    maxAvg: avg((c) => c.maxPoints || 20),
    criteriaAvgs,
    weakest,
    weakStudents,
    byStudent,
    byAssessment,
  };
}
