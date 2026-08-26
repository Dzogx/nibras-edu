"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/* ---------- Tabs ---------- */

export function Tabs({
  tabs,
  value,
  onValueChange,
  className,
  listClassName,
}: {
  tabs: { value: string; label: string; icon?: React.ReactNode; badge?: string | number }[];
  value: string;
  onValueChange: (value: string) => void;
  className?: string;
  listClassName?: string;
}) {
  return (
    <div className={cn("w-full", className)}>
      <div
        role="tablist"
        aria-label="أقسام المورد"
        className={cn(
          "flex gap-1 overflow-x-auto rounded-xl border border-sand-200 bg-white p-1 shadow-soft",
          listClassName,
        )}
      >
        {tabs.map((tab) => {
          const active = tab.value === value;
          return (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onValueChange(tab.value)}
              className={cn(
                "flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold transition-colors",
                active
                  ? "bg-brand-700 text-white shadow-soft"
                  : "text-ink-500 hover:bg-sand-100 hover:text-ink-900",
              )}
            >
              {tab.icon}
              {tab.label}
              {tab.badge !== undefined && tab.badge !== "" ? (
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.5 text-[10px] font-bold",
                    active ? "bg-white/20 text-white" : "bg-sand-200 text-ink-700",
                  )}
                >
                  {tab.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- Stepper ---------- */

export function Stepper({
  steps,
  current,
  className,
}: {
  steps: { id: string; label: string }[];
  current: number;
  className?: string;
}) {
  return (
    <ol className={cn("flex items-center gap-1 overflow-x-auto pb-1", className)} aria-label="مراحل الإنشاء">
      {steps.map((step, i) => {
        const state = i < current ? "done" : i === current ? "current" : "todo";
        return (
          <li key={step.id} className="flex shrink-0 items-center gap-1" aria-current={state === "current" ? "step" : undefined}>
            <div
              className={cn(
                "flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-bold transition-colors",
                state === "done" && "border-brand-300 bg-brand-50 text-brand-800",
                state === "current" && "border-brand-700 bg-brand-700 text-white shadow-soft",
                state === "todo" && "border-sand-300 bg-white text-ink-500",
              )}
            >
              <span
                className={cn(
                  "flex size-5 items-center justify-center rounded-full text-[11px]",
                  state === "done" && "bg-brand-200 text-brand-900",
                  state === "current" && "bg-white/20 text-white",
                  state === "todo" && "bg-sand-100 text-ink-500",
                )}
              >
                {i + 1}
              </span>
              {step.label}
            </div>
            {i < steps.length - 1 ? (
              <span className={cn("h-px w-4", i < current ? "bg-brand-400" : "bg-sand-300")} aria-hidden />
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
