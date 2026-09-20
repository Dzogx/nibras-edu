import { cookies } from "next/headers";
import { handleRoute, ok, fail } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { isAdminEmail } from "@/services/platform-stats";
import { createServerClient } from "@/lib/data/supabase/client";

/* ============================================================
 * P8 — دخول وضع المعاينة (صاحب المنصة فقط)
 *
 * التبديل خادميًا بالكامل: بيانات الحساب الرملي في متغيرات
 * البيئة ولا تُعرض للعميل أبدًا. جلسة الأصل تُحفظ في كوكيز
 * عودة موقّعة (httpOnly، 30 دقيقة) للعودة بنقرة واحدة.
 * عزل البيانات على مستوى قاعدة البيانات (user_id + RLS).
 * ============================================================ */

export const maxDuration = 30;

/** أسماء كوكيز العودة: nibras-preview-return-<اسم كوكي supabase الأصلي> */
const RETURN_COOKIE_PREFIX = "nibras-preview-return-";
const RETURN_TTL_SECONDS = 30 * 60;

export async function POST(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    if (!isAdminEmail(user.email ?? "")) {
      return fail("وضع المعاينة خاص بصاحب المنصة فقط.", "FORBIDDEN", 403);
    }

    const previewEmail = process.env.PREVIEW_ACCOUNT_EMAIL ?? "";
    const previewPassword = process.env.PREVIEW_ACCOUNT_PASSWORD ?? "";
    if (!previewEmail || !previewPassword) {
      return fail(
        "حساب المعاينة غير مهيأ — أضف PREVIEW_ACCOUNT_EMAIL وPREVIEW_ACCOUNT_PASSWORD في متغيرات البيئة.",
        "PREVIEW_NOT_CONFIGURED",
        503,
      );
    }
    if ((user.email ?? "") === previewEmail) {
      return fail("أنت داخل وضع المعاينة أصلًا.", "BAD_REQUEST", 400);
    }

    const cookieStore = await cookies();
    /* 1) التقط جلسة الأصل (قيمها في الذاكرة قبل أي تعديل) */
    const sbCookies = cookieStore.getAll().filter((c) => /-auth-token/.test(c.name));
    if (sbCookies.length === 0) {
      return fail("لا توجد جلسة أصل صالحة لحفظها.", "BAD_REQUEST", 400);
    }

    /* 2) سجّل دخول الحساب الرملي — عند النجاح فقط تُستبدل كوكيز الجلسة */
    const client = await createServerClient();
    if (!client) {
      return fail("تهيئة المصادقة غير متاحة.", "PREVIEW_LOGIN_FAILED", 502);
    }
    const { error } = await client.auth.signInWithPassword({
      email: previewEmail,
      password: previewPassword,
    });
    if (error) {
      return fail(
        "تعذر فتح وضع المعاينة — تحقق من تهيئة الحساب الرملي (البريد/كلمة المرور).",
        "PREVIEW_LOGIN_FAILED",
        502,
      );
    }

    /* 3) احفظ جلسة الأصل في كوكيز العودة (بعد نجاح الدخول — لا نفقد الأصل عند الفشل) */
    for (const c of sbCookies) {
      cookieStore.set(`${RETURN_COOKIE_PREFIX}${c.name}`, c.value, {
        httpOnly: true,
        sameSite: "lax",
        secure: true,
        path: "/",
        maxAge: RETURN_TTL_SECONDS,
      });
    }

    return ok({ preview: true, note: "أنت الآن في وضع المعاينة — البيانات افتراضية." });
  });
}
