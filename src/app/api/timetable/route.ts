import { handleRoute, ok, fail, isMissingTableError } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { timetableSchema, type Timetable } from "@/schemas/timetable";

/**
 * الجدول الأسبوعي — يُخزَّن في profiles.settings.timetable
 * GET: جلب | PUT: حفظ
 */
export const dynamic = "force-dynamic";

const KEY = "timetable";

export async function GET(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const repo = await getRepository();
    const profile = await repo.getProfile(user.id).catch(() => null);
    const settings = (profile as { settings?: Record<string, unknown> } | null)?.settings ?? {};
    const parsed = timetableSchema.safeParse(settings[KEY]);
    return ok({ timetable: parsed.success ? parsed.data : { slots: [], schoolName: "" } });
  });
}

export async function PUT(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const body = await timetableSchema.parseAsync(await request.json().catch(() => ({})));
    if (body.slots.length > 60) {
      return fail("الحد الأقصى 60 حصة في الأسبوع.", "BAD_REQUEST", 400);
    }
    const repo = await getRepository();
    const profile = await repo.getProfile(user.id).catch(() => null);
    if (!profile) return fail("الملف الشخصي غير موجود.", "NOT_FOUND", 404);
    const settings = { ...((profile as { settings?: Record<string, unknown> }).settings ?? {}) };
    settings[KEY] = body as unknown as Timetable;
    try {
      const patch: Record<string, unknown> = {
        fullName: profile.fullName,
        avatarUrl: profile.avatarUrl,
        country: profile.country,
        language: profile.language,
      };
      for (const [k, v] of Object.entries(settings)) {
        patch[k] = v;
      }
      await repo.updateProfile(user.id, patch as never);
    } catch (error) {
      if (isMissingTableError(error, "settings")) {
        return fail(
          "عمود الإعدادات غير مُنشأ — شغّل سكربت 0007 من صفحة الإعدادات.",
          "SETTINGS_MISSING",
          503,
        );
      }
      throw error;
    }
    return ok({ timetable: body });
  });
}
