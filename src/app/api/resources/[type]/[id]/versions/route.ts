import { z } from "zod";
import { handleRoute, ok, parseBody } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { resourceTypeSchema } from "@/schemas/common";

const restoreSchema = z.object({ version: z.number().int().min(1) });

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
    const versions = await repo.listVersions(user.id, parsedType.data, id);
    return ok({ versions });
  });
}

/** استرجاع نسخة سابقة */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ type: string; id: string }> },
) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const { type, id } = await params;
    const parsedType = resourceTypeSchema.safeParse(type);
    if (!parsedType.success) return ok({ error: "نوع مورد غير معروف." }, { status: 400 });
    const { version } = await parseBody(request, restoreSchema);
    const repo = await getRepository();
    const versions = await repo.listVersions(user.id, parsedType.data, id);
    const target = versions.find((v) => v.version === version);
    if (!target) return ok({ error: "النسخة غير موجودة." }, { status: 404 });
    const existing = await repo.getResource(user.id, parsedType.data, id);
    if (!existing) return ok({ error: "المورد غير موجود." }, { status: 404 });
    // نحفظ الحالة الحالية أولًا ثم نسترجع القديمة
    await repo.addVersion(user.id, parsedType.data, id, existing.content);
    const resource = await repo.updateResource(user.id, parsedType.data, id, {
      content: target.snapshot,
    });
    return ok({ resource });
  });
}
