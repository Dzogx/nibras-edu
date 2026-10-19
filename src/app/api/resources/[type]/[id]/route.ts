import { z } from "zod";
import { handleRoute, ok, fail, parseBody } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { resourceTypeSchema } from "@/schemas/common";
import { auditExamGrounding } from "@/services/exam-grounding";

const patchSchema = z.object({
  title: z.string().min(1).optional(),
  content: z.unknown().optional(),
  isFavorite: z.boolean().optional(),
  tags: z.array(z.string()).optional(),
  kind: z.string().nullable().optional(),
  /** اعتماد المورد تربويًا أو إرجاعه مسودة */
  approve: z.boolean().optional(),
  /** الأستاذ يقرّ أنه راجع قضايا الاستناد يدويًا */
  acknowledgeGrounding: z.boolean().optional(),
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
        chain?: unknown;
        remediationMeta?: unknown;
      };
      /* P4.3: provenance / chain / remediationMeta حقول نظام لا يحررها الأستاذ —
         تبقى عبر التعديلات (وإلا ضاع نسب تقويم التحقق ولقطة المعالجة) */
      for (const provenanceKey of ["provenance", "chain", "remediationMeta"] as const) {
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
