"use client";

import * as React from "react";
import { Save, Target, ClipboardList, FileCheck2 } from "lucide-react";
import { api } from "@/lib/api-client";
import { Badge, Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/form-controls";
import { useToast } from "@/components/ui/toast";
import type { ResourceInfo } from "./lesson-view";
import type { LearningSituationContent } from "@/schemas/learning-situation";

/* ============================================================
 * عارض/محرر الوضعية التعليمية التعلمية
 * بنية المواصفة: السياق + المشكلة + التعليمة + الإنتاج المنتظر
 * ============================================================ */

export function LearningSituationEditor({ resource }: { resource: ResourceInfo }) {
  const { push } = useToast();
  const initial = resource.content as LearningSituationContent;
  const [content, setContent] = React.useState<LearningSituationContent>(initial);
  const [saving, setSaving] = React.useState(false);

  const set = <K extends keyof LearningSituationContent>(key: K, value: LearningSituationContent[K]) =>
    setContent((c) => ({ ...c, [key]: value }));

  async function save() {
    setSaving(true);
    try {
      await api(`/api/resources/activities/${resource.id}`, {
        method: "PATCH",
        body: JSON.stringify({ content }),
      });
      push({ tone: "success", title: "حُفظت الوضعية" });
    } catch (err) {
      push({
        tone: "error",
        title: "تعذّر الحفظ",
        description: err instanceof Error ? err.message : "أعد المحاولة.",
      });
    } finally {
      setSaving(false);
    }
  }

  const needsReview = Boolean((resource.content as { needsReview?: boolean }).needsReview);
  const chain = resource.content as { chain?: { sourceType: string; target: string } };

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-black text-ink-900">{content.title}</h2>
            <div className="flex flex-wrap items-center gap-2">
              {needsReview ? <Badge tone="sand">⚠️ تحتاج مراجعة</Badge> : null}
              {chain.chain ? <Badge tone="blue">↗ من تسلسل: {chain.chain.sourceType}</Badge> : null}
              <Badge tone="default">{content.durationMin} دقيقة</Badge>
            </div>
          </div>

          {content.competency ? (
            <p className="rounded-xl bg-brand-50 px-3 py-2 text-xs font-semibold text-brand-900">
              الكفاءة المستهدفة: {content.competency}
            </p>
          ) : null}

          <div className="grid gap-4 md:grid-cols-2">
            <Field label="السياق (من واقع المتعلم)" icon={<Target className="size-4 text-brand-700" aria-hidden />}>
              <textarea
                className="min-h-24 w-full rounded-xl border border-sand-300 bg-white px-3 py-2 text-sm"
                value={content.context}
                onChange={(e) => set("context", e.target.value)}
              />
            </Field>
            <Field label="المشكلة / السند الدافع" icon={<ClipboardList className="size-4 text-brand-700" aria-hidden />}>
              <textarea
                className="min-h-24 w-full rounded-xl border border-sand-300 bg-white px-3 py-2 text-sm"
                value={content.problem}
                onChange={(e) => set("problem", e.target.value)}
              />
            </Field>
            <Field label="التعليمة الإجرائية" icon={<FileCheck2 className="size-4 text-brand-700" aria-hidden />}>
              <Input value={content.instruction} onChange={(e) => set("instruction", e.target.value)} />
            </Field>
            <Field label="الإنتاج المنتظر" icon={<FileCheck2 className="size-4 text-brand-700" aria-hidden />}>
              <Input value={content.expectedOutput} onChange={(e) => set("expectedOutput", e.target.value)} />
            </Field>
            {/* P8.1: عناصر المنتوج المقترح — عناصر قابلة للتقويم كل عنصر على حدة */}
            <Field label="عناصر المنتوج المقترح (عنصر في كل سطر)" icon={<ClipboardList className="size-4 text-brand-700" aria-hidden />}>
              <Textarea
                rows={3}
                value={(content.productElements ?? []).join("\n")}
                placeholder={"جدول معطيات حول...\nفقرة تحليلية تربط...\nخريطة مبسطة تبين..."}
                onChange={(e) =>
                  set("productElements", e.target.value.split("\n").map((x) => x.trim()).filter(Boolean))
                }
              />
            </Field>
            {(content.timetableContext?.section ?? "") !== "" ? (
              <div className="rounded-xl border border-teal-200 bg-teal-50/60 px-3 py-2 text-xs font-bold text-teal-800">
                📅 من الجدول الأسبوعي: {content.timetableContext?.section} — {content.timetableContext?.day} ({content.timetableContext?.timeSlot})
              </div>
            ) : null}
          </div>

          {content.successCriteria.length > 0 ? (
            <div>
              <p className="mb-1 text-xs font-bold text-ink-500">معايير النجاح:</p>
              <ul className="list-inside list-disc space-y-0.5 text-sm text-ink-700">
                {content.successCriteria.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="flex justify-end border-t border-sand-200 pt-3">
            <Button loading={saving} onClick={save}>
              <Save className="size-4" aria-hidden />
              حفظ التعديلات
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function Field({ label, icon, children }: { label: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label>
        <span className="inline-flex items-center gap-1.5">
          {icon}
          {label}
        </span>
      </Label>
      {children}
    </div>
  );
}
