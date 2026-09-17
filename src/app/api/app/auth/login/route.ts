import { NextResponse } from "next/server";
import { z } from "zod";
import { fail, handleRoute, parseBody } from "@/lib/api-helpers";
import { isSupabaseConfigured } from "@/lib/data/supabase/client";
import { logger } from "@/lib/logger";
import { clientKeyFromRequest, guardLoginAttempts } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

/* ============================================================
 * دخول تطبيق الهاتف — POST /api/app/auth/login
 * يتحقق من بيانات الأستاذ عبر مصادقة Supabase ويعيد رمز وصول
 * يستعمله التطبيق في كل نداءات لاحقة (Authorization: Bearer).
 * ============================================================ */

const bodySchema = z.object({
  email: z.string().email("البريد الإلكتروني غير صالح"),
  password: z.string().min(6, "كلمة المرور قصيرة جدًا"),
});

interface SupabaseTokenResponse {
  access_token: string;
  refresh_token: string;
  user: {
    id: string;
    email?: string;
    user_metadata?: {
      full_name?: string;
      first_name?: string;
      last_name?: string;
      gender?: string;
      wilaya?: string;
      school?: string;
      phone?: string;
    };
  };
}

export async function POST(request: Request) {
  return handleRoute(async () => {
    if (!isSupabaseConfigured()) {
      return fail("المصادقة غير مهيأة على هذا الخادم.", "AUTH_NOT_CONFIGURED", 503);
    }

    const body = await parseBody(request, bodySchema);

    /* حماية من التخمين: 10 محاولات لكل بريد/IP خلال ربع ساعة */
    const guard = await guardLoginAttempts(clientKeyFromRequest(request, body.email));
    if (!guard.allowed) {
      return fail(guard.message ?? "محاولات كثيرة — حاول لاحقًا.", "RATE_LIMITED", 429);
    }

    const res = await fetch(
      `${process.env.NEXT_PUBLIC_SUPABASE_URL!}/auth/v1/token?grant_type=password`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        },
        body: JSON.stringify({ email: body.email, password: body.password }),
      },
    );

    if (!res.ok) {
      // لا نُفصح عن تفاصيل الخطأ — رسالة واحدة آمنة.
      logger.warn("app login failed", { status: res.status });
      return fail(
        "البريد الإلكتروني أو كلمة المرور غير صحيحة.",
        "INVALID_CREDENTIALS",
        401,
      );
    }

    const session = (await res.json()) as SupabaseTokenResponse;

    /* الهوية المهنية الكاملة — لتعرضها شاشة التطبيق الرئيسية */
    const meta = session.user.user_metadata ?? {};
    return NextResponse.json({
      token: session.access_token,
      refreshToken: session.refresh_token,
      email: session.user.email ?? body.email,
      fullName: meta.full_name ?? "",
      firstName: meta.first_name ?? "",
      lastName: meta.last_name ?? "",
      gender: meta.gender === "f" ? "f" : meta.gender === "m" ? "m" : "",
      wilaya: meta.wilaya ?? "",
      school: meta.school ?? "",
      phone: meta.phone ?? "",
    });
  });
}
