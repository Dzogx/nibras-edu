import { sectionLevelCode } from "@/services/placement";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { getAvailableSegments, getSituations } from "@/data/situations";
import { calendarProgress, thisWeekCells, type LevelCal } from "@/data/annual-calendar-2026";
import { schoolWeek, SCHOOL_WEEKS } from "@/lib/school-pace";
import type { LessonRecord } from "@/lib/data/types";
import { AlertTriangle, ArrowRight, CheckCircle2, Gauge, TrendingDown, TrendingUp } from "lucide-react";

export const metadata = { title: "ميزان التقدم السنوي" };
export const dynamic = "force-dynamic";

/* ============================================================
 * ميزان التقدم السنوي — أين أنت مقابل التوزيع الرسمي؟
 * يربط جدولك الأسبوعي ودروسك الفعلية بالمخطط السنوي الرسمي
 * وينبهك بلطف قبل التأخر لا بعده.
 * ============================================================ */

interface SubjectPace {
  subject: string;
  level: string;
  currentSegment: string;
  currentSituation: string;
  expectedDone: number;
  actualDone: number;
  status: "ahead" | "onTrack" | "behind";
  gap: number;
  nextUp: string;
  nextUpSeg: string;
  officialTitle?: string;
  officialKind?: string;
  segments: {
    name: string;
    situations: string[];
    completedCount: number;
    totalCount: number;
  }[];
}

export default async function PacePage() {
  const user = await getSessionUser().catch(() => null);
  if (!user) redirect("/login");
  const repo = await getRepository();

  const lessons = await repo.listLessons(user.id).catch(() => [] as LessonRecord[]);
  const profile = await repo.getProfile(user.id).catch(() => null);
  const ttSlots =
    ((profile as { settings?: Record<string, unknown> } | null)?.settings?.timetable as {
      slots?: { section: string; subject: string; day: number; startTime: string; endTime: string; room?: string }[];
    } | undefined)?.slots ?? [];
  const DAYS_SHORT = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس"];
  const slotFor = (level: string, subject: string) =>
    ttSlots.find((sl) => sl.subject === subject && sectionLevelCode(sl.section) === (level.includes("الأولى") ? "1AM" : level.includes("الثانية") ? "2AM" : level.includes("الثالثة") ? "3AM" : level.includes("الرابعة") ? "4AM" : ""));
  const week = schoolWeek();

  /* المواد والمستويات التي يدرسها الأستاذ (من دروسه) */
  const levelSubjectPairs = new Map<string, { level: string; subject: string; levelShort: string }>();
  for (const l of lessons) {
    if (!l.meta?.level || !l.meta?.subject) continue;
    const key = `${l.meta.level}|${l.meta.subject}`;
    if (!levelSubjectPairs.has(key)) {
      const levelShort =
        /أولى|1/.test(l.meta.level) ? "1AM" :
        /ثانية|2/.test(l.meta.level) ? "2AM" :
        /ثالثة|3/.test(l.meta.level) ? "3AM" :
        /الرابعة|4/.test(l.meta.level) ? "4AM" : "";
      if (levelShort) {
        levelSubjectPairs.set(key, { level: l.meta.level, subject: l.meta.subject, levelShort });
      }
    }
  }

  const paces: SubjectPace[] = [];

  for (const [, pair] of levelSubjectPairs) {
    const subjectKey =
      /جغراف/.test(pair.subject) ? "sub-geo" :
      /مدني/.test(pair.subject) ? "sub-civ" : "sub-hist";

    const segments = getAvailableSegments(pair.levelShort, subjectKey);
    const segmentData = segments.map((segName) => {
      const situations = getSituations(pair.levelShort, subjectKey, segName);
      const learningSituations = situations.filter((s) => !s.integration).map((s) => s.title);

      /* كم وضعية مكتملة من دروس الأستاذ؟ */
      const completedCount = learningSituations.filter((sitTitle) =>
        lessons.some(
          (l) =>
            l.meta?.level === pair.level &&
            l.meta?.subject === pair.subject &&
            (l.meta?.sequence === sitTitle || l.meta?.title === sitTitle),
        ),
      ).length;

      return {
        name: segName,
        situations: learningSituations,
        completedCount,
        totalCount: learningSituations.length,
      };
    });

    const sj = subjectKey === "sub-geo" ? "geo" : subjectKey === "sub-civ" ? "civ" : "hist";
    const official =
      pair.levelShort === "1AM" || pair.levelShort === "2AM" || pair.levelShort === "3AM" || pair.levelShort === "4AM"
        ? calendarProgress(pair.levelShort as LevelCal, sj)
        : null;
    const expectedDone = official?.expectedDone ?? 0;
    const actualDone = segmentData.reduce((a, s) => a + s.completedCount, 0);
    const gap = actualDone - expectedDone;

    const currentSegment = official?.cell?.segment || segmentData[0]?.name || "";
    const currentSituation = official?.cell?.title || segmentData[0]?.situations[0] || "";
    let nextUp = official?.nextTitle || "";
    let nextUpSeg = official?.nextSegment || "";

    if (!nextUp) {
      for (const seg of segmentData) {
        for (const sit of seg.situations) {
          const done = lessons.some(
            (l) =>
              l.meta?.level === pair.level &&
              l.meta?.subject === pair.subject &&
              (l.meta?.sequence === sit || l.meta?.title === sit),
          );
          if (!done) {
            nextUp = sit;
            nextUpSeg = seg.name;
            break;
          }
        }
        if (nextUp) break;
      }
    }

    paces.push({
      subject: pair.subject,
      level: pair.level,
      currentSegment,
      currentSituation,
      expectedDone,
      actualDone,
      status: gap > 0 ? "ahead" : gap === 0 ? "onTrack" : "behind",
      gap: Math.abs(gap),
      nextUp: nextUp || "أكملت كل الوضعيات!",
      nextUpSeg,
      officialTitle: official?.cell?.title,
      officialKind: official?.cell?.kind,
      segments: segmentData,
    });
  }

  const behind = paces.filter((p) => p.status === "behind");
  const ahead = paces.filter((p) => p.status === "ahead");

  return (
    <div className="mx-auto max-w-4xl space-y-5 px-4 py-6">
      <div className="rounded-2xl border border-brand-200 bg-gradient-to-l from-brand-50 to-sand-50 p-5">
        <h1 className="flex items-center gap-2 text-xl font-black text-ink-900">
          <Gauge className="size-6 text-brand-700" aria-hidden />
          ميزان التقدم السنوي
        </h1>
        <p className="mt-1 text-sm text-ink-600">
          الأسبوع الدراسي {week} من {SCHOOL_WEEKS} · تدرج ورقلة 2026/2027
          {behind.length > 0 && ` — ${behind.length} مادة متأخرة`}
          {ahead.length > 0 && ` — ${ahead.length} مادة متقدمة`}
          {behind.length === 0 && ahead.length === 0 && paces.length > 0 && " — كل شيء على المسار ✓"}
        </p>
        <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-sand-200">
          <div
            className="h-full rounded-full bg-gradient-to-l from-brand-500 to-brand-800 transition-all"
            style={{ width: `${(week / SCHOOL_WEEKS) * 100}%` }}
          />
        </div>
      </div>

      {paces.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-sand-300 bg-white p-5">
          <p className="text-sm font-bold text-ink-700">لا دروس بعد — هذا الأسبوع حسب التدرج</p>
          <p className="mt-1 text-xs text-ink-500">مرجع ورقلة المقاطعة الأولى حتى قبل أول مذكرة.</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {(["1AM", "2AM", "3AM", "4AM"] as LevelCal[]).map((lv) => {
              const cells = thisWeekCells(lv);
              if (!cells) return null;
              return (
                <div key={lv} className="rounded-xl border border-sand-200 bg-sand-50 p-3 text-[11px]">
                  <p className="font-black text-ink-800">{lv}</p>
                  <p>تاريخ: {cells.hist.title}</p>
                  <p>جغرافيا: {cells.geo.title}</p>
                  <p>مدنية: {cells.civ.title}</p>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {paces.map((pace) => (
            <div
              key={`${pace.level}|${pace.subject}`}
              className={`rounded-2xl border p-5 shadow-soft ${
                pace.status === "behind"
                  ? "border-amber-300 bg-amber-50"
                  : pace.status === "ahead"
                    ? "border-emerald-300 bg-emerald-50"
                    : "border-sand-200 bg-white"
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-black text-ink-900">
                    {pace.subject} — {pace.level}
                    {(() => {
                      const sl = slotFor(pace.level, pace.subject);
                      return sl ? (
                        <span className="ms-2 rounded-md border border-sand-300 bg-sand-50 px-1.5 py-0.5 text-[9px] font-bold text-ink-600">
                           {DAYS_SHORT[sl.day]} {sl.startTime} · {sl.section}
                          {sl.room ? ` · ${sl.room}` : ""}
                        </span>
                      ) : null;
                    })()}
                  </p>
                  <p className="mt-0.5 text-[11px] text-ink-500">
                    المفروض حسب التدرج: {pace.expectedDone} · أنجزت: {pace.actualDone}
                    {pace.officialTitle ? ` · هذا الأسبوع: ${pace.officialTitle}` : ""}
                  </p>
                </div>
                <span
                  className={`flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-black ${
                    pace.status === "behind"
                      ? "bg-amber-100 text-amber-800"
                      : pace.status === "ahead"
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-sand-100 text-ink-600"
                  }`}
                >
                  {pace.status === "behind" && <TrendingDown className="size-3.5" aria-hidden />}
                  {pace.status === "ahead" && <TrendingUp className="size-3.5" aria-hidden />}
                  {pace.status === "onTrack" && <CheckCircle2 className="size-3.5" aria-hidden />}
                  {pace.status === "behind" ? `متأخر بـ${pace.gap}` : pace.status === "ahead" ? `متقدم بـ${pace.gap}` : "على المسار"}
                </span>
              </div>

              {/* المقاطع */}
              <div className="mt-3 grid gap-1.5 sm:grid-cols-3">
                {pace.segments.map((seg) => (
                  <div
                    key={seg.name}
                    className={`rounded-xl border px-2.5 py-2 text-[11px] font-bold ${
                      seg.completedCount === seg.totalCount
                        ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                        : seg.completedCount > 0
                          ? "border-amber-200 bg-amber-50 text-amber-800"
                          : "border-sand-200 bg-sand-50 text-ink-500"
                    }`}
                  >
                    <p className="truncate">{seg.name}</p>
                    <p className="text-[10px]">
                      {seg.completedCount === seg.totalCount ? "✓ مكتمل" : `${seg.completedCount}/${seg.totalCount} وضعيات`}
                    </p>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {seg.situations.map((sit) => {
                        const lesson = lessons.find(
                          (l) =>
                            l.meta?.level === pace.level &&
                            l.meta?.subject === pace.subject &&
                            (l.meta?.sequence === sit || l.meta?.title === sit),
                        );
                        return lesson ? (
                          <Link
                            key={sit}
                            href={`/lessons/${lesson.id}`}
                            title={sit}
                            className="inline-flex min-h-6 max-w-full items-center truncate rounded-md border border-emerald-300 bg-emerald-50 px-1.5 text-[9px] font-bold text-emerald-800"
                          >
                            ✓ {sit.slice(0, 18)}
                          </Link>
                        ) : (
                          <Link
                            key={sit}
                            href={`/generate?level=${encodeURIComponent(pace.level)}&subject=${encodeURIComponent(pace.subject)}&unit=${encodeURIComponent(seg.name)}&title=${encodeURIComponent(sit)}`}
                            title={sit}
                            className="inline-flex min-h-6 max-w-full items-center truncate rounded-md border border-sand-300 bg-white px-1.5 text-[9px] font-bold text-ink-600"
                          >
                            ○ {sit.slice(0, 18)}
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              {/* الوضعية القادمة */}
              {pace.nextUp !== "أكملت كل الوضعيات!" && (
                <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-brand-200 bg-brand-50 px-3.5 py-2.5">
                  <p className="text-xs font-bold text-brand-800">
                    {pace.status === "behind" && <AlertTriangle className="me-1 inline size-3.5" aria-hidden />}
                    الوضعية القادمة: <span className="font-black">{pace.nextUp}</span>
                  </p>
                  <Link
                    href={`/generate?level=${encodeURIComponent(pace.level)}&subject=${encodeURIComponent(pace.subject)}&unit=${encodeURIComponent(pace.nextUpSeg)}&title=${encodeURIComponent(pace.nextUp)}`}
                    className="flex items-center gap-1 rounded-lg bg-brand-700 px-3 py-1.5 text-[11px] font-bold text-white transition-opacity hover:opacity-90"
                  >
                    حضّرها الآن
                    <ArrowRight className="size-3" aria-hidden />
                  </Link>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <p className="text-center text-[10px] leading-relaxed text-ink-400">
        الميزان يقارن دروسك بتدرج ورقلة المقاطعة الأولى 2026/2027 (خانة الأسبوع لا معدّل 2.5 أسبوع للوضعية).
      </p>
    </div>
  );
}
