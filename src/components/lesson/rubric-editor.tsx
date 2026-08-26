"use client";

import * as React from "react";
import { Plus, Save, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/form-controls";
import { rubricContentSchema, type RubricContent } from "@/schemas/rubric";
import { useResourceEditor } from "./use-resource-editor";
import type { ResourceInfo } from "./lesson-view";

const levelFields = [
  { key: "excellent", label: "ممتاز" },
  { key: "very_good", label: "جيد جدًا" },
  { key: "good", label: "جيد" },
  { key: "needs_improvement", label: "يحتاج تحسينًا" },
] as const;

/** محرر شبكة التقييم — جدول قابل للتعديل بالكامل */
export function RubricEditor({ resource }: { resource: ResourceInfo }) {
  const { content, patch, dirty, saving, save } = useResourceEditor<RubricContent>(
    resource,
    rubricContentSchema,
  );

  return (
    <div className="space-y-5">
      <Card className="sticky top-16 z-10">
        <CardContent className="flex items-center justify-between gap-3 p-4">
          <p className="text-sm font-bold text-ink-900">
            {content.criteria.length} معايير — {content.task || "بدون مهمة محددة"}
          </p>
          <div className="flex gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                patch((p) => ({
                  ...p,
                  criteria: [
                    ...p.criteria,
                    { id: Math.random().toString(36).slice(2, 10), name: "", weight: 1, levels: { excellent: "", very_good: "", good: "", needs_improvement: "" } },
                  ],
                }))
              }
            >
              <Plus className="size-3.5" aria-hidden />
              معيار جديد
            </Button>
            <Button onClick={save} loading={saving} disabled={!dirty}>
              <Save className="size-4" aria-hidden />
              {dirty ? "حفظ" : "محفوظ ✓"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="grid gap-3 p-5 sm:grid-cols-3">
          <div>
            <Label>المهمة المقيَّمة</Label>
            <Textarea rows={2} value={content.task} onChange={(e) => patch((p) => ({ ...p, task: e.target.value }))} />
          </div>
          <div>
            <Label>المستوى</Label>
            <Input value={content.level} onChange={(e) => patch((p) => ({ ...p, level: e.target.value }))} />
          </div>
          <div>
            <Label>الكفاءة</Label>
            <Textarea rows={2} value={content.competency} onChange={(e) => patch((p) => ({ ...p, competency: e.target.value }))} />
          </div>
        </CardContent>
      </Card>

      {/* جدول الشبكة */}
      <div className="space-y-4">
        {content.criteria.map((criterion, i) => (
          <Card key={criterion.id}>
            <CardContent className="p-5">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <Input
                  className="h-9 max-w-64 flex-1"
                  value={criterion.name}
                  placeholder="اسم المعيار"
                  onChange={(e) =>
                    patch((p) => ({
                      ...p,
                      criteria: p.criteria.map((c, j) => (j === i ? { ...c, name: e.target.value } : c)),
                    }))
                  }
                  aria-label={`اسم المعيار ${i + 1}`}
                />
                <div className="flex items-center gap-1">
                  <span className="text-xs font-bold text-ink-500">الوزن</span>
                  <Input
                    type="number"
                    min={0}
                    max={10}
                    step={0.5}
                    className="h-9 w-16"
                    value={criterion.weight}
                    onChange={(e) =>
                      patch((p) => ({
                        ...p,
                        criteria: p.criteria.map((c, j) => (j === i ? { ...c, weight: Number(e.target.value) } : c)),
                      }))
                    }
                    aria-label={`وزن المعيار ${i + 1}`}
                  />
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="ms-auto size-9 text-red-500 hover:bg-red-50"
                  onClick={() =>
                    patch((p) => {
                      if (p.criteria.length <= 1) return p;
                      return { ...p, criteria: p.criteria.filter((_, j) => j !== i) };
                    })
                  }
                  aria-label={`حذف المعيار ${i + 1}`}
                >
                  <Trash2 aria-hidden />
                </Button>
              </div>
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                {levelFields.map((level) => (
                  <div key={level.key}>
                    <Label>{level.label}</Label>
                    <Textarea
                      rows={3}
                      value={criterion.levels[level.key]}
                      placeholder="وصف مستوى الأداء"
                      onChange={(e) =>
                        patch((p) => ({
                          ...p,
                          criteria: p.criteria.map((c, j) =>
                            j === i
                              ? { ...c, levels: { ...c.levels, [level.key]: e.target.value } }
                              : c,
                          ),
                        }))
                      }
                      aria-label={`${level.label} للمعيار ${i + 1}`}
                    />
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="flex justify-end">
        <Button size="lg" onClick={save} loading={saving} disabled={!dirty}>
          <Save className="size-4" aria-hidden />
          {dirty ? "حفظ التعديلات" : "محفوظ ✓"}
        </Button>
      </div>
    </div>
  );
}
