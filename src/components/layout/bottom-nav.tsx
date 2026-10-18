"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  NibrasToday,
  NibrasLessons,
  NibrasCreate,
  NibrasExam,
  NibrasGradebook,
  NibrasMore,
} from "@/components/icons/nibras";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/today", label: "اليوم", icon: NibrasToday },
  { href: "/lessons", label: "الدروس", icon: NibrasLessons },
  { href: "/exam-builder", label: "اختبار", icon: NibrasExam },
  { href: "/gradebook", label: "الدفتر", icon: NibrasGradebook },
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
      <div className="mx-auto grid max-w-md grid-cols-6 items-end px-1.5">
        {TABS.slice(0, 2).map((tab) => (
          <BottomLink key={tab.href} {...tab} active={isActive(tab.href)} />
        ))}

        <Link
          href="/generate"
          aria-label="إنشاء حزمة تعليمية جديدة"
          className="relative flex flex-col items-center justify-end pb-1.5 pt-2 nb-lift"
        >
          <span
            className={cn(
              "flex size-13 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-[0_8px_20px_-6px_rgba(13,148,136,.55)]",
            )}
            aria-hidden
          >
            <NibrasCreate className="size-6" />
          </span>
          <span className="mt-1 text-xs font-bold text-brand-800">إنشاء</span>
        </Link>

        {TABS.slice(2).map((tab) => (
          <BottomLink key={tab.href} {...tab} active={isActive(tab.href)} />
        ))}

        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="المزيد من الأقسام"
          className="relative flex flex-col items-center gap-1 pb-2 pt-2.5 text-ink-500 nb-lift hover:text-brand-700"
        >
          <NibrasMore className="size-6" aria-hidden />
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
        "relative flex flex-col items-center gap-1 pb-2.5 pt-3 nb-lift",
        active ? "text-brand-700" : "text-ink-500 hover:text-brand-700",
      )}
    >
      <span
        className={cn(
          "absolute top-0 h-1 rounded-full bg-gold-400 transition-[width] duration-200",
          active ? "w-6" : "w-0",
        )}
        aria-hidden
      />
      <Icon className="size-6" aria-hidden />
      <span className="text-xs font-bold">{label}</span>
    </Link>
  );
}
