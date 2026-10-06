"use client";

import * as React from "react";
import dynamic from "next/dynamic";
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
  NibrasSnapshot,
  NibrasSettings,
  NibrasLogout,
} from "@/components/icons/nibras";
import { X,
  TrendingUp,
  Wrench, LayoutDashboard, HelpCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth";
import { useToast } from "@/components/ui/toast";
import { siteConfig } from "@/config/site";
import { NibrasLogo } from "@/components/brand/logo";
import { OfflineBadge } from "@/components/layout/offline-badge";
import { ThemeToggle } from "@/components/layout/theme-toggle";
/* البحث الشامل جزيرة ثقيلة — تُحمَّل عميلًا عند الحاجة فقط */
const GlobalSearch = dynamic(() => import("@/components/layout/global-search").then((m) => m.GlobalSearch), {
  ssr: false,
  loading: () => null,
});
import { BottomNav } from "@/components/layout/bottom-nav";
import { PwaRegister } from "@/components/layout/pwa-register";

/* الأقسام المفهرسة — راحة العين في قائمة طويلة */
const navSections: {
  label: string;
  collapsed?: boolean;
  items: { href: string; label: string; icon: React.ComponentType<{ className?: string }> }[];
}[] = [
  /* ── اليوميات — ما يستعمله الأستاذ كل صباح ── */
  {
    label: "اليوم",
    items: [
      { href: "/today", label: "يوم الأستاذ", icon: NibrasToday },
      { href: "/weekly", label: "نشرة الأسبوع", icon: NibrasToday },
      { href: "/backup", label: "حصة طارئة", icon: Wrench },
      { href: "/tools", label: "أدوات الأستاذ", icon: Wrench },
      { href: "/pace", label: "ميزان التقدم", icon: TrendingUp },
      { href: "/guide", label: "دليل الأستاذ", icon: HelpCircle },
      { href: "/generate", label: "إنشاء مورد", icon: NibrasCreate },
      { href: "/studio", label: "استوديو الفيديو", icon: NibrasCreate },
      { href: "/strategies-lab", label: "مختبر الاستراتيجيات", icon: NibrasCreate },
      { href: "/lessons", label: "دروسي", icon: NibrasLessons },
    ],
  },
  /* ── القسم — التسيير اليومي ── */
  {
    label: "القسم",
    items: [
      { href: "/gradebook", label: "دفتر التنقيط", icon: NibrasGradebook },
      { href: "/analytics", label: "تحليلات الفصل", icon: TrendingUp },
      { href: "/timetable", label: "الجدول الأسبوعي", icon: NibrasTimetable },
    ],
  },
  /* ── الوثائق الرسمية ── */
  {
    label: "الوثائق الرسمية",
    items: [
      { href: "/inspection", label: "ملف التفتيش", icon: NibrasInspection },
      { href: "/exam-builder", label: "اختبار الفصل", icon: NibrasInspection },
      { href: "/schedule", label: "التوزيع السنوي", icon: NibrasToday },
    ],
  },
  /* ── مساعدة ─ */
  {
    label: "مساعدة",
    items: [{ href: "/help", label: "دليل الأستاذ", icon: NibrasLibrary }],
  },
  /* ── الأمان ── */
  {
    label: "الأمان",
    items: [{ href: "/reserve", label: "حقيبة بلا أنترنت", icon: NibrasReserve }],
  },
  /* ── المراجع — مطوية افتراضيًا (تُفتح عند الحاجة) ── */
  {
    label: "المراجع والمكتبة",
    collapsed: true,
    items: [
      { href: "/library", label: "مكتبتي", icon: NibrasLibrary },
      { href: "/community", label: "مكتبة المشاركة", icon: NibrasLibrary },
      { href: "/bank", label: "بنك السندات", icon: NibrasLibrary },

      { href: "/bem", label: "مختبر BEM", icon: NibrasInspection },
      { href: "/curriculum", label: "المناهج", icon: NibrasInspection },
    ],
  },
  /* ── الحساب ── */
  {
    label: "الحساب",
    items: [
      { href: "/dashboard", label: "لوحتي", icon: NibrasSnapshot },
      { href: "/settings", label: "الإعدادات", icon: NibrasSettings },
    ],
  },
];

const navItems = navSections.flatMap((s) => s.items);

/** قسم قابل للطي — المراجع مطوية افتراضيًا لتخفيف القائمة */
function CollapsibleSection({
  label,
  collapsed,
  pathname,
  children,
}: {
  label: string;
  collapsed: boolean;
  pathname: string;
  children: React.ReactNode;
}) {
  /* إن كان المستخدم في صفحة من هذا القسم → مفتوح تلقائيًا */
  const childrenArray = React.Children.toArray(children) as React.ReactElement<{ href: string }>[];
  const hasActive = childrenArray.some((child) => pathname.startsWith(child.props.href));
  const [open, setOpen] = React.useState(!collapsed || hasActive);

  if (!collapsed) {
    return (
      <div className="mb-1.5">
        <p className="px-3.5 pb-1 pt-3 text-xs font-bold tracking-wider text-ink-500">
          {label}
        </p>
        {children}
      </div>
    );
  }

  return (
    <div className="mb-1.5">
      <button
        type="button"
        aria-label="تبديل القائمة الجانبية"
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

  /* ═══ الوضع المبسّط — منصة لا نظام: 5 وجهات فقط للأساتذة ═══
   * v1.1: بلا تلميحات فرعية — التنقل هادئ: أيقونة + اسم، والمؤشر الذهبي للنشط */
  const SIMPLE_NAV = [
    { href: "/dashboard", label: "الرئيسية", icon: LayoutDashboard },
    { href: "/generate", label: "حضّر درسًا", icon: NibrasCreate },
    { href: "/studio", label: "الاستوديو", icon: NibrasCreate },
    { href: "/strategies-lab", label: "الاستراتيجيات", icon: NibrasCreate },
    { href: "/lessons", label: "دروسي", icon: NibrasLessons },
    { href: "/library", label: "مكتبتي", icon: NibrasLibrary },
    { href: "/settings", label: "الإعدادات", icon: NibrasSettings },
  ];
  const [navMode, setNavMode] = React.useState<"simple" | "full">("simple");
  React.useEffect(() => {
    try {
      const saved = localStorage.getItem("nibras_nav_mode");
      if (saved === "full" || saved === "simple") setNavMode(saved);
    } catch { /* لا شيء */ }
  }, []);
  const switchNavMode = (mode: "simple" | "full") => {
    setNavMode(mode);
    try { localStorage.setItem("nibras_nav_mode", mode); } catch { /* لا شيء */ }
  };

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
        {navMode === "simple" ? (
          <>
            {SIMPLE_NAV.map((item) => {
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
                  {/* شريط ذهبي على الحافة — بصمة «أين أنت الآن» */}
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
            <div className="mt-5 rounded-2xl border border-dashed border-sand-300 bg-sand-50 p-3.5">
              <p className="text-xs leading-relaxed text-ink-500">
                هذا هو <b className="text-ink-700">الوضع المبسّط</b> — أساسيات عملك في خمس خطوات.
                أدوات أكثر (دفتر التنقيط، الجدول، التفتيش، الاحتياطي…) في الوضع الكامل.
              </p>
              <button
                type="button"
                onClick={() => switchNavMode("full")}
                className="mt-2.5 w-full rounded-xl border border-brand-300 bg-white py-2.5 text-xs font-bold text-brand-800 transition-colors hover:bg-brand-50"
              >
                إظهار كل الأقسام ←
              </button>
            </div>
          </>
        ) : (
          <>
            {navSections.map((section) => (
              <CollapsibleSection key={section.label} label={section.label} collapsed={section.collapsed ?? false} pathname={pathname}>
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
            <button
              type="button"
              onClick={() => switchNavMode("simple")}
              className="mt-3 w-full rounded-xl border border-sand-300 bg-white py-2.5 text-xs font-bold text-ink-600 transition-colors hover:bg-sand-50"
            >
              العودة إلى الوضع المبسّط
            </button>
          </>
        )}
      </nav>
      <div className="border-t border-sand-200 p-3">
        <Link
          href="/generate"
          className="flex items-center justify-center gap-2 rounded-xl bg-gold-500 px-4 py-2.5 text-sm font-bold text-brand-950 shadow-soft transition-colors hover:bg-gold-400"
        >
          <NibrasCreate className="size-4" aria-hidden />
          حزمة تعليمية جديدة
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
            {/* اسم القسم الحالي — يغني عن زر القائمة المكرر (المزيد في الشريط السفلي يفتحها) */}
            <p className="min-w-0 truncate text-sm font-bold text-ink-900">
              {navItems.find((item) => pathname.startsWith(item.href))?.label ?? siteConfig.tagline}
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
