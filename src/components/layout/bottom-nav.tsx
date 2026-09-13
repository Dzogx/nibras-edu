"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  ClipboardList,
  LayoutDashboard,
  Layers,
  Menu,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";

/* ============================================================
 * الشريط السفلي للهاتف — تنقل أصيل بخمس لمسات ثابتة
 * اليوم · دروسي · إنشاء (زر مرتفع) · الدفتر · المزيد
 * يختفي على الشاشات الكبيرة (الشريط الجانبي يكفيها).
 * ============================================================ */

const TABS = [
  { href: "/dashboard", label: "الرئيسية", icon: LayoutDashboard },
  { href: "/lessons", label: "الدروس", icon: BookOpen },
  { href: "/library", label: "الموارد", icon: Layers },
  { href: "/gradebook", label: "النتائج", icon: ClipboardList },
];

export function BottomNav({ onOpenMenu }: { onOpenMenu: () => void }) {
  const pathname = usePathname();

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

  return (
    <nav
      aria-label="التنقل السفلي"
      className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-sand-200 bg-sand-50/95 backdrop-blur-md lg:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)", minHeight: "var(--nb-nav-h)" }}
    >
      {/* 6 عناصر في 6 أعمدة — صف واحد دائمًا (كانت 6 في 5 أعمدة فتنزل «المزيد» لصف ثانٍ ويتمدد الشريط) */}
      <div className="mx-auto grid max-w-md grid-cols-6 items-end px-1.5">
        {TABS.slice(0, 2).map((tab) => (
          <BottomLink key={tab.href} {...tab} active={isActive(tab.href)} />
        ))}

        {/* زر الإنشاء المرتفع — قلب نبراس */}
        <Link
          href="/generate"
          aria-label="إنشاء حزمة تعليمية جديدة"
          className="relative flex flex-col items-center justify-end pb-1.5 pt-2"
        >
          <span
            className={cn(
              "flex size-13 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-[0_8px_20px_-6px_rgba(13,148,136,.55)] transition-transform active:scale-95",
            )}
            aria-hidden
          >
            <Sparkles className="size-6" />
          </span>
          <span className="mt-1 text-[11.5px] font-bold text-brand-800">إنشاء</span>
        </Link>

        {TABS.slice(2).map((tab) => (
          <BottomLink key={tab.href} {...tab} active={isActive(tab.href)} />
        ))}

        {/* المزيد — يفتح الشريط الجانبي الكامل */}
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="المزيد من الأقسام"
          className="relative flex flex-col items-center gap-1 pb-2 pt-2.5 text-ink-500 transition-colors hover:text-brand-700"
        >
          <span className="absolute top-0 h-1 w-6 rounded-full bg-transparent" aria-hidden />
          <Menu className="size-6" aria-hidden />
          <span className="text-[11.5px] font-bold">المزيد</span>
        </button>
      </div>
    </nav>
  );
}

function BottomLink({
  href,
  label,
  icon: Icon,
  active,
}: {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative flex flex-col items-center gap-1 pb-2.5 pt-3 transition-colors",
        active ? "text-brand-700" : "text-ink-500 hover:text-brand-700",
      )}
    >
      <span
        className={cn(
          "absolute top-0 h-1 rounded-full bg-brand-700 transition-all",
          active ? "w-6" : "w-0",
        )}
        aria-hidden
      />
      <Icon className="size-6" aria-hidden />
      <span className="text-[11.5px] font-bold">{label}</span>
    </Link>
  );
}
