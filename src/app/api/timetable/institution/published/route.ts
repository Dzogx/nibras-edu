import { handleRoute, ok, fail } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { createServerClient } from "@/lib/data/supabase/client";
import { getRepository } from "@/lib/data";
import { timetableSchema } from "@/schemas/timetable";
import { computeConflicts, type SharedSlot } from "@/services/institution";

/* ============================================================
 * R4 طور 2 — الجدول الرسمي المنشور لمؤسستك (قراءة لكل من يحمل
 * اسم المدرسة نفسه، بسياسة RLS نفسها). المنسّق ينشر؛ زملاؤه يرون
 * جدول المؤسسة موحّدًا بلا قدرة تعديل.
 * ============================================================ */
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const repo = await getRepository();
    const me = await repo.getProfile(user.id).catch(() => null);
    const tt = timetableSchema.safeParse((me as { settings?: Record<string, unknown> } | null)?.settings?.timetable);
    const school = tt.success ? tt.data.schoolName : "";
    if (!school) return ok({ published: null });

    const sb = await createServerClient();
    if (!sb) return fail("قاعدة البيانات غير مهيأة.", "NO_DB", 503);
    const { data, error } = await sb
      .from("institution_timetables")
      .select("id, published_at")
      .eq("school", school)
      .eq("status", "published")
      .order("published_at", { ascending: false })
      .limit(1);
    if (error) {
      if (/PGRST205|schema cache/i.test(error.message)) return ok({ published: null });
      return fail(error.message, "DB", 500);
    }
    const head = (data ?? [])[0] as { id: string; published_at: string | null } | undefined;
    if (!head) return ok({ published: null });
    const { data: slots, error: sErr } = await sb
      .from("institution_slots")
      .select("teacher_name, day, start_time, end_time, section, subject, room, linked_user_id")
      .eq("timetable_id", head.id)
      .order("day")
      .order("start_time");
    if (sErr) return fail(sErr.message, "DB", 500);
    const rows = (slots ?? []).map((s: Record<string, unknown>) => ({
      teacher: String(s.teacher_name),
      day: Number(s.day),
      startTime: String(s.start_time),
      endTime: String(s.end_time),
      section: String(s.section),
      subject: String(s.subject),
      room: s.room ? String(s.room) : undefined,
      linked: Boolean(s.linked_user_id),
    }));
    return ok({
      published: {
        school,
        publishedAt: head.published_at,
        slots: rows,
        teachers: [...new Set(rows.map((r: { teacher: string }) => r.teacher))],
        conflicts: computeConflicts(rows as SharedSlot[]),
      },
    });
  });
}
