"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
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
import { Button } from "@/components/ui/button";
import { Badge, Card, CardContent } from "@/components/ui/card";
import type { DashboardStats } from "@/lib/data/types";

/* ============================================================
 * يوم الأستاذ — لوحة التشغيل اليومية
 * ماذا أدرّس اليوم؟ ماذا أولّد؟ ماذا اعتمدت؟ ماذا أنتظر تصحيحه؟
 * ============================================================ */

interface StatsResponse {
  stats: DashboardStats;
  suggestions?: { id: string; title: string; reason: string; action?: string }[];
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
  const { data: statsData } = useQuery({
    queryKey: ["stats"],
    queryFn: () => api<StatsResponse>("/api/stats"),
  });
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
    <div className="space-y-6">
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
        <h1 className="mt-1 text-2xl font-black text-ink-900">
          <Flame className="me-2 inline size-7 text-amber-500" aria-hidden />
          يوم الأستاذ
        </h1>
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

      <div className="grid gap-5 lg:grid-cols-2">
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
            <Link href="/library" className="text-xs font-bold text-brand-700 hover:underline">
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
