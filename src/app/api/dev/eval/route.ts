import { handleRoute, ok, parseBody } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { generateLessonPackage } from "@/services/generation";
import { resolveAIProvider } from "@/lib/ai";
import { evalCases, getEvalCase } from "@/lib/eval/cases";
import { z } from "zod";
import type { GenerationStage } from "@/schemas/api";
import type { LessonPlanContent } from "@/schemas/lesson";
import type { MindMapContent } from "@/schemas/mind-map";
import type { AssessmentContent } from "@/schemas/assessment";

/**
 * حصانة تقييم جودة التوليد (أداة تطوير).
 * تُفعَّل فقط عندما AI_EVAL_ENABLED=1 — يجب أن تبقى معطلة في الإنتاج.
 * POST { caseId } → يولّد الحالة كاملة ويعيد تقرير فحوصات آلية.
 */

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const bodySchema = z.object({
  caseId: z.string().min(1),
  keepLesson: z.boolean().default(false),
});

export async function GET(request: Request) {
  return handleRoute(async () => {
    await requireUser(request);
    if (process.env.AI_EVAL_ENABLED !== "1") {
      return ok({ error: "أداة التقييم غير مفعلة." }, { status: 404 });
    }
    const provider = resolveAIProvider();
    return ok({
      provider: { name: provider.name, model: provider.model, isDemo: provider.isDemo },
      cases: evalCases.map((c) => ({ id: c.id, title: c.title, description: c.description })),
    });
  });
}

export async function POST(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    if (process.env.AI_EVAL_ENABLED !== "1") {
      return ok({ error: "أداة التقييم غير مفعلة." }, { status: 404 });
    }
    const body = await parseBody(request, bodySchema);
    const testCase = getEvalCase(body.caseId);
    if (!testCase) {
      return ok({ error: "حالة اختبار غير معروفة." }, { status: 404 });
    }

    const provider = resolveAIProvider();
    const startedAt = Date.now();
    const stageTimings: { stage: GenerationStage; status: string; ms: number }[] = [];
    let lastStamp = startedAt;

    const result = await generateLessonPackage(user.id, testCase.input, (stage, status) => {
      if (status === "done" || status === "skipped") {
        stageTimings.push({ stage, status, ms: Date.now() - lastStamp });
        lastStamp = Date.now();
      }
    });
    const totalMs = Date.now() - startedAt;

    /* --- الفحوصات الآلية --- */
    const repo = await getRepository();
    const resources = await repo.listResources(user.id, { lessonId: result.lessonId });
    const checks: Record<string, unknown> = {};
    const problems: string[] = [];

    const planResource = resources.find((r) => r.type === "lesson_plan");
    if (planResource) {
      const plan = planResource.content as LessonPlanContent;
      const phasesSum = plan.phases.reduce((a, p) => a + p.durationMin, 0);
      checks.phasesSumEqualsDuration = phasesSum === plan.meta.durationMin;
      checks.phasesSum = phasesSum;
      checks.expectedDuration = plan.meta.durationMin;
      checks.phaseCount = plan.phases.length;
      checks.objectivesCounts = {
        cognitive: plan.objectives.cognitive.length,
        skill: plan.objectives.skill.length,
        affective: plan.objectives.affective.length,
      };
      checks.pedagogicalScore = plan.pedagogicalScore?.score ?? null;
      checks.pedagogicalWeaknesses = plan.pedagogicalScore?.weaknesses ?? [];
      if (!checks.phasesSumEqualsDuration) {
        problems.push(`مجموع أزمنة المراحل ${phasesSum} ≠ مدة الحصة ${plan.meta.durationMin}`);
      }
      if (testCase.input.objectivesMode === "manual") {
        const manual = testCase.input.objectives.cognitive.map((o) => o.text);
        const generated = plan.objectives.cognitive.map((o) => o.text);
        checks.manualObjectivesRespected = manual.every((m) =>
          generated.some((g) => g.includes(m.slice(0, 15)) || g === m),
        );
        if (!checks.manualObjectivesRespected) {
          problems.push("الأهداف المدخلة يدويًا لم تُحترم كما هي في المذكرة");
        }
      }
    } else {
      problems.push("المذكرة غير موجودة");
    }

    const exams = resources.filter((r) => r.type === "assessment");
    for (const examResource of exams) {
      const exam = examResource.content as AssessmentContent;
      const pointsSum = exam.questions.reduce((a, q) => a + q.points, 0);
      checks[`examPointsSum_${exam.kind}`] = pointsSum === exam.totalPoints;
      if (pointsSum !== exam.totalPoints) {
        problems.push(`مجموع نقاط ${exam.kind} = ${pointsSum} ≠ ${exam.totalPoints}`);
      }
      checks[`examQuestions_${exam.kind}`] = exam.questions.length;
    }

    const mapResource = resources.find((r) => r.type === "mind_map");
    if (mapResource) {
      const map = mapResource.content as MindMapContent;
      checks.mindMapBranches = map.branches.length;
      checks.mindMapLeaves = map.branches.reduce((a, b) => a + b.children.length, 0);
    }

    checks.resourcesCreated = result.created.length;
    const r = testCase.input.resources;
    const expectedCount =
      (r.lessonPlan ? 1 : 0) +
      (r.activeCard ? 1 : 0) +
      (r.mindMap ? 1 : 0) +
      (r.activities ? 1 : 0) +
      (r.formative ? 1 : 0) +
      (r.exam ? 1 : 0) +
      (r.rubric ? 1 : 0);
    checks.resourceTypesExpected = expectedCount;
    if (result.created.length < expectedCount) {
      problems.push(`أُنشئ ${result.created.length} موردًا من أصل ${expectedCount} متوقع`);
    }

    /* --- تنظيف: حذف درس التقييم ما لم يُطلب الاحتفاظ --- */
    let lessonDeleted = false;
    if (!body.keepLesson) {
      lessonDeleted = await repo.deleteLesson(user.id, result.lessonId);
    }

    return ok({
      caseId: testCase.id,
      caseTitle: testCase.title,
      ok: problems.length === 0,
      problems,
      provider: { name: provider.name, model: provider.model, isDemo: provider.isDemo },
      totalMs,
      stageTimings,
      checks,
      lessonId: body.keepLesson ? result.lessonId : null,
      lessonDeleted,
    });
  });
}
