import { checkRateLimit } from "@/lib/rate-limit";
import { randomUUID } from "crypto";
import { z } from "zod";
import { handleRoute, ok, fail } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { buildSemesterExamPrompt, type TaughtSituation } from "@/prompts/semester-exam";
import { runDocumentGenerator, applyPipelineMeta } from "@/services/generator-pipeline";
import { getCombinedExamStructure as combinedStructure } from "@/data/assessment-rules";
import { assessmentContentSchema } from "@/schemas/assessment";
import { semesterLabels, combinedExamSubjects } from "@/data/assessment-rules";
import { logger } from "@/lib/logger";
import { SITUATIONS } from "@/data/situations";

/** ترتيب المقطع حسب اسمه (0=الأول، 1=الثاني، 2=الثالث) */
function segmentOrder(unit: string, subject: string): number {
  const subjId = /جغراف/.test(subject) ? "sub-geo" : /مدني/.test(subject) ? "sub-civ" : "sub-hist";
  for (const levelData of Object.values(SITUATIONS)) {
    const bySegment = levelData[subjId];
    if (!bySegment) continue;
    const names = Object.keys(bySegment);
    const idx = names.findIndex((n) => unit.includes(n) || n.includes(unit));
    if (idx >= 0) return idx;
  }
  return -1;
}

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
    /* حارس الحصص المجانية — حماية من الاستنزاف لا من الاستعمال */
    const limited = checkRateLimit(`gen:exam:${user.id}`, 6, 3600000);
    if (!limited.allowed) {
      const minutes = Math.ceil(limited.resetInMs / 60000);
      return fail(`بلغت حد اختبارات الفصل لهذه الساعة (${minutes} دقيقة متبقية) — حصص الذكاء المجانية مشتركة بين الأساتذة، والحد يحميها للجميع.`, "RATE_LIMITED", 429);
    }

    const body = await bodySchema.parseAsync(await request.json().catch(() => ({})));
    const repo = await getRepository();

    // 1) جمع كل دروس الأستاذ في هذا المستوى — الاختبار المشترك يقرأ المادتين معًا
    const subjects = combinedExamSubjects(body.subject);
    const isCombined = subjects.length > 1;
    const lessons = await repo.listLessons(user.id);
    const matching = lessons.filter(
      (l) => l.meta?.level === body.level && subjects.includes(l.meta?.subject ?? ""),
    );

    if (matching.length === 0) {
      return fail(
        `لا مذكرات في ${isCombined ? "التاريخ والجغرافيا" : body.subject} — ${body.level}. ولّد مذكرات الوضعيات أولًا ثم عُد لبناء الاختبار.`,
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
    /* P4.5: معرفات دروس الوضعيات المغطاة — تُختم على الوثيقة
     * فيظهر الاختبار في مساحة عمل كل درس من دروسها */
    const linkedLessonIds: string[] = [];

    for (const lesson of matching) {
      const unit = lesson.meta?.unit ?? "";
      const seq = lesson.meta?.sequence ?? lesson.meta?.title ?? "";
      // ترتيب المقطع حسب موضوع الدرس نفسه (التاريخ في مقاطع التاريخ والجغرافيا في مقاطعها)
      const order = segmentOrder(unit, lesson.meta?.subject ?? body.subject);
      const isRightSegment = order === segmentIndex || (order === -1 && !unit);

      if (!isRightSegment) continue;

      situations.push({
        title: seq || lesson.title,
        segment: unit || "غير محدد",
        subject: lesson.meta?.subject ?? body.subject,
        competency: lesson.meta?.domain ?? "",
      });
      linkedLessonIds.push(lesson.id);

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
      /* إرشاد فعّال: في أي فصل مذكراتك فعلاً؟ — بدل طريق مسدود */
      const semestersWithLessons = new Set<number>();
      for (const lesson of matching) {
        const order = segmentOrder(lesson.meta?.unit ?? "", lesson.meta?.subject ?? body.subject);
        if (order >= 0) semestersWithLessons.add(order + 1);
      }
      const hint =
        semestersWithLessons.size > 0
          ? ` مذكراتك الموجودة في ${[...semestersWithLessons].sort().map((s) => semesterLabels[s as 1 | 2 | 3]).join(" و")} — بدّل الفصل في الأعلى إلى أحدها.`
          : ` مذكراتك الحالية في مقاطع غير معروفة للقاموس الرسمي — تأكد من اختيار المقطع من قائمة الوضعيات عند التوليد.`;
      return fail(
        `لا وضعيات مدروسة في ${semesterLabels[body.semester]} (${segName} مقطع).${hint}`,
        "BAD_REQUEST",
        400,
      );
    }

    // 3) أضعف معيار عام (إن وُجدت تصحيحات)
    const overallWeakest = correctionsInsight.length > 0
      ? correctionsInsight[0]?.weakest
      : undefined;

    // 4) إنشاء درس حاوي — الورقة المشتركة تحمل المادتين
    const semLabel = semesterLabels[body.semester];
    const examSubject = isCombined ? "التاريخ والجغرافيا" : body.subject;
    const lesson = await repo.createLesson(user.id, {
      title: `التقويم التحصيلي ${semLabel} — ${examSubject} ${body.level}`,
      meta: {
        country: "الجزائر",
        cycle: "التعليم المتوسط",
        level: body.level,
        subject: examSubject,
        unit: `مقطع ${segName}`,
        sequence: `التقويم التحصيلي ${semLabel}`,
        domain: "",
        title: `التقويم التحصيلي ${semLabel}`,
        durationMin: 90,
        learnerCount: 32,
        situationType: "integration" as const,
      },
      status: "generating",
    });

    // 5) توليد الاختبار — عبر عقد التوليد الموحد (سياق + مواصفة + تحقق + مصدر)
    const combined = combinedStructure(body.level, body.subject);
    const prompt = buildSemesterExamPrompt({
      level: body.level,
      subject: body.subject,
      semester: body.semester,
      situations,
      overallWeakest,
      learnerCount: 32,
    });

    try {
      const run = await runDocumentGenerator({
        task: "assessment",
        documentType: "semester_exam",
        prompt,
        schema: assessmentContentSchema,
        input: { meta: lesson.meta, situations },
        userId: user.id,
        anchor: {
          level: body.level,
          subject: body.subject,
          lessonTitle: situations[0]?.title ?? "",
          segment: situations[0]?.segment,
        },
        temperature: 0.4,
        validationExtra: { expectedPoints: combined.totalPoints },
        /* F7 (P3.1): سقف أعلى لأكبر وثيقة تقويم (كان 8000) */
        maxOutputTokens: 32000,
      });

      const content = {
        ...applyPipelineMeta(run.data as Record<string, unknown>, run),
        // النماذج قد تُغفل kind رغم الهيكل — الاختبار هنا رسمي دائمًا
        kind: "exam",
        /* P4.5: نسب الاختبار إلى دروس الوضعيات التي بُني منها —
         * مساحة عمل كل درس تعرضه ضمن «التقويمات التحصيلية المرتبطة» */
        linkedLessons: linkedLessonIds,
        approval: { status: "draft" },
      };

      await repo.createResource(user.id, {
        id: randomUUID(),
        lessonId: lesson.id,
        userId: user.id,
        type: "assessment",
        kind: "exam",
        title: `اختبار ${semLabel}: ${examSubject} ${body.level}`,
        content,
        isFavorite: false,
        tags: [],
      });

      await repo.updateLesson(user.id, lesson.id, { status: "complete" });

      const bySubjCount = subjects
        .map((subj) => {
          const n = situations.filter((x) => x.subject === subj).length;
          return n > 0 ? `${n} وضعية ${subj}` : null;
        })
        .filter(Boolean)
        .join(" و");
      return ok({
        lessonId: lesson.id,
        situationsUsed: situations.map((s) => s.title),
        overallWeakest: overallWeakest ?? null,
        message: `وُلّد اختبار ${semLabel} — ورقة ${examSubject} من ${bySubjCount || `${situations.length} وضعية`}${overallWeakest ? ` — مع تركيز على ${overallWeakest}` : ""}`,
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
    const subjects = combinedExamSubjects(subject);
    const lessons = await repo.listLessons(user.id);
    const matching = lessons.filter(
      (l) => l.meta?.level === level && subjects.includes(l.meta?.subject ?? ""),
    );

    const bySemester: Record<
      string,
      { title: string; segment: string; hasCorrections: boolean; subject: string }[]
    > = {
      "1": [], "2": [], "3": [],
    };

    for (const lesson of matching) {
      const unit = lesson.meta?.unit ?? "";
      const seq = lesson.meta?.sequence ?? lesson.meta?.title ?? "";
      // دروس الاختبارات المولدة ليست وضعيات مدروسة — تُتجاهل في المعاينة
      if (/^اختبار/.test(seq) || /^اختبار/.test(lesson.title)) continue;
      const lessonSubject = lesson.meta?.subject ?? subject;
      const hasCorrections = Array.isArray((lesson.meta as { corrections?: unknown[] })?.corrections);

      const item = {
        title: seq || lesson.title,
        segment: unit || "غير محدد",
        hasCorrections,
        subject: lessonSubject,
      };

      const order = segmentOrder(unit, lessonSubject);
      if (order === 0) bySemester["1"]!.push(item);
      else if (order === 1) bySemester["2"]!.push(item);
      else if (order === 2) bySemester["3"]!.push(item);
      else {
        bySemester["1"]!.push(item);
        bySemester["2"]!.push(item);
        bySemester["3"]!.push(item);
      }
    }

    return ok({ bySemester, total: matching.length });
  });
}
