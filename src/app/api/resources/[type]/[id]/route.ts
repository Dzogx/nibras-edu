import { z } from "zod";
import { handleRoute, ok, parseBody } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { resourceTypeSchema } from "@/schemas/common";

const patchSchema = z.object({
  title: z.string().min(1).optional(),
  content: z.unknown().optional(),
  isFavorite: z.boolean().optional(),
  tags: z.array(z.string()).optional(),
  kind: z.string().nullable().optional(),
  /** اعتماد المورد تربويًا أو إرجاعه مسودة */
  approve: z.boolean().optional(),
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
      // أي تعديل بعد الاعتماد يعيد المورد مسودة (مراجعة جديدة)
      const content = existing.content as { approval?: { status?: string } };
      if (content.approval?.status === "approved") {
        patch.content = { ...patch.content, approval: { status: "draft" } };
      }
    }
    // اعتماد المورد أو إرجاعه مسودة
    if (patch.approve !== undefined) {
      const base = (patch.content ?? existing.content) as Record<string, unknown>;
      patch.content = {
        ...base,
        approval: patch.approve
          ? { status: "approved", approvedAt: new Date().toISOString() }
          : { status: "draft" },
      };
      delete patch.approve;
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
