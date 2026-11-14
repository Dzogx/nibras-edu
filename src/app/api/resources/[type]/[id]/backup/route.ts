import { handleRoute, ok } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { resourceTypeSchema } from "@/schemas/common";
import { assessmentContentSchema } from "@/schemas/assessment";
import { validateDocument } from "@/services/pedagogical-spec";
import { buildExamBackupVariant } from "@/services/exam-variant";
import { randomUUID } from "crypto";

/* ============================================================
 * POST /api/resources/[type]/[id]/backup
 * نسخة احتياطية (ب) من ورقة تقويم — بضغطة زر.
 *
 * لا تُنسخ الوثيقة كما هي: تُدوَّر أسئلة الاسترجاع داخل بنك
 * الحقائق الموثقة (نفس المقطع)، فتصير ورقة ثانية متكافئة
 * تقويميًا — تُطبع لمن غاب أو لتوزيع أ/ب داخل القسم.
 * ============================================================ */

export async function POST(
  request: Request,
  { params }: { params: Promise<{ type: string; id: string }> },
) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const { type, id } = await params;
    const parsedType = resourceTypeSchema.safeParse(type);
    if (!parsedType.success) return ok({ error: "نوع مورد غير معروف." }, { status: 400 });
    if (parsedType.data !== "assessment") {
      return ok({ error: "النسخة الاحتياطية (أ/ب) للتقويمات فقط." }, { status: 400 });
    }

    const repo = await getRepository();
    const original = await repo.getResource(user.id, parsedType.data, id).catch(() => null);
    if (!original) return ok({ error: "الورقة غير موجودة." }, { status: 404 });

    const parsedContent = assessmentContentSchema.safeParse(original.content);
    if (!parsedContent.success) {
      return ok({ error: "محتوى الورقة غير صالح — أعد توليدها أولًا." }, { status: 422 });
    }

    const variant = buildExamBackupVariant(parsedContent.data, { seed: original.id, backupOf: original.id });

    /* لا نحفظ ورقة لم تجتز التحقق البيداغوجي */
    const documentType = original.kind === "formative" ? "formative" : "semester_exam";
    /* التحقق يحتاج المستوى والمادة لفحص بنية التقويم التحصيلي */
    const examMeta = (variant as unknown as { examMeta?: { level?: string; subject?: string; unit?: string } }).examMeta ?? {};
    const validation = validateDocument(documentType, variant, {
      expectedPoints: variant.totalPoints,
      level: examMeta.level,
      subject: examMeta.subject,
      lessonTitle: examMeta.unit,
    });
    if (!validation.passed) {
      return ok(
        {
          error: "النسخة ب لم تجتز التحقق البيداغوجي — لم تُحفظ.",
          code: "VARIANT_VALIDATION_FAILED",
          issues: validation.issues.slice(0, 5),
        },
        { status: 422 },
      );
    }

    const saved = await repo.createResource(user.id, {
      id: randomUUID(),
      lessonId: original.lessonId,
      userId: user.id,
      type: parsedType.data,
      kind: original.kind,
      title: variant.title,
      content: variant,
      isFavorite: false,
      tags: [...new Set([...(original.tags ?? []), "نسخة-ب"])],
    });

    return ok(
      {
        resource: saved,
        backupOf: original.id,
        message: "أُنشئت النسخة الاحتياطية (ب) — راجع أسئلتها واعتمدها قبل الطباعة.",
      },
      { status: 201 },
    );
  });
}
