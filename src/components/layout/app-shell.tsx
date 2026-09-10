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
  NibrasSnapshot,
  NibrasSettings,
  NibrasMore,
  NibrasLogout,
  NibrasHelp,
} from "@/components/icons/nibras";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth";
import { useToast } from "@/components/ui/toast";
import { siteConfig } from "@/config/site";
import { OfflineBadge } from "@/components/layout/offline-badge";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { GlobalSearch } from "@/components/layout/global-search";
import { BottomNav } from "@/components/layout/bottom-nav";
import { PwaRegister } from "@/components/layout/pwa-register";

/* الأقسام المفهرسة — راحة العين في قائمة طويلة */
const navSections: {
  label: string;
  collapsed?: boolean;
  items: { href: string; label: string; icon: typeof NibrasToday }[];
}[] = [
  /* ── اليوميات — ما يستعمله الأستاذ كل صباح ── */
  {
    label: "اليوم",
    items: [
      { href: "/today", label: "يوم الأستاذ", icon: NibrasToday },
      { href: "/generate", label: "إنشاء مورد", icon: NibrasCreate },
      { href: "/lessons", label: "دروسي", icon: NibrasLessons },
    ],
  },
  /* ── القسم — التسيير اليومي ── */
  {
    label: "القسم",
    items: [
      { href: "/gradebook", label: "دفتر التنقيط", icon: NibrasGradebook },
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
  /* ── الأمان ── */
  {
    label: "الأمان",
    items: [{ href: "/reserve", label: "الاحتياطي التربوي", icon: NibrasReserve }],
  },
  /* ── المراجع — مطوية افتراضيًا (تُفتح عند الحاجة) ── */
  {
    label: "المراجع والمكتبة",
    collapsed: true,
    items: [
      { href: "/library", label: "مكتبتي", icon: NibrasLibrary },
      { href: "/community", label: "مكتبة المشاركة", icon: NibrasLibrary },
      { href: "/bank", label: "بنك السندات", icon: NibrasLibrary },
      { href: "/strategies", label: "استراتيجيات النشط", icon: NibrasCreate },
      { href: "/bem", label: "مختبر BEM", icon: NibrasInspection },
      { href: "/curriculum", label: "المناهج", icon: NibrasInspection },
    ],
  },
  /* ── الحساب ── */
  {
    label: "الحساب",
    items: [
      { href: "/dashboard", label: "الإحصائيات", icon: NibrasSnapshot },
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
        <p className="px-3.5 pb-1 pt-3 text-[10px] font-black tracking-wider text-ink-500/70">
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
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between px-3.5 pb-1 pt-3 text-[10px] font-black tracking-wider text-ink-500/70 hover:text-brand-700"
      >
        <span>{label}</span>
        <span className="text-[9px]">{open ? "▲" : "▼"}</span>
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
      <Link href="/dashboard" className="flex h-16 items-center gap-2.5 border-b border-sand-200 px-5">
        <span className="flex size-10 items-center justify-center rounded-xl bg-brand-700 shadow-soft" aria-hidden>
          {/* رمز نبراس — النون الشريطية والجوهرة (هوية v1.1) */}
          <svg viewBox="0 0 32 32" className="size-7" role="img" aria-hidden>
            <path d="M 8.5 12.5 C 8.5 21.5, 11 26, 15.5 26 C 20 26, 23 21.5, 23 12.5 L 23 28.5"
                  fill="none" stroke="#f5f2ea" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round"/>
            <polygon points="10.8,7.1 14.2,7.1 15.75,3.0" fill="#b45309"/>
            <polygon points="14.2,7.1 17.3,7.1 15.75,3.0" fill="#d97706"/>
            <polygon points="17.3,7.1 20.7,7.1 15.75,3.0" fill="#f59e0b"/>
            <polygon points="14.2,7.1 17.3,7.1 18.9,9.6 12.6,9.6" fill="#d97706"/>
            <polygon points="10.8,7.1 14.2,7.1 12.6,9.6" fill="#b45309"/>
            <polygon points="17.3,7.1 20.7,7.1 18.9,9.6" fill="#f59e0b"/>
          </svg>
        </span>
        <span className="flex flex-col leading-tight">
          <span className="font-black text-ink-900">{siteConfig.nameAr}</span>
          <span className="text-[10px] font-bold text-brand-700">{siteConfig.name}</span>
        </span>
      </Link>
      <nav className="flex-1 space-y-0.5 overflow-y-auto p-3" aria-label="التنقل الجانبي">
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
      </nav>
      <div className="border-t border-sand-200 p-3">
        <Link
          href="/generate"
          className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-brand-700 to-brand-600 px-4 py-2.5 text-sm font-bold text-white shadow-soft transition-opacity hover:opacity-90"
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
        <OfflineBadge />
        <div className="flex h-16 items-center justify-between gap-3 px-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="فتح القائمة"
              className="rounded-xl border border-sand-300 bg-white p-2 text-ink-700 hover:bg-sand-100 lg:hidden"
            >
              <NibrasMore className="size-5" aria-hidden />
            </button>
            <p className="hidden text-sm font-bold text-ink-700 md:block">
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
            <a href="/help" target="_blank" rel="noopener noreferrer" aria-label="دليل الاستخدام" title="دليل الاستخدام"
               className="flex size-10 items-center justify-center rounded-xl text-ink-500 transition-colors hover:bg-sand-100 hover:text-brand-700">
              <NibrasHelp className="size-5" aria-hidden />
            </a>
            <Button variant="ghost" size="icon" onClick={handleLogout} aria-label="تسجيل الخروج" title="تسجيل الخروج">
              <NibrasLogout aria-hidden />
            </Button>
          </div>
        </div>
        </header>

        <main id="main-content" className="mx-auto max-w-6xl p-4 pb-28 md:p-6 md:pb-28 lg:p-8 lg:pb-8">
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
