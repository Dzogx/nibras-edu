import JSZip from "jszip";
import { z } from "zod";
import { fail, parseBody, BadRequestError } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import {
  listReserveLessons,
  sortLessonsByPlan,
  RESERVE_NOTE,
  levelName,
  subjectName,
} from "@/services/reserve";
import { buildStudentPageHtml } from "@/lib/export/student-page";
import {
  activeCardToDocx,
  activitiesToDocx,
  assessmentToDocx,
  docxToBuffer,
  lessonPlanToDocx,
  mindMapToDocx,
  rubricToDocx,
} from "@/lib/export/docx";
import { lessonPlanContentSchema, type LessonPlanContent } from "@/schemas/lesson";
import { activeCardContentSchema, type ActiveCardContent } from "@/schemas/active-learning";
import { mindMapContentSchema, type MindMapContent } from "@/schemas/mind-map";
import { activitiesContentSchema, type ActivitiesContent } from "@/schemas/activities";
import { assessmentContentSchema, type AssessmentContent } from "@/schemas/assessment";
import { rubricContentSchema, type RubricContent } from "@/schemas/rubric";
import { resourceTypeLabels, type ResourceType } from "@/schemas/common";
import type { LessonRecord, ResourceRecord } from "@/lib/data/types";
import { logger } from "@/lib/logger";
import { checkExportGate } from "@/lib/document-lifecycle";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

const bodySchema = z.object({
  /** دروس محددة بالمعرف — أو فلتر احتياطي كامل */
  lessonIds: z.array(z.string()).optional(),
  level: z.enum(["1AM", "2AM", "3AM", "4AM"]).optional(),
  subjectKey: z.enum(["sub-hist", "sub-geo", "sub-civ"]).optional(),
  segments: z.array(z.string()).optional(),
  /** إضافة صفحة التلميذ (HTML مستقلة) لكل وضعية */
  includeStudentPages: z.boolean().optional(),
  /** تصدير مسودة موسومة للوثائق المحجوبة نهائياً (نظير ?draft=1 في المنافذ الفردية) */
  draft: z.boolean().optional(),
});

/* ============================================================
 * تصدير ZIP — «صندوق الأمان» يعمل دون أنترنت ودون ذكاء اصطناعي
 * مجلد لكل مقطع ← مذكرة كل وضعية + بطاقة التعلم النشط الخاصة بها (DOCX)
 * ============================================================ */

/** تنقية اسم الملف من الرموز الممنوعة في أنظمة الملفات */
function sanitize(name: string): string {
  return name
    .replace(/[\\/:*?"<>|#%&{}$!'@+`=]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 90);
}

/** ترتيب أنواع الموارد داخل مجلد المقطع */
const TYPE_ORDER: ResourceType[] = [
  "lesson_plan",
  "active_card",
  "mind_map",
  "activities",
  "assessment",
  "rubric",
];

async function resourceToDocx(resource: ResourceRecord, draftExport = false): Promise<Buffer | null> {
  try {
    let doc: import("docx").Document;
    switch (resource.type) {
      case "lesson_plan":
        doc = lessonPlanToDocx(lessonPlanContentSchema.parse(resource.content) as LessonPlanContent, { draftExport });
        break;
      case "active_card":
        doc = activeCardToDocx(activeCardContentSchema.parse(resource.content) as ActiveCardContent, { draftExport });
        break;
      case "mind_map":
        doc = mindMapToDocx(mindMapContentSchema.parse(resource.content) as MindMapContent, { draftExport });
        break;
      case "activities":
        doc = activitiesToDocx(activitiesContentSchema.parse(resource.content) as ActivitiesContent, { draftExport });
        break;
      case "assessment":
        doc = assessmentToDocx(assessmentContentSchema.parse(resource.content) as AssessmentContent, { draftExport });
        break;
      case "rubric":
        doc = rubricToDocx(rubricContentSchema.parse(resource.content) as RubricContent, { draftExport });
        break;
      default:
        return null;
    }
    return await docxToBuffer(doc);
  } catch (error) {
    logger.warn("reserve-zip: skip resource", {
      type: resource.type,
      id: resource.id,
      reason: error instanceof Error ? error.message : String(error),
    });
    return null;
  }
}

function readmeText(lessons: LessonRecord[], scope: string, blockedCount = 0): string {
  return [
    "نبراس — الاحتياطي التربوي (صندوق الأمان)",
    "==========================================",
    `النطاق: ${scope}`,
    `عدد الدروس: ${lessons.length}`,
    `تاريخ التصدير: ${new Date().toLocaleDateString("ar-DZ")}`,
    "",
    "هذه الوثائق مولّدة محليًا (محرك القوالب + الوضعيات المرجعية الحقيقية)،",
    "ولا تحتاج أنترنت للعمل — افتحها بأي معالج نصوص (Word / WPS / LibreOffice).",
    "",
    "البنية: مجلد لكل مقطع ← مذكرة كل وضعية + بطاقة التعلم النشط الخاصة بها.",
    "الإدماج الجزئي مضمّن داخل كل مذكرة (جدول التعليمات الأخير).",
    "",
    `ملاحظة الجودة: ${RESERVE_NOTE}`,
    ...(blockedCount > 0
      ? [
          `ملاحظة البوابة: ${blockedCount} وثيقة محجوبة عن هذا الأرشيف لأنها تحتاج مراجعة أو تغيّرت بعد التحقق — انظر ملف «وثائق-محجوبة-تحتاج-مراجعة.txt» داخل الأرشيف.`,
          "",
        ]
      : []),
    "",
    "نصيحة: احتفظ بهذا الملف في هاتفك وانسخه في مفتاح USB —",
    "يظل جاهزًا حتى عند انقطاع الأنترنت أو تعطل مزودي الذكاء الاصطناعي.",
  ].join("\n");
}

export async function POST(request: Request) {
  try {
    const user = await requireUser(request);
    const body = await parseBody(request, bodySchema);

    const repo = await getRepository();
    let lessons: LessonRecord[];

    if (body.lessonIds?.length) {
      const all = await repo.listLessons(user.id);
      const ids = new Set(body.lessonIds);
      lessons = all.filter((l) => ids.has(l.id));
      if (lessons.length === 0) {
        throw new BadRequestError("لا توجد دروس مطابقة للتصدير.");
      }
    } else {
      lessons = await listReserveLessons(user.id, {
        level: body.level,
        subjectKey: body.subjectKey,
        segments: body.segments,
      });
      if (lessons.length === 0) {
        throw new BadRequestError(
          "لا يوجد احتياطي مجهّز لهذا الاختيار بعد — جهّز المقاطع أولًا ثم صدّر.",
        );
      }
    }

    lessons = sortLessonsByPlan(lessons, body.level, body.subjectKey);

    /* كل موارد كل درس — دفعة واحدة */
    const resourcesByLesson = new Map<string, ResourceRecord[]>();
    for (const lesson of lessons) {
      const resources = await repo.listResources(user.id, { lessonId: lesson.id });
      resourcesByLesson.set(
        lesson.id,
        resources.sort(
          (a, b) => TYPE_ORDER.indexOf(a.type) - TYPE_ORDER.indexOf(b.type),
        ),
      );
    }

    const zip = new JSZip();
    const root = zip.folder("نبراس-الاحتياطي-التربوي")!;
    let fileCount = 0;
    const failedFiles: string[] = [];
    /* بوابة دورة الحياة: وثائق محجوبة نهائياً (needs_review / معدّلة بعد التحقق)
       لا تدخل الأرشيف أبداً وتُوثَّق بالاسم والسبب في ملف داخل الأرشيف */
    const blockedFiles: string[] = [];
    const blockedResourceIds = new Set<string>();
    const lessonNumbers = new Map<string, number>(); // segment → آخر رقم

    for (const lesson of lessons) {
      const segment = lesson.meta?.unit ? sanitize(lesson.meta.unit) : "بدون-مقطع";
      const num = (lessonNumbers.get(segment) ?? 0) + 1;
      lessonNumbers.set(segment, num);
      const prefix = String(num).padStart(2, "0");
      const folder = root.folder(segment)!;
      const title = sanitize(lesson.title);
      const resources = resourcesByLesson.get(lesson.id) ?? [];

      if (resources.length === 0) {
        folder.file(`${prefix}-00-${title}-بدون-موارد.txt`, "لم تُولَّد موارد لهذا الدرس بعد.");
        continue;
      }

      for (const resource of resources) {
        const label = resourceTypeLabels[resource.type] ?? resource.type;
        /* نفس بوابة المنافذ الفردية (docx/pdf/tex) على كل وثيقة قبل إضافتها */
        const gate = checkExportGate(resource.content, { draftRequested: !!body.draft });
        if (!gate.allowed) {
          blockedResourceIds.add(resource.id);
          blockedFiles.push(`${title} — ${label} (${gate.code})`);
          continue;
        }
        const buffer = await resourceToDocx(resource, gate.mode === "draft");
        if (!buffer) {
          failedFiles.push(`${title} — ${label}`);
          continue;
        }
        /* التقويم التحصيلي: اسمٌ صريح بالمقطع بدل عنوان درس الإدماج */
        const fileTitle =
          resource.type === "assessment" && resource.kind === "exam"
            ? `تقويم تحصيلي — ${sanitize(lesson.meta?.unit ?? title)}`
            : `${sanitize(label)}-${title}`;
        folder.file(`${prefix}-${fileTitle}.docx`, buffer);
        fileCount++;
      }

      /* صفحة التلميذ — HTML مستقلة تعمل بلا أنترنت وتُشارك عبر واتساب */
      if (body.includeStudentPages) {
        try {
          const plan = resources.find((r) => r.type === "lesson_plan");
          const mindMapRes = resources.find((r) => r.type === "mind_map");
          const assessmentRes = resources.find(
            (r) => r.type === "assessment" && r.kind !== "exam",
          );
          if (plan && !blockedResourceIds.has(plan.id)) {
            const planGate = checkExportGate(plan.content, { draftRequested: !!body.draft });
            if (!planGate.allowed) {
              blockedFiles.push(`${title} — صفحة التلميذ (${planGate.code})`);
            } else {
              /* مكوّنات الصفحة المركّبة تخضع للبوابة نفسها: محجوب نهائياً يُحذف
                 من الصفحة النهائية، ولا يدخل إلا مسودة موسومة بوسم الصفحة */
              const mmGate = mindMapRes
                ? checkExportGate(mindMapRes.content, { draftRequested: !!body.draft })
                : null;
              const assGate = assessmentRes
                ? checkExportGate(assessmentRes.content, { draftRequested: !!body.draft })
                : null;
              const html = buildStudentPageHtml({
                meta: lesson.meta,
                plan: lessonPlanContentSchema.parse(plan.content) as LessonPlanContent,
                mindMap: (mmGate?.allowed ? mindMapRes?.content : null) as never,
                assessment: (assGate?.allowed ? assessmentRes?.content : null) as never,
                draftBanner: [planGate, mmGate, assGate].some((g) => g?.mode === "draft"),
              });
              folder.file(`${prefix}-صفحة-التلميذ-${title}.html`, html);
              fileCount++;
            }
          }
        } catch (error) {
          logger.warn("reserve-zip: student page failed", {
            lesson: lesson.id,
            reason: error instanceof Error ? error.message : String(error),
          });
        }
      }
    }

    if (fileCount === 0) {
      return fail(
        "تعذّر تحويل أي مورد إلى DOCX — جرّب فتح الدروس من الموقع أولًا للتأكد من سلامتها.",
        "EXPORT_EMPTY",
        400,
      );
    }

    const levelNm = body.level ? levelName(body.level) : null;
    const subjectNm = body.subjectKey ? subjectName(body.subjectKey) : null;
    const scope = [levelNm, subjectNm].filter(Boolean).join(" — ") || "كل الاحتياطي";
    root.file("اقرأني.txt", readmeText(lessons, scope, blockedFiles.length));
    if (failedFiles.length > 0) {
      root.file(
        "ملفات-متعذرة.txt",
        ["تعذّر تحويل هذه الموارد (راجعها من الموقع):", ...failedFiles].join("\n"),
      );
    }

    if (blockedFiles.length > 0) {
      root.file(
        "وثائق-محجوبة-تحتاج-مراجعة.txt",
        [
          "وثائق لم تُضمَّن في هذا الأرشيف لأن بوابة دورة الحياة منعت إخراجها النهائي:",
          "تحتاج مراجعة (needs_review) أو تغيّرت بعد آخر تحقق آلي.",
          ...(body.draft
            ? []
            : ["للحصول عليها كمسودة موسومة لمراجعتك الشخصية، أعد التصدير بطلب مسودة صريح."]),
          "",
          ...blockedFiles,
          "",
          "راجع الوثائق واعتمدها من صفحة الدرس على المنصة ثم أعد التصدير.",
        ].join("\n"),
      );
    }

    const zipBuffer = await zip.generateAsync({
      type: "nodebuffer",
      compression: "DEFLATE",
      compressionOptions: { level: 6 },
    });

    const asciiName = `nibras-reserve-${body.level ?? "all"}-${body.subjectKey ?? "all"}.zip`;
    const arabicName = `نبراس-الاحتياطي-${body.level ?? "الكل"}-${subjectNm ?? "الكل"}.zip`;
    const encoded = encodeURIComponent(arabicName);

    return new Response(new Uint8Array(zipBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${asciiName}"; filename*=UTF-8''${encoded}`,
        "Content-Length": String(zipBuffer.length),
        "Cache-Control": "no-store",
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
    logger.error("reserve zip export failed", { message });
    return fail("تعذّر إنشاء ملف ZIP. حاول مرة أخرى.", "EXPORT_ERROR", 500);
  }
}
