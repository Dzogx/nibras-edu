import { checkRateLimitShared } from "@/lib/rate-limit";

/**
 * حماية مسارات المصادقة من التخمين والحشد.
 * المفتاح مزيج البريد + IP (إن توفر) لموازنة حماية الحساب وحماية الخادم.
 */
export function clientKeyFromRequest(request: Request, email?: string): string {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    request.headers.get("x-real-ip") ??
    "unknown";
  return `${email ? email.toLowerCase() : "any"}@${ip}`;
}

/** 10 محاولات دخول لكل حساب/IP خلال 15 دقيقة */
export async function guardLoginAttempts(key: string): Promise<{ allowed: boolean; message?: string }> {
  const result = await checkRateLimitShared(`auth:login:${key}`, 10, 15 * 60 * 1000);
  if (!result.allowed) {
    const minutes = Math.max(1, Math.ceil(result.resetInMs / 60000));
    return {
      allowed: false,
      message: `محاولات كثيرة — انتظر ${minutes} دقيقة ثم أعد المحاولة.`,
    };
  }
  return { allowed: true };
}

/** 5 عمليات إنشاء حساب لكل IP كل ساعة */
export async function guardRegistrations(key: string): Promise<{ allowed: boolean; message?: string }> {
  const result = await checkRateLimitShared(`auth:register:${key}`, 5, 3600 * 1000);
  if (!result.allowed) {
    return {
      allowed: false,
      message: "تم إنشاء حسابات كثيرة من هذا الجهاز مؤخرًا — حاول لاحقًا.",
    };
  }
  return { allowed: true };
}

/** 5 طلبات استعادة لكل بريد كل ساعة */
export async function guardPasswordResets(key: string): Promise<{ allowed: boolean; message?: string }> {
  const result = await checkRateLimitShared(`auth:forgot:${key}`, 5, 3600 * 1000);
  if (!result.allowed) {
    return {
      allowed: false,
      message: "طلبت استعادة كلمة المرور مؤخرًا — تحقق من بريدك أو حاول بعد ساعة.",
    };
  }
  return { allowed: true };
}
