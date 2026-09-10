import { NextResponse } from "next/server";
import { z } from "zod";
import { fail, parseBody } from "@/lib/api-helpers";
import { isSupabaseConfigured } from "@/lib/data/supabase/client";
import { logger } from "@/lib/logger";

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
    user_metadata?: { full_name?: string };
  };
}

export async function POST(request: Request) {
  try {
    if (!isSupabaseConfigured()) {
      return fail("المصادقة غير مهيأة على هذا الخادم.", "AUTH_NOT_CONFIGURED", 503);
    }

    const body = await parseBody(request, bodySchema);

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

    return NextResponse.json({
      token: session.access_token,
      refreshToken: session.refresh_token,
      email: session.user.email ?? body.email,
      fullName: session.user.user_metadata?.full_name ?? "",
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return fail(error.issues[0]?.message ?? "بيانات غير صالحة", "VALIDATION", 400);
    }
    logger.error("app login error", { error: String(error) });
    return fail("تعذّر تسجيل الدخول — حاول بعد قليل.", "INTERNAL_ERROR", 500);
  }
}
