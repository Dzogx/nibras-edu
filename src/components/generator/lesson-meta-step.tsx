"use client";

import * as React from "react";
import { Sparkles, Wand2 } from "lucide-react";
import { Input, Label, Select } from "@/components/ui/form-controls";
import { Button } from "@/components/ui/button";
import { useCurriculum, unitsFor } from "@/hooks/use-curriculum";
import { useWizardStore } from "@/stores/wizard";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/api-client";
import { ReferenceDocumentUpload } from "./reference-document-upload";
import type { QuickSuggestion } from "@/schemas/lesson";
import {
  SOCIAL_SEGMENTS,
  fieldLabelsFor,
  isSocialStudies,
  situationTypeLabels,
} from "@/data/subject-families";

/** المرحلة 1: معلومات الدرس — مع التوليد السريع */
export function LessonMetaStep() {
  const { data } = useCurriculum();
  const { push } = useToast();
  const { mode, setMode, input, setMeta, applySuggestion, suggestionApplied } = useWizardStore();
  const [suggesting, setSuggesting] = React.useState(false);
  const [manualUnit, setManualUnit] = React.useState(false);

  const labels = fieldLabelsFor(input.meta?.subject);
  const social = isSocialStudies(input.meta?.subject);

  const curriculum = data?.curriculum;
  const systems = curriculum?.systems ?? [];

  const selectedSystem = systems.find((s) => s.country === input.meta?.country) ?? systems[0];
  const cycles = selectedSystem?.cycles ?? [];
  const selectedCycle = cycles.find((c) => c.name === input.meta?.cycle);
  const levels = selectedCycle?.levels ?? [];
  const subjects = (selectedSystem?.subjects ?? []).filter((s) => {
    if (!selectedCycle || !s.cycle) return true;
    return s.cycle === selectedCycle.id || s.cycle === selectedCycle.name || selectedCycle.id.endsWith(s.cycle);
  });

  const units = unitsFor(curriculum, input.meta?.level ?? "", input.meta?.subject ?? "");
  const hasUnits = units.length > 0;

  async function onQuickSuggest() {
    if (!input.meta?.level || !input.meta?.subject || !input.meta?.title || input.meta.title.length < 3) {
      push({
        tone: "warning",
        title: "أكمل الحد الأدنى أولًا",
        description: "التوليد السريع يحتاج: المستوى، المادة، وعنوان الدرس.",
      });
      return;
    }
    setSuggesting(true);
    try {
      const result = await api<{ suggestion: QuickSuggestion }>("/api/generate/suggest", {
        method: "POST",
        body: JSON.stringify({
          level: input.meta.level,
          subject: input.meta.subject,
          title: input.meta.title,
          country: input.meta.country,
          cycle: input.meta.cycle,
        }),
      });
      applySuggestion(result.suggestion);
      push({
        tone: "success",
        title: "تم اقتراح التفاصيل ✨",
        description: "راجعها وعدّلها قبل التوليد.",
      });
    } catch {
      push({ tone: "error", title: "تعذّر توليد الاقتراح", description: "أعد المحاولة أو أدخل التفاصيل يدويًا." });
    } finally {
      setSuggesting(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* مفاتيح الوضع */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex rounded-xl border border-sand-300 bg-white p-1">
          <button
            type="button"
            onClick={() => setMode("quick")}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${mode === "quick" ? "bg-brand-700 text-white" : "text-ink-700 hover:bg-sand-100"}`}
            aria-pressed={mode === "quick"}
          >
            <Wand2 className="me-1 inline size-3.5" aria-hidden />
            توليد سريع
          </button>
          <button
            type="button"
            onClick={() => setMode("detailed")}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${mode === "detailed" ? "bg-brand-700 text-white" : "text-ink-700 hover:bg-sand-100"}`}
            aria-pressed={mode === "detailed"}
          >
            توليد مفصّل
          </button>
        </div>
        {mode === "quick" ? (
          <p className="text-xs font-semibold text-ink-500">
            ثلاثة حقول فقط (المستوى، المادة، العنوان) — ثم نقترح الباقي
          </p>
        ) : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="country" required>الدولة</Label>
          <Select
            id="country"
            value={input.meta?.country}
            onChange={(e) => setMeta({ country: e.target.value })}
          >
            {systems.length > 0 ? (
              systems.map((s) => (
                <option key={s.id} value={s.country}>{s.country}</option>
              ))
            ) : (
              <option value={input.meta?.country ?? "الجزائر"}>{input.meta?.country ?? "الجزائر"}</option>
            )}
          </Select>
          {selectedSystem?.isDemo ? (
            <p className="mt-1 text-[11px] text-amber-700">بيانات النظام تجريبية — المناهج الرسمية تُستورد لاحقًا</p>
          ) : null}
        </div>

        <div>
          <Label htmlFor="cycle" required>الطور</Label>
          <Select
            id="cycle"
            value={input.meta?.cycle}
            onChange={(e) => setMeta({ cycle: e.target.value, level: "", subject: "", unit: "" })}
          >
            <option value="">اختر الطور…</option>
            {cycles.map((c) => (
              <option key={c.id} value={c.name}>{c.name}</option>
            ))}
            {cycles.length === 0 && input.meta?.cycle ? (
              <option value={input.meta.cycle}>{input.meta.cycle}</option>
            ) : null}
          </Select>
        </div>

        <div>
          <Label htmlFor="level" required>المستوى</Label>
          <Select
            id="level"
            value={input.meta?.level}
            onChange={(e) => setMeta({ level: e.target.value, unit: "" })}
          >
            <option value="">اختر المستوى…</option>
            {levels.map((l) => (
              <option key={l.id} value={l.name}>{l.name}</option>
            ))}
            {levels.length === 0 && input.meta?.level ? (
              <option value={input.meta.level}>{input.meta.level}</option>
            ) : null}
          </Select>
          {levels.length === 0 && cycles.length === 0 && input.meta?.cycle ? (
            <p className="mt-1 text-[11px] text-ink-500">لا بيانات لهذا النظام — أدخل المعلومات يدويًا في الحقول النصية</p>
          ) : null}
        </div>

        <div>
          <Label htmlFor="subject" required>المادة</Label>
          <Input
            id="subject"
            list="subject-options"
            placeholder="اختر أو اكتب اسم المادة"
            value={input.meta?.subject}
            onChange={(e) => setMeta({ subject: e.target.value })}
          />
          <datalist id="subject-options">
            {[...new Set(subjects.map((s) => s.name))].map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
        </div>

        <div className="sm:col-span-2">
          <Label htmlFor="unit" required>{labels.unit}</Label>
          {(social || (hasUnits && !manualUnit)) ? (
            <div className="flex gap-2">
              <Select
                id="unit"
                className="flex-1"
                value={input.meta?.unit}
                onChange={(e) => setMeta({ unit: e.target.value })}
              >
                <option value="">{labels.unitPlaceholder}</option>
                {social && !hasUnits
                  ? SOCIAL_SEGMENTS.map((seg) => (
                      <option key={seg} value={seg}>{seg}</option>
                    ))
                  : null}
                {units.map((u) => (
                  <option key={u.id} value={u.title}>
                    {u.title}
                  </option>
                ))}
                <option value="__manual__">✍️ إدخال يدوي…</option>
              </Select>
            </div>
          ) : (
            <Input
              id="unit"
              placeholder="اسم الوحدة التعلمية"
              value={input.meta?.unit === "__manual__" ? "" : input.meta?.unit}
              onChange={(e) => setMeta({ unit: e.target.value })}
            />
          )}
          {hasUnits ? (
            <button
              type="button"
              onClick={() => setManualUnit((v) => !v)}
              className="mt-1 text-[11px] font-bold text-brand-700 hover:underline"
            >
              {manualUnit ? "العودة لقائمة الوحدات" : "إدخال اسم الوحدة يدويًا"}
            </button>
          ) : null}
        </div>

        <div>
          <Label htmlFor="sequence">{labels.sequence}</Label>
          <Input
            id="sequence"
            placeholder={labels.sequencePlaceholder}
            value={input.meta?.sequence ?? ""}
            onChange={(e) => setMeta({ sequence: e.target.value })}
          />
        </div>

        <div>
          <Label htmlFor="domain">المجال</Label>
          <Input
            id="domain"
            placeholder="اختياري"
            value={input.meta?.domain ?? ""}
            onChange={(e) => setMeta({ domain: e.target.value })}
          />
        </div>

        <div className="sm:col-span-2">
          <Label htmlFor="title" required>{labels.title}</Label>
          <Input
            id="title"
            placeholder="مثال: الوجبة المتوازنة"
            value={input.meta?.title}
            onChange={(e) => setMeta({ title: e.target.value })}
            className="text-base font-bold"
          />
        </div>

        {social ? (
          <div className="sm:col-span-2">
            <Label>نوع الوضعية</Label>
            <div className="flex flex-wrap gap-2">
              {(["learning", "integration"] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  aria-pressed={(input.meta?.situationType ?? "learning") === st}
                  onClick={() => setMeta({ situationType: st })}
                  className={`rounded-xl border px-4 py-2 text-sm font-bold transition-colors ${
                    (input.meta?.situationType ?? "learning") === st
                      ? "border-brand-700 bg-brand-700 text-white"
                      : "border-sand-300 bg-white text-ink-700 hover:bg-sand-100"
                  }`}
                >
                  {situationTypeLabels[st]}
                </button>
              ))}
            </div>
            <p className="mt-1 text-[11px] text-ink-500">
              بنية الاجتماعيات: 3 مقاطع لكل مادة، كل مقطع 3 وضعيات تعليمية على الأقل + وضعية إدماج كلي
            </p>
          </div>
        ) : null}

        <div>
          <Label htmlFor="duration" required>مدة الحصة (دقيقة)</Label>
          <Input
            id="duration"
            type="number"
            min={15}
            max={240}
            step={5}
            value={input.meta?.durationMin}
            onChange={(e) => setMeta({ durationMin: Number(e.target.value) })}
          />
        </div>

        <div>
          <Label htmlFor="learners">عدد المتعلمين</Label>
          <Input
            id="learners"
            type="number"
            min={1}
            max={120}
            value={input.meta?.learnerCount}
            onChange={(e) => setMeta({ learnerCount: Number(e.target.value) })}
          />
        </div>
      </div>

      {/* الوثيقة المرجعية */}
      <ReferenceDocumentUpload />

      {/* زر التوليد السريع */}
      {mode === "quick" ? (
        <div className="rounded-2xl border border-dashed border-brand-300 bg-brand-50/60 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-brand-900">
                <Sparkles className="me-1 inline size-4" aria-hidden />
                {suggestionApplied ? "تم تطبيق الاقتراح — عدّل التفاصيل كما تشاء" : "نقترح الباقي لك"}
              </p>
              <p className="mt-0.5 text-xs text-brand-800/80">
                يُقترح: الوحدة، المجال، المدة، الأهداف، الكفاءة، والاستراتيجية الأنسب
              </p>
            </div>
            <Button variant="secondary" size="sm" loading={suggesting} onClick={onQuickSuggest}>
              <Wand2 className="size-3.5" aria-hidden />
              {suggestionApplied ? "إعادة الاقتراح" : "اقترح الباقي"}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
