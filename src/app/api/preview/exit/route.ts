import { cookies } from "next/headers";
import { handleRoute, ok, fail } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";

/* ============================================================
 * P8 — الخروج من وضع المعاينة والعودة إلى حساب الأستاذ الأصلي
 * يستعيد كوكيز جلسة الأصل المحفوظة عند الدخول (30 دقيقة).
 * ============================================================ */

export const maxDuration = 30;

const RETURN_COOKIE_PREFIX = "nibras-preview-return-";

export async function POST(request: Request) {
  return handleRoute(async () => {
    await requireUser(request);

    const cookieStore = await cookies();
    const returnCookies = cookieStore
      .getAll()
      .filter((c) => c.name.startsWith(RETURN_COOKIE_PREFIX));

    if (returnCookies.length === 0) {
      return fail(
        "لا توجد جلسة عودة محفوظة — انتهت صلاحيتها (30 دقيقة). سجّل دخولك الحقيقي من جديد.",
        "NO_RETURN_SESSION",
        400,
      );
    }

    /* استعادة كوكيز Supabase الأصلية بالأسماء نفسها (تستبدل جلسة المعاينة) */
    for (const rc of returnCookies) {
      const originalName = rc.name.slice(RETURN_COOKIE_PREFIX.length);
      cookieStore.set(originalName, rc.value, {
        httpOnly: true,
        sameSite: "lax",
        secure: true,
        path: "/",
        maxAge: 60 * 60 * 24 * 7,
      });
      cookieStore.delete(rc.name);
    }

    return ok({ preview: false, note: "عُدت إلى حسابك الحقيقي." });
  });
}
