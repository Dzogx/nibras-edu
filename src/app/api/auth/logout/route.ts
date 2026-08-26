import { handleRoute, ok } from "@/lib/api-helpers";
import { currentAuthMode, getSupabaseAuth, localAuth } from "@/lib/auth/session";

export async function POST() {
  return handleRoute(async () => {
    if (currentAuthMode() === "supabase") {
      const supabaseAuth = await getSupabaseAuth();
      if (supabaseAuth) await supabaseAuth.logout();
    } else {
      await localAuth.logout();
    }
    return ok({ success: true });
  });
}
