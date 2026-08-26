import { checkRateLimit } from "@/lib/rate-limit";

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
export function guardLoginAttempts(key: string): { allowed: boolean; message?: string } {
  const result = checkRateLimit(`auth:login:${key}`, 10, 15 * 60 * 1000);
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
export function guardRegistrations(key: string): { allowed: boolean; message?: string } {
  const result = checkRateLimit(`auth:register:${key}`, 5, 3600 * 1000);
  if (!result.allowed) {
    return {
      allowed: false,
      message: "تم إنشاء حسابات كثيرة من هذا الجهاز مؤخرًا — حاول لاحقًا.",
    };
  }
  return { allowed: true };
}

/** 5 طلبات استعادة لكل بريد كل ساعة */
export function guardPasswordResets(key: string): { allowed: boolean; message?: string } {
  const result = checkRateLimit(`auth:forgot:${key}`, 5, 3600 * 1000);
  if (!result.allowed) {
    return {
      allowed: false,
      message: "طلبت استعادة كلمة المرور مؤخرًا — تحقق من بريدك أو حاول بعد ساعة.",
    };
  }
  return { allowed: true };
}
