"use client";

import * as React from "react";
import { Brain, Heart, Plus, Target, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/form-controls";
import { Card, CardContent } from "@/components/ui/card";
import { useWizardStore } from "@/stores/wizard";
import { bloomLevels, bloomLevelLabels, type BloomLevel } from "@/schemas/common";
import type { Objective } from "@/schemas/lesson";

/* ============================================================
 * المرحلة 2: الأهداف — تلقائي أو يدوي مع ربط بلوم
 * ============================================================ */

const categories = [
  { key: "cognitive" as const, label: "أهداف معرفية", icon: Brain, hint: "المعرفة والفهم والتطبيق والتحليل" },
  { key: "skill" as const, label: "أهداف منهجية (مهارية)", icon: Target, hint: "أدوات المادة والمهارات المنهجية والأدائية" },
  { key: "affective" as const, label: "أهداف قيمية (وجدانية)", icon: Heart, hint: "القيم والمواقف والاتجاهات" },
];

export function ObjectivesStep() {
  const { input, setObjectives, patchInput } = useWizardStore();
  const objectives = input.objectives ?? { cognitive: [], skill: [], affective: [] };
  const mode = input.objectivesMode ?? "auto";

  function updateCategory(key: "cognitive" | "skill" | "affective", items: Objective[]) {
    setObjectives({ ...objectives, [key]: items });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => patchInput({ objectivesMode: "auto" })}
          aria-pressed={mode === "auto"}
          className={`rounded-xl border px-4 py-2 text-sm font-bold transition-colors ${mode === "auto" ? "border-brand-700 bg-brand-700 text-white" : "border-sand-300 bg-white text-ink-700 hover:bg-sand-100"}`}
        >
          توليد الأهداف تلقائيًا
        </button>
        <button
          type="button"
          onClick={() => patchInput({ objectivesMode: "manual" })}
          aria-pressed={mode === "manual"}
          className={`rounded-xl border px-4 py-2 text-sm font-bold transition-colors ${mode === "manual" ? "border-brand-700 bg-brand-700 text-white" : "border-sand-300 bg-white text-ink-700 hover:bg-sand-100"}`}
        >
          إدخال الأهداف يدويًا
        </button>
      </div>

      {mode === "auto" ? (
        <div className="rounded-2xl border border-dashed border-brand-300 bg-brand-50/60 p-4 text-sm text-brand-900">
          سيولّد المحرك الأهداف تلقائيًا مرتبطة بمستويات بلوم (تذكّر، فهم، تطبيق، تحليل، تركيب، تقويم)،
          وستتمكن من تعديلها بالكامل بعد التوليد.
          {objectives.cognitive.length + objectives.skill.length + objectives.affective.length > 0 ? (
            <p className="mt-1 font-bold">لديك أهداف محفوظة حاليًا وستُستخدم كما هي.</p>
          ) : null}
        </div>
      ) : null}

      <div className="space-y-4">
        {categories.map((category) => (
          <Card key={category.key}>
            <CardContent className="p-4">
              <div className="mb-3 flex items-center gap-2">
                <span className="flex size-8 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                  <category.icon className="size-4" aria-hidden />
                </span>
                <div>
                  <p className="text-sm font-bold text-ink-900">{category.label}</p>
                  <p className="text-[11px] text-ink-500">{category.hint}</p>
                </div>
              </div>
              <div className="space-y-2">
                {objectives[category.key].map((objective, i) => (
                  <div key={i} className="flex items-start gap-2">
                    <Input
                      value={objective.text}
                      placeholder="صياغة الهدف بصيغة المتعلم…"
                      onChange={(e) => {
                        const items = [...objectives[category.key]];
                        items[i] = { ...objective, text: e.target.value };
                        updateCategory(category.key, items);
                      }}
                      aria-label={`${category.label} — الهدف ${i + 1}`}
                    />
                    <Select
                      className="w-32 shrink-0"
                      value={objective.bloom}
                      onChange={(e) => {
                        const items = [...objectives[category.key]];
                        items[i] = { ...objective, bloom: e.target.value as BloomLevel };
                        updateCategory(category.key, items);
                      }}
                      aria-label={`مستوى بلوم للهدف ${i + 1}`}
                    >
                      {bloomLevels.map((level) => (
                        <option key={level} value={level}>{bloomLevelLabels[level]}</option>
                      ))}
                    </Select>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="shrink-0 text-red-500 hover:bg-red-50 hover:text-red-700"
                      onClick={() =>
                        updateCategory(
                          category.key,
                          objectives[category.key].filter((_, j) => j !== i),
                        )
                      }
                      aria-label={`حذف الهدف ${i + 1}`}
                    >
                      <Trash2 aria-hidden />
                    </Button>
                  </div>
                ))}
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    updateCategory(category.key, [
                      ...objectives[category.key],
                      { text: "", bloom: "understand" },
                    ])
                  }
                >
                  <Plus className="size-3.5" aria-hidden />
                  إضافة هدف
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

/* ============================================================
 * المرحلة 3: الكفاءة
 * ============================================================ */

function ListField({
  label,
  hint,
  items,
  onChange,
  textarea,
}: {
  label: string;
  hint?: string;
  items: string[];
  onChange: (items: string[]) => void;
  textarea?: boolean;
}) {
  return (
    <div>
      <Label>{label}</Label>
      {textarea ? (
        <Textarea
          value={items.join("\n")}
          placeholder="كل عنصر في سطر"
          onChange={(e) => onChange(e.target.value.split("\n").map((s) => s.trim()).filter(Boolean))}
        />
      ) : (
        <div className="space-y-2">
          {items.map((item, i) => (
            <div key={i} className="flex items-start gap-2">
              <Input
                value={item}
                onChange={(e) => {
                  const next = [...items];
                  next[i] = e.target.value;
                  onChange(next);
                }}
                aria-label={`${label} ${i + 1}`}
              />
              <Button
                variant="ghost"
                size="icon"
                className="shrink-0 text-red-500 hover:bg-red-50"
                onClick={() => onChange(items.filter((_, j) => j !== i))}
                aria-label={`حذف ${label} ${i + 1}`}
              >
                <Trash2 aria-hidden />
              </Button>
            </div>
          ))}
          <Button variant="secondary" size="sm" onClick={() => onChange([...items, ""])}>
            <Plus className="size-3.5" aria-hidden />
            إضافة
          </Button>
        </div>
      )}
      {hint ? <p className="mt-1 text-[11px] text-ink-500">{hint}</p> : null}
    </div>
  );
}

export function CompetencyStep() {
  const { input, setCompetency } = useWizardStore();
  const competency = input.competency ?? {
    target: "",
    finals: [],
    components: [],
    knowledgeResources: [],
    methodologicalResources: [],
  };

  return (
    <div className="space-y-5">
      <div>
        <Label htmlFor="target">الكفاءة المستهدفة</Label>
        <Textarea
          id="target"
          rows={2}
          placeholder="القدرة التي يتملكها المتعلم في نهاية المقطع… (اتركه فارغًا ليقترحه المحرك)"
          value={competency.target}
          onChange={(e) => setCompetency({ ...competency, target: e.target.value })}
        />
      </div>
      <ListField
        label="الكفاءة الشاملة للمادة"
        hint="من المخطط السنوي الرسمي — كل كفاءة في عنصر"
        items={competency.finals}
        onChange={(finals) => setCompetency({ ...competency, finals })}
      />
      <ListField
        label="مركبات الكفاءة"
        items={competency.components}
        onChange={(components) => setCompetency({ ...competency, components })}
      />
      <ListField
        label="الموارد المعرفية"
        items={competency.knowledgeResources}
        onChange={(knowledgeResources) => setCompetency({ ...competency, knowledgeResources })}
      />
      <ListField
        label="الموارد المنهجية"
        items={competency.methodologicalResources}
        onChange={(methodologicalResources) => setCompetency({ ...competency, methodologicalResources })}
      />
      <p className="rounded-xl bg-sand-100 p-3 text-xs text-ink-500">
        الحقول الفارغة يكملها المحرك تلقائيًا بما يناسب الدرس.
      </p>
    </div>
  );
}
