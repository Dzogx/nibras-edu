import { handleRoute, ok, parseBody } from "@/lib/api-helpers";
import { loginInputSchema } from "@/schemas/api";
import { currentAuthMode, getSupabaseAuth, localAuth } from "@/lib/auth/session";
import { clientKeyFromRequest, guardLoginAttempts } from "@/lib/auth/guards";

export async function POST(request: Request) {
  return handleRoute(async () => {
    const input = await parseBody(request, loginInputSchema);

    // حماية من التخمين
    const guard = guardLoginAttempts(clientKeyFromRequest(request, input.email));
    if (!guard.allowed) {
      return ok({ error: guard.message, code: "TOO_MANY_ATTEMPTS" }, { status: 429 });
    }
    if (currentAuthMode() === "supabase") {
      const supabaseAuth = await getSupabaseAuth();
      if (!supabaseAuth) return ok({ error: "تهيئة Supabase غير مكتملة." }, { status: 500 });
      const user = await supabaseAuth.login(input);
      return ok({ user });
    }
    const user = await localAuth.login(input);
    // في الوضع المحلي نعيد رمز الجلسة أيضًا لدعم البيئات المقيدة الكوكيز
    const cookieToken = await localAuth.startSession(user.id);
    return ok({ user, sessionToken: cookieToken });
  });
}
