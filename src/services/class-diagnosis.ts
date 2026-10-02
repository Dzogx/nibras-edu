import type { CorrectionRecord } from "@/prompts/correction";
import { normalizeStudentName } from "@/schemas/gradebook";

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
  /** P4.4: علاماته الجزئية في وضعيات هذا التقويم (إن وُجدت) */
  questionScores?: QuestionScore[];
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
  /** تاريخ آخر تصحيح ضمن هذا التقويم (P4.3 — لاختيار «أحدث تقويم له أوراق») */
  lastAt: string;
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
        questionScores: Array.isArray(
          (c.result as Record<string, unknown>).questionScores,
        )
          ? ((c.result as Record<string, unknown>).questionScores as QuestionScore[])
          : undefined,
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
      lastAt: list.reduce(
        (a, c) => (new Date(c.createdAt ?? 0).getTime() >= new Date(a || 0).getTime() ? (c.createdAt ?? "") : a),
        "",
      ),
    }))
    /* P4.3: الأحدث أولًا (بآخر تصحيح) — مصدر قاعدة «أحدث تقويم له أوراق» */
    .sort((a, b) => {
      const ta = new Date(a.lastAt ?? 0).getTime();
      const tb = new Date(b.lastAt ?? 0).getTime();
      if (tb !== ta) return tb - ta;
      return a.assessmentId.localeCompare(b.assessmentId);
    });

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

/* ============================================================
 * P4.3 — أدوات الحلقة العلاجية
 * 1) آخر تصحيح معتمد لكل (تلميذ × تقويم) — مجموعة خام
 * 2) مقارنة التحسن بين تقويم «قبل» و«بعد» (حتمية بالكامل)
 * 3) حل لوحة «أثر المعالجة» من مذكرات المعالجة الموجودة
 * ============================================================ */

/** آخر تصحيح معتمد لكل (تلميذ × تقويم) — نفس قاعدة الخدمة الأم */
export function latestCorrectionRecords(rawCorrections: unknown): CorrectionRecord[] {
  const corrections = toCorrectionRecords(rawCorrections);
  const latest = new Map<string, CorrectionRecord>();
  for (const c of corrections) {
    const key = `${c.studentName}::${c.assessmentId}`;
    const prev = latest.get(key);
    if (!prev || new Date(c.createdAt ?? 0) >= new Date(prev.createdAt ?? 0)) {
      latest.set(key, c);
    }
  }
  return [...latest.values()];
}

/** لقطة التشخيص التي بُنيت عليها مذكرة معالجة — تُحفظ مرة ولا تعاد حسابها */
export interface RemediationSnapshot {
  assessmentId: string;
  assessmentTitle: string;
  /** أضعف معيار وقت التوليد — مع أرقامه كما ظهرت (متوسط/سقف) */
  weakest: { key: CriterionKey; label: string; avg?: number; max?: number };
  weakCount: number;
  studentsCount: number;
  criteriaAvgs: CriterionAverage[];
  generatedAt: string;
  /** معرّف كيان التشخيص المستقل (kind=diagnosis) — عقدة السلسلة للاستمرارية */
  diagnosisId?: string;
}

/**
 * تطبيع اسم التلميذ — نفس قاعدة دفتر التنقيط (schemas/gradebook).
 * يُستعمل في المقارنة حتى يتطابق «أحمد  بن» مع «أحمد بن».
 */
export { normalizeStudentName }; // نفس قاعدة دفتر التنقيط — معاد تصديرها للتوحيد

/** عتبة الحكم التقني على التحسن (نقطة كاملة على سلم /20).
 *  ⚠ قاعدة تقنية للعرض فقط — ليست معيارًا بيداغوجيًا رسميًا من الوزارة. */
export const IMPROVEMENT_THRESHOLD = 1;

export type ComparisonStatus =
  | "ok"
  | "same_assessment"
  | "no_before"
  | "no_after"
  | "no_valid_data"
  | "no_common_students";

export type ImprovementVerdict = "improved" | "stable" | "regressed";

/** جهة واحدة في المقارنة (تقويم قبل أو بعد) — على التلاميذ المشتركين فقط */
export interface ComparisonSide {
  assessmentId: string;
  assessmentTitle: string;
  /** متوسط العلامة على سلم /20 (مشتركون فقط) */
  avg20: number;
  /** المحتاجون للدعم (أقل من نصف العلامة) بين المشتركين */
  weakCount: number;
  /** متوسط كل معيار على سلم /5 */
  criteriaAvgs: { key: CriterionKey; label: string; avg5: number }[];
  /** أضعف معيار في هذه الجهة (أدنى avg5/5) — حتمي */
  weakest: { key: CriterionKey; label: string };
}

export interface ImprovementComparison {
  status: ComparisonStatus;
  before: ComparisonSide | null;
  after: ComparisonSide | null;
  /** عدد التلاميذ المشتركين بين التقويمين (بالأسماء المنسّقة) */
  commonStudents: number;
  delta: {
    /** فرق المتوسط على /20 (بعد − قبل) */
    avg20: number;
    /** فرق عدد المحتاجين للدعم (قبل − بعد؛ موجب = نقص المتعثرون) */
    weakCount: number;
    criteria: { key: CriterionKey; label: string; delta5: number }[];
  } | null;
  perStudent: { name: string; before20: number; after20: number; delta20: number }[];
  /** حكم تقني (عتبة IMPROVEMENT_THRESHOLD) — ليس حكمًا بيداغوجيًا رسميًا */
  verdict: ImprovementVerdict | null;
}

function scaleTo20(score: number, maxPoints: number): number {
  if (!Number.isFinite(maxPoints) || maxPoints <= 0) return 0;
  return Math.max(0, Math.min(20, (score / maxPoints) * 20));
}

function scaleTo5(score: number, criterionMax: number): number {
  if (!Number.isFinite(criterionMax) || criterionMax <= 0) return 0;
  return Math.max(0, Math.min(5, (score / criterionMax) * 5));
}

function sideFor(
  records: Map<string, CorrectionRecord>,
  assessmentId: string,
  commonKeys: Set<string>,
): ComparisonSide | null {
  const list = [...records.values()].filter(
    (c) => c.assessmentId === assessmentId && commonKeys.has(normalizeStudentName(c.studentName)),
  );
  if (list.length === 0) return null;
  const avg20 = round1(
    list.reduce((a, c) => a + scaleTo20(totalScoreOf(c), c.maxPoints || 20), 0) / list.length,
  );
  const criteriaAvgs = CORRECTION_CRITERIA.map((c) => ({
    key: c.key,
    label: c.label,
    avg5: round1(
      list.reduce(
        (a, x) =>
          a +
          scaleTo5(
            Number((x.result as Record<string, unknown>)[c.key]) || 0,
            (x.maxPoints || 20) / 4,
          ),
        0,
      ) / list.length,
    ),
  }));
  const weakestSide = [...criteriaAvgs].sort((a, b) => a.avg5 / 5 - b.avg5 / 5)[0]!;
  return {
    assessmentId,
    assessmentTitle: list[0]?.assessmentTitle || "تقويم",
    avg20,
    weakCount: list.filter((c) => ratioOf(totalScoreOf(c), c.maxPoints || 20) < SUPPORT_THRESHOLD)
      .length,
    criteriaAvgs,
    weakest: { key: weakestSide.key, label: weakestSide.label },
  };
}

/**
 * مقارنة التحسن بين تقويمين من ذاكرة تصحيحات درس واحد — حتمية بالكامل (صفر AI).
 * القواعد المعلنة:
 * - آخر تصحيح لكل (تلميذ × تقويم) هو المعتمد.
 * - التلاميذ المشتركون فقط (بمطابقة normalizeStudentName — قاعدة الدفتر).
 * - العلامات على سلم /20 والمعايير على سلم /5 (تحويل تقني معلن).
 * - الحكم بعتبة IMPROVEMENT_THRESHOLD (قاعدة تقنية للعرض، لا معيار رسمي).
 */
export function compareImprovement(
  rawCorrections: unknown,
  beforeAssessmentId: string,
  afterAssessmentId: string,
): ImprovementComparison {
  const empty: ImprovementComparison = {
    status: "ok",
    before: null,
    after: null,
    commonStudents: 0,
    delta: null,
    perStudent: [],
    verdict: null,
  };

  const records = latestCorrectionRecords(rawCorrections);
  if (records.length === 0) return { ...empty, status: "no_valid_data" };
  if (beforeAssessmentId === afterAssessmentId) return { ...empty, status: "same_assessment" };

  const hasBefore = records.some((c) => c.assessmentId === beforeAssessmentId);
  const hasAfter = records.some((c) => c.assessmentId === afterAssessmentId);
  if (!hasBefore) return { ...empty, status: "no_before" };
  if (!hasAfter) return { ...empty, status: "no_after" };

  /* المشتركون بالأسماء المنسّقة */
  const namesOf = (id: string) =>
    new Set(
      records.filter((c) => c.assessmentId === id).map((c) => normalizeStudentName(c.studentName)),
    );
  const beforeNames = namesOf(beforeAssessmentId);
  const afterNames = namesOf(afterAssessmentId);
  const common = [...beforeNames].filter((n) => afterNames.has(n));
  if (common.length === 0) return { ...empty, status: "no_common_students" };
  const commonKeys = new Set(common);

  const byKey = new Map(
    records.map((c) => [`${normalizeStudentName(c.studentName)}::${c.assessmentId}`, c] as const),
  );
  const before = sideFor(byKey, beforeAssessmentId, commonKeys)!;
  const after = sideFor(byKey, afterAssessmentId, commonKeys)!;

  const deltaAvg = round1(after.avg20 - before.avg20);
  const delta = {
    avg20: deltaAvg,
    weakCount: before.weakCount - after.weakCount,
    criteria: CORRECTION_CRITERIA.map((c) => ({
      key: c.key,
      label: c.label,
      delta5: round1(
        (after.criteriaAvgs.find((x) => x.key === c.key)?.avg5 ?? 0) -
          (before.criteriaAvgs.find((x) => x.key === c.key)?.avg5 ?? 0),
      ),
    })),
  };

  const perStudent = common
    .map((name) => {
      const b = byKey.get(`${name}::${beforeAssessmentId}`)!;
      const a = byKey.get(`${name}::${afterAssessmentId}`)!;
      const b20 = round1(scaleTo20(totalScoreOf(b), b.maxPoints || 20));
      const a20 = round1(scaleTo20(totalScoreOf(a), a.maxPoints || 20));
      return { name, before20: b20, after20: a20, delta20: round1(a20 - b20) };
    })
    /* الأكبر تراجعًا أولًا ثم أبجديًا — ترتيب حتمي */
    .sort((x, y) => x.delta20 - y.delta20 || x.name.localeCompare(y.name));

  const verdict: ImprovementVerdict =
    deltaAvg >= IMPROVEMENT_THRESHOLD
      ? "improved"
      : deltaAvg <= -IMPROVEMENT_THRESHOLD
        ? "regressed"
        : "stable";

  return { status: "ok", before, after, commonStudents: common.length, delta, perStudent, verdict };
}

/* ── لوحة أثر المعالجة: ربط مذكرات المعالجة بتقويمات التحقق ── */

/**
 * كشف مذكرة المعالجة — حتمي ومتوافق مع كل البيانات القائمة:
 * 1) resource.kind === "remediation" (يُكتب منذ P4.3 في Supabase)، أو
 * 2) الوسم الحتمي داخل المحتوى meta.sequence === "مذكرة معالجة" (يُضبط داخل
 *    العقد منذ اليوم الأول — وهو نفسه ما تستعمله صفحة الدرس ومحلل السلسلة،
 *    ويغطي المذكرات المخلوقة قبل إصلاح كتابة kind).
 */
export function isRemediationResource(resource: {
  kind?: string | null;
  title?: string;
  content?: unknown;
}): boolean {
  if (resource.kind === "remediation") return true;
  const content = (resource.content ?? {}) as {
    meta?: { sequence?: string; title?: string };
  };
  return (
    String(content.meta?.sequence ?? "") === "مذكرة معالجة" ||
    String(resource.title ?? "").startsWith("مذكرة معالجة") ||
    String(content.meta?.title ?? "").startsWith("معالجة")
  );
}

/* ── P4.4: النتائج على مستوى السؤال/الوضعية ── */

/** علامة سؤال واحد في ورقة تلميذ — كما يُخزن في result.questionScores */
export interface QuestionScore {
  /** رقم الوضعية (1-based — يطابق ترتيب أسئلة التقويم) */
  index: number;
  score: number;
  max: number;
}

/** سؤال تقويم كما تحتاجه الإحصاء (من assessment.questions) */
export interface QuestionRef {
  text: string;
  points: number;
  document?: string;
  instruction?: string;
}

/**
 * توحيد حتمي لعلامات الأسئلة القادمة من المزود:
 * - المحاذاة بترتيب أسئلة التقويم (index صالح فقط)
 * - السقف = نقاط السؤال الفعلية (لا يعقل أكثر)
 * - القيم غير الرقمية تُسقط، والمكرر يُعتمد فيه الأخير
 */
export function normalizeQuestionScores(
  raw: unknown,
  questions: QuestionRef[],
): QuestionScore[] {
  if (!Array.isArray(raw) || questions.length === 0) return [];
  const byIndex = new Map<number, QuestionScore>();
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const r = item as Record<string, unknown>;
    const idx = Number(r.index);
    const score = Number(r.score);
    if (!Number.isInteger(idx) || idx < 1 || idx > questions.length) continue;
    if (!Number.isFinite(score) || score < 0) continue;
    const max = questions[idx - 1]!.points;
    byIndex.set(idx, { index: idx, score: round1(Math.min(score, max)), max });
  }
  return [...byIndex.entries()].sort((a, b) => a[0] - b[0]).map(([, v]) => v);
}

/** إحصاء سؤال/وضعية واحد على مستوى القسم */
export interface QuestionStat {
  index: number;
  /** نص الوضعية (مقتطع) */
  text: string;
  avg: number;
  max: number;
  /** تلاميذ حصلوا على أقل من نصف نقاط الوضعية */
  weakCount: number;
  /** أوراق تضمن هذه الوضعية (للشفافية عند الغياب) */
  attempts: number;
}

/**
 * إحصاء الوضعيات على مستوى القسم — حتمي:
 * من آخر تصحيح معتمد لكل تلميذ في التقويم المحدد، لكل وضعية:
 * المتوسط ونقاطها وعدد المتعثرين فيها (أقل من نصف نقاطها).
 */
export function buildQuestionStats(
  rawCorrections: unknown,
  assessmentId: string,
  questions: QuestionRef[],
): QuestionStat[] {
  if (questions.length === 0) return [];
  const records = latestCorrectionRecords(rawCorrections).filter(
    (c) => c.assessmentId === assessmentId,
  );
  if (records.length === 0) return [];
  return questions.map((q, i) => {
    const index = i + 1;
    const scores: number[] = [];
    for (const r of records) {
      const qs = (r.result as Record<string, unknown>).questionScores;
      const hit = Array.isArray(qs)
        ? (qs as { index: number; score: number }[]).find((x) => Number(x.index) === index)
        : undefined;
      if (hit && Number.isFinite(Number(hit.score))) scores.push(Math.max(0, Number(hit.score)));
    }
    if (scores.length === 0) {
      return { index, text: q.text.slice(0, 80), avg: 0, max: q.points, weakCount: 0, attempts: 0 };
    }
    const avg = round1(scores.reduce((a, b) => a + b, 0) / scores.length);
    return {
      index,
      text: q.text.slice(0, 80),
      avg,
      max: q.points,
      weakCount: scores.filter((x) => x / q.points < SUPPORT_THRESHOLD).length,
      attempts: scores.length,
    };
  });
}

export interface ImpactRemediationInput {
  id: string;
  title: string;
  /** لقطة P4.3 — غائبة في المذكرات الأقدم من P4.3 */
  remediationMeta?: RemediationSnapshot | null;
}

export interface ImpactAssessmentInput {
  id: string;
  title: string;
  updatedAt?: string;
  /** ختم السلسلة كما خُزن على الوثيقة */
  chain?: { sourceType?: string; sourceId?: string; target?: string } | null;
}

export interface ImpactEntry {
  remediationId: string;
  remediationTitle: string;
  /** اللقطة المرجعية (ما بُنيت عليه المعالجة) — null للمذكرات الأقدم */
  snapshot: RemediationSnapshot | null;
  /** التقويم المصدر من اللقطة */
  beforeAssessmentId: string | null;
  /** كل تقويمات التحقق المرتبطة (ختم سلسلة صحيح) */
  reassessments: { id: string; title: string; hasCorrections: boolean }[];
  /** المختار للمقارنة: أحدث تقويم تحقق له أوراق (حتمي) */
  afterAssessmentId: string | null;
  comparison: ImprovementComparison | null;
}

/**
 * حل لوحة «أثر المعالجة» — حتمي بالكامل:
 * - لكل مذكرة معالجة: تقويمات التحقق المرتبطة بها عبر ختم سلسلة صحيح
 *   (sourceId = مذكرة المعالجة AND target = "reassessment" AND sourceType = "lesson_plan").
 * - تقويم التحقق المعتمد للمقارنة = الأحدث الذي له تصحيحات فعلية
 *   (بآخر تصحيح؛ تعادل ← الأحدث ورودًا في ذاكرة التصحيحات).
 * - المقارنة تُبنى فقط إذا توفر «قبل» (من اللقطة) و«بعد» (المختار).
 */
export function resolveImpactComparisons(input: {
  corrections: unknown;
  remediations: ImpactRemediationInput[];
  assessments: ImpactAssessmentInput[];
}): ImpactEntry[] {
  const { corrections, remediations, assessments } = input;
  const records = toCorrectionRecords(corrections);
  const correctionsByAssessment = new Map<string, CorrectionRecord[]>();
  for (const c of records) {
    const list = correctionsByAssessment.get(c.assessmentId) ?? [];
    list.push(c);
    correctionsByAssessment.set(c.assessmentId, list);
  }
  const lastCorrectionAt = (assessmentId: string): string => {
    const list = correctionsByAssessment.get(assessmentId) ?? [];
    return list.length > 0 ? (list[list.length - 1]!.createdAt ?? "") : "";
  };

  return remediations.map((rem) => {
    const snapshot = rem.remediationMeta ?? null;
    const beforeAssessmentId = snapshot?.assessmentId ?? null;

    /* تقويمات التحقق المرتبطة: ختم سلسلة صحيح فقط — لا يُعرض تقويم عام كتقويم تحقق */
    const linked = assessments.filter(
      (a) =>
        a.chain?.target === "reassessment" &&
        a.chain?.sourceType === "lesson_plan" &&
        a.chain?.sourceId === rem.id,
    );
    const reassessments = linked.map((a) => ({
      id: a.id,
      title: a.title,
      hasCorrections: (correctionsByAssessment.get(a.id) ?? []).length > 0,
    }));

    /* المختار: الأحدث له أوراق — بآخر تصحيح، وتعادل يُحل بآخر ظهور في الذاكرة */
    let chosen: string | null = null;
    let chosenLast = "";
    for (const a of linked) {
      if ((correctionsByAssessment.get(a.id) ?? []).length === 0) continue;
      const last = lastCorrectionAt(a.id);
      if (!chosen || String(last) >= String(chosenLast)) {
        chosen = a.id;
        chosenLast = last;
      }
    }

    const comparison =
      beforeAssessmentId && chosen
        ? compareImprovement(records, beforeAssessmentId, chosen)
        : null;

    return {
      remediationId: rem.id,
      remediationTitle: rem.title,
      snapshot,
      beforeAssessmentId,
      reassessments,
      afterAssessmentId: chosen,
      comparison,
    };
  });
}
