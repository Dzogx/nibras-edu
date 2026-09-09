import JSZip from "jszip";
import { z } from "zod";
import { fail, parseBody, BadRequestError } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { listReserveLessons, RESERVE_NOTE, levelName, subjectName } from "@/services/reserve";
import { SITUATIONS } from "@/data/situations";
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

export const dynamic = "force-dynamic";
export const maxDuration = 120;

const bodySchema = z.object({
  /** دروس محددة بالمعرف — أو فلتر احتياطي كامل */
  lessonIds: z.array(z.string()).optional(),
  level: z.enum(["1AM", "2AM", "3AM", "4AM"]).optional(),
  subjectKey: z.enum(["sub-hist", "sub-geo", "sub-civ"]).optional(),
  segments: z.array(z.string()).optional(),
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

async function resourceToDocx(resource: ResourceRecord): Promise<Buffer | null> {
  try {
    let doc: import("docx").Document;
    switch (resource.type) {
      case "lesson_plan":
        doc = lessonPlanToDocx(lessonPlanContentSchema.parse(resource.content) as LessonPlanContent);
        break;
      case "active_card":
        doc = activeCardToDocx(activeCardContentSchema.parse(resource.content) as ActiveCardContent);
        break;
      case "mind_map":
        doc = mindMapToDocx(mindMapContentSchema.parse(resource.content) as MindMapContent);
        break;
      case "activities":
        doc = activitiesToDocx(activitiesContentSchema.parse(resource.content) as ActivitiesContent);
        break;
      case "assessment":
        doc = assessmentToDocx(assessmentContentSchema.parse(resource.content) as AssessmentContent);
        break;
      case "rubric":
        doc = rubricToDocx(rubricContentSchema.parse(resource.content) as RubricContent);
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

/**
 * ترتيب مستقر: مقاطع بترتيب البرنامج، ووضعيات بترتيبها داخل المقطع،
 * ثم إدماج كلي في الأخير — يُستعمل للترقيم الجميل داخل ZIP.
 */
function sortLessonsForZip(lessons: LessonRecord[], level?: string, subjectKey?: string): LessonRecord[] {
  const plan =
    level && subjectKey ? SITUATIONS[level]?.[subjectKey] : undefined;
  const segmentOrder = new Map<string, number>();
  const titleRank = new Map<string, number>();
  if (plan) {
    Object.entries(plan).forEach(([segment, situations], si) => {
      segmentOrder.set(segment, si);
      situations.forEach((s, ti) => titleRank.set(`${segment}::${s.title}`, ti));
    });
  }
  return [...lessons].sort((a, b) => {
    const sa = segmentOrder.get(a.meta?.unit ?? "") ?? 90;
    const sb = segmentOrder.get(b.meta?.unit ?? "") ?? 90;
    if (sa !== sb) return sa - sb;
    const ta = titleRank.get(`${a.meta?.unit}::${a.title}`) ?? 90;
    const tb = titleRank.get(`${b.meta?.unit}::${b.title}`) ?? 90;
    if (ta !== tb) return ta - tb;
    return (a.createdAt ?? "").localeCompare(b.createdAt ?? "");
  });
}

function readmeText(lessons: LessonRecord[], scope: string): string {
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

    lessons = sortLessonsForZip(lessons, body.level, body.subjectKey);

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
        const buffer = await resourceToDocx(resource);
        if (!buffer) {
          failedFiles.push(`${title} — ${label}`);
          continue;
        }
        folder.file(`${prefix}-${sanitize(label)}-${title}.docx`, buffer);
        fileCount++;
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
    root.file("اقرأني.txt", readmeText(lessons, scope));
    if (failedFiles.length > 0) {
      root.file(
        "ملفات-متعذرة.txt",
        ["تعذّر تحويل هذه الموارد (راجعها من الموقع):", ...failedFiles].join("\n"),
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
