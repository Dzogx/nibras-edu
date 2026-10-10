"use client";

import * as React from "react";
import { Plus, Save, Trash2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/form-controls";
import { activeCardContentSchema, type ActiveCardContent } from "@/schemas/active-learning";
import { ActiveCardDesigned } from "./active-card-design";
import { useResourceEditor } from "./use-resource-editor";
import type { ResourceInfo } from "./lesson-view";

/** محرر بطاقة التعلم النشط */
export function ActiveCardEditor({ resource }: { resource: ResourceInfo }) {
  const { content, patch, dirty, saving, save } = useResourceEditor<ActiveCardContent>(
    resource,
    activeCardContentSchema,
  );

  function updateList(key: keyof ActiveCardContent, items: string[]) {
    patch((prev) => ({ ...prev, [key]: items }) as ActiveCardContent);
  }

  const listFields: { key: keyof ActiveCardContent; label: string }[] = [
    { key: "teacherInstructions", label: "تعليمات الأستاذ" },
    { key: "learnerInstructions", label: "تعليمات المتعلمين" },
    { key: "promptingQuestions", label: "أسئلة محفزة" },
    { key: "outcomes", label: "نواتج التعلم" },
    { key: "tools", label: "الأدوات" },
  ];

  return (
    <div className="space-y-5">
      {/* معاينة حيّة بالتصميم المميز (شاشة = طباعة) */}
      <details className="rounded-2xl border border-sand-300 bg-sand-50 p-4" open={false}>
        <summary className="cursor-pointer text-sm font-black text-ink-900">👁 معاينة ورقة النشاط كما تُطبع</summary>
        <div className="mt-4 rounded-xl bg-white p-4">
          <ActiveCardDesigned content={content} />
        </div>
      </details>
      <Card className="sticky top-16 z-10">
        <CardContent className="flex items-center justify-between gap-3 p-4">
          <p className="flex items-center gap-2 text-sm font-bold text-ink-900">
            <Users className="size-5 text-brand-700" aria-hidden />
            {content.strategy}
          </p>
          <Button onClick={save} loading={saving} disabled={!dirty}>
            <Save className="size-4" aria-hidden />
            {dirty ? "حفظ التعديلات" : "محفوظ ✓"}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="grid gap-4 p-5 sm:grid-cols-2">
          <div>
            <Label>الهدف من النشاط</Label>
            <Textarea rows={2} value={content.objective}
              onChange={(e) => patch((p) => ({ ...p, objective: e.target.value }))} />
          </div>
          <div className="sm:col-span-2">
            <Label>جملة من وضعية درسك (تربط البطاقة بالوضعية المقترحة)</Label>
            <Textarea rows={2} value={content.situationRef}
              placeholder="تُملأ تلقائيًا من وثيقة المذكرة عند التوليد — ويمكن تعديلها هنا"
              onChange={(e) => patch((p) => ({ ...p, situationRef: e.target.value }))} />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <Label>الزمن (د)</Label>
              <Input type="number" min={5} max={180} value={content.durationMin}
                onChange={(e) => patch((p) => ({ ...p, durationMin: Number(e.target.value) }))} />
            </div>
            <div>
              <Label>عدد المتعلمين</Label>
              <Input type="number" min={1} max={120} value={content.learnerCount}
                onChange={(e) => patch((p) => ({ ...p, learnerCount: Number(e.target.value) }))} />
            </div>
            <div>
              <Label>الاستراتيجية</Label>
              <Input value={content.strategy}
                onChange={(e) => patch((p) => ({ ...p, strategy: e.target.value }))} />
            </div>
          </div>
          <div className="sm:col-span-2">
            <Label>طريقة تشكيل المجموعات</Label>
            <Textarea rows={2} value={content.grouping}
              onChange={(e) => patch((p) => ({ ...p, grouping: e.target.value }))} />
          </div>
          <div className="sm:col-span-2">
            <Label>طريقة التقويم</Label>
            <Textarea rows={2} value={content.assessment}
              onChange={(e) => patch((p) => ({ ...p, assessment: e.target.value }))} />
          {/*
            P7 «الدرس أولًا»: البطاقة مرجع مستقل — لماذا وكيف مع هذا الدرس تحديدًا
          */}
          <div>
            <Label>لماذا تناسب هذا الدرس؟</Label>
            <Textarea rows={2} value={content.whyThisLesson ?? ""} placeholder="من طبيعة الوضعية والمادة والمستوى…"
              onChange={(e) => patch((p) => ({ ...p, whyThisLesson: e.target.value }))} />
          </div>
          <div>
            <Label>كيف تُطبَّق على هذا الدرس؟</Label>
            <Textarea rows={3} value={content.lessonApplication ?? ""} placeholder="مثال تطبيقي ملموس من مضمون الدرس…"
              onChange={(e) => patch((p) => ({ ...p, lessonApplication: e.target.value }))} />
          </div>
          <div>
            <Label>نقاط الانتباه والأخطاء المحتملة (نقطة في كل سطر)</Label>
            <Textarea rows={2} value={(content.watchouts ?? []).join("\n")}
              onChange={(e) => patch((p) => ({ ...p, watchouts: e.target.value.split("\n").map((x) => x.trim()).filter(Boolean) }))} />
          </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        {listFields.map((field) => (
          <Card key={String(field.key)}>
            <CardContent className="p-5">
              <Label>{field.label}</Label>
              <div className="space-y-2">
                {(content[field.key] as string[]).map((item, i) => (
                  <div key={i} className="flex items-start gap-2">
                    <Input
                      value={item}
                      onChange={(e) => {
                        const items = [...(content[field.key] as string[])];
                        items[i] = e.target.value;
                        updateList(field.key, items);
                      }}
                      aria-label={`${field.label} ${i + 1}`}
                    />
                    <Button
                      variant="ghost"
                      size="icon"
                      className="shrink-0 text-red-500 hover:bg-red-50"
                      onClick={() => updateList(field.key, (content[field.key] as string[]).filter((_, j) => j !== i))}
                      aria-label={`حذف ${field.label} ${i + 1}`}
                    >
                      <Trash2 aria-hidden />
                    </Button>
                  </div>
                ))}
                <Button variant="secondary" size="sm" onClick={() => updateList(field.key, [...(content[field.key] as string[]), ""])}>
                  <Plus className="size-3.5" aria-hidden />
                  إضافة
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* الخطوات */}
      <Card>
        <CardContent className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <Label>خطوات النشاط</Label>
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                patch((p) => ({
                  ...p,
                  steps: [...p.steps, { title: "", description: "", durationMin: 5 }],
                }))
              }
            >
              <Plus className="size-3.5" aria-hidden />
              إضافة خطوة
            </Button>
          </div>
          <div className="space-y-3">
            {content.steps.map((step, i) => (
              <div key={i} className="grid gap-2 rounded-xl border border-sand-200 p-3 sm:grid-cols-[1fr_3fr_auto_auto]">
                <Input
                  placeholder="عنوان الخطوة"
                  value={step.title}
                  onChange={(e) =>
                    patch((p) => ({
                      ...p,
                      steps: p.steps.map((s, j) => (j === i ? { ...s, title: e.target.value } : s)),
                    }))
                  }
                  aria-label={`عنوان الخطوة ${i + 1}`}
                />
                <Textarea
                  rows={1}
                  placeholder="وصف الخطوة"
                  value={step.description}
                  onChange={(e) =>
                    patch((p) => ({
                      ...p,
                      steps: p.steps.map((s, j) => (j === i ? { ...s, description: e.target.value } : s)),
                    }))
                  }
                  aria-label={`وصف الخطوة ${i + 1}`}
                />
                <Input
                  type="number"
                  min={0}
                  className="w-20"
                  value={step.durationMin}
                  onChange={(e) =>
                    patch((p) => ({
                      ...p,
                      steps: p.steps.map((s, j) => (j === i ? { ...s, durationMin: Number(e.target.value) } : s)),
                    }))
                  }
                  aria-label={`زمن الخطوة ${i + 1}`}
                />
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-red-500 hover:bg-red-50"
                  onClick={() => patch((p) => ({ ...p, steps: p.steps.filter((_, j) => j !== i) }))}
                  aria-label={`حذف الخطوة ${i + 1}`}
                >
                  <Trash2 aria-hidden />
                </Button>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button size="lg" onClick={save} loading={saving} disabled={!dirty}>
          <Save className="size-4" aria-hidden />
          {dirty ? "حفظ التعديلات" : "محفوظ ✓"}
        </Button>
      </div>
    </div>
  );
}
