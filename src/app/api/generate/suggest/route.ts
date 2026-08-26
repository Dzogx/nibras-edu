import { handleRoute, ok, parseBody } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { quickSuggest } from "@/services/generation";
import { quickSuggestSchema } from "@/schemas/lesson";

/** التوليد السريع: 3 حقول فقط والمحرك يقترح الباقي */
export async function POST(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const input = await parseBody(request, quickSuggestSchema);
    const suggestion = await quickSuggest(user.id, input);
    return ok({ suggestion });
  });
}
