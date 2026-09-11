import { handleRoute, ok, parseBody } from "@/lib/api-helpers";
import { resetInputSchema } from "@/schemas/api";
import { currentAuthMode, getSupabaseAuth, localAuth } from "@/lib/auth/session";

/**
 * إعادة تعيين كلمة المرور.
 *
 * الوضع المحلي: رمز الاستعادة (token) كما هو.
 * وضع Supabase (PKCE): رابط البريد يصل بـ ?code= — نستبدله بجلسة
 * (المتحقق مخزّن في كوكي متصفح الأستاذ من لحظة طلب الاستعادة)
 * ثم نحدّث كلمة المرور في نفس الطلب.
 */
export async function POST(request: Request) {
  return handleRoute(async () => {
    const input = await parseBody(request, resetInputSchema);
    if (currentAuthMode() === "supabase") {
      const supabaseAuth = await getSupabaseAuth();
      if (!supabaseAuth) return ok({ error: "تهيئة Supabase غير مكتملة." }, { status: 500 });

      if (input.code) {
        // PKCE: تبادل الرمز بجلسة ثم تحديث كلمة المرور
        await supabaseAuth.exchangeCodeAndSetPassword(input.code, input.password);
      } else {
        // مسار قديم/احتياطي: جلسة قائمة بالفعل
        await supabaseAuth.updatePassword(input.password);
      }
      return ok({ success: true });
    }
    if (!input.token) {
      return ok({ error: "رابط إعادة التعيين غير صالح." }, { status: 400 });
    }
    await localAuth.resetPassword(input.token, input.password);
    return ok({ success: true });
  });
}
