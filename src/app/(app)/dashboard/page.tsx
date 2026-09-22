"use client";

import * as React from "react";
import { MaqamArt } from "@/components/brand/maqam-art";
import { EternalFlame } from "@/components/brand/flame";
import { dualDateCompact } from "@/lib/dates";
import { teacherTitle } from "@/lib/gender";
import { getGreetingTitlePref } from "@/lib/identity";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useAuthStore } from "@/stores/auth";
import { api } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  BookOpen,
  Clock,
  FileCheck2,
  Sparkles,
  ChevronLeft,
  CheckCircle2,
  AlertCircle,
  ClipboardList,
  Layers,
} from "lucide-react";
import { WelcomeTour } from "@/components/onboarding/welcome-tour";
import type { DashboardStats } from "@/lib/data/types";
import type { SmartSuggestion } from "@/services/suggestions";

/* ============================================================
 * مكتب الأستاذ الذكي — Dashboard يتحور حول «ماذا الآن؟»
 * 1. السلام عليكم + الحصة القادمة (بطاقة رئيسية واحدة)
 * 2. إجراءات سريعة (3 أزرار فقط)
 * 3. آخر أعمالك (آخر 4 موارد)
 * 4. اقتراح ذكي واحد (لا أربعة)
 * 5. متابعة سريعة (مؤشرات صغيرة سطرية)
 * ============================================================ */

interface TodaySession {
  startTime: string;
  endTime: string;
  section: string;
  subject: string;
  level: string;
  hasMemo: boolean;
  memoLessonId: string | null;
  suggestion: SmartSuggestion;
}

interface TodayContext {
  today: { dayName: string; isWeekend: boolean };
  sessions: TodaySession[];
  suggestions: SmartSuggestion[];
  stats: {
    totalLessons: number;
    draftCount: number;
    completeCount: number;
    totalGradebooks: number;
  };
}

interface StatsResponse {
  stats: DashboardStats;
  suggestions: SmartSuggestion[];
}

export default function DashboardPage() {
  const user = useAuthStore((s) => s.user);

  /* بيانات اليوم (الحصص، الاقتراحات) */
  const { data: todayData } = useQuery<TodayContext>({
    queryKey: ["today-context"],
    queryFn: () => api<TodayContext>("/api/today/context"),
  });

  /* الإحصائيات (آخر الموارد) */
  const { data: statsData } = useQuery<StatsResponse>({
    queryKey: ["stats"],
    queryFn: () => api<StatsResponse>("/api/stats"),
  });

  const stats = statsData?.stats;
  const sessions = todayData?.sessions ?? [];
  const recentResources = (stats?.recentResources ?? []).slice(0, 4);
  const hasGenerated =
    stats && Object.values(stats.byType).reduce((a: number, b: number) => a + b, 0) > 0;

  /* الحصة القادمة غير المحضرة — أو الأولى إن كانت كلها جاهزة */
  const nextSession =
    sessions.find((s) => !s.hasMemo) ?? sessions[0] ?? null;
  const allPrepared = sessions.length > 0 && sessions.every((s) => s.hasMemo);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <WelcomeTour />

      {/* ═══ المشهد الافتتاحي — فجر نبراس ═══ */}
      <section className="rise-in relative overflow-hidden rounded-3xl bg-gradient-to-bl from-brand-950 via-brand-800 to-brand-600 text-white shadow-warm-lg">
        {/* شبكة كنتورية شبه مرئية — بصمة الهوية */}
        <svg className="absolute inset-0 h-full w-full opacity-[0.13]" viewBox="0 0 400 500" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <g fill="none" stroke="#e9d28a" strokeWidth="1.2">
            <ellipse cx="330" cy="90" rx="70" ry="34" />
            <ellipse cx="330" cy="90" rx="52" ry="24" />
            <ellipse cx="330" cy="90" rx="34" ry="15" />
            <ellipse cx="52" cy="420" rx="60" ry="28" />
            <ellipse cx="52" cy="420" rx="42" ry="19" />
            <path d="M 0 240 Q 120 200, 230 245 T 420 235" />
            <path d="M 0 262 Q 130 224, 240 268 T 420 258" />
          </g>
        </svg>

        {/* توهج الفجر */}
        <div className="flame-glow absolute -top-20 start-1/4 size-64 rounded-full bg-gold-500/25 blur-3xl" aria-hidden="true" />

        {/* المقام الرسمي — علامة مائية شامخة (الفن المعتمد) */}
        <div className="pointer-events-none absolute -bottom-10 end-2 opacity-[0.22]" aria-hidden="true">
          <MaqamArt height={210} glow={false} animateFlame={true} />
        </div>

        <div className="relative flex items-start gap-4 p-6 pt-6">
          {/* الشعلة الأبدية — تتنفس */}
          <div className="relative mt-1 shrink-0">
            <EternalFlame size={84} />
            <span className="absolute -bottom-1 start-1/2 h-px w-14 -translate-x-1/2 bg-gold-400/60" aria-hidden="true" />
          </div>

          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold tracking-wide text-gold-300">
              السلام عليكم ورحمة الله
            </p>
            <h1 className="title-illumined mt-0.5 text-[1.7rem] leading-[1.5] text-white">
              {teacherTitle(user?.fullName, user?.gender ?? getGreetingTitlePref())}
            </h1>
            <p className="mt-1 text-xs font-bold text-brand-100/90">
              {todayData?.today.dayName ? `${todayData.today.dayName} · ` : ""}{dualDateCompact()}
            </p>
          </div>
        </div>

        {/* بطاقة الحصة — تذكرة على المشهد */}
        <div className="relative px-4 pb-5">
          {nextSession ? (
            <div className="rise-in rise-in-1 rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-bold">
                  {allPrepared ? (
                    <>
                      <CheckCircle2 className="size-4 text-emerald-300" aria-hidden />
                      <span className="text-emerald-200">جاهز ✓</span>
                    </>
                  ) : (
                    <>
                      <Clock className="size-4 text-gold-300" aria-hidden />
                      <span className="text-gold-200">حصتك القادمة</span>
                    </>
                  )}
                </span>
                <span className="rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-xs font-bold text-white" dir="ltr">
                  {nextSession.startTime} — {nextSession.endTime}
                </span>
              </div>
              <div className="mt-2.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="title-illumined text-xl text-white">{nextSession.subject}</span>
                <span className="text-sm font-bold text-brand-100/90">{nextSession.section}</span>
                {nextSession.level && (
                  <span className="rounded-md bg-gold-500/20 px-1.5 py-0.5 text-xs font-bold text-gold-200">{nextSession.level}</span>
                )}
              </div>
              <div className="mt-3.5">
                {allPrepared && nextSession.memoLessonId ? (
                  <Link href={`/lessons/${nextSession.memoLessonId}`}>
                    <Button className="w-full border-0 bg-gold-500 text-brand-950 hover:bg-gold-400">
                      <BookOpen className="size-4" aria-hidden />
                      افتح المذكرة الجاهزة
                    </Button>
                  </Link>
                ) : (
                  <Link href={`/generate?session=${encodeURIComponent(nextSession.subject)}`}>
                    <Button className="btn-shimmer w-full border-0 bg-gold-500 text-brand-950 hover:bg-gold-400">
                      <Sparkles className="size-4" aria-hidden />
                      حضّر الحصة الآن
                    </Button>
                  </Link>
                )}
              </div>
            </div>
          ) : (
            <div className="rise-in rise-in-1 rounded-2xl border border-dashed border-white/25 bg-white/5 p-5 text-center">
              <p className="text-sm font-bold text-brand-100">
                {todayData?.today.isWeekend ? "يوم راحة — وقت مثالي للتحضير المسبق 🌿" : "لا حصص مجدولة اليوم"}
              </p>
              <Link href="/generate" className="mt-3 inline-block">
                <Button variant="outline" className="border-white/30 bg-transparent text-white hover:bg-white/10 hover:text-white">
                  <Sparkles className="size-4" aria-hidden />
                  حضّر درسًا قادمًا
                </Button>
              </Link>
            </div>
          )}
        </div>

        {/* خط الشعر الذهبي — ختام المشهد */}
        <div className="hairline-gold" aria-hidden="true" />
      </section>


      {/* ═══ إعداد المؤسسة — لم يكمل الأستاذ بطاقته؟ بطاقة لطيفة تقوده ═══ */}
      {(!user?.levels || user.levels.length === 0) && (
        <Link href="/onboarding" className="block">
          <div className="flex items-center gap-3 rounded-2xl border-2 border-dashed border-brand-300 bg-brand-50/70 p-4 transition-colors hover:bg-brand-50">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-white text-xl shadow-soft">🏫</span>
            <div className="flex-1">
              <p className="text-sm font-bold text-brand-900">أكمل دخول المؤسسة (دقيقتان)</p>
              <p className="mt-0.5 text-xs font-bold leading-relaxed text-brand-700">
                مستوياتك المسندة وجدولك — حتى تعرض لوحتك حصص يومك وتقترح وضعيات مستوياتك فقط
              </p>
            </div>
            <span className="shrink-0 text-brand-600">←</span>
          </div>
        </Link>
      )}

      {/* ═══ الإجراءات — واحد رئيسي واثنان ثانويان (لا ثلاثة متساوية) ═══ */}
      <div className="rise-in rise-in-2 grid grid-cols-2 gap-3">
        <Link href="/generate?resource=lesson_plan" className="col-span-2">
          <button
            type="button"
            className="flex w-full items-center gap-3 rounded-2xl border-2 border-brand-200 bg-white px-4 py-3.5 text-start transition-all hover:-translate-y-0.5 hover:border-brand-400 hover:shadow-soft"
          >
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-700 text-white">
              <BookOpen className="size-5" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold text-ink-900">حضّر حصة</span>
              <span className="block text-xs text-ink-500">مذكرة كاملة من الوضعية — دقائق</span>
            </span>
            <ChevronLeft className="size-4 shrink-0 text-brand-600" aria-hidden />
          </button>
        </Link>
        <QuickAction
          href="/generate?resource=activities"
          icon={<Sparkles className="size-5" aria-hidden />}
          label="أنشئ نشاطًا"
        />
        <QuickAction
          href="/generate?resource=assessment"
          icon={<ClipboardList className="size-5" aria-hidden />}
          label="أنشئ تقويمًا"
        />
      </div>

      {/* ═══ 3.5 حصة التوليد الشهرية — شفافية كاملة ═══ */}
      <div className="rise-in rise-in-3">
      {(() => {
        const quota = statsData?.stats?.quota;
        if (!quota) return null;
        const pct = Math.min(100, Math.round((quota.used / Math.max(1, quota.allowance)) * 100));
        const low = quota.remaining <= 10;
        return (
          <div className="rounded-xl border border-sand-200 bg-white px-4 py-3">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-ink-500">حصة التوليد — {quota.monthLabel}</span>
              <span className={low ? "text-amber-700" : "text-brand-700"}>
                {quota.remaining} متبقية من {quota.allowance}
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-sand-100">
              <div
                className={`h-full rounded-full transition-all ${low ? "bg-amber-500" : "bg-brand-600"}`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      })()}

      </div>

      {/* ═══ 4. آخر أعمالك — 4 موارد بشكل مختصر ═══ */}
      <div className="rise-in rise-in-4">
      {recentResources.length > 0 && (
        <div>
          <h2 className="mb-2 flex items-center justify-between text-sm font-bold text-ink-900">
            آخر أعمالك
            <Link href="/lessons" className="-my-2 flex items-center gap-0.5 py-2 text-xs font-bold text-brand-700 hover:underline">
              الكل
              <ChevronLeft className="size-3.5" aria-hidden />
            </Link>
          </h2>
          <div className="divide-y divide-sand-100 rounded-xl border border-sand-200 bg-white">
            {recentResources.map(
              (r: { id: string; title: string; type: string; lessonTitle?: string | null; updatedAt: string }) => (
                <Link
                  key={r.id}
                  href={`/lessons/${(r as { lessonId?: string }).lessonId ?? ""}`}
                  className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-sand-50"
                >
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                    <FileCheck2 className="size-4" aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-ink-900">{r.title}</p>
                    <p className="truncate text-xs text-ink-500">{r.lessonTitle ?? ""}</p>
                  </div>
                  <span className="shrink-0 text-xs font-bold text-ink-400">
                    {new Date(r.updatedAt).toLocaleDateString("ar-DZ", { day: "numeric", month: "short" })}
                  </span>
                </Link>
              ),
            )}
          </div>
        </div>
      )}

      </div>

      {/* ═══ 5. اقتراح نبراس — واحد فقط، مرتبط بالسياق ═══ */}
      {(() => {
        const smart = todayData?.suggestions?.[0] ?? statsData?.suggestions?.[0];
        if (!smart || !smart.message) return null;
        return (
          <Card className="border-amber-200 bg-amber-50/60">
            <CardContent className="flex items-start gap-3 p-4">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                <AlertCircle className="size-5" aria-hidden />
              </span>
              <div className="flex-1">
                <p className="text-sm font-bold text-amber-900">{smart.message}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-amber-700">تحسين مقترح من نبراس بناءً على أعمالك</p>
                {smart.lessonId && (
                  <Link href={`/lessons/${smart.lessonId}`} className="mt-2 inline-block">
                    <Button size="sm" variant="outline" className="border-amber-300 text-amber-800 hover:bg-amber-100">
                      {smart.actionLabel || "افتح"}
                    </Button>
                  </Link>
                )}
              </div>
            </CardContent>
          </Card>
        );
      })()}

      {/* ═══ 6. متابعة سريعة — مؤشرات سطرية لا بطاقات ═══ */}
      {stats && (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl bg-sand-50 px-4 py-3 text-xs font-bold text-ink-500">
          <span className="flex items-center gap-1.5">
            <BookOpen className="size-3.5 text-brand-600" aria-hidden />
            {todayData?.stats.completeCount ?? 0} درسًا معتمدًا
          </span>
          <span className="flex items-center gap-1.5">
            <Layers className="size-3.5 text-brand-600" aria-hidden />
            {Object.values(stats.byType).reduce((a: number, b: number) => a + b, 0)} موردًا
          </span>
          {(todayData?.stats.draftCount ?? 0) > 0 && (
            <span className="flex items-center gap-1.5 text-amber-600">
              <AlertCircle className="size-3.5" aria-hidden />
              {todayData?.stats.draftCount} مسودة بانتظارك
            </span>
          )}
        </div>
      )}

      {/* بطاقة «ابدأ هنا» — تظهر فقط للأستاذ الجديد */}
      {!hasGenerated && <StartHereCard />}
    </div>
  );
}

/* ═══ بطاقات مساعدة ═══ */

function QuickAction({
  href,
  icon,
  label,
}: {
  href: string;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <Link href={href}>
      <button
        type="button"
        className="flex w-full flex-col items-center gap-2 rounded-2xl border-2 border-sand-200 bg-white px-3 py-3.5 transition-all hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-soft"
      >
        <span className="flex size-9 items-center justify-center rounded-xl bg-sand-100 text-ink-700">
          {icon}
        </span>
        <span className="text-xs font-bold text-ink-900">{label}</span>
      </button>
    </Link>
  );
}

function StartHereCard() {
  return (
    <div className="relative overflow-hidden rounded-2xl border-2 border-brand-300 bg-gradient-to-bl from-brand-50 to-sand-50 p-5">
      <div className="pointer-events-none absolute -bottom-8 -end-8 size-32 rounded-full bg-amber-400/15 blur-2xl" aria-hidden />
      <div className="relative flex flex-col items-start gap-3 sm:flex-row sm:items-center">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-brand-700 text-white shadow-soft">
          <Sparkles className="size-6" aria-hidden />
        </span>
        <div className="flex-1">
          <h2 className="text-base font-bold text-ink-900">ابدأ بوضعيتك القادمة</h2>
          <p className="mt-0.5 text-sm leading-relaxed text-ink-500">
            اختر الوضعية التعليمية لدرسك القادم، ونبراس يجهّز لك المذكرة والتقويم وكل ما تحتاجه — في دقائق.
          </p>
        </div>
        <Link href="/generate" className="shrink-0">
          <Button className="btn-shimmer">ابدأ الآن ←</Button>
        </Link>
      </div>
    </div>
  );
}
