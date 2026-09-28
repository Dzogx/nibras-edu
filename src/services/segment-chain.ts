import { getSituations, getAvailableSegments } from "@/data/situations";
import { generateLessonPackage, generateSingleResource } from "./generation";
import { getPackageQuota } from "./quota";
import { logger } from "@/lib/logger";

/* ============================================================
 * سلسلة المقطع — مقطع كامل بضغطة واحدة
 *
 * يحوّل التوليد من «وضعية واحدة» إلى «مقطع كامل» بالتسلسل
 * الرسمي: الوضعيات التعليمية الثلاث ← وضعية الإدماج الكلي
 * ← اختبار نهاية المقطع — كل وضعية تُبنى بمحرك الحزم نفسه
 * (بكل ضمانات التماسك ومنع الخلط بين الوضعيات المستقلة).
 * ============================================================ */

export const SEGMENT_LEVELS = [
  { id: "1AM", name: "السنة الأولى متوسط" },
  { id: "2AM", name: "السنة الثانية متوسط" },
  { id: "3AM", name: "السنة الثالثة متوسط" },
  { id: "4AM", name: "السنة الرابعة متوسط" },
] as const;

export const SEGMENT_SUBJECTS = [
  { id: "sub-hist", name: "التاريخ" },
  { id: "sub-geo", name: "الجغرافيا" },
  { id: "sub-civ", name: "التربية المدنية" },
] as const;

export type SegmentLevelId = (typeof SEGMENT_LEVELS)[number]["id"];
export type SegmentSubjectKey = (typeof SEGMENT_SUBJECTS)[number]["id"];

export function levelName(id: string): string {
  return SEGMENT_LEVELS.find((l) => l.id === id)?.name ?? id;
}
export function subjectName(key: string): string {
  return SEGMENT_SUBJECTS.find((s) => s.id === key)?.name ?? key;
}

/** خطة السلسلة — من الوضعيات الرسمية للبرنامج السنوي حصرًا */
export interface ChainStep {
  key: string;
  kind: "lesson" | "exam";
  title: string;
  situationType: "learning" | "integration";
  /** التناوب المعرفي/المنهجي/الوجداني عبر وضعيات المقطع */
  situationKind: "cognitive" | "methodological" | "affective" | "integration";
}

export interface SegmentChainPlan {
  segment: string;
  steps: ChainStep[];
}

const KIND_ROTATION = ["cognitive", "methodological", "affective"] as const;

/** بناء خطة السلسلة من البرنامج الرسمي — لا اختراع خارج المخطط */
export function buildSegmentChainPlan(input: {
  levelId: string;
  subjectKey: string;
  unit: string;
  includeExam?: boolean;
}): SegmentChainPlan | null {
  const segments = getAvailableSegments(input.levelId, input.subjectKey);
  const segment = segments.find(
    (name) => name === input.unit || input.unit.includes(name) || name.includes(input.unit),
  );
  if (!segment) return null;
  const situations = getSituations(input.levelId, input.subjectKey, segment);

  const steps: ChainStep[] = [];
  let learningIndex = 0;
  for (const s of situations) {
    if (s.integration) {
      steps.push({
        key: `integration`,
        kind: "lesson",
        title: `إدماج كلي — ${segment}`,
        situationType: "integration",
        situationKind: "integration",
      });
    } else {
      steps.push({
        key: `situation-${learningIndex + 1}`,
        kind: "lesson",
        title: s.title,
        situationType: "learning",
        situationKind: KIND_ROTATION[learningIndex % 3]!,
      });
      learningIndex++;
    }
  }
  if (input.includeExam !== false) {
    steps.push({ key: "exam", kind: "exam", title: `اختبار نهاية المقطع — ${segment}`, situationType: "integration", situationKind: "integration" });
  }
  return { segment, steps };
}

/** قائمة المقاطع المتاحة مع وضعياتها — لواجهة الاختيار */
export function listSegmentOptions(levelId: string, subjectKey: string) {
  return getAvailableSegments(levelId, subjectKey).map((name) => ({
    name,
    situations: getSituations(levelId, subjectKey, name).map((s) => ({
      title: s.title,
      integration: Boolean(s.integration),
    })),
  }));
}

/* ============================================================
 * تنفيذ السلسلة
 * ============================================================ */

export interface ChainStepResult {
  key: string;
  title: string;
  status: "done" | "failed" | "skipped";
  lessonId?: string;
  resourceId?: string;
  error?: string;
}

export interface SegmentChainResult {
  segment: string;
  steps: ChainStepResult[];
  lessonIds: string[];
  printIds: string;
  examResourceId: string | null;
}

export interface ChainReporter {
  (step: ChainStep, status: "running" | "done" | "failed"): Promise<void> | void;
}

export async function generateSegmentChain(
  userId: string,
  input: {
    levelId: string;
    subjectKey: string;
    unit: string;
    durationMin?: number;
    learnerCount?: number;
    region?: string;
    regionNotes?: string;
    includeExam?: boolean;
    /** المذكرات فقط (سريع) أم حزمة كاملة لكل وضعية */
    depth?: "memos" | "full";
  },
  report: ChainReporter,
): Promise<SegmentChainResult> {
  const plan = buildSegmentChainPlan(input);
  if (!plan) throw new Error("المقطع المحدد غير موجود في البرنامج الرسمي.");

  /* حصة الشهر: كل وضعية = درس جديد — نتحقق من كفاية الحصة قبل البدء */
  const lessonSteps = plan.steps.filter((s) => s.kind === "lesson");
  const quota = await getPackageQuota(userId);
  if (quota.remaining < lessonSteps.length) {
    throw new Error(
      `حصة هذا الشهر لا تكفي للسلسلة (${quota.remaining} متبقية وتحتاج ${lessonSteps.length}). ولّد الوضعيات فرديًا أو انتظر الشهر القادم.`,
    );
  }

  const results: ChainStepResult[] = [];
  const lessonIds: string[] = [];

  /* الدراسة التمهيدية: تمرر أسماء الوضعيات السابقة — استمرارية بلا خلط */
  for (const step of plan.steps) {
    await report(step, "running");
    try {
      if (step.kind === "lesson") {
        const pkg = await generateLessonPackage(
          userId,
          {
            /* سلسلة المقطع تولّد دروسًا كاملة للدفعة — لا توليد كسول */
            lazy: false,
            meta: {
              country: "الجزائر",
              cycle: "التعليم المتوسط",
              level: levelName(input.levelId),
              subject: subjectName(input.subjectKey),
              unit: plan.segment,
              sequence: step.title,
              domain: "",
              title: step.title,
              durationMin: input.durationMin ?? 55,
              learnerCount: input.learnerCount ?? 40,
              situationType: step.situationType,
              situationKind: step.situationKind,
              ...(input.region ? { region: input.region } : {}),
              ...(input.regionNotes ? { regionNotes: input.regionNotes } : {}),
            },
            objectivesMode: "auto",
            strategyMode: "auto",
            resources:
              input.depth === "full"
                ? {
                    lessonPlan: true,
                    activeCard: true,
                    mindMap: true,
                    activities: true,
                    formative: true,
                    exam: false,
                    rubric: true,
                    summaryKeyTerms: true,
                  }
                : {
                    lessonPlan: true,
                    activeCard: false,
                    mindMap: false,
                    activities: false,
                    formative: false,
                    exam: false,
                    rubric: false,
                    summaryKeyTerms: true,
                  },
          },
          async () => undefined,
        );
        if (!pkg.lessonId) throw new Error("تعذّر إنشاء درس الوضعية.");
        lessonIds.push(pkg.lessonId);
        results.push({ key: step.key, title: step.title, status: "done", lessonId: pkg.lessonId });
        await report(step, "done");
      } else if (step.kind === "exam") {
        /* اختبار المقطع يُبنى فوق درس الإدماج — سياق كامل بلا افتراضات */
        const anchorLessonId = lessonIds[lessonIds.length - 1];
        if (!anchorLessonId) {
          results.push({ key: step.key, title: step.title, status: "skipped", error: "لا درس إدماج يُسند إليه الاختبار" });
          await report(step, "failed");
          continue;
        }
        const exam = await generateSingleResource(userId, "assessment", {
          lessonId: anchorLessonId,
          options: {
            kind: "exam",
            questionCount: 6,
            totalPoints: 20,
            durationMin: 60,
          },
        });
        results.push({ key: step.key, title: step.title, status: "done", resourceId: exam.resourceId });
        await report(step, "done");
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      logger.error("segment chain step failed", { step: step.key, message: message.slice(0, 200) });
      results.push({ key: step.key, title: step.title, status: "failed", error: message });
      await report(step, "failed");
      /* مقاومة الفشل: نكمل بقية السلسلة — المكتمل يبقى محفوظًا */
    }
  }

  const done = results.filter((r) => r.status === "done");
  if (done.length === 0) {
    throw new Error(results[0]?.error ?? "فشل توليد السلسلة كاملة.");
  }

  return {
    segment: plan.segment,
    steps: results,
    lessonIds,
    printIds: lessonIds.join(","),
    examResourceId: results.find((r) => r.key === "exam")?.resourceId ?? null,
  };
}
