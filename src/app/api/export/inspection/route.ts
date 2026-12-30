import { z } from "zod";
import { fail, parseBody, BadRequestError } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { levelName, subjectName, sortLessonsByPlan } from "@/services/reserve";
import {
  currentSchoolYear,
  docxToBuffer,
  inspectionFileToDocx,
  type InspectionAssessmentEntry,
  type InspectionLessonEntry,
} from "@/lib/export/docx";
import { lessonPlanContentSchema } from "@/schemas/lesson";
import { assessmentKindLabels } from "@/schemas/assessment";
import { resourceTypeLabels } from "@/schemas/common";
import { timetableSchema } from "@/schemas/timetable";
import { logger } from "@/lib/logger";
import { checkExportGate } from "@/lib/document-lifecycle";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

const bodySchema = z.object({
  level: z.enum(["1AM", "2AM", "3AM", "4AM"]),
  subjectKey: z.enum(["sub-hist", "sub-geo", "sub-civ"]),
  /** المعتمدة فقط (افتراضيًا: الكل مع وسم المسودات) */
  onlyApproved: z.boolean().optional(),
  /** تصدير مسودة موسومة: يضمّن المحجوب نهائياً بوسم مسودة صريح داخل كل مذكرة (افتراضياً يُستبعد ويُوثّق على الغلاف) */
  draft: z.boolean().optional(),
});

/* ============================================================
 * ملف التفتيش — مذكرة التحضير السنوية في وثيقة رسمية واحدة:
 * غلاف + فهرس الوضعيات + المذكرات كاملة بترتيب المخطط الرسمي
 * + سجل التقويم + خانة تأشير المفتش.
 * يجمع كل دروس المستوى/المادة (المولدة بالذكاء أو المحلية أو الاحتياطية).
 * ============================================================ */

export async function POST(request: Request) {
  try {
    const user = await requireUser(request);
    const body = await parseBody(request, bodySchema);

    const level = levelName(body.level);
    const subject = subjectName(body.subjectKey);
    if (!level || !subject) {
      throw new BadRequestError("مستوى أو مادة غير معروفة.");
    }

    const repo = await getRepository();

    /* كل دروس المستوى/المادة — أيًا كان مصدرها */
    const allLessons = await repo.listLessons(user.id);
    let lessons = allLessons.filter(
      (l) => l.meta?.level === level && l.meta?.subject === subject,
    );
    if (lessons.length === 0) {
      throw new BadRequestError(
        "لا توجد مذكرات لهذا المستوى والمادة بعد — أنشئها أو جهّزها من «الاحتياطي التربوي» أولًا.",
      );
    }
    lessons = sortLessonsByPlan(lessons, body.level, body.subjectKey);

    /* اسم المؤسسة من الجدول الأسبوعي (profiles.settings.timetable) */
    let schoolName = "";
    try {
      const profile = await repo.getProfile(user.id);
      const settings = (profile as { settings?: Record<string, unknown> } | null)?.settings;
      const timetable = timetableSchema.safeParse(settings?.timetable);
      if (timetable.success) schoolName = timetable.data.schoolName ?? "";
    } catch {
      /* بلا اسم مؤسسة — الغلاف يحمل نقاطًا تملأ يدويًا */
    }

    /* المذكرات + سجل التقويم */
    const entries: InspectionLessonEntry[] = [];
    const assessmentLog: InspectionAssessmentEntry[] = [];
    /* وثائق حجبَتها بوابة دورة الحياة (تُوثّق بالعنوان والكود فقط — لا محتواها) */
    const excluded: { title: string; code: string }[] = [];

    for (const lesson of lessons) {
      const resources = await repo.listResources(user.id, { lessonId: lesson.id });
      const planResource = resources.find((r) => r.type === "lesson_plan");
      if (!planResource) continue; // درس بلا مذكرة لا مكان له في ملف التحضير

      let plan;
      try {
        plan = lessonPlanContentSchema.parse(planResource.content);
      } catch {
        continue; // مذكرة تالفة — نتخطاها بدل إفشال الملف كله
      }

      const approval =
        (planResource.content as { approval?: { status?: string } }).approval?.status ===
        "approved"
          ? "approved"
          : "draft";
      if (body.onlyApproved && approval !== "approved") continue;

      /* بوابة دورة الحياة (F1): الملف النهائي لا يضمّن إلا ما تجيزه البوابة.
         المحجوب نهائياً (NR / معدّل بعد التحقق / بانتظار اعتماد التحصيلي)
         يُستبعد ويُوثّق على الغلاف، ولا يدخل إلا بطلب مسودة صريح حيث يُختم
         جسم مذكرته بوسم المسودة — كمنفذ ZIP نفسه. */
      const gate = checkExportGate(planResource.content, { draftRequested: !!body.draft });
      if (!gate.allowed) {
        excluded.push({ title: plan.meta.title || lesson.title || "مذكرة", code: gate.code });
        continue;
      }

      entries.push({
        plan,
        approval,
        preparedAt: lesson.createdAt,
        ...(gate.mode === "draft" ? { draftExport: true } : {}),
      });

      for (const r of resources) {
        if (r.type === "assessment" || r.type === "rubric") {
          /* سجل التقويم يخضع للبوابة نفسها: عنوان وثيقة محجوبة لا يتسرب حتى في السجل */
          const logGate = checkExportGate(r.content, { draftRequested: !!body.draft });
          if (!logGate.allowed) {
            excluded.push({ title: r.title, code: logGate.code });
            continue;
          }
          assessmentLog.push({
            title: r.title,
            kindLabel:
              r.type === "assessment"
                ? (assessmentKindLabels[r.kind as keyof typeof assessmentKindLabels] ??
                  resourceTypeLabels.assessment)
                : resourceTypeLabels.rubric,
            date: r.createdAt,
            /* محجوب نهائياً لكن مضمَّن بطلب مسودة صريح: يُوسم كمسودة في السجل
               (يُعرض عنوانه ونوعه فقط دون تاريخه — انظر منشئ DOCX) */
            ...(logGate.mode === "draft" ? { draftExport: true } : {}),
          });
        }
      }
    }

    if (entries.length === 0) {
      if (body.onlyApproved) {
        throw new BadRequestError(
          "لا توجد مذكرات معتمدة بعد — اعتمدها من صفحات الدروس أولًا أو صدّر الكل.",
        );
      }
      if (excluded.length > 0) {
        const codes = [...new Set(excluded.map((e) => e.code))].join("، ");
        throw new BadRequestError(
          `تعذّر تجهيز أي مذكرة سليمة لهذا الاختيار: توجد ${excluded.length} وثيقة محجوبة نهائياً (${codes}) — راجعها واعتمدها من صفحات الدروس، أو أعد الطلب بتصدير مسودة موسومة.`,
        );
      }
      throw new BadRequestError("تعذّر تجهيز أي مذكرة سليمة لهذا الاختيار.");
    }

    const doc = inspectionFileToDocx({
      schoolName,
      teacherName: user.fullName,
      seasonYear: currentSchoolYear(),
      level,
      subject,
      lessons: entries,
      assessmentLog,
      excludedLessons: excluded,
    });
    const buffer = await docxToBuffer(doc);

    const asciiName = `nibras-inspection-${body.level}-${body.subjectKey}.docx`;
    const arabicName = `ملف-التفتيش-${level}-${subject}.docx`;

    return new Response(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": `attachment; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(arabicName)}`,
        "Content-Length": String(buffer.length),
        "Cache-Control": "no-store",
        "X-Inspection-Lessons": String(entries.length),
        "X-Inspection-Excluded": String(excluded.length),
      },
    });
  } catch (error) {
    if (error instanceof Error && error.name === "UnauthorizedError") {
      return fail("الجلسة منتهية — سجّل الدخول من جديد.", "UNAUTHORIZED", 401);
    }
    if (error instanceof BadRequestError) {
      return fail(error.message, "BAD_REQUEST", 400);
    }
    const message = error instanceof Error ? error.message : String(error);
    logger.error("inspection export failed", { message });
    return fail("تعذّر إنشاء ملف التفتيش. حاول مرة أخرى.", "EXPORT_ERROR", 500);
  }
}
