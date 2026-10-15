import { z } from "zod";
import { handleRoute, ok, parseBody } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";

const patchSchema = z.object({
  title: z.string().min(1).optional(),
  isFavorite: z.boolean().optional(),
  tags: z.array(z.string()).optional(),
  status: z.enum(["draft", "generating", "complete"]).optional(),
  meta: z.custom<import("@/schemas/lesson").LessonMeta>().optional(),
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
        merged = {
          ...patch,
          meta: { ...((existing.meta as Record<string, unknown> | undefined) ?? {}), ...patch.meta },
        };
      }
    }
    const lesson = await repo.updateLesson(user.id, id, merged);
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
