import { handleRoute, ok, parseBody } from "@/lib/api-helpers";
import { registerInputSchema } from "@/schemas/api";
import { currentAuthMode, getSupabaseAuth } from "@/lib/auth/session";
import { localAuth } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { clientKeyFromRequest, guardRegistrations } from "@/lib/auth/guards";
import { seedSampleLesson } from "@/lib/sample-lesson";

export async function POST(request: Request) {
  return handleRoute(async () => {
    const input = await parseBody(request, registerInputSchema);

    // حماية من إنشاء الحسابات الآلي
    const guard = guardRegistrations(clientKeyFromRequest(request));
    if (!guard.allowed) {
      return ok({ error: guard.message, code: "TOO_MANY_REGISTRATIONS" }, { status: 429 });
    }
    if (currentAuthMode() === "supabase") {
      const supabaseAuth = await getSupabaseAuth();
      if (!supabaseAuth) return ok({ error: "تهيئة Supabase غير مكتملة." }, { status: 500 });
      const user = await supabaseAuth.register(input);
      // درس نموذجي جاهز للجولة — لا يُفشل التسجيل أبدًا
      await seedSampleLesson(user.id).catch(() => undefined);
      return ok({ user });
    }
    const user = await localAuth.register(input);
    await seedSampleLesson(user.id).catch(() => undefined);
    const repo = await getRepository();
    const profile = await repo.getProfile(user.id);
    return ok({ user: { ...user, fullName: profile?.fullName ?? user.fullName } });
  });
}
