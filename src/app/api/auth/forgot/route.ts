import { handleRoute, ok, parseBody } from "@/lib/api-helpers";
import { forgotInputSchema } from "@/schemas/api";
import { currentAuthMode, getSupabaseAuth, getOrigin, localAuth } from "@/lib/auth/session";
import { clientKeyFromRequest, guardPasswordResets } from "@/lib/auth/guards";

/**
 * طلب استعادة كلمة المرور.
 * الوضع المحلي: لا يوجد بريد مُهيأ — يُعاد رابط التطوير في الاستجابة (ويُسجل في الخادم).
 * وضع Supabase: يُرسل بريد حقيقي عبر Supabase Auth.
 */
export async function POST(request: Request) {
  return handleRoute(async () => {
    const input = await parseBody(request, forgotInputSchema);

    // حماية من إغراق البريد بالطلبات
    const guard = await guardPasswordResets(clientKeyFromRequest(request, input.email));
    if (!guard.allowed) {
      return ok({ error: guard.message, code: "TOO_MANY_RESETS" }, { status: 429 });
    }
    if (currentAuthMode() === "supabase") {
      const supabaseAuth = await getSupabaseAuth();
      if (!supabaseAuth) return ok({ error: "تهيئة Supabase غير مكتملة." }, { status: 500 });
      const origin = await getOrigin();
      await supabaseAuth.requestPasswordReset(input.email, `${origin}/reset-password`);
      return ok({
        sent: true,
        mode: "supabase",
        message: "إذا كان البريد مسجلًا فستصلك رسالة إعادة التعيين خلال دقائق.",
      });
    }
    const token = await localAuth.requestPasswordReset(input.email);
    return ok({
      sent: true,
      mode: "local",
      message:
        "الوضع المحلي بدون بريد مُهيأ: استعمل رابط إعادة التعيين الظاهر هنا (في الإنتاج يُرسل بالبريد عبر Supabase).",
      resetToken: token,
    });
  });
}
