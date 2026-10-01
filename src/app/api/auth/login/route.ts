import { handleRoute, ok, parseBody } from "@/lib/api-helpers";
import { loginInputSchema } from "@/schemas/api";
import { currentAuthMode, getSupabaseAuth, localAuth } from "@/lib/auth/session";
import { clientKeyFromRequest, guardLoginAttempts } from "@/lib/auth/guards";

export async function POST(request: Request) {
  return handleRoute(async () => {
    const input = await parseBody(request, loginInputSchema);

    // حماية من التخمين
    const guard = await guardLoginAttempts(clientKeyFromRequest(request, input.email));
    if (!guard.allowed) {
      return ok({ error: guard.message, code: "TOO_MANY_ATTEMPTS" }, { status: 429 });
    }
    /* بيانات الدخول الخاطئة = 401 برسالة واضحة (لا 500 مربكًا) */
    const toCredentialsError = (error: unknown) => {
      const message = error instanceof Error ? error.message : "";
      if (/غير مؤكَّد|not confirmed/i.test(message)) {
        return ok(
          { error: "بريدك غير مؤكَّد بعد — افتح رابط التأكيد الوارد في بريدك ثم أعد تسجيل الدخول.", code: "EMAIL_NOT_CONFIRMED" },
          { status: 403 },
        );
      }
      if (/غير صحيحة|invalid login/i.test(message)) {
        return ok(
          { error: "البريد الإلكتروني أو كلمة المرور غير صحيحة.", code: "INVALID_CREDENTIALS" },
          { status: 401 },
        );
      }
      throw error;
    };
    if (currentAuthMode() === "supabase") {
      const supabaseAuth = await getSupabaseAuth();
      if (!supabaseAuth) return ok({ error: "تهيئة Supabase غير مكتملة." }, { status: 500 });
      try {
        const user = await supabaseAuth.login(input);
        return ok({ user });
      } catch (error) {
        return toCredentialsError(error);
      }
    }
    try {
      const user = await localAuth.login(input);
      // في الوضع المحلي نعيد رمز الجلسة أيضًا لدعم البيئات المقيدة الكوكيز
      const cookieToken = await localAuth.startSession(user.id);
      return ok({ user, sessionToken: cookieToken });
    } catch (error) {
      return toCredentialsError(error);
    }
  });
}
