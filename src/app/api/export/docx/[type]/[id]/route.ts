import { fail } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import {
  activeCardToDocx,
  activitiesToDocx,
  assessmentToDocx,
  docxToBuffer,
  lessonPlanToDocx,
  mindMapToDocx,
  rubricToDocx,
} from "@/lib/export/docx";
import {
  activeCardContentSchema,
  type ActiveCardContent,
} from "@/schemas/active-learning";
import { activitiesContentSchema, type ActivitiesContent } from "@/schemas/activities";
import { assessmentContentSchema, type AssessmentContent } from "@/schemas/assessment";
import { lessonPlanContentSchema, type LessonPlanContent } from "@/schemas/lesson";
import { mindMapContentSchema, type MindMapContent } from "@/schemas/mind-map";
import { rubricContentSchema, type RubricContent } from "@/schemas/rubric";
import { resourceTypeSchema } from "@/schemas/common";
import { checkExportGate } from "@/lib/document-lifecycle";
import { type DocxExportOptions } from "@/lib/export/docx";
import { Document } from "docx";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ type: string; id: string }> },
) {
  try {
    const user = await requireUser(request);
    const { type, id } = await params;
    const parsedType = resourceTypeSchema.safeParse(type);
    if (!parsedType.success) return fail("نوع مورد غير معروف.", "BAD_REQUEST", 400);

    const repo = await getRepository();
    const resource = await repo.getResource(user.id, parsedType.data, id);
    if (!resource) return fail("المورد غير موجود.", "NOT_FOUND", 404);

    /* بوابة التصدير (P2.1-D): وثيقة تحتاج مراجعة لا تُصدَّر نهائية —
       تصدير المسودة يتطلب ?draft=1 صراحة فيُوسم بلا لبس */
    const url = new URL(request.url);
    const gate = checkExportGate(resource.content, { draftRequested: url.searchParams.get("draft") === "1" });
    if (!gate.allowed) {
      return fail(gate.reason ?? "الوثيقة تحتاج مراجعة قبل التصدير النهائي.", gate.code, gate.httpStatus);
    }
    const docxOpts: DocxExportOptions = {
      draftExport: gate.mode === "draft",
      includeAnswerKey: url.searchParams.get("answerKey") === "1",
    };

    let doc: Document;
    switch (parsedType.data) {
      case "lesson_plan": {
        const plan = lessonPlanContentSchema.parse(resource.content) as LessonPlanContent;
        doc = lessonPlanToDocx(plan, docxOpts);
        break;
      }
      case "active_card": {
        const card = activeCardContentSchema.parse(resource.content) as ActiveCardContent;
        doc = activeCardToDocx(card, docxOpts);
        break;
      }
      case "mind_map": {
        const map = mindMapContentSchema.parse(resource.content) as MindMapContent;
        doc = mindMapToDocx(map, docxOpts);
        break;
      }
      case "activities": {
        const activities = activitiesContentSchema.parse(resource.content) as ActivitiesContent;
        doc = activitiesToDocx(activities, docxOpts);
        break;
      }
      case "assessment": {
        const assessment = assessmentContentSchema.parse(resource.content) as AssessmentContent;
        doc = assessmentToDocx(assessment, docxOpts);
        break;
      }
      case "rubric": {
        const rubric = rubricContentSchema.parse(resource.content) as RubricContent;
        doc = rubricToDocx(rubric, docxOpts);
        break;
      }
      default:
        return fail("نغير مدعوم للتصدير.", "BAD_REQUEST", 400);
    }

    const buffer = await docxToBuffer(doc);

    /* ختم حالة Exported — لا يُفشل التصدير أبدًا */
    repo
      .updateResource(user.id, parsedType.data, id, {
        content: { ...(resource.content as Record<string, unknown>), exportedAt: new Date().toISOString() },
      })
      .catch(() => undefined);
    const safeName = resource.title.replace(/[\\/:*?"<>|]/g, "-").slice(0, 60);
    return new Response(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(safeName)}.docx`,
      },
    });
  } catch (error) {
    if (error instanceof Error && error.name === "UnauthorizedError") {
      return fail("الجلسة منتهية — سجّل الدخول من جديد.", "UNAUTHORIZED", 401);
    }
    return fail("تعذّر إنشاء ملف DOCX. حاول مرة أخرى.", "EXPORT_ERROR", 500);
  }
}
