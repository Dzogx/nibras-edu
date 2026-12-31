import { z } from "zod";
import { handleRoute, ok, fail, parseBody } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { lessonMetaSchema } from "@/schemas/lesson";

const patchSchema = z.object({
  title: z.string().min(1).optional(),
  isFavorite: z.boolean().optional(),
  tags: z.array(z.string()).optional(),
  status: z.enum(["draft", "generating", "complete"]).optional(),
  meta: z.record(z.string(), z.unknown()).optional(),
});

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const { id } = await params;
    const repo = await getRepository();
    const lesson = await repo.getLesson(user.id, id);
    if (!lesson) return ok({ error: "الدرس غير موجود." }, { status: 404 });
    const resources = await repo.listResources(user.id, { lessonId: id });
    return ok({ lesson, resources });
  });
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const { id } = await params;
    const patch = await parseBody(request, patchSchema);
    const repo = await getRepository();
    /* دمج meta لا استبدالها: العملاء قد يحملون meta مختصرة (القائمة)
       واستبدالها كان يمحق الحقول الأخرى (درس صوت القسم 2026-10-10) */
    let merged = patch;
    if (patch.meta !== undefined) {
      const existing = await repo.getLesson(user.id, id).catch(() => null);
      if (existing) {
        const mergedMeta = { ...((existing.meta as Record<string, unknown> | undefined) ?? {}), ...patch.meta };
        /* W11/C7: meta المدموجة تُتحقق بمخطط lessonMetaSchema قبل الكتابة —
           الحمولة الجزئية المشروعة تمر بالدمج، وغير المطابقة تُرفض 400. */
        const parsedMeta = lessonMetaSchema.safeParse(mergedMeta);
        if (!parsedMeta.success) {
          return fail(
            parsedMeta.error.issues[0]?.message ?? "بيانات الدرس غير صالحة.",
            "VALIDATION_ERROR",
            400,
          );
        }
        merged = {
          ...patch,
          meta: parsedMeta.data as unknown as Record<string, unknown>,
        };
      }
    }
    const lesson = await repo.updateLesson(user.id, id, merged as never);
    if (!lesson) return ok({ error: "الدرس غير موجود." }, { status: 404 });
    return ok({ lesson });
  });
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const { id } = await params;
    const repo = await getRepository();
    const deleted = await repo.deleteLesson(user.id, id);
    if (!deleted) return ok({ error: "الدرس غير موجود." }, { status: 404 });
    return ok({ success: true });
  });
}
