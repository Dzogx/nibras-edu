import { randomUUID } from "crypto";
import { z } from "zod";
import { handleRoute, ok, fail } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { generateStructured } from "@/services/ai";
import { buildSemesterExamPrompt, type TaughtSituation } from "@/prompts/semester-exam";
import { assessmentContentSchema } from "@/schemas/assessment";
import { semesterLabels } from "@/data/assessment-rules";
import { logger } from "@/lib/logger";

/**
 * مولّد اختبار الفصل التلقائي:
 * يقرأ مذكرات الأستاذ في المستوى/المادة المحددين، يحدد الوضعيات
 * المدروسة فعلاً في فصل معين (مقطع = فصل)، يجمع رؤى من التصحيحات
 * المحفوظة (أضعف المعايير)، ثم يولّد اختباراً رسمياً كاملاً منها.
 */
export const maxDuration = 300;

const bodySchema = z.object({
  level: z.string().min(1),
  subject: z.string().min(1),
  semester: z.union([z.literal(1), z.literal(2), z.literal(3)]),
});

export async function POST(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const body = await bodySchema.parseAsync(await request.json().catch(() => ({})));
    const repo = await getRepository();

    // 1) جمع كل دروس الأستاذ في هذا المستوى
    const lessons = await repo.listLessons(user.id);
    const matching = lessons.filter(
      (l) => l.meta?.level === body.level && l.meta?.subject === body.subject,
    );

    if (matching.length === 0) {
      return fail(
        `لا مذكرات في ${body.subject} — ${body.level}. ولّد مذكرات الوضعيات أولًا ثم عُد لبناء الاختبار.`,
        "BAD_REQUEST",
        400,
      );
    }

    // 2) تحديد الوضعيات المدروسة في الفصل المطلوب (مقطع = فصل)
    const segmentIndex = body.semester - 1; // 0-based
    const segmentNames = ["الأول", "الثاني", "الثالث"];
    const segName = segmentNames[segmentIndex] ?? "الأول";

    const situations: TaughtSituation[] = [];
    const correctionsInsight: { subject: string; weakest?: string }[] = [];

    for (const lesson of matching) {
      // هل المقطع يطابق الفصل المطلوب؟
      const unit = lesson.meta?.unit ?? "";
      const seq = lesson.meta?.sequence ?? lesson.meta?.title ?? "";
      const isRightSegment =
        (segmentIndex === 0 && /الأول|الأول|1/.test(unit)) ||
        (segmentIndex === 1 && /الثاني|الثاني|2/.test(unit)) ||
        (segmentIndex === 2 && /الثالث|الثالث|3/.test(unit)) ||
        // fallback: إن لم يحدد المقطع ندرج الوضعية (تقدير أفضل من فقدانها)
        !unit;

      if (!isRightSegment) continue;

      situations.push({
        title: seq || lesson.title,
        segment: unit || "غير محدد",
        subject: lesson.meta?.subject ?? body.subject,
        competency: lesson.meta?.domain ?? "",
      });

      // رؤى من التصحيحات
      const corrections = (lesson.meta as { corrections?: { result?: { relevanceScore?: number; toolsScore?: number; coherenceScore?: number; masteryScore?: number } }[] })?.corrections ?? [];
      if (corrections.length > 0) {
        const avg = (key: string) =>
          corrections.reduce((a, c) => a + ((c.result as Record<string, number>)?.[key] ?? 0), 0) / corrections.length;
        const avgs = {
          الوجاهة: avg("relevanceScore"),
          "الاستعمال السليم": avg("toolsScore"),
          الانسجام: avg("coherenceScore"),
          الإتقان: avg("masteryScore"),
        };
        const weakest = Object.entries(avgs).sort((a, b) => a[1] - b[1])[0];
        if (weakest) correctionsInsight.push({ subject: lesson.meta?.subject ?? body.subject, weakest: weakest[0] });
      }
    }

    if (situations.length === 0) {
      return fail(
        `لا وضعيات مدروسة في ${semesterLabels[body.semester]} (${segName} مقطع) — تحقق من أنك ولّدت مذكرات في هذا المقطع.`,
        "BAD_REQUEST",
        400,
      );
    }

    // 3) أضعف معيار عام (إن وُجدت تصحيحات)
    const overallWeakest = correctionsInsight.length > 0
      ? correctionsInsight[0]?.weakest
      : undefined;

    // 4) إنشاء درس حاوي
    const semLabel = semesterLabels[body.semester];
    const lesson = await repo.createLesson(user.id, {
      title: `اختبار ${semLabel} — ${body.subject} ${body.level}`,
      meta: {
        country: "الجزائر",
        cycle: "التعليم المتوسط",
        level: body.level,
        subject: body.subject,
        unit: `مقطع ${segName}`,
        sequence: `اختبار ${semLabel}`,
        domain: "",
        title: `اختبار ${semLabel}`,
        durationMin: 90,
        learnerCount: 32,
        situationType: "integration" as const,
      },
      status: "generating",
    });

    // 5) توليد الاختبار
    const prompt = buildSemesterExamPrompt({
      level: body.level,
      subject: body.subject,
      semester: body.semester,
      situations,
      overallWeakest,
      learnerCount: 32,
    });

    try {
      const result = await generateStructured({
        task: "assessment",
        prompt,
        schema: assessmentContentSchema,
        input: { meta: lesson.meta, situations },
        userId: user.id,
        temperature: 0.4,
      });

      const content = {
        ...(result.data as Record<string, unknown>),
        approval: { status: "draft" },
      };

      await repo.createResource(user.id, {
        id: randomUUID(),
        lessonId: lesson.id,
        userId: user.id,
        type: "assessment",
        kind: "exam",
        title: `اختبار ${semLabel}: ${body.subject} ${body.level}`,
        content,
        isFavorite: false,
        tags: [],
      });

      await repo.updateLesson(user.id, lesson.id, { status: "complete" });

      return ok({
        lessonId: lesson.id,
        situationsUsed: situations.map((s) => s.title),
        overallWeakest: overallWeakest ?? null,
        message: `وُلّد اختبار ${semLabel} من ${situations.length} وضعية مدروسة${overallWeakest ? ` — مع تركيز على ${overallWeakest}` : ""}`,
      });
    } catch (error) {
      logger.error("semester exam generation failed", { error: String(error).slice(0, 200) });
      await repo
        .updateLesson(user.id, lesson.id, { status: "draft" })
        .catch(() => undefined);
      return fail(
        "تعذّر توليد الاختبار — أعد المحاولة (تأكد من تفعيل مزود AI).",
        "AI_ERROR",
        500,
      );
    }
  });
}

/** GET: معاينة الوضعيات المتاحة لكل فصل */
export async function GET(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const url = new URL(request.url);
    const level = url.searchParams.get("level") ?? "";
    const subject = url.searchParams.get("subject") ?? "";

    if (!level || !subject) return fail("level وsubject مطلوبان.", "BAD_REQUEST", 400);

    const repo = await getRepository();
    const lessons = await repo.listLessons(user.id);
    const matching = lessons.filter(
      (l) => l.meta?.level === level && l.meta?.subject === subject,
    );

    const bySemester: Record<string, { title: string; segment: string; hasCorrections: boolean }[]> = {
      "1": [], "2": [], "3": [],
    };

    for (const lesson of matching) {
      const unit = lesson.meta?.unit ?? "";
      const seq = lesson.meta?.sequence ?? lesson.meta?.title ?? "";
      const hasCorrections = Array.isArray((lesson.meta as { corrections?: unknown[] })?.corrections);

      const item = { title: seq || lesson.title, segment: unit || "غير محدد", hasCorrections };

      if (/الأول|1/.test(unit)) bySemester["1"]!.push(item);
      else if (/الثاني|2/.test(unit)) bySemester["2"]!.push(item);
      else if (/الثالث|3/.test(unit)) bySemester["3"]!.push(item);
      else {
        // لا مقطع محدد — نضيفه للثلاثة (تقدير)
        bySemester["1"]!.push(item);
        bySemester["2"]!.push(item);
        bySemester["3"]!.push(item);
      }
    }

    return ok({ bySemester, total: matching.length });
  });
}
