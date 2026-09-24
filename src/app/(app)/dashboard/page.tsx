"use client";

import * as React from "react";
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
  stats: { totalLessons: number; draftCount: number; completeCount: number; totalGradebooks: number };
}
interface StatsResponse { stats: DashboardStats; suggestions: SmartSuggestion[]; }

export default function DashboardPage() {
  const user = useAuthStore((s) => s.user);
  const { data: todayData } = useQuery<TodayContext>({ queryKey: ["today-context"], queryFn: () => api<TodayContext>("/api/today/context") });
  const { data: statsData } = useQuery<StatsResponse>({ queryKey: ["stats"], queryFn: () => api<StatsResponse>("/api/stats") });
  const stats = statsData?.stats;
  const sessions = todayData?.sessions ?? [];
  const recentResources = (stats?.recentResources ?? []).slice(0, 4);
  const hasGenerated = stats && Object.values(stats.byType).reduce((a: number, b: number) => a + b, 0) > 0;
  const nextSession = sessions.find((s) => !s.hasMemo) ?? sessions[0] ?? null;
  const allPrepared = sessions.length > 0 && sessions.every((s) => s.hasMemo);

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <WelcomeTour />

      {/* 1. التحية — هادئة، أكاديمية، بلا توهج */}
      <div className="rounded-2xl border border-sand-200 bg-white p-5">
        <p className="text-xs font-bold tracking-wide text-ink-500">السلام عليكم ورحمة الله</p>
        <h1 className="mt-1 text-xl font-black text-ink-900 md:text-2xl">
          {teacherTitle(user?.fullName, user?.gender ?? getGreetingTitlePref())}
        </h1>
        <p className="mt-1 text-xs font-bold text-ink-500">
          {todayData?.today.dayName ? `${todayData.today.dayName} · ` : ""}{dualDateCompact()}
        </p>
      </div>

      {/* 2. الحصة القادمة — البطاقة الرئيسية الوحيدة */}
      {nextSession ? (
        <Card className="border-brand-200">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-bold">
                {allPrepared ? (
                  <><CheckCircle2 className="size-4 text-emerald-600" aria-hidden /><span className="text-emerald-700">جاهز ✓</span></>
                ) : (
                  <><Clock className="size-4 text-brand-700" aria-hidden /><span className="text-ink-700">حصتك القادمة</span></>
                )}
              </span>
              <span className="rounded-full border border-sand-200 bg-sand-50 px-2.5 py-1 text-xs font-bold text-ink-700" dir="ltr">
                {nextSession.startTime} — {nextSession.endTime}
              </span>
            </div>
            <div className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="text-lg font-black text-ink-900">{nextSession.subject}</span>
              <span className="text-sm font-bold text-ink-600">{nextSession.section}</span>
              {nextSession.level && <span className="rounded-md bg-sand-100 px-1.5 py-0.5 text-xs font-bold text-ink-700">{nextSession.level}</span>}
            </div>
            <div className="mt-4">
              {allPrepared && nextSession.memoLessonId ? (
                <Link href={`/lessons/${nextSession.memoLessonId}`}>
                  <Button className="w-full"><BookOpen className="size-4" aria-hidden /> افتح المذكرة الجاهزة</Button>
                </Link>
              ) : (
                <Link href={`/generate?session=${encodeURIComponent(nextSession.subject)}`}>
                  <Button className="w-full"><Sparkles className="size-4" aria-hidden /> حضّر الحصة الآن</Button>
                </Link>
              )}
            </div>
            {!allPrepared && <p className="mt-2 text-center text-xs text-ink-500">حالة التحضير: بانتظار مذكرة — الإجراء التالي هو التحضير</p>}
            {allPrepared && <p className="mt-2 text-center text-xs font-bold text-emerald-700">كل حصص اليوم محضّرة — أحسنت</p>}
          </CardContent>
        </Card>
      ) : (
        <Card className="border-dashed">
          <CardContent className="p-5 text-center">
            <p className="text-sm font-bold text-ink-700">{todayData?.today.isWeekend ? "يوم راحة — وقت مثالي للتحضير المسبق" : "لا حصص مجدولة اليوم"}</p>
            <Link href="/generate" className="mt-3 inline-block"><Button><Sparkles className="size-4" aria-hidden /> حضّر درسًا قادمًا</Button></Link>
          </CardContent>
        </Card>
      )}

      {/* إعداد المؤسسة */}
      {(!user?.levels || user.levels.length === 0) && (
        <Link href="/onboarding" className="block">
          <div className="flex items-center gap-3 rounded-2xl border border-dashed border-brand-300 bg-brand-50/50 p-4 hover:bg-brand-50">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white text-lg">🏫</span>
            <div className="flex-1">
              <p className="text-sm font-bold text-ink-900">أكمل دخول المؤسسة</p>
              <p className="mt-0.5 text-xs leading-relaxed text-ink-600">مستوياتك وجدولك — حتى تعرض لوحتك حصص يومك بدقة</p>
            </div>
            <span className="shrink-0 text-brand-700">←</span>
          </div>
        </Link>
      )}

      {/* 3. الإجراء الرئيسي — واحد مهيمن، اثنان ثانويان */}
      <div className="grid grid-cols-2 gap-3">
        <Link href="/generate?resource=lesson_plan" className="col-span-2">
          <button type="button" className="flex w-full items-center gap-3 rounded-2xl border border-sand-200 bg-white px-4 py-3.5 text-start hover:border-brand-300 hover:bg-sand-50">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-700 text-white"><BookOpen className="size-5" aria-hidden /></span>
            <span className="min-w-0 flex-1"><span className="block text-sm font-bold text-ink-900">حضّر حصة</span><span className="block text-xs text-ink-500">مذكرة كاملة — دقائق</span></span>
            <ChevronLeft className="size-4 shrink-0 text-ink-400" aria-hidden />
          </button>
        </Link>
        <QuickAction href="/generate?resource=activities" icon={<Sparkles className="size-5" aria-hidden />} label="أنشئ نشاطًا" />
        <QuickAction href="/exam-builder" icon={<ClipboardList className="size-5" aria-hidden />} label="التقويم التحصيلي" />
      </div>

      {/* حصة التوليد */}
      {(() => {
        const quota = statsData?.stats?.quota;
        if (!quota) return null;
        const pct = Math.min(100, Math.round((quota.used / Math.max(1, quota.allowance)) * 100));
        const low = quota.remaining <= 10;
        return (
          <div className="rounded-xl border border-sand-200 bg-white px-4 py-3">
            <div className="flex items-center justify-between text-xs font-bold"><span className="text-ink-500">حصة التوليد — {quota.monthLabel}</span><span className={low ? "text-amber-700" : "text-ink-700"}>{quota.remaining} متبقية من {quota.allowance}</span></div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-sand-100"><div className={`h-full rounded-full ${low ? "bg-amber-500" : "bg-brand-600"}`} style={{ width: `${pct}%` }} /></div>
          </div>
        );
      })()}

      {/* 4. آخر أعمالك */}
      {recentResources.length > 0 && (
        <div>
          <h2 className="mb-2 flex items-center justify-between text-sm font-bold text-ink-900">آخر أعمالك<Link href="/lessons" className="flex items-center gap-0.5 text-xs font-bold text-brand-700">الكل<ChevronLeft className="size-3.5" aria-hidden /></Link></h2>
          <div className="divide-y divide-sand-100 rounded-xl border border-sand-200 bg-white">
            {recentResources.map((r: { id: string; title: string; type: string; lessonTitle?: string | null; updatedAt: string }) => (
              <Link key={r.id} href={`/lessons/${(r as { lessonId?: string }).lessonId ?? ""}`} className="flex items-center gap-3 px-4 py-3 hover:bg-sand-50">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sand-100 text-ink-700"><FileCheck2 className="size-4" aria-hidden /></span>
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold text-ink-900">{r.title}</p><p className="truncate text-xs text-ink-500">{r.lessonTitle ?? ""}</p></div>
                <span className="shrink-0 text-xs text-ink-400">{new Date(r.updatedAt).toLocaleDateString("ar-DZ", { day: "numeric", month: "short" })}</span>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* 5. اقتراح واحد */}
      {(() => {
        const smart = todayData?.suggestions?.[0] ?? statsData?.suggestions?.[0];
        if (!smart || !smart.message) return null;
        return (
          <Card className="border-sand-200 bg-sand-50">
            <CardContent className="flex items-start gap-3 p-4">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-white text-ink-700 border border-sand-200"><AlertCircle className="size-4" aria-hidden /></span>
              <div className="flex-1"><p className="text-sm font-bold text-ink-900">{smart.message}</p><p className="mt-0.5 text-xs leading-relaxed text-ink-600">اقتراح من نبراس بناءً على سياقك</p>{smart.lessonId && <Link href={`/lessons/${smart.lessonId}`} className="mt-2 inline-block"><Button size="sm" variant="outline">{smart.actionLabel || "افتح"}</Button></Link>}</div>
            </CardContent>
          </Card>
        );
      })()}

      {/* 6. متابعة سطرية */}
      {stats && (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl bg-white border border-sand-200 px-4 py-3 text-xs font-bold text-ink-600">
          <span className="flex items-center gap-1.5"><BookOpen className="size-3.5" aria-hidden />{todayData?.stats.completeCount ?? 0} معتمد</span>
          <span className="flex items-center gap-1.5"><Layers className="size-3.5" aria-hidden />{Object.values(stats.byType).reduce((a: number, b: number) => a + b, 0)} مورد</span>
          {(todayData?.stats.draftCount ?? 0) > 0 && <span className="flex items-center gap-1.5 text-amber-700"><AlertCircle className="size-3.5" aria-hidden />{todayData?.stats.draftCount} مسودة</span>}
        </div>
      )}

      {!hasGenerated && <StartHereCard />}
    </div>
  );
}
function QuickAction({ href, icon, label }: { href: string; icon: React.ReactNode; label: string }) {
  return (
    <Link href={href}><button type="button" className="flex w-full flex-col items-center gap-2 rounded-2xl border border-sand-200 bg-white px-3 py-3.5 hover:border-brand-300 hover:bg-sand-50"><span className="flex size-9 items-center justify-center rounded-xl bg-sand-100 text-ink-700">{icon}</span><span className="text-xs font-bold text-ink-900">{label}</span></button></Link>
  );
}
function StartHereCard() {
  return (
    <div className="rounded-2xl border border-sand-200 bg-white p-5">
      <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-ink-900 text-white"><Sparkles className="size-5" aria-hidden /></span>
        <div className="flex-1"><h2 className="text-sm font-black text-ink-900">ابدأ بوضعيتك القادمة</h2><p className="mt-0.5 text-xs leading-relaxed text-ink-600">اختر الوضعية ونبراس يجهّز المذكرة والتقويم — في دقائق.</p></div>
        <Link href="/generate" className="shrink-0"><Button>ابدأ الآن ←</Button></Link>
      </div>
    </div>
  );
}
