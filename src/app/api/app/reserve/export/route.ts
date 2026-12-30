import { NextResponse } from "next/server";
import { handleRoute } from "@/lib/api-helpers";
import { requireUserFromBearer } from "@/lib/auth/bearer";
import { RESERVE_TAG } from "@/services/reserve";
import { lessonPlanContentSchema } from "@/schemas/lesson";
import type { LessonPlanContent } from "@/schemas/lesson";
import { logger } from "@/lib/logger";
import { checkExportGate } from "@/lib/document-lifecycle";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/* ============================================================
 * تصدير الحزمة الاحتياطية لتطبيق الهاتف — GET /api/app/reserve/export
 * يعيد دروس «الاحتياطي التربوي» المولّدة مسبقًا بصيغة تطبيق نبراس،
 * ليحفظها الجهاز ويعمل بها دون إنترنت.
 * المصادقة: Authorization: Bearer <رمز الدخول>
 * ============================================================ */

/** «السنة الثانية متوسط» → «2AM» (وأي صيغة أخرى تُمرَّر كما هي). */
function levelShort(level: string): string {
  const map: Record<string, string> = {
    "السنة الأولى متوسط": "1AM",
    "السنة الثانية متوسط": "2AM",
    "السنة الثالثة متوسط": "3AM",
    "السنة الرابعة متوسط": "4AM",
  };
  return map[level] ?? level;
}

interface ExportedPhase {
  name: string;
  duration: string;
  description: string;
}

interface ExportedLesson {
  id: string;
  subject: string;
  level: string;
  title: string;
  situation: string;
  competency: string;
  phases: ExportedPhase[];
  assessment: string;
  generatedAt: string;
  /** حاضر فقط في تصدير المسودة الصريح (?draft=1) للوثائق المحجوبة نهائياً */
  draft?: boolean;
}

function toExportedLesson(
  lesson: { id: string; title: string; createdAt: string },
  plan: LessonPlanContent,
  opts?: { draft?: boolean },
): ExportedLesson {
  const memo = plan.dailyMemo;
  const situation =
    memo?.entrySituation?.trim() ||
    memo?.partialSituations?.[0]?.trim() ||
    "بطاقة الوضعية غير مسجلة في هذه المذكرة — راجعها على المنصة.";

  return {
    id: lesson.id,
    subject: plan.meta.subject,
    level: levelShort(plan.meta.level),
    title: lesson.title,
    situation,
    competency: plan.competency.target || "كفاءة غير محددة",
    phases: plan.phases.map((p) => ({
      name: p.title,
      duration: `${p.durationMin} د`,
      description: [p.teacherRole, p.learnerRole, p.activity]
        .filter(Boolean)
        .join(" — "),
    })),
    assessment: String(plan.assessment ?? ""),
    generatedAt: lesson.createdAt,
    ...(opts?.draft ? { draft: true } : {}),
  };
}

export async function GET(request: Request) {
  return handleRoute(async () => {
    const { user, repo } = await requireUserFromBearer(request);

    const lessons = (await repo.listLessons(user.id)).filter((l) =>
      l.tags?.includes(RESERVE_TAG),
    );

    // موازاة كاملة: كل الدروس تُسحب معًا لا واحدًا واحدًا —
    // 12 مذكرة كانت تستغرق 20-40 ثانية متسلسلة، وتصير ثوانٍ معدودة.
    const draftRequested = new URL(request.url).searchParams.get("draft") === "1";
    let withheldCount = 0;

    const exported = (
      await Promise.all(
        lessons.map(async (lesson): Promise<ExportedLesson | null> => {
          try {
            const resources = await repo.listResources(user.id, {
              lessonId: lesson.id,
            });
            const planResource = resources.find((r) => r.type === "lesson_plan");
            if (!planResource) return null; // درس بلا مذكرة لا يفيد الجهاز
            const plan = lessonPlanContentSchema.parse(planResource.content);
            /* نفس بوابة المنافذ الفردية: المحجوب نهائياً لا يُصدَّر للجهاز
               إلا بطلب مسودة صريح، وعندها يُعلَّم draft:true في الحزمة */
            const gate = checkExportGate(planResource.content, { draftRequested });
            if (!gate.allowed) {
              withheldCount++;
              logger.warn("reserve export: withheld by lifecycle gate", {
                lessonId: lesson.id,
                code: gate.code,
              });
              return null;
            }
            return toExportedLesson(lesson, plan, { draft: gate.mode === "draft" });
          } catch {
            // مذكرة تالفة أو بنية غير متوقعة — نتخطى الدرس ولا نُفشل التصدير
            logger.warn("reserve export: skipped lesson", {
              lessonId: lesson.id,
            });
            return null;
          }
        }),
      )
    ).filter((l): l is ExportedLesson => l !== null);

    return NextResponse.json({
      exportedAt: new Date().toISOString(),
      count: exported.length,
      lessons: exported,
      withheld: withheldCount,
      draftExport: draftRequested,
    });
  });
}
