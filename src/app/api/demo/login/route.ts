import { handleRoute, ok, fail } from "@/lib/api-helpers";
import { checkRateLimit } from "@/lib/rate-limit";
import { clientKeyFromRequest } from "@/lib/auth/guards";
import { currentAuthMode, getSessionUser, localAuth } from "@/lib/auth/session";
import { createServerClient } from "@/lib/data/supabase/client";
import { getRepository } from "@/lib/data";
import { DEMO_EMAIL, DEMO_PASSWORD } from "@/lib/data/local/repository";
import { seedPreviewData } from "@/services/preview-seed";
import { logger } from "@/lib/logger";

/**
 * دخول حساب تجريبي معزول — بلا كلمة مرور في المتصفح.
 * على الإنتاج: حساب المعاينة الرملي (PREVIEW_ACCOUNT_*).
 * محليًا: demo@nibras-edu.local.
 */
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return handleRoute(async () => {
    const limited = checkRateLimit(`demo-login:${clientKeyFromRequest(request)}`, 8, 3600_000);
    if (!limited.allowed) {
      return fail("بلغت حد الدخول التجريبي لهذه الساعة. أعد المحاولة لاحقًا.", "RATE_LIMITED", 429);
    }

    if (currentAuthMode() === "supabase") {
      const email = process.env.PREVIEW_ACCOUNT_EMAIL ?? "";
      const password = process.env.PREVIEW_ACCOUNT_PASSWORD ?? "";
      if (!email || !password) {
        return fail("الحساب التجريبي غير مهيأ على هذا الخادم.", "DEMO_NOT_CONFIGURED", 503);
      }
      const client = await createServerClient();
      if (!client) return fail("تهيئة المصادقة غير متاحة.", "DEMO_LOGIN_FAILED", 502);
      const { data, error } = await client.auth.signInWithPassword({ email, password });
      if (error || !data.user) {
        logger.warn("demo login failed", { message: error?.message?.slice(0, 80) });
        return fail("تعذر فتح الحساب التجريبي.", "DEMO_LOGIN_FAILED", 502);
      }
      const repo = await getRepository();
      const lessons = await repo.listLessons(data.user.id).catch(() => []);
      if (lessons.length === 0) {
        await seedPreviewData(repo, data.user.id).catch((err) => {
          logger.warn("demo seed skipped", { message: String(err).slice(0, 120) });
        });
      }
      const user = await getSessionUser();
      return ok({
        user: user ?? { id: data.user.id, email: data.user.email, fullName: "أستاذ تجريبي" },
        preview: true,
      });
    }

    const user = await localAuth.login({ email: DEMO_EMAIL, password: DEMO_PASSWORD });
    const sessionToken = await localAuth.startSession(user.id);
    return ok({ user, sessionToken, preview: true });
  });
}
