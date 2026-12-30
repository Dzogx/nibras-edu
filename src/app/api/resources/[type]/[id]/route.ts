import { z } from "zod";
import { handleRoute, ok, fail, parseBody } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { resourceTypeSchema } from "@/schemas/common";
import { auditExamGrounding } from "@/services/exam-grounding";
import {
  isRevalidatableExam,
  outstandingAfterEdit,
  outstandingForApproval,
  unacknowledgedIssues,
} from "@/services/exam-revalidation";

const patchSchema = z.object({
  title: z.string().min(1).optional(),
  content: z.unknown().optional(),
  isFavorite: z.boolean().optional(),
  tags: z.array(z.string()).optional(),
  kind: z.string().nullable().optional(),
  /** اعتماد المورد تربويًا أو إرجاعه مسودة */
  approve: z.boolean().optional(),
  /** الأستاذ يقرّ أنه راجع قضايا الاستناد يدويًا (أنواع التقويم القديمة) */
  acknowledgeGrounding: z.boolean().optional(),
  /** P0-1: نصوص القضايا التي أقرّ الأستاذ بمراجعتها واحدةً واحدة (أوراق التحصيلي) */
  acknowledgedIssues: z.array(z.string()).optional(),
});

export async function GET(
  request: Request,
  { params }: { params: Promise<{ type: string; id: string }> },
) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const { type, id } = await params;
    const parsedType = resourceTypeSchema.safeParse(type);
    if (!parsedType.success) return ok({ error: "نوع مورد غير معروف." }, { status: 400 });
    const repo = await getRepository();
    const resource = await repo.getResource(user.id, parsedType.data, id);
    if (!resource) return ok({ error: "المورد غير موجود." }, { status: 404 });
    const versions = await repo.listVersions(user.id, parsedType.data, id);
    return ok({ resource, versions });
  });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ type: string; id: string }> },
) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const { type, id } = await params;
    const parsedType = resourceTypeSchema.safeParse(type);
    if (!parsedType.success) return ok({ error: "نوع مورد غير معروف." }, { status: 400 });
    const patch = await parseBody(request, patchSchema);
    const repo = await getRepository();
    const existing = await repo.getResource(user.id, parsedType.data, id);
    if (!existing) return ok({ error: "المورد غير موجود." }, { status: 404 });

    // تعديل المحتوى = نسخة جديدة في تاريخ النسخ + رفع الإصدار
    if (patch.content !== undefined) {
      await repo.addVersion(user.id, parsedType.data, id, existing.content);
      /* دورة الحياة (P2.1-B): التعديل يُبطل التحقق السابق — المحتوى الجديد
         لم يخضع للاختبارات الآلية، ويعود مسودة بانتظار إعادة التحقق/الاعتماد */
      const next = patch.content as Record<string, unknown>;
      const prev = existing.content as {
        approval?: { status?: string; approvedAt?: string };
        validation?: { state?: string };
        approvalHistory?: unknown[];
        /* حقول النسب (P4.3) — تُستعاد من النسخة السابقة إن غابت */
        provenance?: unknown;
        paperSource?: unknown;
        chain?: unknown;
        remediationMeta?: unknown;
      };
      /* P4.3/W3: provenance / paperSource / chain / remediationMeta حقول نظام
         لا يحررها الأستاذ — تبقى عبر التعديلات (وإلا ضاع نسب تقويم التحقق
         ولقطة المعالجة، أو سقط وسم detector القديمة قبل الاعتماد) */
      for (const provenanceKey of ["provenance", "paperSource", "chain", "remediationMeta"] as const) {
        if (prev[provenanceKey] !== undefined && next[provenanceKey] === undefined) {
          next[provenanceKey] = prev[provenanceKey];
        }
      }
      if (prev.validation?.state) {
        next.validation = { ...prev.validation, state: "draft", checkedAt: new Date().toISOString(), checkedBy: "teacher-edit" };
      }
      delete next.needsReview;
      delete next.validationIssues;
      delete next.validationScore;
      /* P0-3: التعديل لا يمحو قضية — أوراق التحصيلي تُعاد لها القواعد الحتمية على المحتوى
         الجديد وتُحمل قضايا التأصيل السابقة؛ وحدها إعادة تحقق تثبت الزوال تمحوها */
      if (isRevalidatableExam(prev)) {
        const examNext = { ...next, kind: next.kind ?? (prev as { kind?: string }).kind };
        const after = outstandingAfterEdit(prev, examNext);
        next.validation = {
          ...(next.validation as Record<string, unknown> | undefined),
          state: "draft",
          checkedAt: new Date().toISOString(),
          checkedBy: "teacher-edit",
          score: after.score,
          issues: after.issues,
        };
        if (after.issues.length > 0) {
          next.needsReview = true;
          next.validationIssues = after.issues;
          next.validationScore = after.score;
        }
      }
      // أي تعديل بعد الاعتماد يعيد المورد مسودة (مراجعة جديدة)
      if (prev.approval?.status === "approved") {
        next.approval = { status: "draft" };
        /* F3 (P3.1): لا يُحذف تاريخ الاعتماد — يُحفظ في سجل تدقيق */
        next.approvalHistory = [
          ...(Array.isArray(prev.approvalHistory) ? prev.approvalHistory : []),
          {
            status: "approved",
            approvedAt: prev.approval.approvedAt ?? null,
            invalidatedAt: new Date().toISOString(),
            reason: "content-edit",
          },
        ];
      }
      patch.content = next;
    }
    // اعتماد المورد أو إرجاعه مسودة
    if (patch.approve !== undefined) {
      const base = (patch.content ?? existing.content) as Record<string, unknown>;
      if (patch.approve && parsedType.data === "assessment" && isRevalidatableExam(base)) {
        /* P0-1: الاعتماد يعيد التحقق الحتمي على الخادم، ولا يُعتمد ما فيه قضية إلا بإقرار
           صريح بنصّها. (الإقرار العام acknowledgeGrounding لا يكفي لورقة التحصيلي.) */
        const outstanding = outstandingForApproval(base);
        const missing = unacknowledgedIssues(outstanding.issues, patch.acknowledgedIssues);
        if (missing.length > 0) {
          return fail(
            `لا يُعتمد التقويم قبل إقرارك بكل قضية (${missing.length} بلا إقرار). أولها: ${missing[0]}`,
            "NEEDS_REVIEW_ACK",
            409,
            { issues: outstanding.issues, missing },
          );
        }
        const now = new Date().toISOString();
        const prevValidation = (base.validation ?? {}) as Record<string, unknown>;
        const clean = outstanding.issues.length === 0;
        const approvedContent: Record<string, unknown> = {
          ...base,
          validation: {
            ...prevValidation,
            state: clean ? "validated" : "needs_review",
            checkedAt: now,
            checkedBy: "approval-revalidation",
            score: outstanding.score,
            issues: outstanding.issues,
          },
          approval: {
            status: "approved",
            approvedAt: now,
            ...(clean ? {} : { acknowledgedIssues: outstanding.issues }),
          },
        };
        if (clean) {
          delete approvedContent.needsReview;
          delete approvedContent.validationIssues;
          delete approvedContent.validationScore;
        } else {
          approvedContent.needsReview = true;
          approvedContent.validationIssues = outstanding.issues;
        }
        patch.content = approvedContent;
        delete patch.approve;
        delete patch.acknowledgeGrounding;
        delete patch.acknowledgedIssues;
        const resource = await repo.updateResource(user.id, parsedType.data, id, patch);
        return ok({ resource });
      }
      if (patch.approve && parsedType.data === "assessment") {
        const qs = (base.questions ?? []) as { text?: string }[];
        const grounding = auditExamGrounding(qs as never, "");
        const stored = Array.isArray(base.validationIssues) ? (base.validationIssues as string[]) : [];
        const blocking = grounding.length ? grounding : stored.filter((x) => /سند|تاريخ|أصل/.test(x));
        if (blocking.length && !patch.acknowledgeGrounding) {
          return fail(
            `لا يُعتمد التقويم وفيه سند أو تاريخ بلا أصل. راجع: ${blocking[0]}`,
            "NEEDS_GROUNDING",
            409,
          );
        }
      }
      patch.content = {
        ...base,
        approval: patch.approve
          ? { status: "approved", approvedAt: new Date().toISOString() }
          : { status: "draft" },
      };
      delete patch.approve;
      delete patch.acknowledgeGrounding;
      delete patch.acknowledgedIssues;
    }
    const resource = await repo.updateResource(user.id, parsedType.data, id, patch);
    return ok({ resource });
  });
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ type: string; id: string }> },
) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const { type, id } = await params;
    const parsedType = resourceTypeSchema.safeParse(type);
    if (!parsedType.success) return ok({ error: "نوع مورد غير معروف." }, { status: 400 });
    const repo = await getRepository();
    const deleted = await repo.deleteResource(user.id, parsedType.data, id);
    if (!deleted) return ok({ error: "المورد غير موجود." }, { status: 404 });
    return ok({ success: true });
  });
}
