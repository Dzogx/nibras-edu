import { handleRoute, ok } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { timetableSchema, DAYS } from "@/schemas/timetable";
import { SITUATIONS } from "@/data/situations";
import type { GradebookRecord } from "@/lib/data/types";
import { decideSchoolClock, sessionStates, type SessionState } from "@/lib/school-clock";
import { annualPosition } from "@/services/placement";
import { levelShortFromSection, normalizeSection } from "@/lib/section";

/* ============================================================
 * محرك السياق التربوي — يجمع كل ما يعرفه نبراس عن يوم الأستاذ:
 * الجدول الأسبوعي + المناهج + المذكرات + التصحيحات + الدفتر
 * ============================================================ */

export const dynamic = "force-dynamic";

/** مستوى قصير من الاسم الكامل ("السنة الرابعة متوسط" → "4AM") */
function levelShort(level: string): string {
  if (/أولى|1/.test(level)) return "1AM";
  if (/ثانية|2/.test(level)) return "2AM";
  if (/ثالثة|3/.test(level)) return "3AM";
  if (/رابعة|4/.test(level)) return "4AM";
  return "";
}

/** معرف المادة من اسمها — كل مادة مستقلة */
function subjectId(subject: string): string {
  if (/مدني/.test(subject)) return "sub-civ";
  if (/جغراف/.test(subject)) return "sub-geo";
  return "sub-hist"; /* تاريخ */
}

/** استخراج اسم المقطع من اسم الوحدة */
function extractSegment(unit: string): string {
  return unit.replace(/المقطع\s+\S+:\s*/g, "").replace(/\s*\(.*\)\s*/g, "").trim();
}

export async function GET(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const repo = await getRepository();

    /* ═══ 1) الجدول الأسبوعي ← حصص اليوم ═══ */
    const profile = await repo.getProfile(user.id).catch(() => null);
    const settings = (profile as { settings?: Record<string, unknown> } | null)?.settings ?? {};
    const ttParsed = timetableSchema.safeParse(settings.timetable);
    const timetable = ttParsed.success ? ttParsed.data : { slots: [], schoolName: "" };

    const now = new Date();
    const jsDay = now.getDay(); // 0=الأحد … 6=السبت
    const hour = now.getHours();
    const minute = now.getMinutes();
    /* ═══ ساعة الأستاذ (قرار الأستاذ 2026-10-11 + تتمة 2026-10-12) ═══
       يوم الأستاذ يبدأ ليلًا. ولا تُنتظر 17:00 إن كان يومه قد انتهى فعلًا:
       من أنهى آخر حصة وفتح المنصة يرى غدًا لا حصصًا صارت ماضية.
       القاعدة كلها في src/lib/school-clock.ts (دوال نقية مُختبَرة 16/16). */
    const slotsOfToday = timetable.slots
      .filter((s) => s.day === jsDay)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
    /* عتبة نهاية اليوم: افتراضيًا تلقائية (نهاية آخر حصة، واحتياط 17:00)،
       والأستاذ يضبط ساعتها من جدوله (dayEndHour) إن أراد — قراره 2026-10-12 */
    const clock = decideSchoolClock({ jsDay, hour, minute, todaySlots: slotsOfToday, prepFromHour: (timetable as { dayEndHour?: number }).dayEndHour });
    const todayNum = clock.isWeekend ? null : jsDay;
    const targetDay = clock.targetDay;
    const evening = clock.isPrepMode;
    const todayName = DAYS.find((d) => d.id === targetDay)?.name ?? null;

    const todaySlots = timetable.slots
      .filter((s) => s.day === targetDay)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
    /* حالة كل حصة من اليوم الجاري (مضت/الآن/قادمة) — بلا معنى في وضع التحضير */
    const states: SessionState[] = clock.isPrepMode ? [] : sessionStates(todaySlots, hour, minute);

    /* ═══ 2) كل الدروس والدفاتر (مرة واحدة) ═══ */
    const [allLessons, allGradebooks] = await Promise.all([
      repo.listLessons(user.id),
      repo.listGradebooks(user.id).catch(() => [] as GradebookRecord[]),
    ]);

    /* ═══ 3) لكل حصة: ماذا نعرف؟ ═══ */
    /* لا حصص الآن (عطلة/فراغ) ← القادمة: أقرب يوم دراسي له حصص */
    let slotsForSessions = todaySlots;
    let sessionsLabel = "";
    if (!slotsForSessions.length) {
      const days = [0, 1, 2, 3, 4];
      /* نقطة الانطلاق: اليوم الفعلي إن كان يوم تدريس، وإلا اليوم المعروض */
      const anchor = todayNum ?? targetDay;
      const after = days.filter((d) => d > anchor);
      const wrapped = days.filter((d) => d < anchor);
      const nd = [...after, ...wrapped].find((d) => timetable.slots.some((s) => s.day === d));
      if (nd !== undefined) {
        slotsForSessions = timetable.slots
          .filter((s) => s.day === nd)
          .sort((a, b) => a.startTime.localeCompare(b.startTime));
        sessionsLabel = DAYS.find((d) => d.id === nd)?.name ?? "";
      }
    }

    const sessions = await Promise.all(slotsForSessions.map(async (slot, i) => {
      /* القسم المطابق من الدفاتر */
      const gb = allGradebooks.find(
        (g) => g.className === slot.section || g.className.startsWith(slot.section),
      );
      /* المستوى: من الدفتر إن وُجد، وإلا من رمز القسم («4م1» → 4AM) —
         بدونه كان «أنت هنا في التوزيع السنوي» يسقط دائمًا إلى «أول وضعية»
         والوضعية القادمة لا تُحسب لمن لم ينشئ دفترًا بعد (قياس 2026-10-12). */
      /* المستوى: من الدفتر إن وُجد، وإلا من رمز القسم بعد توحيده («4/4م1»→«4م1»→4AM).
         و«المجهول» لم يعد بابًا مفتوحًا: حادثة 2026-10-14 («الصلح والوساطة»
         لكل المستويات) سببها فلتر كان يقبل كل الدروس عند جهل المستوى. */
      const secNorm = normalizeSection(slot.section);
      const levelCode = levelShortFromSection(secNorm);
      const level = gb?.level || (levelCode ? `السنة ${levelCode[0]} متوسط` : "");
      const levelShortId = levelShort(level) || levelCode;

      /* المذكرات في هذا المستوى والمادة — كل مادة بحصتها المستقلة */
      const relevantLessons = allLessons.filter((l) => {
        const lessonSubject = l.meta?.subject ?? "";
        const lessonLevel = l.meta?.level ?? "";
        /* التاريخ ساعة والجغرافيا ساعة والمدنية ساعة — كل واحدة مستقلة */
        const subjectMatch =
          slot.subject.includes("مدني")
            ? /مدني/.test(lessonSubject)
            : slot.subject.includes("جغراف")
              ? /جغراف/.test(lessonSubject) && !/مدني/.test(lessonSubject)
              : slot.subject.includes("تاريخ")
                ? /تاريخ/.test(lessonSubject) && !/مدني/.test(lessonSubject)
                : true; /* «التاريخ والجغرافيا» في الجداول القديمة */
        const lessonSec = normalizeSection(
          String((l.meta as { placement?: { section?: string } } | null)?.placement?.section ?? ""),
        );
        return (
          subjectMatch &&
          (levelShortId !== ""
            ? levelShort(lessonLevel) === levelShortId
            : lessonSec !== "" && lessonSec === secNorm)
        );
      });

      /* آخر وضعية دُرِّست */
      const taught = relevantLessons
        .filter((l) => l.status === "complete")
        .sort((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""));
      const lastTaught = taught[0];
      const lastSituation = lastTaught?.meta?.sequence ?? lastTaught?.meta?.title ?? "";

      /* المذكرات المعتمدة */
      const approvedMemos = relevantLessons.filter((l) => l.status === "complete");

      /* التصحيحات من الدفتر (ذاكرة القسم) */
      const corrections = (gb?.content?.students ?? [])
        .filter((s) => Object.keys(s.marks ?? {}).length > 0);
      const strugglingCount = corrections.filter((s) => {
        const vals = Object.values(s.marks ?? {});
        const avg = vals.length > 0 ? vals.reduce((a, b) => a + b, 0) / vals.length : 20;
        return avg < 8;
      }).length;

      /* الوضعية التالية من المنهاج */
      const nextSituation = getNextSituation(levelShortId, slot.subject, lastSituation, lastTaught?.meta?.unit ?? "");
      const hasTaughtMemo = approvedMemos.length > 0;

      /* رتبة الحصة في التوزيع السنوي (حتمي من المنهاج الرسمي) — ما كانت
         الشاشة تعرضه دائمًا كنص «أول وضعية» لأن المحرك لم يكن يرجعه أصلًا */
      const subjKey = slot.subject.includes("مدني")
        ? "التربية المدنية"
        : slot.subject.includes("جغراف")
          ? "الجغرافيا"
          : slot.subject.includes("تاريخ")
            ? "التاريخ"
            : slot.subject;
      /* الترتيب: وسم المذكرة نفسها (placement.annualIndex) ← عنوان المذكرة في
         المنهاج الرسمي ← الوضعية التالية المقترحة. وإن لم يتطابق شيء يبقى null
         فتقول الشاشة «غير مربوط بوضعية رسمية» — لا رقمًا مختلَقًا. */
      const taughtPlacement = (lastTaught?.meta as { placement?: Record<string, unknown> } | undefined)?.placement;
      const placementPace =
        taughtPlacement?.annualIndex != null
          ? {
              annualIndex: Number(taughtPlacement.annualIndex),
              annualTotal: taughtPlacement.annualTotal != null ? Number(taughtPlacement.annualTotal) : undefined,
              segmentIndex: taughtPlacement.segmentIndex != null ? Number(taughtPlacement.segmentIndex) : undefined,
              segmentTitle: taughtPlacement.segmentTitle != null ? String(taughtPlacement.segmentTitle) : undefined,
            }
          : null;
      const pace =
        placementPace ??
        (levelShortId
          ? annualPosition(levelShortId, subjKey, lastTaught?.meta?.unit ?? "", hasTaughtMemo ? String(lastTaught?.title ?? "") : "") ??
            (nextSituation ? annualPosition(levelShortId, subjKey, "", nextSituation) : null)
          : null);

      /* الاقتراح الذكي */
      let suggestion: { type: string; title: string; description: string; actionUrl: string };
      if (!lastTaught) {
        suggestion = {
          type: "start",
          title: `ابدأ أول وضعية في ${slot.section}`,
          description: nextSituation
            ? `الوضعية المقترحة: «${nextSituation}»`
            : "أنشئ أول مذكرة لهذا القسم",
          actionUrl: `/generate?level=${encodeURIComponent(level)}&subject=${encodeURIComponent(slot.subject)}${nextSituation ? `&title=${encodeURIComponent(nextSituation)}` : ""}`,
        };
      } else if (strugglingCount >= 3) {
        suggestion = {
          type: "remediate",
          title: `أنشئ مذكرة معالجة لـ${slot.section}`,
          description: `${strugglingCount} تلاميذ لم يتجاوزوا 8/20 — محرك التشخيص جاهز`,
          actionUrl: `/correct/${lastTaught.id}`,
        };
      } else if (approvedMemos.length === 0) {
        suggestion = {
          type: "prepare",
          title: `جهّز مذكرة لـ${slot.section}`,
          description: nextSituation ? `الوضعية التالية: «${nextSituation}»` : "حضّر وضعية جديدة",
          actionUrl: `/generate?level=${encodeURIComponent(level)}&subject=${encodeURIComponent(slot.subject)}${nextSituation ? `&title=${encodeURIComponent(nextSituation)}` : ""}`,
        };
      } else {
        suggestion = {
          type: "ready",
          title: `${slot.section} جاهز ✓`,
          description: lastSituation ? `آخر وضعية: «${lastSituation}»` : "عندك مذكرات معتمدة",
          actionUrl: `/lessons/${lastTaught.id}`,
        };
      }

      const memoResource = approvedMemos.length
        ? await repo
            .listResources(user.id, { lessonId: lastTaught!.id, types: ["lesson_plan"] })
            .catch(() => [])
        : [];
      return {
        state: (states[i] ?? "next") as SessionState,
        pace: pace
          ? {
              annualIndex: pace.annualIndex,
              annualTotal: pace.annualTotal,
              segmentIndex: pace.segmentIndex,
              segmentTitle: pace.segmentTitle,
            }
          : null,
        memoResourceId: memoResource[0]?.id ?? null,
        startTime: slot.startTime,
        endTime: slot.endTime,
        section: slot.section,
        subject: slot.subject,
        level,
        lastSituation,
        nextSituation,
        hasMemo: approvedMemos.length > 0,
        memoLessonId: lastTaught?.id ?? null,
        strugglingCount,
        totalStudents: corrections.length,
        suggestion,
      };
    }));


    /* آخر مذكرة معتمدة لكل قسم (لروابط «صوت القسم» بعد انتهاء الحصة) */
    const lastMemoIdBySection = new Map<string, string>();
    for (const l of allLessons) {
      if (l.status !== "complete") continue;
      const sec = String((l.meta as { placement?: { section?: string } } | null)?.placement?.section ?? "");
      if (!sec) continue;
      const prev = lastMemoIdBySection.get(sec);
      if (!prev) lastMemoIdBySection.set(sec, l.id);
    }

    /* ═══ 3.5) حصاد الأسبوع من أصوات الأقسام ═══ */
    const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);
    const weeklyVoices: { date: string; mood: string; note?: string; section?: string }[] = [];
    let lessonsUpdatedWeek = 0;
    const weekStart = new Date();
    weekStart.setDate(weekStart.getDate() - weekStart.getDay()); /* الأحد */
    for (const l of allLessons) {
      if (new Date(l.updatedAt) >= weekStart) lessonsUpdatedWeek++;
      const vs = ((l.meta as { classVoice?: unknown })?.classVoice ?? []) as { date: string; mood: string; note?: string }[];
      for (const v of vs) {
        if (v?.date >= weekAgo) {
          weeklyVoices.push({ ...v, section: String((l.meta as { placement?: { section?: string } })?.placement?.section ?? "") });
        }
      }
    }
    weeklyVoices.sort((a, b) => (a.date < b.date ? 1 : -1));

    /* ═══ 3.7) حصص اليوم التي انتهت — تُعرض في وضع التحضير فقط ═══
       الشاشة التي انتقلت إلى الغد لا يجوز أن تُنسي الأستاذ أن يسجّل
       «صوت القسم» عن حصص اليوم: ذاكرة الغد تُبنى منها. */
    const finishedSessions = clock.isPrepMode
      ? await Promise.all(
          slotsOfToday
            .filter((slot) => sessionStates([slot], hour, minute)[0] === "done")
            .map(async (slot) => {
              const memoLessonId = lastMemoIdBySection.get(slot.section) ?? null;
              return {
                startTime: slot.startTime,
                endTime: slot.endTime,
                section: slot.section,
                subject: slot.subject,
                memoLessonId,
              };
            }),
        )
      : [];

    /* ═══ 4) اقتراحات عامة (عبر الأقسام) ═══ */
    const suggestions: { type: string; title: string; description: string; actionUrl: string }[] = [];

    /* مذكرات مسودة بانتظار الاعتماد */
    const draftCount = allLessons.filter((l) => l.status === "draft").length;
    if (draftCount > 0) {
      suggestions.push({
        type: "approve",
        title: `${draftCount} مذكرة بانتظار الاعتماد`,
        description: "راجعها واعتمدها لتصبح جاهزة للطباعة والتقديم",
        actionUrl: "/lessons",
      });
    }

    /* أقسام فيها متعثرون */
    const strugglingSections = sessions.filter((s) => s.strugglingCount >= 3);
    if (strugglingSections.length > 0) {
      suggestions.push({
        type: "remediate",
        title: `${strugglingSections.length} قسم يحتاج معالجة`,
        description: strugglingSections.map((s) => s.section).join("، "),
        actionUrl: "/correct",
      });
    }

    /* اقتراح بناء على الفصل */
    const month = new Date().getMonth();
    if (month >= 11 || month <= 0) {
      suggestions.push({
        type: "exam",
        title: "اقترب اختبار الفصل الأول",
        description: "ابدأ بناءه من مذكراتك المعتمدة — المحرك يقرأ ما دُرِّس فعلاً",
        actionUrl: "/exam-builder",
      });
    }

    /* ═══ 5) التذكيرات المستحقة («ذكّرني») ═══ */
    const todayISO = new Date().toISOString().slice(0, 10);
    const dueReminders = allGradebooks
      .flatMap((g) => {
        const reminders = (g.content as { reminders?: { id: string; studentId: string; note: string; dueDate: string; status: string }[] } | null)
          ?.reminders ?? [];
        const students = (g.content as { students?: { id: string; name: string }[] } | null)
          ?.students ?? [];
        return reminders
          .filter((r) => r.status === "open" && r.dueDate <= todayISO)
          .map((r) => ({
            gradebookId: g.id,
            className: g.className,
            reminderId: r.id,
            studentName: students.find((s) => s.id === r.studentId)?.name ?? "تلميذ",
            note: r.note,
            dueDate: r.dueDate,
            overdue: r.dueDate < todayISO,
          }));
      })
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      .slice(0, 15);

    /* ═══ 6) إحصائيات سريعة ═══ */
    return ok({
      sessionsLabel,
      weekly: {
        voices: weeklyVoices.slice(0, 6),
        lessonsUpdatedWeek,
        counts: {
          سرائر: weeklyVoices.filter((v) => v.mood === "سرائر").length,
          تمام: weeklyVoices.filter((v) => v.mood === "تمام").length,
          متعثر: weeklyVoices.filter((v) => v.mood === "متعثر").length,
        },
      },
      today: {
        dayName: todayName ?? "عطلة",
        isWeekend: todayNum === null,
        evening,
        prepMode: clock.isPrepMode,
        prepReason: clock.reason,
        date: new Date().toISOString(),
      },
      finishedSessions,
      sessions,
      dueReminders,
      suggestions: suggestions.slice(0, 5),
      stats: {
        totalLessons: allLessons.length,
        draftCount,
        completeCount: allLessons.filter((l) => l.status === "complete").length,
        totalGradebooks: allGradebooks.length,
      },
    });
  });
}

/** الوضعية التالية من المنهاج الرسمي */
function getNextSituation(
  levelId: string,
  subject: string,
  lastSituation: string,
  lastUnit: string,
): string | null {
  if (!levelId) return null;
  const subjId = subjectId(subject);
  const bySubject = SITUATIONS[levelId]?.[subjId];
  if (!bySubject) return null;

  /* ابحث في كل المقاطع عن الوضعية التالية */
  const allSituations: { segment: string; title: string }[] = [];
  for (const [segName, situations] of Object.entries(bySubject)) {
    for (const sit of situations) {
      allSituations.push({ segment: segName, title: sit.title });
    }
  }

  if (allSituations.length === 0) return null;

  /* إن لم تُدرَّس شيء: أول وضعية في المقطع الأول */
  if (!lastSituation) return allSituations[0]?.title ?? null;

  /* ابحث عن آخر وضعية مدرسة ثم أرجع التالية */
  const idx = allSituations.findIndex((s) => s.title === lastSituation);
  if (idx >= 0 && idx < allSituations.length - 1) {
    const next = allSituations[idx + 1]!;
    if (next.title === "إدماج كلي") {
      /* تخطَّ وضعية الإدماج الكلي إلى المقطع التالي */
      return allSituations[idx + 2]?.title ?? next.title;
    }
    return next.title;
  }

  /* آخر وضعية في المقطع: أول وضعية في المقطع التالي */
  const lastSegment = extractSegment(lastUnit);
  const segIdx = Object.keys(bySubject).findIndex((s) => s.includes(lastSegment) || lastSegment.includes(s));
  if (segIdx >= 0 && segIdx < Object.keys(bySubject).length - 1) {
    const nextSeg = Object.keys(bySubject)[segIdx + 1]!;
    return bySubject[nextSeg]?.[0]?.title ?? null;
  }

  return null;
}
