"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  NibrasToday,
  NibrasCreate,
  NibrasLessons,
  NibrasGradebook,
  NibrasTimetable,
  NibrasInspection,
  NibrasReserve,
  NibrasLibrary,
  NibrasSettings,
  NibrasLogout,
} from "@/components/icons/nibras";
import { X,
  TrendingUp,
  Wrench, LayoutDashboard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth";
import { useToast } from "@/components/ui/toast";
import { siteConfig } from "@/config/site";
import { NibrasLogo } from "@/components/brand/logo";
import { OfflineBadge } from "@/components/layout/offline-badge";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { GlobalSearch } from "@/components/layout/global-search";
import { BottomNav } from "@/components/layout/bottom-nav";
import { PwaRegister } from "@/components/layout/pwa-register";

/* ============================================================
 * Nibras — مساحة العمل التربوية المهنية
 * التنقل يعكس النموذج الذهني للأستاذ — 5 مجالات
 * A. Teacher Workspace  B. Authoring  C. Classroom  D. Resources  E. Platform
 * التنقل الرئيسي: 4 وجهات + المزيد (يحوي المجالات المتقدمة)
 * ============================================================ */

/* ── التنقل الرئيسي — 4 وجهات ثابتة + المزيد ── */
const primaryNav = [
  { href: "/dashboard", label: "الرئيسية", icon: LayoutDashboard },
  { href: "/generate", label: "حضّر الحصة", icon: NibrasCreate },
  { href: "/lessons", label: "دروسي", icon: NibrasLessons },
  { href: "/library", label: "مكتبتي", icon: NibrasLibrary },
] as const;

/* ── المزيد — 5 مجموعات منطقية (لا تُسطح كل شيء في قائمة واحدة) ── */
const moreSections: {
  label: string;
  items: { href: string; label: string; icon: React.ComponentType<{ className?: string }> }[];
}[] = [
  {
    label: "القسم",
    items: [
      { href: "/gradebook", label: "دفتر التنقيط", icon: NibrasGradebook },
      { href: "/timetable", label: "الجدول الأسبوعي", icon: NibrasTimetable },
      { href: "/analytics", label: "التحليلات", icon: TrendingUp },
      { href: "/today", label: "يوم الأستاذ", icon: NibrasToday },
      { href: "/weekly", label: "نشرة الأسبوع", icon: NibrasToday },
    ],
  },
  {
    label: "الوثائق الرسمية",
    items: [
      { href: "/curriculum", label: "المناهج", icon: NibrasInspection },
      { href: "/schedule", label: "التوزيع السنوي", icon: NibrasToday },
      { href: "/exam-builder", label: "التقويم التحصيلي", icon: NibrasInspection },
      { href: "/inspection", label: "ملف التفتيش", icon: NibrasInspection },
    ],
  },
  {
    label: "المراجع",
    items: [
      { href: "/bank", label: "بنك السندات", icon: NibrasLibrary },
      { href: "/community", label: "مكتبة المشاركة", icon: NibrasLibrary },
    ],
  },
  {
    label: "أدوات متقدمة",
    items: [
      { href: "/strategies-lab", label: "مختبر الاستراتيجيات", icon: NibrasCreate },
      { href: "/bem", label: "BEM", icon: NibrasInspection },
      { href: "/tools", label: "الأدوات", icon: Wrench },
      { href: "/studio", label: "استوديو الفيديو", icon: NibrasCreate },
      { href: "/pace", label: "ميزان التقدم", icon: TrendingUp },
    ],
  },
  {
    label: "النظام",
    items: [
      { href: "/settings", label: "الإعدادات", icon: NibrasSettings },
      { href: "/reserve", label: "حقيبة بلا أنترنت", icon: NibrasReserve },
      { href: "/backup", label: "حصة طارئة", icon: Wrench },
    ],
  },
];

const allNavItems = [...primaryNav, ...moreSections.flatMap(s => s.items)];

function CollapsibleSection({
  label,
  pathname,
  children,
}: {
  label: string;
  pathname: string;
  children: React.ReactNode;
}) {
  const childrenArray = React.Children.toArray(children) as React.ReactElement<{ href: string }>[];
  const hasActive = childrenArray.some((child) => pathname.startsWith(child.props.href));
  const [open, setOpen] = React.useState(hasActive);

  return (
    <div className="mb-1.5">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between px-3.5 pb-1 pt-3 text-xs font-bold tracking-wider text-ink-500 hover:text-brand-700"
      >
        <span>{label}</span>
        <span className="text-[11px]">{open ? "▲" : "▼"}</span>
      </button>
      {open && children}
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuthStore();
  const { push } = useToast();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [moreOpen, setMoreOpen] = React.useState(false);

  // إن كان المستخدم في أحد أقسام المزيد، افتحه تلقائيًا
  React.useEffect(() => {
    const inMore = moreSections.some(s => s.items.some(i => pathname.startsWith(i.href)));
    if (inMore) setMoreOpen(true);
  }, [pathname]);

  React.useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  async function handleLogout() {
    await logout();
    push({ tone: "info", title: "تم تسجيل الخروج" });
    router.push("/");
    router.refresh();
  }

  const initials = (user?.fullName ?? "م")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("");

  const sidebar = (
    <div className="flex h-full flex-col">
      <Link href="/dashboard" className="flex h-16 items-center border-b border-sand-200 px-4" aria-label="نبراس — لوحة التحكم">
        <NibrasLogo height={32} />
      </Link>
      <nav className="flex-1 space-y-1 overflow-y-auto p-3" aria-label="التنقل الجانبي">
        {/* ── 4 وجهات رئيسية — دائمًا ظاهرة ── */}
        {primaryNav.map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "group relative flex items-center gap-3 rounded-2xl px-3.5 py-3 transition-colors",
                active
                  ? "bg-brand-700 text-white shadow-soft"
                  : "text-ink-700 hover:bg-sand-100 hover:text-ink-900",
              )}
            >
              <span
                className={cn(
                  "absolute inset-y-2 start-0 w-1 rounded-full bg-gold-400 transition-opacity",
                  active ? "opacity-100" : "opacity-0",
                )}
                aria-hidden
              />
              <span className={cn(
                "flex size-9 shrink-0 items-center justify-center rounded-xl transition-colors",
                active ? "bg-white/15" : "bg-sand-100 group-hover:bg-white",
              )}>
                <item.icon className="size-5" aria-hidden />
              </span>
              <span className="text-sm font-bold">{item.label}</span>
            </Link>
          );
        })}

        {/* ── المزيد — يحوي المجالات المتقدمة ── */}
        <div className="mt-2">
          <button
            type="button"
            onClick={() => setMoreOpen(v => !v)}
            aria-expanded={moreOpen}
            className={cn(
              "flex w-full items-center justify-between rounded-2xl px-3.5 py-3 text-sm font-bold transition-colors",
              moreOpen ? "bg-sand-100 text-ink-900" : "text-ink-600 hover:bg-sand-100 hover:text-ink-900"
            )}
          >
            <span className="flex items-center gap-3">
              <span className="flex size-9 items-center justify-center rounded-xl bg-sand-100">
                <Wrench className="size-5" aria-hidden />
              </span>
              المزيد
            </span>
            <span className="text-xs">{moreOpen ? "▲" : "▼"}</span>
          </button>
          {moreOpen && (
            <div className="mt-2 space-y-1 border-t border-sand-100 pt-2">
              {moreSections.map((section) => (
                <CollapsibleSection key={section.label} label={section.label} pathname={pathname}>
                  {section.items.map((item) => {
                    const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-bold transition-colors",
                          active
                            ? "bg-brand-700 text-white shadow-soft"
                            : "text-ink-700 hover:bg-sand-100 hover:text-ink-900",
                        )}
                      >
                        <item.icon className="size-5 shrink-0" aria-hidden />
                        {item.label}
                      </Link>
                    );
                  })}
                </CollapsibleSection>
              ))}
            </div>
          )}
        </div>
      </nav>
      <div className="border-t border-sand-200 p-3">
        <Link
          href="/generate"
          className="flex items-center justify-center gap-2 rounded-xl bg-gold-500 px-4 py-2.5 text-sm font-bold text-brand-950 shadow-soft transition-colors hover:bg-gold-400"
        >
          <NibrasCreate className="size-4" aria-hidden />
          حضّر الحصة
        </Link>
      </div>
    </div>
  );

  return (
    <>
    <div className="min-h-screen bg-sand-50">
      {/* Sidebar ثابت على الشاشات الكبيرة */}
      <aside className="no-print fixed inset-y-0 start-0 z-30 hidden w-64 border-e border-sand-200 bg-white lg:block">
        {sidebar}
      </aside>

      {/* Sidebar للهاتف */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setMobileOpen(false)} aria-hidden />
          <aside className="no-print absolute inset-y-0 start-0 w-72 border-e border-sand-200 bg-white shadow-soft">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="إغلاق القائمة"
              className="absolute end-3 top-4 rounded-lg p-1.5 text-ink-500 hover:bg-sand-100"
            >
              <X className="size-5" aria-hidden />
            </button>
            {sidebar}
          </aside>
        </div>
      ) : null}

      <div className="lg:ms-64">
        {/* Top bar */}
        <header className="no-print sticky top-0 z-20 border-b border-sand-200 bg-sand-50/90 backdrop-blur">
        <span className="hairline-gold pointer-events-none absolute inset-x-0 -bottom-px" aria-hidden="true" />
        <OfflineBadge />
        <div className="flex h-16 items-center justify-between gap-3 px-4">
          <div className="flex min-w-0 items-center gap-2">
            <p className="min-w-0 truncate text-sm font-bold text-ink-900">
              {allNavItems.find((item) => pathname.startsWith(item.href))?.label ?? siteConfig.tagline}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="hidden items-center gap-2 rounded-xl border border-sand-200 bg-white px-3 py-1.5 sm:flex">
              <span className="flex size-7 items-center justify-center rounded-full bg-brand-100 text-xs font-black text-brand-800" aria-hidden>
                {initials}
              </span>
              <span className="max-w-36 truncate text-sm font-bold text-ink-900">
                {user?.fullName ?? "—"}
              </span>
            </div>
            <GlobalSearch />
            <ThemeToggle />
            <Button variant="ghost" size="icon" onClick={handleLogout} aria-label="تسجيل الخروج" title="تسجيل الخروج">
              <NibrasLogout aria-hidden />
            </Button>
          </div>
        </div>
        </header>

        <main id="main-content" className="app-bottom-clearance mx-auto max-w-6xl p-4 md:p-6 lg:p-8 lg:pb-8">
          {children}
        </main>
      </div>
    </div>
    {/* الشريط السفلي للهاتف */}
    <BottomNav onOpenMenu={() => setMobileOpen(true)} />
    <PwaRegister />
    </>
  );
}
