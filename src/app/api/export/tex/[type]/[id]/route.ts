import { fail } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import {
  activeCardToTex,
  activitiesToTex,
  assessmentToTex,
  lessonPlanToTex,
  rubricToTex,
} from "@/lib/export/latex";
import {
  activeCardContentSchema,
  type ActiveCardContent,
} from "@/schemas/active-learning";
import { activitiesContentSchema, type ActivitiesContent } from "@/schemas/activities";
import { assessmentContentSchema, type AssessmentContent } from "@/schemas/assessment";
import { lessonPlanContentSchema, type LessonPlanContent } from "@/schemas/lesson";
import { rubricContentSchema, type RubricContent } from "@/schemas/rubric";
import { resourceTypeSchema } from "@/schemas/common";
import { checkExportGate, DRAFT_BANNER_TEXT } from "@/lib/document-lifecycle";

/**
 * تصدير LaTeX (XeLaTeX) — ملف ‎.tex جاهز للتجميع على overleaf.com مجانًا
 * أو محليًا: xelatex file.tex (يتطلب خط Amiri).
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ type: string; id: string }> },
) {
  try {
    const user = await requireUser(request);
    const { type, id } = await params;
    const parsedType = resourceTypeSchema.safeParse(type);
    if (!parsedType.success) return fail("نوع مورد غير معروف.", "BAD_REQUEST", 400);
    if (parsedType.data === "mind_map") {
      return fail(
        "الخرائط الذهنية تُصدَّر PNG من محررها مباشرة — لا تصدير LaTeX لها.",
        "UNSUPPORTED",
        400,
      );
    }

    const repo = await getRepository();
    const resource = await repo.getResource(user.id, parsedType.data, id);
    if (!resource) return fail("المورد غير موجود.", "NOT_FOUND", 404);
    const lesson = resource.lessonId ? await repo.getLesson(user.id, resource.lessonId) : null;
    const lessonMeta = (lesson?.meta ?? {}) as { level?: string; subject?: string };

    /* بوابة التصدير (P2.1-D): وثيقة تحتاج مراجعة لا تُصدَّر نهائية —
       تصدير المسودة يتطلب ?draft=1 صراحة فيُوسم بلا لبس */
    const url = new URL(request.url);
    const gate = checkExportGate(resource.content, { draftRequested: url.searchParams.get("draft") === "1" });
    if (!gate.allowed) {
      return fail(gate.reason ?? "الوثيقة تحتاج مراجعة قبل التصدير النهائي.", gate.code, gate.httpStatus);
    }
    const draftBanner = gate.mode === "draft"
      ? `%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%
% ${DRAFT_BANNER_TEXT}
% (تصدير مسودة — أُنشئ بـ ?draft=1)
%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%

`
      : "";

    let tex: string;
    switch (parsedType.data) {
      case "lesson_plan": {
        const plan = lessonPlanContentSchema.parse(resource.content) as LessonPlanContent;
        tex = lessonPlanToTex(plan);
        break;
      }
      case "active_card": {
        const card = activeCardContentSchema.parse(resource.content) as ActiveCardContent;
        tex = activeCardToTex(card);
        break;
      }
      case "activities": {
        const activities = activitiesContentSchema.parse(resource.content) as ActivitiesContent;
        tex = activitiesToTex(activities);
        break;
      }
      case "assessment": {
        const assessment = assessmentContentSchema.parse(resource.content) as AssessmentContent;
        tex = assessmentToTex(assessment, {
          level: lessonMeta.level,
          subject: lessonMeta.subject,
          includeAnswerKey: url.searchParams.get("answerKey") === "1",
        });
        break;
      }
      case "rubric": {
        const rubric = rubricContentSchema.parse(resource.content) as RubricContent;
        tex = rubricToTex(rubric);
        break;
      }
      default:
        return fail("نوع غير مدعوم للتصدير.", "BAD_REQUEST", 400);
    }

    /* ختم حالة Exported — لا يُفشل التصدير أبدًا */
    repo
      .updateResource(user.id, parsedType.data, id, {
        content: { ...(resource.content as Record<string, unknown>), exportedAt: new Date().toISOString() },
      })
      .catch(() => undefined);

    const safeName = resource.title.replace(/[\\/:*?"<>|]/g, "-").slice(0, 60);
    return new Response(draftBanner + tex, {
      headers: {
        "Content-Type": "application/x-tex; charset=utf-8",
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(safeName)}.tex`,
      },
    });
  } catch (error) {
    if (error instanceof Error && error.name === "UnauthorizedError") {
      return fail("الجلسة منتهية — سجّل الدخول من جديد.", "UNAUTHORIZED", 401);
    }
    return fail("تعذّر إنشاء ملف LaTeX. حاول مرة أخرى.", "EXPORT_ERROR", 500);
  }
}
