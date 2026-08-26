"use client";

import * as React from "react";
import { CheckCircle2, Circle, Loader2, SkipForward, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import { generationStages, stageLabels, type GenerationStage } from "@/schemas/api";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/card";

/* ============================================================
 * عرض مراحل التوليد — تجربة تقدم حقيقية بدل Spinner
 * ============================================================ */

export type StageState = "pending" | "running" | "done" | "skipped";

export interface GenerationProgressProps {
  stages: Record<GenerationStage, StageState>;
  error: string | null;
  onRetry: () => void;
  onCancel: () => void;
}

export function GenerationProgress({ stages, error, onRetry, onCancel }: GenerationProgressProps) {
  const visible = generationStages;
  const doneCount = visible.filter((s) => stages[s] === "done" || stages[s] === "skipped").length;
  const percent = Math.round((doneCount / visible.length) * 100);

  return (
    <div className="mx-auto max-w-xl">
      <div className="text-center">
        <div className="relative mx-auto mb-6 size-24">
          <div className="absolute inset-0 rounded-full border-4 border-sand-200" aria-hidden />
          <div
            className="absolute inset-0 animate-spin rounded-full border-4 border-transparent border-t-brand-600"
            style={{ animationDuration: "1.6s" }}
            aria-hidden
          />
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-xl font-black text-brand-800">{error ? "!" : `${percent}%`}</span>
          </div>
        </div>
        <h2 className={cn("text-xl font-black", error ? "text-red-700" : "text-ink-900")}>
          {error ? "تعذّر إكمال التوليد" : "جارٍ بناء حزمتك التعليمية"}
        </h2>
        <p className="mt-1 text-sm text-ink-500">
          {error
            ? "يمكنك إعادة المحاولة — كل ما أُنشئ حتى الآن محفوظ في دروسك."
            : "تُبنى الموارد واحدة تلو الأخرى وستُحفظ تلقائيًا في مكتبتك"}
        </p>
      </div>

      <div className="mt-6">
        <Progress value={percent} label="تقدم التوليد" />
      </div>

      <ol className="mt-6 space-y-1.5" aria-label="مراحل التوليد">
        {visible.map((stage) => {
          const state = stages[stage];
          return (
            <li
              key={stage}
              className={cn(
                "flex items-center gap-3 rounded-xl border px-4 py-2.5 text-sm font-semibold transition-all",
                state === "running" && "border-brand-300 bg-brand-50 text-brand-900",
                state === "done" && "border-emerald-200 bg-emerald-50/60 text-emerald-900",
                state === "skipped" && "border-sand-200 bg-sand-50 text-ink-500",
                state === "pending" && "border-transparent text-ink-500",
              )}
            >
              {state === "running" ? (
                <Loader2 className="size-5 shrink-0 animate-spin text-brand-700" aria-hidden />
              ) : state === "done" ? (
                <CheckCircle2 className="size-5 shrink-0 text-emerald-600" aria-hidden />
              ) : state === "skipped" ? (
                <SkipForward className="size-5 shrink-0 text-ink-500" aria-hidden />
              ) : (
                <Circle className="size-5 shrink-0 text-sand-300" aria-hidden />
              )}
              <span className={cn(state === "running" && "font-bold")}>{stageLabels[stage]}</span>
            </li>
          );
        })}
      </ol>

      {error ? (
        <div className="mt-6 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4">
          <TriangleAlert className="size-5 shrink-0 text-red-600" aria-hidden />
          <div className="flex-1">
            <p className="text-sm font-bold text-red-800">{error}</p>
            <div className="mt-3 flex gap-2">
              <Button size="sm" onClick={onRetry}>
                إعادة المحاولة
              </Button>
              <Button size="sm" variant="outline" onClick={onCancel}>
                الرجوع للمعالج
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <p className="mt-6 text-center text-xs text-ink-500">
          يمكنك إغلاق هذه الصفحة بأمان — الموارد المكتملة تُحفظ لحظيًا
        </p>
      )}
    </div>
  );
}
