import { handleRoute, ok, fail } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { createServerClient } from "@/lib/data/supabase/client";
import { getRepository } from "@/lib/data";
import { timetableSchema } from "@/schemas/timetable";
import { linkDraftRows, type DraftRow, type TeacherForLink } from "@/services/institution-draft";
import { computeConflicts, type SharedSlot } from "@/services/institution";

/* ============================================================
 * R4 طور 2 — نشر مسودة المنسّق وربطها حتميًا بجداول الأساتذة الموسومة
 * الربط: اسم الأستاذ حرفيًا (بعد تطبيع بشري) + خانة يوم/قسم/صف الورقة
 * في جدوله المشارك. ما لا يطابق يبقى «غير مرتبط» ويُعدّ في الاستجابة.
 * ============================================================ */
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const repo = await getRepository();
    const me = await repo.getProfile(user.id).catch(() => null);
    const myTT = timetableSchema.safeParse((me as { settings?: Record<string, unknown> } | null)?.settings?.timetable);
    const school = myTT.success ? myTT.data.schoolName : "";
    if (!school) return fail("لا اسم مدرسة في جدولك بعد.", "NO_SCHOOL", 400);

    const sb = await createServerClient();
    if (!sb) return fail("قاعدة البيانات غير مهيأة.", "NO_DB", 503);
    const { data: heads, error: hErr } = await sb
      .from("institution_timetables")
      .select("id")
      .eq("owner_id", user.id)
      .eq("school", school)
      .order("updated_at", { ascending: false })
      .limit(1);
    if (hErr) return fail(hErr.message, "DB", 500);
    const headId = (heads ?? [])[0]?.id as string | undefined;
    if (!headId) return fail("لا مسودة لك بعد — احفظ لصقك أولًا.", "NO_DRAFT", 404);

    const { data: slotRows, error: sErr } = await sb
      .from("institution_slots")
      .select("id, teacher_name, day, start_time, end_time, section, subject, room")
      .eq("timetable_id", headId);
    if (sErr) return fail(sErr.message, "DB", 500);

    /* المعلمون القابلون للربط: أنا + كل من وسم جدوله مشاركًا بنفس المدرسة */
    const shared = await repo.listSharedProfiles(school).catch(() => []);
    const teachers: TeacherForLink[] = [];
    const pushTeacher = (id: string, name: string, ttRaw: unknown) => {
      const p = timetableSchema.safeParse(ttRaw);
      if (!p.success) return;
      teachers.push({
        userId: id,
        fullName: name,
        slots: p.data.slots.map((s) => ({ id: s.id, day: s.day, section: s.section, startTime: s.startTime, endTime: s.endTime })),
      });
    };
    pushTeacher(user.id, (me as { fullName?: string } | null)?.fullName ?? "", (me as { settings?: Record<string, unknown> } | null)?.settings?.timetable);
    for (const r of shared) if (r.id !== user.id) pushTeacher(r.id, r.fullName ?? "", r.settings.timetable);

    const rows: DraftRow[] = (slotRows ?? []).map((s: Record<string, unknown>) => ({
      teacher: String(s.teacher_name),
      day: Number(s.day),
      startTime: String(s.start_time),
      endTime: String(s.end_time),
      section: String(s.section),
      subject: String(s.subject),
      room: s.room ? String(s.room) : undefined,
    }));
    const linked = linkDraftRows(rows, teachers);

    for (let i = 0; i < linked.length; i++) {
      const l = linked[i]!;
      const row = slotRows![i] as { id: string };
      const { error } = await sb
        .from("institution_slots")
        .update({ linked_user_id: l.linkedUserId, linked_slot_id: l.linkedSlotId })
        .eq("id", row.id);
      if (error) return fail(error.message, "DB", 500);
    }
    const { error: pubErr } = await sb
      .from("institution_timetables")
      .update({ status: "published", published_at: new Date().toISOString(), updated_at: new Date().toISOString() })
      .eq("id", headId);
    if (pubErr) return fail(pubErr.message, "DB", 500);

    const counts = {
      linked: linked.filter((l) => l.reason === "linked").length,
      teacherKnownSlotMissing: linked.filter((l) => l.reason === "no-slot").length,
      noTeacher: linked.filter((l) => l.reason === "no-teacher").length,
    };
    const conflicts = computeConflicts(rows as SharedSlot[]);
    return ok({ published: true, school, total: rows.length, ...counts, conflicts });
  });
}
