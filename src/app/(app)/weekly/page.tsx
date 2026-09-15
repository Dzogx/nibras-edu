import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { timetableSchema, DAYS } from "@/schemas/timetable";
import type { GradebookRecord, LessonRecord } from "@/lib/data/types";
import { CalendarDays, CheckCircle2, Clock, AlertCircle } from "lucide-react";

export const metadata = { title: "نشرة الأسبوع" };
export const dynamic = "force-dynamic";

/* ============================================================
 * النشرة الأسبوعية — صباح كل أحد بنظرة واحدة:
 * حصص الأسبوع مرتبة، جاهزية كل حصة من دروسك الفعلية،
 * ووضع الأسبوع المقترح — قبل أن تسأل، نبراس أجاب.
 * ============================================================ */

function levelOfSection(section: string, gradebooks: GradebookRecord[]): string {
  const gb = gradebooks.find((g) => g.className === section || g.className.startsWith(section));
  return gb?.level ?? "";
}

export default async function WeeklyPage() {
  const user = await getSessionUser().catch(() => null);
  if (!user) redirect("/login");
  const repo = await getRepository();

  const profile = (await repo.getProfile(user.id).catch(() => null)) as
    | { settings?: Record<string, unknown> }
    | null;
  const ttParsed = timetableSchema.safeParse(profile?.settings?.timetable ?? {});
  const timetable = ttParsed.success ? ttParsed.data : { slots: [], schoolName: "" };

  const [lessons, gradebooks] = await Promise.all([
    repo.listLessons(user.id).catch(() => [] as LessonRecord[]),
    repo.listGradebooks(user.id).catch(() => [] as GradebookRecord[]),
  ]);

  const todayNum = new Date().getDay();
  const totalSessions = timetable.slots.filter((s) => s.day >= 0 && s.day <= 4).length;

  /* جاهزية حصة: آخر درس بنفس المستوى والمادة */
  const readiness = (level: string, subject: string) => {
    if (!level) return { ready: false, lesson: null as LessonRecord | null };
    const matching = lessons
      .filter((l) => l.meta && l.meta.level === level && l.meta.subject === subject)
      .sort((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""));
    return { ready: matching.length > 0, lesson: matching[0] ?? null };
  };

  const readyCount = timetable.slots.filter((s) => {
    const level = levelOfSection(s.section, gradebooks);
    return readiness(level, s.subject).ready;
  }).length;

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-6">
      <div className="rounded-2xl border border-brand-200 bg-gradient-to-l from-brand-50 to-sand-50 p-5">
        <h1 className="flex items-center gap-2 text-xl font-black text-ink-900">
          <CalendarDays className="size-6 text-brand-700" aria-hidden />
          نشرة الأسبوع
        </h1>
        <p className="mt-1 text-sm text-ink-600">
          {totalSessions > 0
            ? `أسبوعك: ${totalSessions} حصة — جاهزة: ${readyCount} · تحتاج تحضيرًا: ${totalSessions - readyCount}`
            : "أكمل «دخول المؤسسة» (الجدول الأسبوعي) لتظهر نشرة أسبوعك هنا"}
        </p>
      </div>

      {totalSessions === 0 ? (
        <div className="rounded-2xl border border-dashed border-sand-300 bg-white p-8 text-center">
          <p className="text-sm font-bold text-ink-700">لا جدول بعد</p>
          <p className="mt-1 text-xs text-ink-500">سجّل أقسامك وحصصك من صفحة الجدول الأسبوعي — والنشرة تبني نفسها.</p>
          <Link
            href="/timetable"
            className="mt-3 inline-block rounded-xl bg-brand-700 px-4 py-2 text-xs font-bold text-white"
          >
            فتح الجدول الأسبوعي ←
          </Link>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-5">
          {DAYS.filter((d) => d.id >= 0 && d.id <= 4).map((day) => {
            const daySlots = timetable.slots
              .filter((s) => s.day === day.id)
              .sort((a, b) => a.startTime.localeCompare(b.startTime));
            const isToday = day.id === todayNum;
            return (
              <div
                key={day.id}
                className={`rounded-2xl border bg-white p-3 shadow-soft ${isToday ? "border-brand-600 ring-2 ring-brand-600/20" : "border-sand-200"}`}
              >
                <p className={`mb-2 text-center text-sm font-black ${isToday ? "text-brand-800" : "text-ink-800"}`}>
                  {day.name}
                  {isToday && <span className="ms-1 rounded-full bg-brand-700 px-1.5 text-[10px] text-white">اليوم</span>}
                </p>
                {daySlots.length === 0 ? (
                  <p className="py-4 text-center text-[11px] text-ink-400">راحة</p>
                ) : (
                  <div className="space-y-2">
                    {daySlots.map((slot, i) => {
                      const level = levelOfSection(slot.section, gradebooks);
                      const { ready, lesson } = readiness(level, slot.subject);
                      return (
                        <div
                          key={i}
                          className={`rounded-xl border p-2.5 ${ready ? "border-emerald-200 bg-emerald-50/60" : "border-amber-200 bg-amber-50/60"}`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-black text-ink-800">{slot.subject}</span>
                            <span className="text-[10px] font-bold text-ink-500">{slot.section}</span>
                          </div>
                          <p className="mt-0.5 flex items-center gap-1 text-[10px] font-bold text-ink-500">
                            <Clock className="size-3" aria-hidden />
                            {slot.startTime}
                          </p>
                          {ready ? (
                            <p className="mt-1 flex items-start gap-1 text-[10px] leading-snug text-emerald-800">
                              <CheckCircle2 className="mt-0.5 size-3 shrink-0" aria-hidden />
                              <span className="line-clamp-2">{lesson?.title}</span>
                            </p>
                          ) : (
                            <p className="mt-1 flex items-center gap-1 text-[10px] font-bold text-amber-700">
                              <AlertCircle className="size-3" aria-hidden />
                              تحتاج تحضيرًا
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <Link href="/generate" className="rounded-xl bg-brand-700 px-4 py-2.5 text-sm font-bold text-white shadow-soft transition-opacity hover:opacity-90">
          حضّر ما ينقص ←
        </Link>
        <Link href="/generate/segment" className="rounded-xl border border-sand-300 bg-white px-4 py-2.5 text-sm font-bold text-ink-700 transition-colors hover:bg-sand-50">
          سلسلة مقطع كامل
        </Link>
        <Link href="/backup" className="rounded-xl border border-gold-300 bg-gold-100/60 px-4 py-2.5 text-sm font-bold text-gold-700 transition-colors hover:bg-gold-100">
          ⚡ حصة احتياطية الآن
        </Link>
      </div>
    </div>
  );
}
