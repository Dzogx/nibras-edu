"use client";

import { CheckCircle2, AlertTriangle, Clock, Award, Upload } from "lucide-react";
import { cn } from "@/lib/utils";
import type { DisplayStatus } from "@/lib/document-lifecycle";

/* ============================================================
 * Nibras — لغة دورة الحياة الموحدة
 * مولّد → متحقق → يحتاج مراجعة → معتمد → مُصدّر
 * كل حالة: أيقونة + نص + لون دلالي — لا لون وحده
 * ============================================================ */

type _LifecycleKey = DisplayStatus | "generated" | "exported";

interface LifecycleConfig {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  cls: string;
}

const LIFECYCLE_MAP: Record<string, LifecycleConfig> = {
  awaiting: { label: "مولّد", icon: Clock, cls: "border-sand-300 bg-sand-50 text-ink-600" },
  generated: { label: "مولّد", icon: Clock, cls: "border-sand-300 bg-sand-50 text-ink-600" },
  draft: { label: "مولّد", icon: Clock, cls: "border-sand-300 bg-sand-50 text-ink-600" },
  validated: { label: "متحقق", icon: CheckCircle2, cls: "border-emerald-200 bg-emerald-50 text-emerald-700" },
  needs_review: { label: "يحتاج مراجعة", icon: AlertTriangle, cls: "border-amber-200 bg-amber-50 text-amber-800" },
  approved: { label: "معتمد", icon: Award, cls: "border-emerald-300 bg-emerald-600 text-white" },
  exported: { label: "مُصدّر", icon: Upload, cls: "border-sky-200 bg-sky-50 text-sky-700" },
};

export function LifecycleBadge({
  status,
  size = "sm",
  showIcon = true,
  className,
}: {
  status: string;
  size?: "sm" | "md";
  showIcon?: boolean;
  className?: string;
}) {
  const cfg = LIFECYCLE_MAP[status] ?? LIFECYCLE_MAP.awaiting!;
  const Icon = cfg.icon;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border font-bold",
        size === "sm" ? "px-2.5 py-1 text-xs" : "px-3 py-1.5 text-sm",
        cfg.cls,
        className
      )}
    >
      {showIcon && <Icon className={size === "sm" ? "size-3" : "size-4"} aria-hidden />}
      {cfg.label}
    </span>
  );
}

export function ValidationHint({ status }: { status: string }) {
  const hints: Record<string, string> = {
    validated: "✓ متحقق آليًا — بانتظار اعتماد الأستاذ",
    needs_review: "⚠ يحتاج مراجعة — راجع القضايا قبل الاعتماد",
    approved: "✓ معتمد من الأستاذ — جاهز للتصدير",
    exported: "⬆ مُصدّر — تم التصدير",
    awaiting: "✎ مولّد — بانتظار التحقق",
    generated: "✎ مولّد — بانتظار التحقق",
    draft: "✎ مسودة",
  };
  return <span className="text-xs text-ink-500">{hints[status] ?? hints.awaiting}</span>;
}
