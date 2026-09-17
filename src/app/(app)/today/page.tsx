"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useAuthStore } from "@/stores/auth";
import {
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  Flame,
  Layers,
  Library,
  PlayCircle,
  Sparkles,
  Star,
  TrendingUp,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { dualDateLine } from "@/lib/dates";
import { teacherTitle } from "@/lib/gender";
import { getGreetingTitlePref } from "@/lib/identity";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardContent } from "@/components/ui/card";
import { AlertTriangle, ArrowLeft, BellRing, CalendarClock, Check, CheckCircle2, Lightbulb, Share2, Users } from "lucide-react";
import type { DashboardStats } from "@/lib/data/types";

/* ============================================================
 * يوم الأستاذ — لوحة التشغيل اليومية
 * ماذا أدرّس اليوم؟ ماذا أولّد؟ ماذا اعتمدت؟ ماذا أنتظر تصحيحه؟
 * ============================================================ */

interface StatsResponse {
  stats: DashboardStats;
  suggestions?: { id: string; title: string; reason: string; action?: string }[];
}

interface TodayContextResponse {
  today: { dayName: string; isWeekend: boolean; date: string };
  sessions: {
    startTime: string;
    endTime: string;
    section: string;
    subject: string;
    level: string;
    lastSituation: string;
    nextSituation: string | null;
    hasMemo: boolean;
    memoLessonId: string | null;
    strugglingCount: number;
    totalStudents: number;
    suggestion: { type: string; title: string; description: string; actionUrl: string };
  }[];
  suggestions: { type: string; title: string; description: string; actionUrl: string }[];
  dueReminders: {
    gradebookId: string;
    className: string;
    reminderId: string;
    studentName: string;
    note: string;
    dueDate: string;
    overdue: boolean;
  }[];
  stats: { totalLessons: number; draftCount: number; completeCount: number; totalGradebooks: number };
}

interface LessonsResponse {
  lessons: {
    id: string;
    title: string;
    updatedAt: string;
    meta?: { subject?: string; level?: string };
  }[];
}

interface LibraryResponse {
  resources: {
    id: string;
    type: string;
    title: string;
    updatedAt: string;
    isFavorite: boolean;
    lessonTitle: string | null;
    content: unknown;
  }[];
}

const typeIcons: Record<string, string> = {
  lesson_plan: "📝",
  active_card: "🤝",
  mind_map: "🧠",
  activities: "💡",
  assessment: "📋",
  rubric: "📊",
};

export default function TodayPage() {
  const { user } = useAuthStore();
  const { data: statsData } = useQuery({
    queryKey: ["stats"],
    queryFn: () => api<StatsResponse>("/api/stats"),
  });

  const { data: context, refetch: refetchContext } = useQuery({
    queryKey: ["today-context"],
    queryFn: () => api<TodayContextResponse>("/api/today/context"),
    refetchInterval: 60_000,
  });

  /* إتمام تذكير من بطاقة «ذكّرني» ثم تحديث السياق فورًا */
  async function completeReminder(gradebookId: string, reminderId: string) {
    try {
      await api(`/api/gradebooks/${gradebookId}/reminders`, {
        method: "POST",
        body: JSON.stringify({ action: "toggle", reminderId }),
      });
      await refetchContext();
    } catch {
      /* فشل صامت — التحديث الدوري (كل دقيقة) يعيد المزامنة */
    }
  }
  const { data: lessonsData } = useQuery({
    queryKey: ["lessons"],
    queryFn: () => api<LessonsResponse>("/api/lessons"),
  });
  const { data: libData } = useQuery({
    queryKey: ["library"],
    queryFn: () => api<LibraryResponse>("/api/resources/lesson_plan?limit=50"),
  });

  const stats = statsData?.stats;
  const usage = stats?.aiUsage;

  const recentLessons = React.useMemo(
    () =>
      (lessonsData?.lessons ?? [])
        .slice()
        .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))
        .slice(0, 6),
    [lessonsData],
  );

  const drafts = React.useMemo(
    () =>
      (libData?.resources ?? []).filter(
        (r) => (r.content as { approval?: { status?: string } })?.approval?.status !== "approved",
      ),
    [libData],
  );
  const approved = React.useMemo(
    () =>
      (libData?.resources ?? []).filter(
        (r) => (r.content as { approval?: { status?: string } })?.approval?.status === "approved",
      ),
    [libData],
  );

  const today = new Date();
  const dayName = today.toLocaleDateString("ar-DZ", { weekday: "long" });
  const dateStr = today.toLocaleDateString("ar-DZ", { day: "numeric", month: "long", year: "numeric" });

  /* جولة الترحيب الأولى — مرة واحدة لكل متصفح */
  const [showWelcome, setShowWelcome] = React.useState(false);
  React.useEffect(() => {
    try {
      if (!localStorage.getItem("nibras_welcome_done")) setShowWelcome(true);
    } catch {
      /* بيئة مقيدة */
    }
  }, []);
  function closeWelcome() {
    try {
      localStorage.setItem("nibras_welcome_done", "1");
    } catch {
      /* تجاهل */
    }
    setShowWelcome(false);
  }

  /* تذكير النسخة الاحتياطية — شهريًا */
  const [lastBackup, setLastBackup] = React.useState<string | null | "pending">("pending");
  React.useEffect(() => {
    try {
      setLastBackup(localStorage.getItem("nibras_last_backup"));
    } catch {
      setLastBackup(null);
    }
  }, []);
  const daysSinceBackup =
    lastBackup && lastBackup !== "pending"
      ? Math.floor((Date.now() - new Date(lastBackup).getTime()) / 86_400_000)
      : null;
  const needsBackup = daysSinceBackup === null || daysSinceBackup >= 30;

  return (
    <div className="page-enter space-y-6">
      {/* ═══ الترويسة — تحية شخصية بعمق ═══ */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-bl from-brand-800 via-brand-700 to-brand-500 p-6 text-white shadow-[0_8px_32px_rgba(26,92,79,.35)] md:p-8">
        <div className="pointer-events-none absolute -top-10 -start-10 size-48 rounded-full bg-gold-500/20 blur-3xl" aria-hidden />
        <div className="pointer-events-none absolute -bottom-8 -end-8 size-32 rounded-full bg-white/10 blur-2xl" aria-hidden />
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold tracking-wide text-gold-200">
              {dualDateLine()}
            </p>
            <h1 className="mt-2 text-2xl title-illumined leading-tight md:text-3xl">
              السلام عليكم، {teacherTitle(user?.fullName, user?.gender ?? getGreetingTitlePref())} 🌿
            </h1>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-brand-50/90">
              {context?.today?.isWeekend
                ? "يوم راحة — وقت مثالي للتحضير المسبق أو أخذ نسخة احتياطية"
                : context?.sessions && context.sessions.length > 0
                  ? `${context.sessions.length} حصص اليوم — ${context.sessions.filter(s => s.hasMemo).length} منها جاهزة بمذكرة`
                  : "لا حصص مجدولة اليوم — وقت مناسب للتحضير"}
            </p>
          </div>
          <div className="flex flex-col items-end gap-2">
            {stats && (
              <div className="flex gap-2">
                <div className="rounded-xl bg-white/10 px-3 py-2 text-center backdrop-blur-sm">
                  <p className="font-['Cairo'] text-xl font-black">{stats.lessons}</p>
                  <p className="text-[10px] font-bold text-brand-100/70">درسًا</p>
                </div>
                <div className="rounded-xl bg-white/10 px-3 py-2 text-center backdrop-blur-sm">
                  <p className="font-['Cairo'] text-xl font-black">{stats.recentLessons.length}</p>
                  <p className="text-[10px] font-bold text-brand-100/70">مكتملًا</p>
                </div>
                <div className="rounded-xl bg-white/10 px-3 py-2 text-center backdrop-blur-sm">
                  <p className="font-['Cairo'] text-xl font-black">{stats.byType["lesson_plan"] ?? 0}</p>
                  <p className="text-[10px] font-bold text-brand-100/70">أقسامًا</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* جولة الترحيب الأولى */}
      {showWelcome ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 print:hidden">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-soft">
            <h2 className="text-xl font-black text-ink-900">
              أهلًا بك في نبراس 🌟
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-ink-600">
              مساعدك في تحضير مذكرات وتقويمات الاجتماعيات — إليك رحلتك في 3 خطوات:
            </p>
            <ol className="mt-4 space-y-3">
              {[
                {
                  icon: "📂",
                  title: "1. تجوّل في الدرس النموذجي",
                  body: "وجدت درسًا جاهزًا كاملًا (مذكرة + خريطة + تقويم) في «دروسي» — افتحه وتصفح محرره وطباعته.",
                  href: "/lessons",
                  cta: "دروسي",
                },
                {
                  icon: "✨",
                  title: "2. أنشئ أول مورد لك",
                  body: "اختر الوضعية من المنهاج الرسمي وولّد مذكرتك أو تقويمك في دقيقة.",
                  href: "/generate",
                  cta: "إنشاء مورد",
                },
                {
                  icon: "🔐",
                  title: "3. خذ نسختك الاحتياطية",
                  body: "من الإعدادات — ملف واحد بكل بياناتك، وذكرّك نبراس شهريًا.",
                  href: "/settings",
                  cta: "الإعدادات",
                },
              ].map((step) => (
                <li key={step.title} className="flex items-start gap-3 rounded-xl border border-sand-200 bg-sand-50 p-3">
                  <span className="text-xl">{step.icon}</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-black text-ink-900">{step.title}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-ink-600">{step.body}</p>
                  </div>
                  <a href={step.href} onClick={closeWelcome} className="shrink-0">
                    <Button size="sm" variant="outline">
                      {step.cta}
                    </Button>
                  </a>
                </li>
              ))}
            </ol>
            <Button className="mt-5 w-full" onClick={closeWelcome}>
              فهمت — لننطلق
            </Button>
          </div>
        </div>
      ) : null}
      {/* ═══ تذكيرات مستحقة — «ذكّرني» ═══ */}
      {context?.dueReminders && context.dueReminders.length > 0 ? (
        <Card className="border-amber-300">
          <CardContent className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-lg font-black text-ink-900">
                <BellRing className="size-6 text-amber-600" aria-hidden />
                تذكيرات مستحقة
              </h2>
              <Badge tone="amber">{context.dueReminders.length}</Badge>
            </div>
            <div className="space-y-1.5">
              {context.dueReminders.map((r) => (
                <div
                  key={r.reminderId}
                  className={`flex flex-wrap items-center gap-2 rounded-xl border px-3 py-2 text-sm ${
                    r.overdue ? "border-red-200 bg-red-50" : "border-amber-200 bg-amber-50"
                  }`}
                >
                  <span className="min-w-0 flex-1">
                    <b className="text-ink-900">{r.studentName}</b>
                    <span className="text-ink-500"> · {r.className} — {r.note}</span>
                    {r.overdue && <span className="ms-1 text-[11px] font-bold text-red-600">(متأخر)</span>}
                  </span>
                  <button
                    type="button"
                    onClick={() => void completeReminder(r.gradebookId, r.reminderId)}
                    className="flex items-center gap-1 rounded-lg bg-brand-700 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-brand-800"
                  >
                    <Check className="size-3.5" aria-hidden />
                    تم
                  </button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* ═══ حصص اليوم — محرك السياق الذكي ═══ */}
      {context?.sessions && context.sessions.length > 0 ? (
        <Card className="border-brand-300">
          <CardContent className="p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-lg font-black text-ink-900">
                <CalendarClock className="size-6 text-brand-700" aria-hidden />
                حصص اليوم — {context.today.dayName}
              </h2>
              <Badge tone="default">{context.sessions.length} حصص</Badge>
            </div>

            <div className="space-y-3">
              {context.sessions.map((session, i) => (
                <div
                  key={i}
                  className={`rounded-2xl border-2 p-4 transition-shadow hover:shadow-soft ${
                    session.suggestion.type === "ready"
                      ? "border-emerald-200 bg-emerald-50/50"
                      : session.suggestion.type === "remediate"
                        ? "border-red-200 bg-red-50/50"
                        : "border-brand-200 bg-brand-50/30"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="rounded-xl bg-brand-700 px-3 py-1 text-sm font-black text-white">
                          {session.startTime}
                        </span>
                        <span className="text-lg font-black text-ink-900">{session.section}</span>
                        <span className="text-xs font-bold text-ink-500">
                          {session.subject.includes("مدني") ? "مدنية" : "تاريخ وجغرافيا"}
                        </span>
                      </div>

                      {/* الحالة */}
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        {session.hasMemo ? (
                          <Badge tone="default">
                            <CheckCircle2 className="me-1 inline size-3" aria-hidden />
                            مذكرة جاهزة
                          </Badge>
                        ) : (
                          <Badge tone="sand">لم تُحضَّر بعد</Badge>
                        )}
                        {session.lastSituation ? (
                          <Badge tone="sand">آخر وضعية: {session.lastSituation.slice(0, 25)}</Badge>
                        ) : null}
                        {session.strugglingCount >= 3 ? (
                          <Badge tone="red">
                            <AlertTriangle className="me-1 inline size-3" aria-hidden />
                            {session.strugglingCount} متعثرين
                          </Badge>
                        ) : null}
                        {session.nextSituation && !session.hasMemo ? (
                          <Badge tone="amber">التالية: {session.nextSituation.slice(0, 25)}</Badge>
                        ) : null}
                      </div>

                      {/* الاقتراح */}
                      <p className="mt-2 text-sm font-bold text-ink-700">
                        {session.suggestion.type === "ready" ? "✅" : session.suggestion.type === "remediate" ? "🩺" : "💡"}{" "}
                        {session.suggestion.title}
                      </p>
                      <p className="text-xs text-ink-500">{session.suggestion.description}</p>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {session.hasMemo && session.memoLessonId ? (
                        <a
                          href={`/present/${session.memoLessonId}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="رفيق الحصة: عرض حي بمؤقتات المراحل"
                        >
                          <Button size="sm">▶ شغّل الحصة</Button>
                        </a>
                      ) : null}
                      <a href={session.suggestion.actionUrl}>
                        <Button
                          size="sm"
                          variant={session.suggestion.type === "ready" ? "outline" : "default"}
                        >
                          <ArrowLeft className="size-4" aria-hidden />
                          {session.suggestion.type === "ready"
                            ? "افتح"
                            : session.suggestion.type === "remediate"
                              ? "أنشئ معالجة"
                              : "جهّز"}
                        </Button>
                      </a>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : context && !context.today.isWeekend && context.sessions.length === 0 ? (
        <Card>
          <CardContent className="p-5 text-center">
            <CalendarClock className="mx-auto size-8 text-ink-300" aria-hidden />
            <p className="mt-2 text-sm font-bold text-ink-700">لا حصص مسجلة في جدولك لهذا اليوم</p>
            <a href="/timetable" className="mt-2 inline-block">
              <Button variant="outline" size="sm">أكمل جدولك الأسبوعي</Button>
            </a>
          </CardContent>
        </Card>
      ) : context?.today.isWeekend ? (
        <Card>
          <CardContent className="p-5 text-center text-sm font-bold text-ink-500">
            🌴 عطلة نهاية الأسبوع — استرح!
          </CardContent>
        </Card>
      ) : null}

      {/* اقتراحات ذكية عامة */}
      {context?.suggestions && context.suggestions.length > 0 ? (
        <Card className="border-violet-200">
          <CardContent className="p-5">
            <h2 className="mb-3 flex items-center gap-2 text-base font-black text-ink-900">
              <Lightbulb className="size-5 text-violet-700" aria-hidden />
              اقتراحات نبراس
            </h2>
            <div className="grid gap-2 sm:grid-cols-2">
              {context.suggestions.map((sug, i) => (
                <a
                  key={i}
                  href={sug.actionUrl}
                  className="rounded-xl border border-violet-200 bg-violet-50/50 p-3 transition-shadow hover:shadow-soft"
                >
                  <p className="flex items-center gap-1 text-sm font-black text-violet-900">
                    {sug.type === "approve" ? "✅" : sug.type === "remediate" ? "🩺" : sug.type === "exam" ? "📋" : "💡"}
                    {sug.title}
                  </p>
                  <p className="mt-0.5 text-xs text-ink-600">{sug.description}</p>
                </a>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* ═══ معالج التهيئة — للمعلم الجديد ═══ */}
      {context?.stats && context.stats.totalLessons === 0 ? (
        <Card className="border-violet-300 bg-gradient-to-l from-violet-50 to-sand-50">
          <CardContent className="p-5">
            <h2 className="mb-2 flex items-center gap-2 text-lg font-black text-ink-900">
              <ClipboardCheck className="size-6 text-violet-700" aria-hidden />
              أكمل 3 خطوات لتفعيل المساعد الذكي
            </h2>
            <p className="mb-4 text-sm text-ink-600">
              نبراس يقرأ جدولك ودفترك ومذاكرك ليقترح عليك ما تحتاجه كل يوم — أكمل الخطوات:
            </p>
            <div className="space-y-2">
              <Link href="/gradebook" className="flex items-center gap-3 rounded-xl border-2 border-violet-200 bg-white p-3 transition-shadow hover:shadow-soft">
                <span className="flex size-8 items-center justify-center rounded-full bg-violet-600 text-sm font-black text-white">1</span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-black text-ink-900">📥 استورد ملف الرقمنة</p>
                  <p className="text-xs text-ink-500">كل أقسامك بقوائم تلاميذها — دفعة واحدة</p>
                </div>
                <ArrowLeft className="size-4 shrink-0 text-violet-500" aria-hidden />
              </Link>
              <Link href="/timetable" className="flex items-center gap-3 rounded-xl border-2 border-violet-200 bg-white p-3 transition-shadow hover:shadow-soft">
                <span className="flex size-8 items-center justify-center rounded-full bg-violet-600 text-sm font-black text-white">2</span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-black text-ink-900">📅 أكمل جدولك الأسبوعي</p>
                  <p className="text-xs text-ink-500">7 حصص × 5 أيام — لتعرف حصص كل يوم</p>
                </div>
                <ArrowLeft className="size-4 shrink-0 text-violet-500" aria-hidden />
              </Link>
              <Link href="/generate" className="flex items-center gap-3 rounded-xl border-2 border-violet-200 bg-white p-3 transition-shadow hover:shadow-soft">
                <span className="flex size-8 items-center justify-center rounded-full bg-violet-600 text-sm font-black text-white">3</span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-black text-ink-900">✨ أنشئ أول مذكرة</p>
                  <p className="text-xs text-ink-500">اختر الوضعية من المنهاج وولّدها في دقيقة</p>
                </div>
                <ArrowLeft className="size-4 shrink-0 text-violet-500" aria-hidden />
              </Link>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* زر المشاركة مع الزملاء */}
      <Card className="border-emerald-200 bg-emerald-50/50">
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="min-w-0">
            <p className="flex items-center gap-1 text-sm font-black text-emerald-900">
              <Users className="size-4" aria-hidden />
              زكّ نبراس بين زملائك
            </p>
            <p className="mt-0.5 text-xs text-emerald-700">
              كل زميل يسجل يجد درسًا نموذجيًا ودفترًا تجريبيًا جاهزين للجولة
            </p>
          </div>
          <div className="flex gap-2">
            <a
              href="https://wa.me/?text=🌟 نبراس — منصة ذكية لأساتذة الاجتماعيات في الجزائر%0A%0Aتولّد المذكرات والتقويمات واختبارات الفصل في دقائق%0Aاستورد ملف الرقمنة وأنشئ دفتر التنقيط كاملًا%0Aمجاني 100%%0A%0A👉 https://nibras-edu.vercel.app"
              target="_blank"
              rel="noopener noreferrer"
            >
              <Button size="sm" className="bg-emerald-700 hover:bg-emerald-800">
                <Share2 className="size-3.5" aria-hidden />
                واتساب
              </Button>
            </a>
            <a
              href="https://www.facebook.com/sharer/sharer.php?u=https://nibras-edu.vercel.app&quote=🌟 نبراس — منصة ذكية لأساتذة الاجتماعيات في الجزائر — مجانية 100%"
              target="_blank"
              rel="noopener noreferrer"
            >
              <Button size="sm" variant="outline" className="border-emerald-300 text-emerald-700">
                فيسبوك
              </Button>
            </a>
          </div>
        </CardContent>
      </Card>

      {needsBackup ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-300 bg-emerald-50 p-4">
          <div className="min-w-0">
            <p className="text-sm font-black text-emerald-900">
              🔐 {daysSinceBackup === null ? "لم تأخذ نسخة احتياطية بعد" : `مضى ${daysSinceBackup} يومًا بلا نسخة احتياطية`}
            </p>
            <p className="mt-0.5 text-xs text-emerald-800">
              كل عملك في ملف واحد — ثوانٍ وتطمئن عليه. من الإعدادات ← «البيانات والنسخ الاحتياطي».
            </p>
          </div>
          <a href="/api/backup" onClick={() => { try { localStorage.setItem("nibras_last_backup", new Date().toISOString()); } catch { /* تجاهل */ } }}>
            <Button size="sm" className="bg-emerald-700 hover:bg-emerald-800">
              تنزيل النسخة الآن
            </Button>
          </a>
        </div>
      ) : null}
      {/* ترحيب اليوم */}
      <div className="rounded-2xl border border-brand-200 bg-gradient-to-l from-brand-50 to-sand-50 p-6">
        <p className="text-xs font-bold text-brand-700">{dayName}، {dateStr}</p>
        <p className="mt-1 text-2xl font-black text-ink-900">
          <Flame className="me-2 inline size-7 text-amber-500" aria-hidden />
          يوم الأستاذ
        </p>
        <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-ink-600">
          لوحة تشغيلك اليومية: ماذا تعتمد؟ ماذا تصحّح؟ ماذا تولّد؟ — كل مساراتك في شاشة واحدة.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href="/generate">
            <Button size="sm"><Sparkles className="size-4" aria-hidden /> توليد حزمة جديدة</Button>
          </Link>
          <Link href="/schedule">
            <Button variant="outline" size="sm"><CalendarDays className="size-4" aria-hidden /> التوزيع السنوي</Button>
          </Link>
          <Link href="/bem">
            <Button variant="outline" size="sm"><TrendingUp className="size-4" aria-hidden /> مختبر BEM</Button>
          </Link>
        </div>
      </div>

      {/* الأرقام */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "دروسي", value: stats?.lessons ?? 0, icon: <BookOpen className="size-4" aria-hidden />, tone: "brand" },
          { label: "مواردي", value: Object.values(stats?.byType ?? {}).reduce((a: number, b: number) => a + b, 0), icon: <Layers className="size-4" aria-hidden />, tone: "violet" },
          { label: "معتمدة ✓", value: approved.length, icon: <Star className="size-4" aria-hidden />, tone: "emerald" },
          { label: "مسودات بانتظارك", value: drafts.length, icon: <ClipboardCheck className="size-4" aria-hidden />, tone: "amber" },
        ].map((s) => (
          <Card key={s.label}>
            <CardContent className="p-4 text-center">
              <span className={`mx-auto flex size-9 items-center justify-center rounded-xl ${
                s.tone === "brand" ? "bg-brand-50 text-brand-700"
                : s.tone === "violet" ? "bg-violet-50 text-violet-700"
                : s.tone === "emerald" ? "bg-emerald-50 text-emerald-700"
                : "bg-amber-50 text-amber-700"
              }`}>{s.icon}</span>
              <p className="mt-2 text-2xl font-black text-ink-900">{s.value}</p>
              <p className="text-[11px] font-bold text-ink-500">{s.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* المسودات — أولوية اليوم */}
        <Card className="border-amber-300">
          <CardContent className="p-5">
            <h2 className="mb-1 flex items-center gap-2 text-base font-black text-ink-900">
              <ClipboardCheck className="size-5 text-amber-600" aria-hidden />
              بانتظار مراجعتك واعتمادك
            </h2>
            <p className="mb-3 text-xs text-ink-500">كل مذكرة تبدأ مسودة — لا تُستعمل صفيًّا حتى تختمها ✓</p>
            {drafts.length === 0 ? (
              <p className="text-sm text-ink-500">لا مسودات — كل شيء معتمد 🎉</p>
            ) : (
              <div className="space-y-2">
                {drafts.slice(0, 5).map((r) => (
                  <Link
                    key={r.id}
                    href={`/lessons/${(r as { lessonId?: string }).lessonId ?? ""}`}
                    className="flex items-center justify-between gap-2 rounded-xl border border-sand-200 bg-white p-3 transition-colors hover:border-brand-400"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-ink-900">{r.title}</p>
                      <p className="text-[11px] text-ink-500">{r.lessonTitle ?? ""}</p>
                    </div>
                    <Badge tone="amber">مسودة</Badge>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* أحدث دروسي */}
        <Card>
          <CardContent className="p-5">
            <h2 className="mb-1 flex items-center gap-2 text-base font-black text-ink-900">
              <BookOpen className="size-5 text-brand-700" aria-hidden />
              أحدث دروسي
            </h2>
            <p className="mb-3 text-xs text-ink-500">شغّل الحصة، صحّح بالمعايير، أو أولّد المفقود</p>
            {recentLessons.length === 0 ? (
              <p className="text-sm text-ink-500">لا دروس بعد — ابدأ بتوليد حزمتك الأولى</p>
            ) : (
              <div className="space-y-2">
                {recentLessons.map((l) => (
                  <Link
                    key={l.id}
                    href={`/lessons/${l.id}`}
                    className="flex items-center justify-between gap-2 rounded-xl border border-sand-200 bg-white p-3 transition-colors hover:border-brand-400"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-ink-900">{l.title}</p>
                      <p className="text-[11px] text-ink-500">
                        {l.meta?.subject} • {l.meta?.level}
                      </p>
                    </div>
                    <PlayCircle className="size-5 shrink-0 text-brand-600" aria-hidden />
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* استخدام AI */}
      {usage ? (
        <Card>
          <CardContent className="p-5">
            <h2 className="mb-3 flex items-center gap-2 text-base font-black text-ink-900">
              <TrendingUp className="size-5 text-brand-700" aria-hidden />
              نشاط الذكاء الاصطناعي
            </h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: "عمليات التوليد", value: usage.total },
                { label: "آخر 24 ساعة", value: usage.last24h },
                { label: "نسبة النجاح", value: `${usage.total > 0 ? Math.round(((usage.total - usage.errors) / usage.total) * 100) : 100}%` },
                { label: "إجمالي الرموز", value: usage.tokens > 1000 ? `${Math.round(usage.tokens / 1000)}k` : usage.tokens },
              ].map((s) => (
                <div key={s.label} className="rounded-xl bg-sand-50 p-3 text-center">
                  <p className="text-xl font-black text-ink-900">{s.value}</p>
                  <p className="text-[10px] font-semibold text-ink-500">{s.label}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* اقتراحات ذكية */}
      {statsData?.suggestions && statsData.suggestions.length > 0 ? (
        <Card className="border-brand-300">
          <CardContent className="p-5">
            <h2 className="mb-3 flex items-center gap-2 text-base font-black text-ink-900">
              <Sparkles className="size-5 text-brand-700" aria-hidden />
              مقترحات لك
            </h2>
            <div className="grid gap-2 sm:grid-cols-2">
              {statsData.suggestions.slice(0, 4).map((s) => (
                <Link
                  key={s.id}
                  href={s.action ?? "/generate"}
                  className="rounded-xl border border-sand-300 bg-white p-3 transition-colors hover:border-brand-400 hover:bg-brand-50/40"
                >
                  <p className="text-sm font-bold text-ink-900">{s.title}</p>
                  <p className="mt-0.5 text-[11px] text-ink-500">{s.reason}</p>
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* مكتبة سريعة */}
      <Card>
        <CardContent className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-black text-ink-900">
              <Library className="size-5 text-brand-700" aria-hidden />
              المذكرات المعتمدة ({approved.length})
            </h2>
            <Link href="/library" className="inline-block py-2.5 text-sm font-bold text-brand-800 hover:underline">
              كل الموارد ←
            </Link>
          </div>
          {approved.length === 0 ? (
            <p className="text-sm text-ink-500">
              لا مذكرات معتمدة بعد — اعتمد أول مسودة من صفحة أي درس (زر «اعتماد ✓»)
            </p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {approved.slice(0, 6).map((r) => (
                <Link
                  key={r.id}
                  href={`/lessons/${(r as { lessonId?: string }).lessonId ?? ""}`}
                  className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 transition-colors hover:border-brand-400"
                >
                  <p className="truncate text-sm font-bold text-ink-900">
                    {typeIcons[r.type] ?? "📄"} {r.title}
                  </p>
                  <Badge tone="default">معتمد ✓</Badge>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
