import { handleRoute, ok } from "@/lib/api-helpers";
import { getSessionUserFromRequest } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";

export async function GET(request: Request) {
  return handleRoute(async () => {
    const user = await getSessionUserFromRequest(request);
    if (!user) return ok({ user: null });
    const repo = await getRepository();
    const profile = await repo.getProfile(user.id).catch(() => null);
    return ok({
      user: {
        ...user,
        country: profile?.country ?? "",
        language: profile?.language ?? "ar",
        avatarUrl: profile?.avatarUrl ?? null,
      },
    });
  });
}
