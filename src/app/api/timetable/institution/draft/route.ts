import { handleRoute, ok, fail } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { createServerClient } from "@/lib/data/supabase/client";
import { getRepository } from "@/lib/data";
import { timetableSchema } from "@/schemas/timetable";
import { parseMultiTeacherPaste } from "@/services/institution-draft";
import { computeConflicts, type SharedSlot } from "@/services/institution";

/* ============================================================
 * R4 طور 2 — مسودة المنسّق (جداول المؤسسة متعددة الأساتذة)
 * GET: آخر مسودة لي + ربطها الحالي | PUT: استبدالها بلصق جديد
 * الجدولان من الهجرة 0012؛ إن لم تُطبَّق بعد يُعاد خطأ صريح 503 لا صمت.
 * ============================================================ */
export const dynamic = "force-dynamic";

interface SlotRow {
  id: string;
  teacher_name: string;
  day: number;
  start_time: string;
  end_time: string;
  section: string;
  subject: string;
  room: string | null;
  linked_user_id: string | null;
  linked_slot_id: string | null;
}

async function loadDraft(userId: string, school: string) {
  const sb = await createServerClient();
  if (!sb) return { error: "NO_DB" as const };
  const { data, error } = await sb
    .from("institution_timetables")
    .select("id, status, raw_text, published_at")
    .eq("owner_id", userId)
    .eq("school", school)
    .order("updated_at", { ascending: false })
    .limit(1);
  if (error) {
    /* الهجرة 0012 غير مطبقة بعد ← رسالة واضحة للمنسق لا نص قاعدة خام */
    if (/PGRST205|schema cache/i.test(error.message)) return { error: "MIGRATION_MISSING" as const };
    return { error: error.message };
  }
  const head = (data ?? [])[0] as { id: string; status: string; raw_text: string; published_at: string | null } | undefined;
  if (!head) return { head: null as never, slots: [] as SlotRow[] };
  const { data: slots } = await sb
    .from("institution_slots")
    .select("id, teacher_name, day, start_time, end_time, section, subject, room, linked_user_id, linked_slot_id")
    .eq("timetable_id", head.id)
    .order("day")
    .order("start_time");
  return { head, slots: (slots ?? []) as SlotRow[] };
}

export async function GET(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const repo = await getRepository();
    const me = await repo.getProfile(user.id).catch(() => null);
    const tt = timetableSchema.safeParse((me as { settings?: Record<string, unknown> } | null)?.settings?.timetable);
    const school = tt.success ? tt.data.schoolName : "";
    if (!school) return fail("لا اسم مدرسة في جدولك بعد.", "NO_SCHOOL", 400);
    const loaded = await loadDraft(user.id, school);
    if (loaded.error === "NO_DB") return fail("قاعدة البيانات غير مهيأة لهذه الميزة.", "NO_DB", 503);
    if (loaded.error === "MIGRATION_MISSING")
      return fail("جدولا المؤسسة غير موجودين بعد — طبّق الهجرة 0012 من دليل التشغيل R4-PHASE2-RUNBOOK.", "MIGRATION_MISSING", 503);
    if (loaded.error) return fail(loaded.error, "DB", 500);
    if (!loaded.head) return ok({ draft: null });
    const slots = loaded.slots.map((s) => ({
      teacher: s.teacher_name,
      day: s.day,
      startTime: s.start_time,
      endTime: s.end_time,
      section: s.section,
      subject: s.subject,
      room: s.room ?? undefined,
      linkedUserId: s.linked_user_id,
      linkedSlotId: s.linked_slot_id,
    }));
    return ok({
      draft: {
        id: loaded.head.id,
        status: loaded.head.status,
        rawText: loaded.head.raw_text,
        publishedAt: loaded.head.published_at,
        slots,
        conflicts: computeConflicts(slots as SharedSlot[]),
        unlinked: slots.filter((s) => !s.linkedUserId).length,
      },
    });
  });
}

export async function PUT(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const repo = await getRepository();
    const me = await repo.getProfile(user.id).catch(() => null);
    const tt = timetableSchema.safeParse((me as { settings?: Record<string, unknown> } | null)?.settings?.timetable);
    const school = tt.success ? tt.data.schoolName : "";
    if (!school) return fail("لا اسم مدرسة في جدولك بعد.", "NO_SCHOOL", 400);
    const body = (await request.json().catch(() => ({}))) as { rawText?: string };
    const rawText = String(body.rawText ?? "");
    if (rawText.trim().length < 8) return fail("الصق أسطر الجدول أولًا.", "EMPTY", 400);
    const parsed = parseMultiTeacherPaste(rawText, tt.success ? (tt.data.breaks ?? undefined) : undefined);
    if (parsed.rows.length === 0) return fail("لا سطر صالحًا: الصيغة «الأستاذ اليوم الفترة القسم [القاعة] المادة».", "NO_ROWS", 400);
    if (parsed.rows.length > 400) return fail("الحد 400 سطر في المسودة.", "TOO_MANY", 400);

    const sb = await createServerClient();
    if (!sb) return fail("قاعدة البيانات غير مهيأة.", "NO_DB", 503);
    const loaded = await loadDraft(user.id, school);
    if (loaded.error === "NO_DB" || loaded.error === "MIGRATION_MISSING")
      return fail("جدولا المؤسسة غير موجودين بعد — طبّق الهجرة 0012 من دليل التشغيل R4-PHASE2-RUNBOOK.", "MIGRATION_MISSING", 503);
    if (loaded.error) return fail(loaded.error, "DB", 500);

    let headId = loaded.head?.id as string | undefined;
    if (!headId) {
      const { data, error } = await sb
        .from("institution_timetables")
        .insert({ school, owner_id: user.id, status: "draft", raw_text: rawText })
        .select("id")
        .single();
      if (error) return fail(error.message, "DB", 500);
      headId = (data as { id: string }).id;
    } else {
      const { error } = await sb
        .from("institution_timetables")
        .update({ raw_text: rawText, status: "draft", published_at: null, updated_at: new Date().toISOString() })
        .eq("id", headId);
      if (error) return fail(error.message, "DB", 500);
      await sb.from("institution_slots").delete().eq("timetable_id", headId);
    }
    const { error: insErr } = await sb.from("institution_slots").insert(
      parsed.rows.map((r) => ({
        timetable_id: headId,
        teacher_name: r.teacher,
        day: r.day,
        start_time: r.startTime,
        end_time: r.endTime,
        section: r.section,
        subject: r.subject,
        room: r.room ?? null,
      })),
    );
    if (insErr) return fail(insErr.message, "DB", 500);
    return ok({ rows: parsed.rows.length, skipped: parsed.skipped, normalized: parsed.normalized });
  });
}
