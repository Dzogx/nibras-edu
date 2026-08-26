import { handleRoute, ok } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { buildSmartSuggestions } from "@/services/suggestions";

export async function GET(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const repo = await getRepository();
    const stats = await repo.getStats(user.id);
    const suggestions = await buildSmartSuggestions(repo, user.id);
    return ok({ stats, suggestions });
  });
}
