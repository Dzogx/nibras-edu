import { handleRoute, ok, parseBody } from "@/lib/api-helpers";
import { resetInputSchema } from "@/schemas/api";
import { currentAuthMode, getSupabaseAuth, localAuth } from "@/lib/auth/session";

export async function POST(request: Request) {
  return handleRoute(async () => {
    const input = await parseBody(request, resetInputSchema);
    if (currentAuthMode() === "supabase") {
      const supabaseAuth = await getSupabaseAuth();
      if (!supabaseAuth) return ok({ error: "تهيئة Supabase غير مكتملة." }, { status: 500 });
      await supabaseAuth.updatePassword(input.password);
      return ok({ success: true });
    }
    await localAuth.resetPassword(input.token, input.password);
    return ok({ success: true });
  });
}
