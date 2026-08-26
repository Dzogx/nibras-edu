import { handleRoute, ok } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { resourceTypeSchema } from "@/schemas/common";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ type: string; id: string }> },
) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const { type, id } = await params;
    const parsedType = resourceTypeSchema.safeParse(type);
    if (!parsedType.success) return ok({ error: "نوع مورد غير معروف." }, { status: 400 });
    const repo = await getRepository();
    const copy = await repo.duplicateResource(user.id, parsedType.data, id);
    if (!copy) return ok({ error: "المورد غير موجود." }, { status: 404 });
    return ok({ resource: copy }, { status: 201 });
  });
}
