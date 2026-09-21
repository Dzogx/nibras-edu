import { handleRoute, ok, fail } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { checkRateLimitShared } from "@/lib/rate-limit";
import { enhanceStudioPrompt } from "@/services/studio/prompt-enhancer";

/* ============================================================
 * استوديو نبراس — تحسين برومبت الفيديو بالذكاء الاصطناعي
 * يمر عبر طبقة خدمة AI (قاعدة الحرس المعماري)
 * ============================================================ */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);

    const rl = await checkRateLimitShared(`studio:prompt:${user.id}`, 30, 3600_000).catch(() => ({ allowed: true }));
    if (!rl.allowed) {
      return fail("طلبات تحسين كثيرة — انتظر قليلًا.", "RATE_LIMITED", 429);
    }

    const body = await request.json().catch(() => ({}));
    const result = await enhanceStudioPrompt(user.id, body);
    return ok(result);
  });
}
