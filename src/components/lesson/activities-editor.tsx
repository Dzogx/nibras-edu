"use client";

import * as React from "react";
import { Plus, Save, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardContent } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/form-controls";
import {
  activitiesContentSchema,
  activityTypeLabels,
  activityTypes,
  type ActivitiesContent,
  type Activity,
  type ActivityType,
} from "@/schemas/activities";
import { difficultyLabels, difficultyLevels } from "@/schemas/common";
import { useResourceEditor } from "./use-resource-editor";
import type { ResourceInfo } from "./lesson-view";

/** محرر الأنشطة الصفية */
export function ActivitiesEditor({ resource }: { resource: ResourceInfo }) {
  const { content, patch, dirty, saving, save } = useResourceEditor<ActivitiesContent>(
    resource,
    activitiesContentSchema,
  );

  function updateActivity(index: number, activityPatch: Partial<Activity>) {
    patch((prev) => ({
      ...prev,
      items: prev.items.map((a, i) => (i === index ? { ...a, ...activityPatch } : a)),
    }));
  }

  function addActivity() {
    patch((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          id: Math.random().toString(36).slice(2, 10),
          type: "group",
          title: "",
          objective: "",
          difficulty: "medium",
          durationMin: 15,
          grouping: "",
          materials: [],
          instructions: "",
          answerKey: "",
        },
      ],
    }));
  }

  return (
    <div className="space-y-5">
      <Card className="sticky top-16 z-10">
        <CardContent className="flex items-center justify-between gap-3 p-4">
          <p className="text-sm font-bold text-ink-900">
            {content.items.length} أنشطة — مجموع الزمن{" "}
            {content.items.reduce((a, item) => a + item.durationMin, 0)} دقيقة
          </p>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" onClick={addActivity}>
              <Plus className="size-3.5" aria-hidden />
              نشاط جديد
            </Button>
            <Button onClick={save} loading={saving} disabled={!dirty}>
              <Save className="size-4" aria-hidden />
              {dirty ? "حفظ" : "محفوظ ✓"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {content.items.map((activity, i) => (
        <Card key={activity.id}>
          <CardContent className="p-5">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <Badge tone="default">النشاط {i + 1}</Badge>
              <Select
                className="h-9 w-40"
                value={activity.type}
                onChange={(e) => updateActivity(i, { type: e.target.value as ActivityType })}
                aria-label="نوع النشاط"
              >
                {activityTypes.map((t) => (
                  <option key={t} value={t}>{activityTypeLabels[t]}</option>
                ))}
              </Select>
              <Select
                className="h-9 w-28"
                value={activity.difficulty}
                onChange={(e) => updateActivity(i, { difficulty: e.target.value as Activity["difficulty"] })}
                aria-label="مستوى الصعوبة"
              >
                {difficultyLevels.map((d) => (
                  <option key={d} value={d}>{difficultyLabels[d]}</option>
                ))}
              </Select>
              <div className="ms-auto flex items-center gap-1">
                <Input
                  type="number"
                  min={5}
                  max={180}
                  className="h-9 w-20"
                  value={activity.durationMin}
                  onChange={(e) => updateActivity(i, { durationMin: Number(e.target.value) })}
                  aria-label="زمن النشاط"
                />
                <span className="text-xs font-bold text-ink-500">دقيقة</span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-9 text-red-500 hover:bg-red-50"
                  onClick={() => patch((prev) => ({ ...prev, items: prev.items.filter((_, j) => j !== i) }))}
                  aria-label={`حذف النشاط ${i + 1}`}
                >
                  <Trash2 aria-hidden />
                </Button>
              </div>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <div className="md:col-span-2">
                <Label>عنوان النشاط</Label>
                <Input value={activity.title} onChange={(e) => updateActivity(i, { title: e.target.value })} />
              </div>
              <div>
                <Label>الهدف</Label>
                <Textarea rows={2} value={activity.objective} onChange={(e) => updateActivity(i, { objective: e.target.value })} />
              </div>
              <div>
                <Label>التجميع</Label>
                <Input value={activity.grouping} onChange={(e) => updateActivity(i, { grouping: e.target.value })} />
                <div className="mt-3">
                  <Label>الوسائل</Label>
                  <Input
                    value={activity.materials.join("، ")}
                    placeholder="وسيلة، وسيلة…"
                    onChange={(e) =>
                      updateActivity(i, {
                        materials: e.target.value.split(/[،,]/).map((s) => s.trim()).filter(Boolean),
                      })
                    }
                  />
                </div>
              </div>
              <div className="md:col-span-2">
                <Label>التعليمات</Label>
                <Textarea rows={3} value={activity.instructions} onChange={(e) => updateActivity(i, { instructions: e.target.value })} />
              </div>
              <div className="md:col-span-2">
                <Label>عناصر الإجابة (مفتاح التصحيح)</Label>
                <Textarea rows={2} value={activity.answerKey} onChange={(e) => updateActivity(i, { answerKey: e.target.value })} />
              </div>
            </div>
          </CardContent>
        </Card>
      ))}

      <div className="flex justify-end">
        <Button size="lg" onClick={save} loading={saving} disabled={!dirty}>
          <Save className="size-4" aria-hidden />
          {dirty ? "حفظ التعديلات" : "محفوظ ✓"}
        </Button>
      </div>
    </div>
  );
}
