"use client";

import * as React from "react";
import { FileText, GitBranch, Lightbulb, ListChecks, Users, ClipboardList } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox, Label } from "@/components/ui/form-controls";
import { useWizardStore } from "@/stores/wizard";
import { teachingStrategies, strategyLabels, strategyDescriptions } from "@/data/strategies";

/* ============================================================
 * المرحلة 4: الاستراتيجية + اختيار المخرجات
 * ============================================================ */

export function StrategyStep() {
  const { input, patchInput } = useWizardStore();
  const strategyMode = input.strategyMode ?? "auto";
  const selected = input.strategy ?? "ai_choice";
  const resources = input.resources ?? {
    lessonPlan: true,
    activeCard: true,
    mindMap: true,
    activities: true,
    formative: true,
    exam: true,
    rubric: true,
    summaryKeyTerms: true,
  };

  const outputOptions = [
    { key: "lessonPlan" as const, label: "مذكرة درس كاملة", icon: FileText },
    { key: "activeCard" as const, label: "بطاقة تعلم نشط", icon: Users },
    { key: "mindMap" as const, label: "خريطة ذهنية", icon: GitBranch },
    { key: "activities" as const, label: "أنشطة صفية", icon: Lightbulb },
    { key: "formative" as const, label: "تقويم تكويني", icon: ClipboardList },
    { key: "exam" as const, label: "اختبار", icon: ListChecks },
    { key: "rubric" as const, label: "شبكة تقييم", icon: ListChecks },
  ];

  return (
    <div className="space-y-6">
      {/* الاستراتيجية */}
      <div>
        <Label>استراتيجية التدريس</Label>
        <div className="grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => patchInput({ strategyMode: "auto" })}
            aria-pressed={strategyMode === "auto"}
            className={`rounded-xl border p-3 text-start transition-colors ${strategyMode === "auto" ? "border-brand-700 bg-brand-50" : "border-sand-300 bg-white hover:bg-sand-50"}`}
          >
            <p className="text-sm font-bold text-ink-900">🤖 اقترح لي أفضل استراتيجية لهذا الدرس</p>
            <p className="mt-0.5 text-xs text-ink-500">يختار المحرك الاستراتيجية الأنسب للمادة والمستوى</p>
          </button>
          {teachingStrategies
            .filter((s) => s !== "ai_choice")
            .map((strategy) => (
              <button
                key={strategy}
                type="button"
                onClick={() => patchInput({ strategyMode: "manual", strategy })}
                aria-pressed={strategyMode === "manual" && selected === strategy}
                className={`rounded-xl border p-3 text-start transition-colors ${
                  strategyMode === "manual" && selected === strategy
                    ? "border-brand-700 bg-brand-50"
                    : "border-sand-300 bg-white hover:bg-sand-50"
                }`}
              >
                <p className="text-sm font-bold text-ink-900">{strategyLabels[strategy]}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-ink-500">
                  {strategyDescriptions[strategy]}
                </p>
              </button>
            ))}
        </div>
      </div>

      {/* المخرجات */}
      <div>
        <Label>الموارد المطلوب توليدها</Label>
        <Card>
          <CardContent className="grid gap-2 p-4 sm:grid-cols-2 lg:grid-cols-3">
            {outputOptions.map((option) => (
              <label
                key={option.key}
                className={`flex cursor-pointer items-center gap-2.5 rounded-xl border p-3 transition-colors ${
                  resources[option.key]
                    ? "border-brand-400 bg-brand-50/60"
                    : "border-sand-300 bg-white hover:bg-sand-50"
                }`}
              >
                <Checkbox
                  checked={resources[option.key]}
                  onChange={(e) =>
                    patchInput({
                      resources: { ...resources, [option.key]: e.target.checked },
                    })
                  }
                  aria-label={option.label}
                />
                <option.icon className="size-4 text-brand-700" aria-hidden />
                <span className="text-sm font-semibold text-ink-900">{option.label}</span>
              </label>
            ))}
          </CardContent>
        </Card>
        <p className="mt-2 text-xs text-ink-500">
          الملخص والمفاهيم الأساسية يُرفقان تلقائيًا مع مذكرة الدرس.
        </p>
      </div>
    </div>
  );
}
