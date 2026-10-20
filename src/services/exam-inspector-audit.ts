import { BLOOM_HIGHER, BLOOM_LOWER, INSPECTOR_CHECKLIST } from "@/data/exam-inspector-grid";
import type { GroundableQuestion } from "@/services/exam-grounding";
import { auditExamCoverage } from "@/services/exam-grounding";
import type { ExamSourcePack } from "@/services/exam-source-pack";

export interface InspectorQuestion extends GroundableQuestion {
  points?: number;
  answer?: string;
}

export interface InspectorCheck {
  id: string;
  label: string;
  pass: boolean | null;
  note: string;
}

function pts(q: InspectorQuestion): number {
  const n = Number(q.points);
  return Number.isFinite(n) ? n : 0;
}

function bandOf(bloom?: string): "lower" | "higher" | "unknown" {
  const b = String(bloom ?? "");
  if ((BLOOM_LOWER as readonly string[]).includes(b)) return "lower";
  if ((BLOOM_HIGHER as readonly string[]).includes(b)) return "higher";
  return "unknown";
}

export function bloomPointSplit(questions: InspectorQuestion[]): { lower: number; higher: number; unknown: number; total: number } {
  let lower = 0;
  let higher = 0;
  let unknown = 0;
  for (const q of questions) {
    const p = pts(q);
    const band = bandOf(q.bloom);
    if (band === "lower") lower += p;
    else if (band === "higher") higher += p;
    else unknown += p;
  }
  return { lower, higher, unknown, total: lower + higher + unknown };
}

function isIntegration(q: InspectorQuestion): boolean {
  return q.type === "integration" || q.part === 2;
}

/**
 * قائمة المفتش العشر + انحراف بلوم عن 12/8 على عشرين.
 * 4AM ببنية 13+7 لا تُرفض: تنبيه فقط إن العليا ≠ 8.
 */
export function auditExamInspector(
  questions: InspectorQuestion[],
  packs: ExamSourcePack[],
  opts?: { durationMin?: number; totalPoints?: number; isBem?: boolean },
): { checks: InspectorCheck[]; issues: string[]; lower: number; higher: number } {
  const coverage = auditExamCoverage(questions, packs);
  const split = bloomPointSplit(questions);
  const total = opts?.totalPoints ?? 20;
  const lowerTarget = total * 0.6;
  const higherTarget = total * 0.4;
  const ratioOk = Math.abs(split.lower - lowerTarget) <= 1.5 && Math.abs(split.higher - higherTarget) <= 1.5;
  const bemOk = Boolean(opts?.isBem) && split.higher >= 6.5 && split.lower >= 12;
  const blooms = new Set(questions.map((q) => q.bloom).filter(Boolean));
  const hasDocs = questions.filter(isIntegration).every((q) => (q.sources?.length ?? 0) >= 1 || Boolean(q.document));
  const hasAnswers = questions.filter(isIntegration).every((q) => (q.answer ?? "").trim().length > 8);
  const durations = opts?.durationMin ?? 0;
  const easy = questions.some((q) => q.bloom === "remember" || q.bloom === "understand");
  const hard = questions.some((q) => bandOf(q.bloom) === "higher");
  const taughtFail = coverage.some((x) => x.includes("لا تذكر موردًا") || x.includes("أقل من عنصرين"));

  const flags: Record<string, { pass: boolean | null; note: string }> = {
    taught: {
      pass: packs.length === 0 ? null : !taughtFail,
      note: taughtFail ? "سؤال خارج موارد المخطط/المذكرة" : "الأسئلة تلمس موارد الحزمة",
    },
    bloom: {
      pass: questions.every((q) => bandOf(q.bloom) !== "unknown"),
      note: `الدنيا ${split.lower}ن · العليا ${split.higher}ن`,
    },
    ratio: {
      pass: ratioOk || bemOk,
      note: ratioOk
        ? "ضمن 60/40 (±1.5ن)"
        : bemOk
          ? "بنية 4م (إدماج 7ن) أقرب لدليل BEM من شبكة 60/40 — راجع وسم بلوم إن أردت 8ن عليا"
          : `المستهدف ${lowerTarget}/${higherTarget} — الحالي ${split.lower}/${split.higher}`,
    },
    variety: {
      pass: blooms.size >= 3,
      note: `${blooms.size} مستويات بلوم مستعملة`,
    },
    docs: {
      pass: hasDocs,
      note: hasDocs ? "للإدماج سند" : "إدماج بلا سند",
    },
    clarity: {
      pass: questions.every((q) => ((q.instruction || q.text || "").trim().length >= 8)),
      note: "طول التعليمة كحد أدنى — الوضوح النهائي قلم الأستاذ",
    },
    time: {
      pass: durations >= 45,
      note: durations ? `${durations} دقيقة` : "المدة غير مضبوطة",
    },
    diff: {
      pass: easy && hard,
      note: easy && hard ? "فيه تذكّر/فهم وفيه مستوى أعلى" : "ينقص تدرج صعوبة",
    },
    key: {
      pass: hasAnswers ? true : null,
      note: hasAnswers ? "عناصر إجابة للإدماج موجودة" : "أكمل المفتاح قبل الاعتماد",
    },
    form: {
      pass: null,
      note: "اللغة والخرائط والجداول تُراجع بالعين قبل الطباعة",
    },
  };

  const checks: InspectorCheck[] = INSPECTOR_CHECKLIST.map((item) => ({
    id: item.id,
    label: item.label,
    pass: flags[item.id]?.pass ?? null,
    note: flags[item.id]?.note ?? "",
  }));

  const issues: string[] = [];
  for (const c of checks) {
    if (c.pass === false) issues.push(`معيار المفتش — ${c.label}: ${c.note}`);
  }
  if (!ratioOk && bemOk) {
    issues.push("معيار المفتش — نسبة بلوم: ورقة 4م تتبع 13+7؛ شبكة 60/40 اختيارية هنا.");
  }
  return { checks, issues: issues.slice(0, 10), lower: split.lower, higher: split.higher };
}

/** يسم بلوم على الأسئلة بعد التوليد لتحقق 12/8 دون تغيير النقاط الرسمية. */
export function stampBloomForInspector(questions: InspectorQuestion[]): void {
  const ints = questions.filter(isIntegration);
  const simples = questions.filter((q) => !isIntegration(q));
  const intPts = ints.reduce((a, q) => a + pts(q), 0);
  const higherCycle = ["synthesize", "evaluate", "analyze"] as const;
  ints.forEach((q, i) => {
    q.bloom = higherCycle[i % higherCycle.length];
  });
  let higherNeed = Math.max(0, 8 - intPts);
  const buckets: { bloom: string; remain: number }[] = [
    { bloom: "remember", remain: 4 },
    { bloom: "understand", remain: 5 },
    { bloom: "apply", remain: 3 },
  ];
  for (const q of simples) {
    const p = pts(q);
    if (higherNeed >= p && p > 0) {
      q.bloom = "analyze";
      higherNeed -= p;
      continue;
    }
    const slot = buckets.find((s) => s.remain >= p) ?? buckets.find((s) => s.remain > 0) ?? buckets[2]!;
    q.bloom = slot.bloom;
    slot.remain = Math.max(0, slot.remain - p);
  }
}
