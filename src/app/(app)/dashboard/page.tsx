"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  BookOpen,
  ClipboardList,
  FileText,
  GitBranch,
  Layers,
  Lightbulb,
  ListChecks,
  Sparkles,
  TrendingUp,
  Users,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardContent, EmptyState, Progress, Skeleton } from "@/components/ui/card";
import { useAuthStore } from "@/stores/auth";
import { resourceTypeLabels } from "@/schemas/common";
import { timeAgoAr } from "@/lib/utils";
import type { DashboardStats } from "@/lib/data/types";
import type { SmartSuggestion } from "@/services/suggestions";
import type { ResourceRecord } from "@/lib/data/types";
import { WelcomeTour } from "@/components/onboarding/welcome-tour";
import { SetupWarning } from "@/components/dashboard/setup-warning";

interface StatsResponse {
  stats: DashboardStats;
  suggestions: SmartSuggestion[];
}

const quickCreate = [
  { type: "lesson_plan", label: "مذكرة درس", icon: FileText, href: "/generate?resource=lesson_plan" },
  { type: "active_card", label: "بطاقة تعلم نشط", icon: Users, href: "/generate?resource=active_card" },
  { type: "mind_map", label: "خريطة ذهنية", icon: GitBranch, href: "/generate?resource=mind_map" },
  { type: "activities", label: "نشاط", icon: Lightbulb, href: "/generate?resource=activities" },
  { type: "assessment", label: "تقويم", icon: ClipboardList, href: "/generate?resource=assessment" },
  { type: "exam", label: "اختبار", icon: ListChecks, href: "/generate?resource=assessment&kind=exam" },
] as const;

export default function DashboardPage() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const { data, isLoading } = useQuery({
    queryKey: ["stats"],
    queryFn: () => api<StatsResponse>("/api/stats"),
  });

  const stats = data?.stats;
  const suggestions = data?.suggestions ?? [];

  const statCards = [
    { label: "المذكرات والدروس", value: stats?.lessons ?? 0, icon: BookOpen },
    { label: "بطاقات التعلم النشط", value: stats?.byType.active_card ?? 0, icon: Users },
    { label: "الخرائط الذهنية", value: stats?.byType.mind_map ?? 0, icon: GitBranch },
    { label: "التقويمات والاختبارات", value: stats?.byType.assessment ?? 0, icon: ListChecks },
  ];

  return (
    <div className="space-y-6">
      <SetupWarning />

      {/* اللمسة الأولى — جولة ترحيب تُعرض مرة واحدة */}
      <WelcomeTour />

      {/* بطاقة «ابدأ هنا» — الطريق الأقصر لأول حزمة */}
      <StartHereCard hasGenerated={Boolean(stats && Object.values(stats.byType).reduce((a: number, b: number) => a + b, 0) > 0)} />

      {/* الترحيب */}
      <div>
        <h1 className="text-2xl font-black text-ink-900 md:text-3xl">
          السلام عليكم، <span className="text-brand-700">{user?.fullName ?? "أستاذ"}</span> 🌿
        </h1>
        <p className="mt-1 text-sm text-ink-500">ماذا تريد أن تنشئ اليوم؟</p>
      </div>

      {/* أزرار الإنشاء السريع */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {quickCreate.map((item) => (
          <Link key={item.type + item.href} href={item.href}>
            <Card className="group h-full cursor-pointer transition-all hover:-translate-y-1 hover:border-brand-400 hover:shadow-lg">
              <CardContent className="flex h-full flex-col items-center gap-2 p-4 text-center">
                <span className="flex size-11 items-center justify-center rounded-xl bg-brand-50 text-brand-700 transition-colors group-hover:bg-brand-700 group-hover:text-white">
                  <item.icon className="size-5" aria-hidden />
                </span>
                <span className="text-xs font-bold leading-tight text-ink-900">{item.label}</span>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      {/* الإحصائيات */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {statCards.map((card) => (
          <Card key={card.label}>
            <CardContent className="flex items-center gap-3 p-4">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                <card.icon className="size-5" aria-hidden />
              </span>
              <div className="min-w-0">
                {isLoading ? (
                  <Skeleton className="h-7 w-12" />
                ) : (
                  <p className="text-2xl font-black leading-none text-ink-900">{card.value}</p>
                )}
                <p className="mt-1 text-[11px] font-semibold leading-snug text-ink-500">{card.label}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* آخر الأعمال */}
        <div className="space-y-3 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-lg font-black text-ink-900">
              <TrendingUp className="size-5 text-brand-700" aria-hidden />
              آخر أعمالك
            </h2>
            <Link href="/library" className="text-sm font-bold text-brand-700 hover:underline">
              عرض المكتبة كاملة
            </Link>
          </div>
          {isLoading ? (
            <div className="space-y-2">
              {[1, 2, 3].map((i) => (
                <Card key={i}><CardContent className="p-4"><Skeleton className="h-12 w-full" /></CardContent></Card>
              ))}
            </div>
          ) : stats && stats.recentResources.length > 0 ? (
            <div className="space-y-2">
              {stats.recentResources.map((resource: ResourceRecord & { lessonTitle: string | null }) => (
                <RecentResourceRow key={resource.id} resource={resource} />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={<Layers className="size-7" aria-hidden />}
              title="لا توجد موارد بعد"
              description="ابدأ بإنشاء أول حزمة تعليمية — درس واحد يولّد لك كل الموارد"
              action={
                <Link href="/generate">
                  <Button>
                    <Sparkles className="size-4" aria-hidden />
                    إنشاء حزمة تعليمية
                  </Button>
                </Link>
              }
            />
          )}
        </div>

        {/* العمود الجانبي: اقتراحات + استخدام AI */}
        <div className="space-y-6">
          <div>
            <h2 className="mb-3 flex items-center gap-2 text-lg font-black text-ink-900">
              <Lightbulb className="size-5 text-amber-500" aria-hidden />
              اقتراحات ذكية
            </h2>
            <div className="space-y-2">
              {isLoading ? (
                <Card><CardContent className="p-4"><Skeleton className="h-16 w-full" /></CardContent></Card>
              ) : suggestions.length > 0 ? (
                suggestions.slice(0, 4).map((suggestion) => (
                  <Card key={suggestion.id} className="border-amber-200 bg-amber-50/60">
                    <CardContent className="p-4">
                      <p className="text-sm leading-relaxed text-ink-700">{suggestion.message}</p>
                      <Button
                        variant="link"
                        size="sm"
                        className="mt-1 h-auto p-0 text-amber-700"
                        onClick={() => {
                          if (suggestion.lessonId) {
                            router.push(`/lessons/${suggestion.lessonId}`);
                          } else {
                            router.push("/generate");
                          }
                        }}
                      >
                        {suggestion.actionLabel}
                        <ArrowLeft className="size-3.5 rtl:rotate-0 ltr:rotate-180" aria-hidden />
                      </Button>
                    </CardContent>
                  </Card>
                ))
              ) : (
                <p className="rounded-xl border border-dashed border-sand-300 bg-white p-4 text-sm text-ink-500">
                  لا اقتراحات حاليًا — مكتبتك متكاملة 👌
                </p>
              )}
            </div>
          </div>

          {/* استخدام AI */}
          <Card>
            <CardContent className="p-5">
              <h3 className="flex items-center gap-2 text-sm font-black text-ink-900">
                <Sparkles className="size-4 text-brand-700" aria-hidden />
                استخدام الذكاء الاصطناعي
              </h3>
              {isLoading ? (
                <Skeleton className="mt-3 h-16 w-full" />
              ) : stats ? (
                <div className="mt-3 space-y-3">
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-xl bg-sand-50 p-2">
                      <p className="text-lg font-black text-ink-900">{stats.aiUsage.total}</p>
                      <p className="text-[10px] font-semibold text-ink-500">عملية</p>
                    </div>
                    <div className="rounded-xl bg-sand-50 p-2">
                      <p className="text-lg font-black text-ink-900">{stats.aiUsage.last24h}</p>
                      <p className="text-[10px] font-semibold text-ink-500">آخر 24 ساعة</p>
                    </div>
                    <div className="rounded-xl bg-sand-50 p-2">
                      <p className="text-lg font-black text-ink-900">{stats.aiUsage.errors}</p>
                      <p className="text-[10px] font-semibold text-ink-500">أخطاء</p>
                    </div>
                  </div>
                  {stats.aiUsage.total > 0 ? (
                    <div>
                      <div className="mb-1 flex justify-between text-xs font-semibold text-ink-500">
                        <span>نسبة النجاح</span>
                        <span>
                          {Math.round(((stats.aiUsage.total - stats.aiUsage.errors) / stats.aiUsage.total) * 100)}%
                        </span>
                      </div>
                      <Progress
                        value={((stats.aiUsage.total - stats.aiUsage.errors) / stats.aiUsage.total) * 100}
                        label="نسبة نجاح عمليات التوليد"
                      />
                    </div>
                  ) : null}
                  <p className="text-[11px] leading-relaxed text-ink-500">
                    كل عملية توليد تُسجَّل (المزود، النموذج، الرموز، المدة) لأغراض المتابعة والتحسين.
                  </p>
                </div>
              ) : null}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function RecentResourceRow({ resource }: { resource: ResourceRecord & { lessonTitle: string | null } }) {
  const href =
    resource.type === "lesson_plan" || resource.lessonId
      ? `/lessons/${resource.lessonId ?? ""}?tab=${resource.type}&rid=${resource.id}`
      : `/library?open=${resource.type}:${resource.id}`;
  return (
    <Link href={href}>
      <Card className="cursor-pointer transition-all hover:border-brand-300 hover:shadow-lg">
        <CardContent className="flex items-center gap-3 p-4">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
            <FileText className="size-5" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-ink-900">{resource.title}</p>
            <p className="truncate text-xs text-ink-500">
              {resourceTypeLabels[resource.type]}
              {resource.lessonTitle ? ` — ${resource.lessonTitle}` : ""}
              {" — "}
              {timeAgoAr(resource.updatedAt)}
            </p>
          </div>
          <Badge tone="sand">{resource.version > 1 ? `إصدار ${resource.version}` : "جديد"}</Badge>
        </CardContent>
      </Card>
    </Link>
  );
}

/* ═══ بطاقة «ابدأ هنا» — أول شيء يراه الأستاذ الجديد ═══ */
function StartHereCard({ hasGenerated }: { hasGenerated: boolean }) {
  if (hasGenerated) return null; // أنتج سابقًا — لا داعي للإرشاد
  return (
    <div className="relative overflow-hidden rounded-2xl border-2 border-brand-300 bg-gradient-to-bl from-brand-50 to-sand-50 p-5">
      <div className="pointer-events-none absolute -bottom-8 -end-8 size-32 rounded-full bg-amber-400/15 blur-2xl" aria-hidden />
      <div className="relative flex flex-col items-start gap-3 sm:flex-row sm:items-center">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-brand-700 text-white shadow-soft">
          <Sparkles className="size-6" aria-hidden />
        </span>
        <div className="flex-1">
          <h2 className="text-base font-black text-ink-900">ابدأ بوضعيتك القادمة</h2>
          <p className="mt-0.5 text-sm leading-relaxed text-ink-500">
            اختر الوضعية التعليمية لدرسك القادم، ونبراس يجهّز لك المذكرة والتقويم وكل ما تحتاجه — في دقائق.
          </p>
        </div>
        <Link href="/generate">
          <button className="btn-shimmer shrink-0 rounded-xl bg-brand-700 px-5 py-3 text-sm font-bold text-white shadow-soft transition-transform hover:scale-105">
            ابدأ الآن ←
          </button>
        </Link>
      </div>
    </div>
  );
}
