"use client";

import * as React from "react";
import { create } from "zustand";
import { AlertCircle, CheckCircle2, Info, X, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";

/* ---------- Toaster (إشعارات) ---------- */

export type ToastTone = "success" | "error" | "info" | "warning";

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone: ToastTone;
  action?: { label: string; onClick: () => void };
  /** وقت الدفع — نافذة منع التكرار */
  createdAt?: number;
}

interface ToastStore {
  toasts: ToastItem[];
  push: (toast: Omit<ToastItem, "id">) => string;
  dismiss: (id: string) => void;
}

/** نافذة منع التكرار: نفس العنوان والنبرة خلال 2.5 ثانية = إشعار واحد */
const TOAST_DEDUP_MS = 2500;
/** أقصى إشعارات مرئية دفعة واحدة */
const TOAST_MAX = 4;

export const useToastStore = create<ToastStore>((set, get) => ({
  toasts: [],
  push: (toast) => {
    const now = Date.now();
    const dup = [...get().toasts]
      .reverse()
      .find(
        (t) =>
          t.title === toast.title &&
          t.tone === toast.tone &&
          now - (t.createdAt ?? 0) < TOAST_DEDUP_MS,
      );
    if (dup) return dup.id;
    const id = Math.random().toString(36).slice(2, 9);
    set((state) => ({
      toasts: [...state.toasts, { ...toast, id, createdAt: now }].slice(-TOAST_MAX),
    }));
    return id;
  },
  dismiss: (id) => set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),
}));

/** hook للاستعمال في المكونات */
export function useToast() {
  return useToastStore();
}

const toneStyles: Record<ToastTone, { icon: React.ReactNode; classes: string }> = {
  success: {
    icon: <CheckCircle2 className="size-5 text-emerald-600" aria-hidden />,
    classes: "border-emerald-200",
  },
  error: {
    icon: <AlertCircle className="size-5 text-red-600" aria-hidden />,
    classes: "border-red-200",
  },
  warning: {
    icon: <AlertTriangle className="size-5 text-amber-500" aria-hidden />,
    classes: "border-amber-200",
  },
  info: {
    icon: <Info className="size-5 text-brand-600" aria-hidden />,
    classes: "border-brand-200",
  },
};

export function Toaster() {
  const { toasts, dismiss } = useToastStore();

  React.useEffect(() => {
    if (toasts.length === 0) return;
    const timers = toasts.map((toast) => {
      if (toast.tone === "error") return null; // الأخطاء تبقى حتى الإغلاق
      return setTimeout(() => dismiss(toast.id), 5000);
    });
    return () => timers.forEach((timer) => timer && clearTimeout(timer));
  }, [toasts, dismiss]);

  return (
    <div
      className="pointer-events-none fixed bottom-4 start-4 z-[100] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2"
      role="region"
      aria-label="الإشعارات"
    >
      <div aria-live="polite" className="contents">
        {toasts.map((toast) => {
          const tone = toneStyles[toast.tone];
          return (
            <div
              key={toast.id}
              className={cn(
                "pointer-events-auto flex items-start gap-3 rounded-2xl border bg-white p-4 shadow-soft animate-fade-up",
                tone.classes,
              )}
            >
              {tone.icon}
              <div className="flex-1">
                <p className="text-sm font-bold text-ink-900">{toast.title}</p>
                {toast.description ? (
                  <p className="mt-0.5 text-xs leading-relaxed text-ink-500">{toast.description}</p>
                ) : null}
                {toast.action ? (
                  <button
                    type="button"
                    onClick={() => {
                      toast.action?.onClick();
                      dismiss(toast.id);
                    }}
                    className="mt-2 text-xs font-bold text-brand-700 hover:underline"
                  >
                    {toast.action.label}
                  </button>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                aria-label="إغلاق الإشعار"
                className="rounded-lg p-1 text-ink-500 hover:bg-sand-100"
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
