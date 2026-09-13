import { handleRoute, ok } from "@/lib/api-helpers";
import { requireUser, getSessionUserFromRequest } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { getPackageQuota } from "@/services/quota";
import { buildSmartSuggestions } from "@/services/suggestions";

export async function GET(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const repo = await getRepository();
    const stats = await repo.getStats(user.id);
    const quota = await getPackageQuota(user.id).catch(() => undefined);
    const sessionUser = await getSessionUserFromRequest(request).catch(() => null);
    const suggestions = await buildSmartSuggestions(repo, user.id, sessionUser?.levels);
    return ok({ stats: { ...stats, ...(quota ? { quota } : {}) }, suggestions });
  });
}
