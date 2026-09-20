import { randomUUID } from "crypto";
import { z } from "zod";
import { handleRoute, ok, fail } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { runDocumentGenerator, applyPipelineMeta, localProvenance } from "@/services/generator-pipeline";
import { buildDifferentiationPrompt, type DifferentiationVariant } from "@/prompts/differentiation";
import { assessmentContentSchema } from "@/schemas/assessment";
import { activitiesContentSchema } from "@/schemas/activities";
import { resourceTypeSchema } from "@/schemas/common";
import { differentiateDemo } from "@/lib/ai/demo-engine";
import { buildClassDiagnosis, toCorrectionRecords } from "@/services/class-diagnosis";

/**
 * الفروق الفردية — توليد نسخة دعم أو إثراء من مورد قائم (تقويم أو أنشطة).
 * النسخة الجديدة تُحفظ بنفس الدرس وم kind = support | enrichment.
 */
export const maxDuration = 300;

const bodySchema = z.object({ variant: z.enum(["support", "enrichment"]) });

export async function POST(
  request: Request,
  { params }: { params: Promise<{ type: string; id: string }> },
) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const { type, id } = await params;
    const parsedType = resourceTypeSchema.safeParse(type);
    if (!parsedType.success || !["assessment", "activities"].includes(parsedType.data)) {
      return fail("الفروق الفردية تدعم التقويمات والأنشطة حاليًا.", "BAD_REQUEST", 400);
    }
    const body = await bodySchema.parseAsync(await request.json().catch(() => ({})));
    const variant = body.variant as DifferentiationVariant;

    const repo = await getRepository();
    const base = await repo.getResource(user.id, parsedType.data, id);
    if (!base) return fail("المورد الأصلي غير موجود.", "NOT_FOUND", 404);
    if (!base.lessonId) return fail("المورد غير مرتبط بدرس.", "BAD_REQUEST", 400);
    const lesson = await repo.getLesson(user.id, base.lessonId);
    if (!lesson) return fail("الدرس غير موجود.", "NOT_FOUND", 404);

    /* P4.4: المعالجة الفارقية مرتبطة بالتشخيص — من المصدر الموحد عند توفر تصحيحات */
    const records = toCorrectionRecords(
      (lesson.meta as { corrections?: unknown }).corrections,
    );
    const diagnosis = buildClassDiagnosis(records);
    const diffDiagnosis = diagnosis
      ? {
          weakestLabel: diagnosis.weakest?.label ?? "",
          weakCount: diagnosis.weakStudents.length,
          studentsCount: diagnosis.studentsCount,
          weakStudents: diagnosis.weakStudents,
          strongStudents: diagnosis.byStudent
            .filter((s) => !s.needsSupport && s.ratio >= 0.75)
            .map((s) => s.name),
        }
      : null;

    // لا تكرر: إن وُجدت نسخة من نفس الصنف لنفس الأصل نستبدلها
    const lessonResources = await repo.listResources(user.id, { lessonId: base.lessonId });
    const diffOf = (r: { content: unknown }) =>
      (r.content as { differentiation?: { variant?: string; baseId?: string } })?.differentiation;
    const existing = lessonResources.find(
      (r) => r.type === base.type && diffOf(r)?.baseId === base.id && diffOf(r)?.variant === variant,
    );

    let content: unknown;
    try {
      const resourceType = base.type === "assessment" ? "assessment" : "activities";
      const prompt = buildDifferentiationPrompt({
        meta: { ...lesson.meta, ...((base.content as { meta?: object }).meta ?? {}) } as never,
        variant,
        resourceType,
        baseContent: base.content,
        diagnosis: diffDiagnosis,
      });
      /* النسخ المشتقة تخضع لنفس عقد التوليد — بوصف الأصل نفسه */
      const run =
        resourceType === "assessment"
          ? await runDocumentGenerator({
              task: "assessment",
              documentType: "assessment",
              prompt,
              schema: assessmentContentSchema,
              input: { meta: lesson.meta, base: base.content, variant },
              userId: user.id,
              anchor: {
                level: (lesson.meta as { level?: string }).level ?? "",
                subject: (lesson.meta as { subject?: string }).subject ?? "",
                lessonTitle: (lesson.meta as { sequence?: string; title?: string }).sequence || lesson.title,
                segment: (lesson.meta as { unit?: string }).unit,
              },
              temperature: 0.4,
              validationExtra: {
                expectedPoints: (base.content as { totalPoints?: number }).totalPoints,
              },
            })
          : await runDocumentGenerator({
              task: "activities",
              documentType: "activity",
              prompt,
              schema: activitiesContentSchema,
              input: { meta: lesson.meta, base: base.content, variant },
              userId: user.id,
              anchor: {
                level: (lesson.meta as { level?: string }).level ?? "",
                subject: (lesson.meta as { subject?: string }).subject ?? "",
                lessonTitle: (lesson.meta as { sequence?: string; title?: string }).sequence || lesson.title,
                segment: (lesson.meta as { unit?: string }).unit,
              },
              temperature: 0.4,
            });
      content = applyPipelineMeta(run.data as Record<string, unknown>, run);
    } catch {
      // الوضع التجريبي: تكييف محلي بلا مزود — بمصدر محلي معلن
      content = {
        ...differentiateDemo(base.type === "assessment" ? "assessment" : "activities", base.content, variant) as Record<string, unknown>,
        provenance: localProvenance("differentiate", {
          sourceTitle: `نسخة ${variant === "support" ? "الدعم" : "الإثراء"} — تكييف محلي`,
          matchingStatus: "probable_needs_review",
          confidence: 0.6,
        }),
      };
    }

    // اعتماد الوثيقة: النسخ المشتقة تبدأ مسودة مثل الأصل
    // الوسم داخل المحتوى (عمود kind مقيد في قاعدة البيانات بـ formative/exam)
    const contentWithMeta = {
      ...(content as Record<string, unknown>),
      approval: { status: "draft" },
      differentiation: { variant, baseId: base.id },
    };

    const label = variant === "support" ? "نسخة الدعم" : "نسخة الإثراء";
    if (existing) {
      const updated = await repo.updateResource(user.id, base.type, existing.id, {
        title: `${label}: ${base.title.replace(/^(نسخة الدعم|نسخة الإثراء):\s*/, "")}`,
        content: contentWithMeta,
      });
      return ok({ resource: updated, replaced: true });
    }

    const record = await repo.createResource(user.id, {
      id: randomUUID(),
      lessonId: base.lessonId,
      userId: user.id,
      type: base.type,
      kind: null,
      title: `${label}: ${base.title}`,
      content: contentWithMeta,
      isFavorite: false,
      tags: [],
    });
    return ok({ resource: record, replaced: false });
  });
}
