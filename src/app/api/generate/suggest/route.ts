import { checkRateLimit } from "@/lib/rate-limit";
import { fail, handleRoute, ok, parseBody } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { quickSuggest } from "@/services/generation";
import { quickSuggestSchema } from "@/schemas/lesson";

/** التوليد السريع: 3 حقول فقط والمحرك يقترح الباقي */
export async function POST(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    /* حارس الحصص المجانية — حماية من الاستنزاف لا من الاستعمال */
    const limited = checkRateLimit(`gen:sug:${user.id}`, 30, 3600000);
    if (!limited.allowed) {
      const minutes = Math.ceil(limited.resetInMs / 60000);
      return fail(`بلغت حد الاقتراحات لهذه الساعة (${minutes} دقيقة متبقية) — حصص الذكاء المجانية مشتركة بين الأساتذة، والحد يحميها للجميع.`, "RATE_LIMITED", 429);
    }

    const input = await parseBody(request, quickSuggestSchema);
    const suggestion = await quickSuggest(user.id, input);
    return ok({ suggestion });
  });
}
