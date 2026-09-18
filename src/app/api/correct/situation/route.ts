import { handleRoute, ok, fail, parseBody } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { runDocumentGenerator } from "@/services/generator-pipeline";
import { normalizeSituationCorrection } from "@/services/pedagogical-spec";
import { z } from "zod";
import { logger } from "@/lib/logger";
import type { LessonPlanContent } from "@/schemas/lesson";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/* ============================================================
 * مصحّح الوضعيات — يلصق الأستاذ نص إجابة التلميذ على وضعية
 * إدماجية فيحصل على: المفاهيم الموظفة/الغائبة، العلامة على
 * كل معيار من شبكة التقييم، ملاحظة جاهزة للولي.
 * يقرأ شبكة تقييم الدرس الفعلية ويصحح وفق معاييرها هي.
 * ============================================================ */

const bodySchema = z.object({
  lessonId: z.string().min(1),
  /** نص إجابة التلميذ */
  answer: z.string().min(10, "الإجابة قصيرة جدًا للتحليل.").max(5000),
  /** اسم التلميذ (اختياري — للشخصنة) */
  studentName: z.string().max(100).optional(),
});

const correctionSchema = z.object({
  conceptsUsed: z.array(z.string()).default([]),
  conceptsMissing: z.array(z.string()).default([]),
  misconceptions: z.array(z.string()).default([]),
  criteriaScores: z.array(
    z.object({
      criterion: z.string(),
      score: z.number().min(0),
      max: z.number().min(1),
      comment: z.string(),
    }),
  ).default([]),
  overallScore: z.number().min(0).max(20),
  parentNote: z.string(),
  teacherTip: z.string(),
});

export type CorrectionResult = z.infer<typeof correctionSchema>;

export async function POST(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const body = await parseBody(request, bodySchema);

    const repo = await getRepository();

    /* جلب الدرس ومذكرته وشبكة التقييم */
    const lesson = await repo.getLesson(user.id, body.lessonId);
    if (!lesson) return fail("الدرس غير موجود.", "NOT_FOUND", 404);

    const resources = await repo.listResources(user.id, { lessonId: body.lessonId });
    const planResource = resources.find((r) => r.type === "lesson_plan");
    const rubricResource = resources.find((r) => r.type === "rubric");

    let plan: LessonPlanContent | null = null;
    if (planResource) {
      try {
        plan = planResource.content as LessonPlanContent;
      } catch {
        /* مذكرة غير قابلة للقراءة */
      }
    }

    /* بناء سياق التصحيح: الوضعية + الشبكة + الأهداف */
    const situationContext = plan?.dailyMemo?.integrationSituation ?? "";
    const competencies = plan?.competency?.target ?? "";
    const objectives = plan?.objectives
      ? [
          ...plan.objectives.cognitive.map((o) => o.text),
          ...plan.objectives.skill.map((o) => o.text),
        ].join("\n")
      : "";

    /* شبكة التقييم: استخراج المعايير إن وُجدت */
    let rubricCriteria = "";
    if (rubricResource) {
      try {
        const rubric = rubricResource.content as {
          criteria?: { name: string; levels?: { description: string; score: number }[] }[];
        };
        if (rubric.criteria) {
          rubricCriteria = rubric.criteria
            .map((c) => `- ${c.name}: ${c.levels?.map((l) => l.description).join(" / ") ?? ""}`)
            .join("\n");
        }
      } catch {
        /* */
      }
    }

    /* إن لم توجد شبكة: استعمل معايير الوضعيات الإدماجية الرسمية */
    if (!rubricCriteria) {
      rubricCriteria = `- الوجاهة (الاستعمال السليم للموارد): 5 نقاط
- المعالجة السليمة (المنهجية والإجراءات): 5 نقاط
- الاتقان (اللغة والعرض): 5 نقاط
- الإدماج (تركيب الموارد في سياق جديد): 5 نقاط`;
    }

    const system = `أنت أستاذ اجتماعيات جزائري خبير في التصحيح بالمعايير للوضعيات الإدماجية.
تُعطى لك وضعية إدماجية وشبكة تقييم ونص إجابة تلميذ — تحلل الإجابة وفق المعايير بدقة.
اعط العلامة على كل معيار بنسبة مئوية دقيقة، واستخرج المفاهيم الموظفة والغائبة.
اكتب ملاحظة للولي بلغة تربوية محترمة ومشجعة.`;

    const prompt = `## الوضعية الإدماجية المطلوبة:
${situationContext || "وضعية إدماج من مذكرة الدرس"}

## الكفاءة المستهدفة:
${competencies}

## الأهداف التعليمية:
${objectives}

## شبكة التقييم (صحح وفقها):
${rubricCriteria}

## نص إجابة التلميذ${body.studentName ? ` (${body.studentName})` : ""}:
"""
${body.answer}
"""

## المطلوب (JSON صارم):
{
  "conceptsUsed": ["المفاهيم التي وظفها التلميذ صحيحًا"],
  "conceptsMissing": ["المفاهيم التي كان يجب توظيفها ولم تظهر"],
  "misconceptions": ["الأخطاء التصورية المكتشفة (مثلاً: خلط بين مفهومين)"],
  "criteriaScores": [
    { "criterion": "اسم المعيار من الشبكة", "score": رقم, "max": النقطة القصوى, "comment": "تعليل موجز" }
  ],
  "overallScore": المجموع على 20,
  "parentNote": "ملاحظة للولي بلغة تربوية محترمة (سطران)",
  "teacherTip": "نصيحة للأستاذ: كيف يعالج نقطة الضعف هذه في الحصة القادمة"
}`;

    try {
      /* تصحيح الوضعية عبر عقد التوليد الموحد — سياق + مواصفة تصحيح + تحقق */
      const run = await runDocumentGenerator({
        task: "correction",
        documentType: "correction",
        prompt: { system, user: prompt, version: "situation-correction-v2" },
        schema: correctionSchema,
        input: { lessonId: body.lessonId, answer: body.answer },
        userId: user.id,
        anchor: {
          level: (lesson.meta as { level?: string }).level ?? "",
          subject: (lesson.meta as { subject?: string }).subject ?? "",
          lessonTitle: (lesson.meta as { sequence?: string; title?: string }).sequence || lesson.title,
          segment: (lesson.meta as { unit?: string }).unit,
        },
        /* الحصر الحتمي لعلامات المعايير والمجموع — نفس قاعدة التصحيح الرسمي */
        normalize: (data) => {
          const n = normalizeSituationCorrection(data as never);
          return { ...n.data, __normalizeIssues: n.issues } as never;
        },
        /* correction schema شكله criteriaScores — تحقق مخصص بلا معايير أربعة */
        validate: (data) => {
          const issues = ((data as { __normalizeIssues?: string[] }).__normalizeIssues ?? []).slice();
          return {
            passed: issues.length === 0,
            score: issues.length === 0 ? 100 : 70,
            issues,
            suggestions: issues.length === 0 ? ["العلامات ضمن حدود شبكة التقييم"] : [],
          };
        },
      });

      const { __normalizeIssues, ...clean } = run.data as Record<string, unknown> & { __normalizeIssues?: string[] };
      return ok({
        correction: {
          ...clean,
          provenance: run.provenance,
          ...((run.validation.passed || __normalizeIssues === undefined || __normalizeIssues.length === 0)
            ? {}
            : { needsReview: true, validationIssues: __normalizeIssues }),
        },
        studentName: body.studentName ?? null,
        lessonTitle: lesson.title,
      });
    } catch (error) {
      logger.error("situation correction failed", {
        message: error instanceof Error ? error.message : String(error),
      });
      return fail(
        "تعذّر تحليل الإجابة — المحرك مشغول. أعد المحاولة بعد لحظات.",
        "CORRECTION_FAILED",
        502,
      );
    }
  });
}
