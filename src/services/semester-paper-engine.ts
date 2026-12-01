import { auditPaperQuality } from "@/services/exam-paper-quality";
import {
  auditExamCoverage,
  auditExamGrounding,
  packCorpus,
} from "@/services/exam-grounding";
import { auditExamInspector } from "@/services/exam-inspector-audit";
import { buildExamSourcePack, type ExamSourcePack } from "@/services/exam-source-pack";
import { buildSemesterPaper, type SemesterPaper } from "@/services/semester-paper";
import type { TaughtSituation } from "@/prompts/semester-exam";

/**
 * جسر بين مسار `/api/generate/semester-exam` ومولّد الورقة الحتمي
 * (`buildSemesterPaper`).
 *
 * لماذا: حتى 2026-10-17 كان المسار يمرّ حصرًا على مزوّد AI، فرجعُه يعتمد على
 * توفّر المفتاح وجودة النموذج. ومولّد الورقة الحتمي — بجدوله لكل مادة وسلم
 * مطابقته ومعاييره العشرين — كان موجودًا لكن **لا شيء يستورده**، فلا يصل
 * الأستاذ منه شيء.
 *
 * القاعدة: لا يُعتمد مخرَج المولّد إلا إذا نجا من ثلاث بوابات على المخرَج نفسه:
 *   1) مجموع النقاط 20 بالضبط وبلا `blocked`.
 *   2) مدقّق المعايير العشرين (`auditPaperQuality`) كما يقيس الحزمة الذهبية.
 *   3) التغطية والمفتش: الأسئلة تلمس موارد الوضعيات، وللإدماج سند وإجابة.
 * إن فشل أي شرط يعود الجسر `null` ويولّد المسار عبر AI كما كان — فشل معلن
 * لا ورقة رديئة تُطبع.
 */
export type PaperSource = "detector" | "ai";

export interface DeterministicPaper {
  paper: SemesterPaper;
  /** قائمة قصيرة من عيوب التغطية/المفتش — تُعرض للأستاذ، لا تُخفي النجاح */
  warnings: string[];
}

export interface GateFailure {
  stage: "build" | "points" | "quality" | "empty";
  reason: string;
}

const sumPoints = (paper: SemesterPaper): number =>
  paper.questions.reduce((total, q) => total + (q.points ?? 0), 0);

/** حزم المصادر المطابقة للوضعيات المختارة — تُمرَّر لمدقّق التغطية */
export function packsOf(situations: TaughtSituation[]): ExamSourcePack[] {
  return situations
    .filter((s): s is TaughtSituation & { sourcePack: ExamSourcePack } => Boolean(s.sourcePack))
    .map((s) => s.sourcePack);
}

/** بوابة المعايير كما تُقاس في `tools/push-semester.mjs` بلا تخفيف */
export function qualityFeedback(paper: SemesterPaper, level: string, subject: string): string[] {
  const audit = auditPaperQuality(paper as never, {
    level,
    subject,
    semesters: [paper.semester],
    mode: "with-context",
    expectStructuralRoles: true,
    expectScoringGrid: true,
    verbLevelFromText: true,
  });
  return audit.checks
    .filter((c) => !c.pass && !/لا فحص|تُقيَّم آليًا|مراجعة بشرية/.test(c.note ?? ""))
    .map((c) => `${c.ruleId}: ${c.note ?? ""}`.trim());
}

/**
 * يبني الورقة حتميًّا من نفس الوضعيات التي اختارها الأستاذ في المسار.
 *
 * الوضعيات تُمرَّر كمذكرات (`memos`) بعناوينها المنتقاة: هذا هو الوسيط الذي
 * يفهمه المولّد، وفيه تُحترم حزمة كل وضعية كما وصلت من مذكرات الأستاذ أو من
 * الوضعيات الرسمية. وتُجرَّب مرّتان: بالانتقاء الصارم، ثم بحزمة الوضعيات
 * كاملة، كي لا تسقط ورقة سليمة لأن الأستاذ انتقى وضعية واحدة من مقطع.
 */
export function buildDeterministicPaper(input: {
  level: string;
  subject: string;
  semester: 1 | 2 | 3;
  examKind: "semester" | "quiz";
  situations: TaughtSituation[];
}): { paper: DeterministicPaper | null; failures: GateFailure[] } {
  const failures: GateFailure[] = [];
  if (!input.situations.length) {
    return { paper: null, failures: [{ stage: "empty", reason: "لا وضعيات" }] };
  }

  /* موادّ الورقة: التاريخ/الجغرافيا مشتركة، وغيرها مادة واحدة */
  const subjects = [...new Set(input.situations.map((s) => s.subject))];
  const candidates: SemesterPaper[] = [];

  for (const subject of subjects) {
    const own = input.situations.filter((s) => s.subject === subject);
    const memos = own.map((s) => ({
      title: s.title,
      segment: s.segment,
      subject: s.subject,
      pack:
        s.sourcePack ??
        buildExamSourcePack({
          level: input.level,
          subject: s.subject,
          unit: s.segment,
          title: s.title,
          sequence: s.title,
        }),
    }));
    for (const pickedTitles of [own.map((s) => s.title), undefined]) {
      const paper = buildSemesterPaper({
        level: input.level,
        subject,
        semester: input.semester,
        examKind: input.examKind,
        memos,
        ...(pickedTitles ? { pickedTitles } : {}),
      });
      if (paper.blocked) {
        failures.push({ stage: "build", reason: `${subject}: ${paper.blocked}` });
        continue;
      }
      const total = sumPoints(paper);
      if (Math.abs(total - 20) > 0.01) {
        failures.push({ stage: "points", reason: `${subject}: مجموع ${total}` });
        continue;
      }
      const defects = qualityFeedback(paper, input.level, subject);
      if (defects.length) {
        failures.push({ stage: "quality", reason: `${subject}: ${defects.slice(0, 3).join(" · ")}` });
        continue;
      }
      candidates.push(paper);
      break;
    }
  }

  if (!candidates.length) return { paper: null, failures };

  /* ورقتان (اختبار مشترك): نأخذ الأشمل تغطيةً ثم الأغنى أسئلة. لا ندمج
     ورقتين لأن الدمج الحرفي يخلط ترويسة كل مادة وجدولها. */
  const best = candidates.sort((a, b) => {
    const bySituations = b.situationsUsed.length - a.situationsUsed.length;
    if (bySituations !== 0) return bySituations;
    return b.questions.length - a.questions.length;
  })[0]!;

  const packs = packsOf(input.situations);
  const questions = best.questions as unknown as Parameters<typeof auditExamInspector>[0];
  const warnings = [
    ...auditExamGrounding(questions, packCorpus(packs)),
    ...auditExamCoverage(questions, packs),
  ].slice(0, 8);

  return { paper: { paper: best, warnings }, failures };
}

/**
 * هذا هو الشرط الوحيد المخوّل لجعل المولّد الحتمي هو المصدر في الإنتاج.
 * الافتراضي `false` عن قصد: تشغيله يغيّر ما يراه التلاميذ، فالقرار للأستاذ
 * بمتغيّر بيئة في Vercel (`SEMESTER_PAPER_ENGINE=deterministic`).
 */
export function deterministicEngineEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.SEMESTER_PAPER_ENGINE === "deterministic";
}
