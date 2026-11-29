import { NextResponse } from "next/server";
import { ZodError, type ZodType } from "zod";
import {
  UnauthorizedError,
  BadRequestError,
  RateLimitExceededError,
  errorCode,
  isAIRouteError,
} from "@/lib/http-errors";
import { logger } from "@/lib/logger";

export { BadRequestError, UnauthorizedError } from "@/lib/http-errors";

/* ============================================================
 * مساعدات واجهات API — استجابات موحدة وأخطاء عربية واضحة
 * ============================================================ */

export function ok<T>(data: T, init?: ResponseInit): NextResponse {
  return NextResponse.json(data as object, init);
}

export function fail(
  message: string,
  code = "INTERNAL_ERROR",
  status = 500,
  /** حقول إضافية تُعاد مع الخطأ (مثل قائمة القضايا المطلوب الإقرار بها) */
  extra?: Record<string, unknown>,
): NextResponse {
  return NextResponse.json({ error: message, code, ...(extra ?? {}) }, { status });
}

/** خطأ «الجدول غير موجود» من Postgres/PostgREST (جدول لم تُهيّأ بعد) */
export function isMissingTableError(error: unknown, table: string): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return (
    message.toLowerCase().includes(table.toLowerCase()) &&
    /does not exist|schema cache|pgrst205|42p01/i.test(message)
  );
}

/** تغليف معالج المسار بمعالجة أخطاء موحدة */
export async function handleRoute<T>(fn: () => Promise<NextResponse<T>>): Promise<NextResponse> {
  try {
    return await fn();
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return fail("الجلسة منتهية — سجّل الدخول من جديد.", "UNAUTHORIZED", 401);
    }
    if (error instanceof RateLimitExceededError) {
      return fail(error.message, error.code, 429);
    }
    if (error instanceof ZodError) {
      const first = error.issues[0];
      return fail(
        first?.message ?? "بيانات الطلب غير صالحة.",
        "VALIDATION_ERROR",
        400,
      );
    }
    if (error instanceof BadRequestError) {
      return fail(error.message, "BAD_REQUEST", 400);
    }
    if (isAIRouteError(error)) {
      const code = errorCode(error) ?? "AI_ERROR";
      logger.error("AI error in route", { code, message: error.message });
      const message =
        code === "AI_AUTH_ERROR"
          ? "مفتاح مزود الذكاء الاصطناعي غير صالح. راجع إعدادات الخادم."
          : code === "AI_TIMEOUT"
            ? "استغرق التوليد وقتًا أطول من المتوقع. أعد المحاولة."
            : `تعذّر إنشاء المورد: ${error.message}`;
      return fail(message, code, 502);
    }
    const message = error instanceof Error ? error.message : "خطأ غير متوقع.";
    logger.error("route error", { message, stack: error instanceof Error ? error.stack : undefined });
    return fail(
      "حدث خطأ غير متوقع في الخادم. حاول مرة أخرى.",
      "INTERNAL_ERROR",
      500,
    );
  }
}

/** قراءة جسم الطلب والتحقق منه بمخطط Zod */
export async function parseBody<S extends ZodType>(request: Request, schema: S): Promise<import("zod").infer<S>> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    throw new BadRequestError("جسم الطلب ليس JSON صالحًا.");
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    throw new BadRequestError(first?.message ?? "بيانات الطلب غير صالحة.");
  }
  return parsed.data;
}
