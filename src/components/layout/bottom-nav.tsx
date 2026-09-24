"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  Layers,
  LayoutDashboard,
  Menu,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";

/* ============================================================
 * الشريط السفلي للهاتف — 5 وجهات (النموذج الذهني للأستاذ)
 * الرئيسية · دروسي · حضّر الحصة (مرتفع) · مكتبتي · المزيد
 * ============================================================ */

const LEFT_TABS = [
  { href: "/dashboard", label: "الرئيسية", icon: LayoutDashboard },
  { href: "/lessons", label: "دروسي", icon: BookOpen },
];

const RIGHT_TABS = [
  { href: "/library", label: "مكتبتي", icon: Layers },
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
      <div className="mx-auto grid max-w-md grid-cols-5 items-end px-1.5">
        {LEFT_TABS.map((tab) => (
          <BottomLink key={tab.href} {...tab} active={isActive(tab.href)} />
        ))}

        {/* حضّر الحصة — قلب نبراس */}
        <Link
          href="/generate"
          aria-label="حضّر الحصة"
          aria-current={isActive("/generate") ? "page" : undefined}
          className="relative flex flex-col items-center justify-end pb-1.5 pt-2"
        >
          <span
            className={cn(
              "flex size-13 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-[0_8px_20px_-6px_rgba(13,148,136,.55)] transition-transform active:scale-95",
              isActive("/generate") && "ring-2 ring-gold-400 ring-offset-2 ring-offset-sand-50"
            )}
            aria-hidden
          >
            <Sparkles className="size-6" />
          </span>
          <span className={cn("mt-1 text-xs font-bold", isActive("/generate") ? "text-brand-800" : "text-brand-800")}>حضّر الحصة</span>
        </Link>

        {RIGHT_TABS.map((tab) => (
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
          <span className="text-xs font-bold">المزيد</span>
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
      <span className="text-xs font-bold">{label}</span>
    </Link>
  );
}
