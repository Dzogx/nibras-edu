import { handleRoute, ok } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { getPackageQuota } from "@/services/quota";
import { buildSmartSuggestions } from "@/services/suggestions";

export async function GET(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const repo = await getRepository();
    const stats = await repo.getStats(user.id);
    const quota = await getPackageQuota(user.id).catch(() => undefined);
    const suggestions = await buildSmartSuggestions(repo, user.id, user.levels);
    return ok({ stats: { ...stats, ...(quota ? { quota } : {}) }, suggestions });
  });
}
