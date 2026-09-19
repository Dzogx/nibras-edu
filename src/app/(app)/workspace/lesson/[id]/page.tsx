import { notFound, redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { buildTeacherContext } from "@/services/teacher-context";
import { deriveDocumentStatus, deriveValidationState, isTeacherApproved } from "@/lib/document-lifecycle";
import { buildClassDiagnosis, resolveImpactComparisons, isRemediationResource, type RemediationSnapshot } from "@/services/class-diagnosis";
import { LessonWorkspaceView } from "@/components/workspace/lesson-workspace";

/* ============================================================
 * مساحة الدرس البيداغوجية — /workspace/lesson/[id]
 * الدرس نقطة الارتكاز: السياق يُبنى خادميًا من نفس مصدر العقد.
 * ============================================================ */

export default async function WorkspaceLessonPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getSessionUser().catch(() => null);
  if (!user) redirect("/login");

  const { id } = await params;
  const repo = await getRepository();
  const lesson = await repo.getLesson(user.id, id);
  if (!lesson) notFound();

  /* السياق من نفس مصدر العقد — لا نسخة موازية */
  const meta = (lesson.meta ?? {}) as Record<string, unknown>;
  const anchor = {
    level: String(meta.level ?? ""),
    subject: String(meta.subject ?? ""),
    lessonTitle: String(meta.sequence ?? meta.title ?? lesson.title ?? ""),
    segment: meta.unit ? String(meta.unit) : undefined,
  };

  let teacherContext = null;
  let contextError = "";
  try {
    teacherContext = await buildTeacherContext(user.id, anchor);
  } catch (error) {
    contextError = error instanceof Error ? error.message.slice(0, 200) : "تعذر بناء السياق";
  }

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
      lifecycle: {
        validationState: deriveValidationState(content),
        approved: isTeacherApproved(content),
        needsReview: status.status === "needs_review",
        exportedAt: status.exportedAt,
        documentStatus: status.status,
        issues: status.issues,
      },
      provenance: content.provenance ?? null,
      chain: content.chain ?? null,
    };
  });

  return (
    <LessonWorkspaceView
      lesson={{
        id: lesson.id,
        title: lesson.title,
        meta: lesson.meta,
        objectives: lesson.objectives,
        strategy: lesson.strategy,
        status: lesson.status,
        updatedAt: lesson.updatedAt,
      }}
      teacherContext={teacherContext}
      contextError={contextError}
      outputs={outputs}
      diagnosis={buildClassDiagnosis((meta as { corrections?: unknown }).corrections)}
      impact={resolveImpactComparisons({
        corrections: (meta as { corrections?: unknown }).corrections,
        remediations: resources
          .filter((r) => r.type === "lesson_plan" && isRemediationResource(r))
          .map((r) => ({
            id: r.id,
            title: r.title,
            remediationMeta:
              ((r.content ?? {}) as { remediationMeta?: RemediationSnapshot }).remediationMeta ?? null,
          })),
        assessments: resources
          .filter((r) => r.type === "assessment")
          .map((r) => ({
            id: r.id,
            title: r.title,
            updatedAt: r.updatedAt,
            chain: ((r.content ?? {}) as { chain?: { sourceType?: string; sourceId?: string; target?: string } })
              .chain ?? null,
          })),
      })}
    />
  );
}
