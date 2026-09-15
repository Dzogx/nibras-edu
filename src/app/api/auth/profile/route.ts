import { handleRoute, ok, parseBody } from "@/lib/api-helpers";
import { updateProfileSchema } from "@/schemas/api";
import { currentAuthMode, getSupabaseAuth, requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";

/**
 * تحديث البيانات الشخصية والمهنية:
 * - الاسم الكامل → جدول الملف (كما كان)
 * - الاسم واللقب والجنس والولاية والمؤسسة والهاتف → user_metadata في Supabase
 *   (بلا هجرة قاعدة — تعمل فورًا على الخطة المجانية)
 */
export async function PATCH(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const patch = await parseBody(request, updateProfileSchema);
    const repo = await getRepository();

    const fullName =
      patch.fullName ??
      (patch.firstName || patch.lastName
        ? [patch.firstName ?? user.firstName, patch.lastName ?? user.lastName]
            .filter(Boolean)
            .join(" ")
            .trim()
        : undefined);

    const standard = {
      ...(patch.country !== undefined ? { country: patch.country } : {}),
      ...(patch.language !== undefined ? { language: patch.language } : {}),
      ...(patch.avatarUrl !== undefined ? { avatarUrl: patch.avatarUrl } : {}),
      ...(fullName ? { fullName } : {}),
    };
    /* دخول المؤسسة يرسل levels/subjects فقط — لا تحديثًا فارغًا يرفضه Supabase */
    const profile = Object.keys(standard).length > 0
      ? await repo.updateProfile(user.id, standard as never)
      : await repo.getProfile(user.id).catch(() => null);

    /* الحقول الموسعة → metadata (Supabase فقط؛ الوضع المحلي يخزنها في متجره) */
    if (currentAuthMode() === "supabase") {
      const extended = {
        ...(fullName ? { fullName } : {}),
        ...(patch.firstName !== undefined ? { firstName: patch.firstName } : {}),
        ...(patch.lastName !== undefined ? { lastName: patch.lastName } : {}),
        ...(patch.gender !== undefined ? { gender: patch.gender } : {}),
        ...(patch.wilaya !== undefined ? { wilaya: patch.wilaya } : {}),
        ...(patch.school !== undefined ? { school: patch.school } : {}),
        ...(patch.phone !== undefined ? { phone: patch.phone } : {}),
        ...(patch.levels !== undefined ? { levels: patch.levels } : {}),
        ...(patch.subjects !== undefined ? { subjects: patch.subjects } : {}),
      };
      if (Object.keys(extended).length > 0) {
        const supabaseAuth = await getSupabaseAuth();
        if (supabaseAuth && "updateMetadata" in supabaseAuth) {
          await supabaseAuth.updateMetadata(extended);
        }
      }
    }

    return ok({
      profile,
      user: {
        ...user,
        ...(fullName ? { fullName } : {}),
        ...(patch.firstName !== undefined ? { firstName: patch.firstName } : {}),
        ...(patch.lastName !== undefined ? { lastName: patch.lastName } : {}),
        ...(patch.gender !== undefined ? { gender: patch.gender } : {}),
        ...(patch.wilaya !== undefined ? { wilaya: patch.wilaya } : {}),
        ...(patch.school !== undefined ? { school: patch.school } : {}),
        ...(patch.phone !== undefined ? { phone: patch.phone } : {}),
        ...(patch.levels !== undefined ? { levels: patch.levels } : {}),
        ...(patch.subjects !== undefined ? { subjects: patch.subjects } : {}),
      },
    });
  });
}
