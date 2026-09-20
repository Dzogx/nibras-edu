import { randomUUID } from "crypto";
import { z } from "zod";
import { handleRoute, ok, fail } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import {
  buildCorrectionPrompt,
  correctionResultSchema,
  type CorrectionRecord,
} from "@/prompts/correction";
import { runDocumentGenerator, localProvenance } from "@/services/generator-pipeline";
import { normalizeQuestionScores } from "@/services/class-diagnosis";
import { assessmentContentSchema } from "@/schemas/assessment";
import { logger } from "@/lib/logger";

/**
 * مساعد التصحيح — يقرأ إجابة التلميذ (نصًّا أو صورة) ويقترح علامة
 * بالمعايير الرسمية الأربعة. الحكم النهائي للأستاذ.
 * التصحيحات تُحفظ في lesson.meta.corrections (ذاكرة القسم).
 */
export const maxDuration = 300;

const bodySchema = z.object({
  lessonId: z.string().min(1),
  assessmentId: z.string().min(1),
  studentName: z.string().min(1).max(80),
  answerText: z.string().max(8000).optional(),
  /** صورة الورقة (data:image/...;base64,...) — للمزودات البصرية */
  photoDataUrl: z.string().max(6_000_000).optional(),
});

export async function POST(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const body = await bodySchema.parseAsync(await request.json().catch(() => ({})));
    if (!body.answerText?.trim() && !body.photoDataUrl) {
      return fail("اكتب إجابة التلميذ أو أرفق صورة الورقة.", "BAD_REQUEST", 400);
    }

    const repo = await getRepository();
    const lesson = await repo.getLesson(user.id, body.lessonId);
    if (!lesson) return fail("الدرس غير موجود.", "NOT_FOUND", 404);
    const resource = await repo.getResource(user.id, "assessment", body.assessmentId);
    if (!resource) return fail("التقويم غير موجود.", "NOT_FOUND", 404);
    const assessment = assessmentContentSchema.parse(resource.content);

    const meta = { ...lesson.meta, title: lesson.meta?.title ?? lesson.title };
    const corPrompt = buildCorrectionPrompt({
      meta,
      assessmentTitle: resource.title,
      maxPoints: assessment.totalPoints,
      questions: (assessment.questions ?? []).map((q) => ({
        text: q.text,
        answer: q.answer,
        points: q.points,
        document: q.document,
      })),
      studentName: body.studentName,
      studentAnswer: body.answerText?.trim() ?? "",
      hasPhoto: Boolean(body.photoDataUrl),
    });

    let result;
    let pipelineMeta: { validation: { passed: boolean; issues: string[]; score: number }; provenance: ReturnType<typeof localProvenance> } | null = null;
    const started = Date.now();
    try {
      /* عقد التوليد الموحد: سياق + مواصفة تصحيح + مخطط + حصر حتمي للعلامات */
      const run = await runDocumentGenerator({
        task: "assessment",
        documentType: "correction",
        prompt: corPrompt,
        schema: correctionResultSchema,
        input: { lessonId: body.lessonId, assessmentId: body.assessmentId },
        userId: user.id,
        anchor: {
          level: (meta as { level?: string }).level ?? "",
          subject: (meta as { subject?: string }).subject ?? "",
          lessonTitle: (meta as { sequence?: string; title?: string }).sequence || (meta as { title?: string }).title || "",
          segment: (meta as { unit?: string }).unit,
        },
        temperature: 0.2,
        maxOutputTokens: 3000,
        images: body.photoDataUrl ? [body.photoDataUrl] : undefined,
        validationExtra: { maxPoints: assessment.totalPoints },
      });
      result = run.data;
      pipelineMeta = { validation: run.validation, provenance: run.provenance };
    } catch (error) {
      logger.warn("correction fallback to local estimate", { error: String(error).slice(0, 150) });
      // سقوط آمن: تقدير محلي بسيط (لا يُبطل التصحيح — يعطي الأستاذ إطارًا يعدّله)
      const max = assessment.totalPoints;
      result = localEstimate(body.studentName, max, Boolean(body.photoDataUrl));
      pipelineMeta = {
        validation: { passed: false, issues: ["تعذر محرك التقييم — تقدير محلي بحاجة لمراجعة الأستاذ"], score: 50 },
        provenance: localProvenance("correction", { matchingStatus: "probable_needs_review", confidence: 0.3 }),
      };
    }

    /* P4.4: توحيد حتمي لعلامات الوضعيات — المحاذاة بأسئلة التقويم وسقوفها */
    const normalizedResult = {
      ...result,
      questionScores: normalizeQuestionScores(
        (result as { questionScores?: unknown }).questionScores,
        assessment.questions.map((q) => ({ text: q.text, points: q.points })),
      ),
    } as typeof result;
    if (normalizedResult.questionScores?.length === 0) delete normalizedResult.questionScores;

    const record: CorrectionRecord = {
      id: randomUUID(),
      assessmentId: resource.id,
      assessmentTitle: resource.title,
      studentName: body.studentName,
      maxPoints: assessment.totalPoints,
      variant:
        (resource.content as { differentiation?: { variant?: "support" | "enrichment" } })
          ?.differentiation?.variant,
      result: normalizedResult,
      answerExcerpt: (body.answerText ?? "").slice(0, 200),
      createdAt: new Date().toISOString(),
      /* مخرجات العقد: هل اجتاز التحقق؟ ومن أي مصدر جاء التقدير؟ */
      validation: pipelineMeta
        ? { passed: pipelineMeta.validation.passed, issues: pipelineMeta.validation.issues, score: pipelineMeta.validation.score }
        : undefined,
      provenance: pipelineMeta?.provenance,
    };

    // الحفظ في ذاكرة القسم (lesson.meta.corrections)
    const corrections = Array.isArray(lesson.meta?.corrections)
      ? (lesson.meta.corrections as unknown as CorrectionRecord[])
      : [];
    const nextCorrections = [...corrections.filter((c) => c.id !== record.id), record].slice(-500);
    await repo.updateLesson(user.id, lesson.id, {
      meta: {
        ...lesson.meta,
        corrections: nextCorrections as unknown as Record<string, unknown>[],
      },
    });

    /* P4.5: مرآة استعلامية best-effort — فشلها أو غيابها لا يُفشل التصحيح
     * (المصدر يبقى lesson.meta.corrections؛ الجدول للبحث عبر الدروس) */
    await (typeof repo.addCorrection === "function"
      ? repo.addCorrection(user.id, {
          id: record.id,
          lessonId: lesson.id,
          assessmentId: record.assessmentId,
          assessmentTitle: record.assessmentTitle,
          studentName: record.studentName,
          maxPoints: record.maxPoints,
          result: record.result as unknown,
          variant: record.variant ?? null,
          createdAt: record.createdAt,
        })
      : Promise.resolve(false)
    ).catch(() => false);

    return ok({ correction: record, durationMs: Date.now() - started });
  });
}

/** تقدير محلي عند تعذر المزود — يمنح إطار المعايير والأستاذ يضبط */
function localEstimate(
  studentName: string,
  maxPoints: number,
  hasPhoto: boolean,
): import("@/prompts/correction").CorrectionResult {
  const q = Math.round((maxPoints / 4) * 2) / 2;
  return {
    relevanceScore: q * 0.75,
    relevanceNote: "تقدير آلي مبدئي — راجع بنفسك مدى مطابقة الإجابة للتعليمة.",
    toolsScore: q * 0.5,
    toolsNote: "راجع توظيف المصطلحات وأدوات المادة في الإجابة.",
    coherenceScore: q * 0.5,
    coherenceNote: "راجع تسلسل الأفكاء وسلامة اللغة.",
    masteryScore: q * 0.5,
    masteryNote: "راجع الاكتمال والشكل.",
    totalScore: Math.round(q * 2.25 * 2) / 2,
    feedback: `${studentName}: هذا تقدير مبدئي (تعذر الاتصال بمحرك التقييم${hasPhoto ? " — الصورة ستُقيَّم عند توفر الاتصال" : ""}). راجع شبكة المعايير واملأ علاماتك — الإطار جاهز أمامك.`,
    strengths: ["حاول الإجابة عن الوضعية"],
    improvements: ["راجع شبكة المعايير الأربعة يدويًا"],
    teacherPrivateNote: "تقدير آلي — عطّل المحرك لحظتها؛ الشبكة جاهزة لتقديرك اليدوي.",
  };
}

/** GET: قائمة تصحيحات الدرس (ذاكرة القسم) */
export async function GET(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const url = new URL(request.url);
    const lessonId = url.searchParams.get("lessonId");
    if (!lessonId) return fail("lessonId مطلوب.", "BAD_REQUEST", 400);
    const repo = await getRepository();
    const lesson = await repo.getLesson(user.id, lessonId);
    if (!lesson) return fail("الدرس غير موجود.", "NOT_FOUND", 404);
    const meta = (lesson.meta ?? {}) as { corrections?: CorrectionRecord[] };
    return ok({ corrections: meta.corrections ?? [] });
  });
}
