import { handleRoute, ok, fail } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { buildTeacherContext } from "@/services/teacher-context";
import { deriveDocumentStatus, deriveValidationState, isTeacherApproved } from "@/lib/document-lifecycle";
import {
  buildClassDiagnosis,
  resolveImpactComparisons,
  isRemediationResource,
  buildQuestionStats,
  type QuestionStat,
} from "@/services/class-diagnosis";

/* ============================================================
 * مساحة الدرس البيداغوجية — API للقراءة فقط
 * يعيد: الدرس + السياق التربوي (خادميًا) + المخرجات بحالاتها
 * + نتائج وتشخيص القسم (من ذاكرة التصحيحات — عرض فقط)
 * + لوحة أثر المعالجة (P4.3: لقطة + مقارنة قبل/بعد — حتمية)
 * لا يخزن شيئًا ولا ينشئ شيئًا.
 * ============================================================ */

export const maxDuration = 30;

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const { id } = await params;
    const repo = await getRepository();

    const lesson = await repo.getLesson(user.id, id);
    if (!lesson) return fail("الدرس غير موجود.", "NOT_FOUND", 404);

    /* السياق التربوي يُبنى خادميًا من نفس مصدر العقد — لا نسخة موازية */
    const meta = lesson.meta ?? ({} as Record<string, unknown>);
    const anchor = {
      level: String(meta.level ?? ""),
      subject: String(meta.subject ?? ""),
      lessonTitle: String(meta.sequence ?? meta.title ?? lesson.title ?? ""),
      segment: meta.unit ? String(meta.unit) : undefined,
    };

    let teacherContext: Awaited<ReturnType<typeof buildTeacherContext>> | null = null;
    let contextError = "";
    try {
      teacherContext = await buildTeacherContext(user.id, anchor);
    } catch (error) {
      contextError = error instanceof Error ? error.message.slice(0, 200) : "تعذر بناء السياق";
    }

    /* المخرجات المرتبطة فعليًا بالدرس + حالتها من lifecycle القائم */
    const resources = await repo.listResources(user.id, { lessonId: id });
    const outputs = resources.map((r) => {
      const content = (r.content ?? {}) as Record<string, unknown>;
      const status = deriveDocumentStatus(content);
      return {
        id: r.id,
        type: r.type,
        kind: r.kind,
        title: r.title,
        updatedAt: r.updatedAt,
        /* lifecycle من P2.1 — لا منطق جديد */
        lifecycle: {
          validationState: deriveValidationState(content),
          approved: isTeacherApproved(content),
          needsReview: status.status === "needs_review",
          exportedAt: status.exportedAt,
          documentStatus: status.status,
          issues: status.issues,
        },
        /* provenance كما هو مخزن — لا اختراع */
        provenance: content.provenance ?? null,
        /* chain stamp إن وُجد (P1) */
        chain: content.chain ?? null,
        /* P4.4: نتيجة الفحص الدلالي لتقويم التحقق (إن وُجدت) */
        reassessmentFocus: (content.reassessmentFocus ?? null) as { passed?: unknown } | null,
      };
    });

    /* P4.2: نتائج وتشخيص القسم — من ذاكرة التصحيحات في الدرس (عرض فقط) */
    const diagnosis = buildClassDiagnosis((meta as { corrections?: unknown }).corrections);

    /* P4.3: لوحة أثر المعالجة — لقطة كل معالجة + مقارنة قبل/بعد حتمية.
     * المقارنة: بيانات فعلية للتقويمين فقط — لا إعادة قراءة للتشخيص الحالي. */
    const impact = resolveImpactComparisons({
      corrections: (meta as { corrections?: unknown }).corrections,
      remediations: resources
        .filter((r) => r.type === "lesson_plan" && isRemediationResource(r))
        .map((r) => ({
          id: r.id,
          title: r.title,
          remediationMeta:
            ((r.content ?? {}) as { remediationMeta?: Parameters<typeof resolveImpactComparisons>[0]["remediations"][number]["remediationMeta"] }).remediationMeta ?? null,
        })),
      assessments: resources
        .filter((r) => r.type === "assessment")
        .map((r) => ({
          id: r.id,
          title: r.title,
          updatedAt: r.updatedAt,
          chain: ((r.content ?? {}) as { chain?: { sourceType?: string; sourceId?: string; target?: string } }).chain ?? null,
        })),
    });

    /* P4.4: إحصاء الوضعيات (على مستوى السؤال) لكل تقويم له تصحيحات —
     * من آخر تصحيح معتمد لكل تلميذ؛ بلا علامات جزئية → قائمة فارغة (توافق خلفي) */
    const questionStats: Record<string, QuestionStat[]> = {};
    for (const r of resources) {
      if (r.type !== "assessment") continue;
      const content = (r.content ?? {}) as { questions?: { text: string; points: number }[] };
      if (!Array.isArray(content.questions)) continue;
      questionStats[r.id] = buildQuestionStats(
        (meta as { corrections?: unknown }).corrections,
        r.id,
        content.questions.map((q) => ({ text: q.text, points: q.points })),
      );
    }

    /* P4.5: التقويمات التحصيلية المرتبطة بهذا الدرس (تغطيه في linkedLessons) */
    const allAssessments = await repo.listResources(user.id, { types: ["assessment"] });
    const linkedExams = allAssessments
      .filter((r) => {
        const linked = (r.content ?? {}) as { linkedLessons?: string[] };
        return Array.isArray(linked.linkedLessons) && linked.linkedLessons.includes(id);
      })
      .map((r) => ({
        id: r.id,
        title: r.title,
        lessonId: r.lessonId,
        updatedAt: r.updatedAt,
      }));

    return ok({
      lesson: {
        id: lesson.id,
        title: lesson.title,
        meta: lesson.meta,
        objectives: lesson.objectives,
        strategy: lesson.strategy,
        status: lesson.status,
        updatedAt: lesson.updatedAt,
      },
      teacherContext,
      contextError,
      outputs,
      diagnosis,
      impact,
      questionStats,
      linkedExams,
    });
  });
}
