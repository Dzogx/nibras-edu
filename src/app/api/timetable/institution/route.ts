import { handleRoute, ok, fail } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { timetableSchema } from "@/schemas/timetable";
import { computeConflicts, type SharedSlot } from "@/services/institution";

/* ============================================================
 * R4 طور 1: جدول المؤسسة المجمّع من الجداول المشاركة طوعًا
 * + كشف تعارضات القاعات والأقسام (حتمي بلا ذكاء)
 * ============================================================ */
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const repo = await getRepository();
    const me = await repo.getProfile(user.id).catch(() => null);
    const mySettings = (me as { settings?: Record<string, unknown> } | null)?.settings ?? {};
    const myTT = timetableSchema.safeParse(mySettings.timetable);
    const school = myTT.success ? myTT.data.schoolName : "";
    if (!school) return fail("لا اسم مدرسة في جدولك بعد — أدخل جدولك أولًا.", "NO_SCHOOL", 400);

    const shared = await repo.listSharedProfiles(school).catch(() => []);
    const slots: SharedSlot[] = [];
    const teachers: { name: string; slots: number }[] = [];
    const push = (name: string, tt: unknown) => {
      const p = timetableSchema.safeParse(tt);
      if (!p.success) return;
      let n = 0;
      for (const s of p.data.slots) {
        slots.push({
          teacher: name,
          day: s.day,
          startTime: s.startTime,
          endTime: s.endTime,
          section: s.section,
          subject: s.subject,
          room: s.room,
        });
        n++;
      }
      teachers.push({ name, slots: n });
    };
    push((me as { fullName?: string } | null)?.fullName ?? "أنت", mySettings.timetable);
    for (const r of shared) {
      if (r.id !== user.id) push(r.fullName ?? "أستاذ(ة)", r.settings.timetable);
    }
    return ok({ school, teachers, slots, conflicts: computeConflicts(slots) });
  });
}
