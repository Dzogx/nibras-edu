import { handleRoute, ok, parseBody } from "@/lib/api-helpers";
import { updateProfileSchema } from "@/schemas/api";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";

export async function PATCH(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const patch = await parseBody(request, updateProfileSchema);
    const repo = await getRepository();
    const profile = await repo.updateProfile(user.id, patch);
    return ok({ profile });
  });
}
