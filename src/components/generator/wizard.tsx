"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Rocket, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Stepper } from "@/components/ui/tabs";
import { useSearchParams } from "next/navigation";
import { useWizardStore } from "@/stores/wizard";
import { useToast } from "@/components/ui/toast";
import { streamGeneration } from "@/lib/api-client";
import { LessonMetaStep } from "./lesson-meta-step";
import { api } from "@/lib/api-client";
import { computePlacement, matchingSlots, placementLabel, DAY_NAMES } from "@/services/placement";
import { ObjectivesStep, CompetencyStep } from "./steps-objectives-competency";
import { StrategyStep } from "./strategy-step";
import { GenerationProgress, type StageState } from "./generation-progress";
import { generationStages, type GenerationStage } from "@/schemas/api";
import { lessonPackageInputSchema, type LessonPackageInput } from "@/schemas/lesson";

const steps = [
  { id: "meta", label: "السياق" },
  { id: "objectives", label: "الأهداف" },
  { id: "competency", label: "الكفاءة" },
  { id: "strategy", label: "الاستراتيجية" },
  { id: "generate", label: "التوليد" },
  { id: "review", label: "المراجعة" },
];

type Phase = "form" | "generating";

export function GeneratorWizard() {
  const router = useRouter();
  const { push } = useToast();
  const { step, setStep, input, mode, reset, setMeta } = useWizardStore();
  /* ربط عميق من التوزيع السنوي: /generate?level=&subject=&unit=&title= */
  const searchParams = useSearchParams();
  const appliedParams = React.useRef(false);
  React.useEffect(() => {
    if (appliedParams.current) return;
    const lv = searchParams.get("level");
    const sb = searchParams.get("subject");
    const un = searchParams.get("unit");
    const ti = searchParams.get("title");
    if (lv || sb || un || ti) {
      appliedParams.current = true;
      setMeta({
        ...(lv ? { level: lv } : {}),
        ...(sb ? { subject: sb } : {}),
        ...(un ? { unit: un } : {}),
        ...(ti ? { title: ti } : {}),
      });
    }
  }, [searchParams, setMeta]);
  /* محرك المذكرة: اختيار الأستاذ الصريح — محفوظ في جهازه بين الجلسات */
  const [engine, setEngine] = React.useState<"ai" | "local">(() => {
    try {
      return localStorage.getItem("nibras_engine") === "local" ? "local" : "ai";
    } catch {
      return "ai";
    }
  });
  const [phase, setPhase] = React.useState<Phase>("form");
  const [stages, setStages] = React.useState<Record<GenerationStage, StageState>>(
    () => Object.fromEntries(generationStages.map((s) => [s, "pending"])) as Record<GenerationStage, StageState>,
  );
  const [error, setError] = React.useState<string | null>(null);
  const abortRef = React.useRef<AbortController | null>(null);

  function validateStep(current: number): string | null {
    const meta = input.meta;
    if (!meta) return "أكمل معلومات الدرس.";
    if (current === 0) {
      if (!meta.country?.trim()) return "الدولة مطلوبة.";
      if (!meta.cycle?.trim() && systemsRequired) return "الطور مطلوب.";
      if (!meta.level?.trim()) return "المستوى مطلوب.";
      if (!meta.subject?.trim() || meta.subject === "__manual__") return "المادة مطلوبة.";
      if (!meta.unit?.trim() || meta.unit === "__manual__") return "المقطع مطلوب.";
      if (!meta.title || meta.title.trim().length < 3) return "اختر وضعية من القائمة (أو اكتب عنوانها).";
    }
    if (current === 1) {
      if (input.objectivesMode === "manual") {
        const count =
          (input.objectives?.cognitive.length ?? 0) +
          (input.objectives?.skill.length ?? 0) +
          (input.objectives?.affective.length ?? 0);
        if (count === 0) return "أضف هدفًا واحدًا على الأقل أو اختر التوليد التلقائي.";
        const hasEmpty = [
          ...(input.objectives?.cognitive ?? []),
          ...(input.objectives?.skill ?? []),
          ...(input.objectives?.affective ?? []),
        ].some((o) => !o.text.trim());
        if (hasEmpty) return "أكمل نص كل هدف أو احذف الفارغ.";
      }
    }
    return null;
  }

  const systemsRequired = false; // الأنظمة بدون بيانات تسمح بالإدخال الحر

  function next() {
    const err = validateStep(step);
    if (err) {
      push({ tone: "warning", title: err });
      return;
    }
    // الوضع السريع: من معلومات الدرس مباشرة إلى المراجعة والتوليد
    if (mode === "quick" && step === 0) {
      setStep(3);
      return;
    }
    setStep(Math.min(step + 1, steps.length - 1));
  }

  async function startGeneration() {
    const err = validateStep(0) ?? validateStep(1);
    if (err) {
      push({ tone: "warning", title: err });
      return;
    }
    const parsed = lessonPackageInputSchema.safeParse({ ...input, engine });
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      push({
        tone: "warning",
        title: "أكمل البيانات قبل التوليد",
        description: first ? `${first.path.join(".")} — ${first.message}` : undefined,
      });
      return;
    }
    setPhase("generating");
    setError(null);
    setStages(Object.fromEntries(generationStages.map((s) => [s, "pending"])) as Record<GenerationStage, StageState>);
    await runGeneration(parsed.data);
  }

  async function runGeneration(payload: LessonPackageInput) {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      await streamGeneration(
        "/api/generate/package",
        payload,
        (event) => {
          const evt = event as { type: string; stage?: GenerationStage; status?: StageState; lessonId?: string; message?: string };
          if (evt.type === "stage" && evt.stage && evt.status) {
            setStages((prev) => ({ ...prev, [evt.stage!]: evt.status! }));
          } else if (evt.type === "done" && evt.lessonId) {
            setStages((prev) => {
              const nextStages = { ...prev };
              for (const s of generationStages) {
                if (nextStages[s] === "pending" || nextStages[s] === "running") nextStages[s] = "done";
              }
              return nextStages;
            });
            push({ tone: "success", title: "اكتملت الحزمة التعليمية 🎉", description: "تُفتح الآن صفحة الدرس" });
            reset();
            setTimeout(() => {
              router.push(`/lessons/${evt.lessonId}`);
              router.refresh();
            }, 900);
          } else if (evt.type === "error") {
            setError(evt.message ?? "تعذّر إنشاء الحزمة التعليمية.");
          }
        },
        controller.signal,
      );
    } catch (err) {
      if ((err as Error).name === "AbortError") return;
      setError(err instanceof Error ? err.message : "تعذّر إنشاء الحزمة التعليمية.");
    }
  }

  if (phase === "generating") {
    return (
      <div className="py-8">
        <div className="mb-6 rounded-xl border border-sand-200 bg-white p-4">
          <p className="text-xs font-bold tracking-wide text-ink-500">التوليد → التحقق → المراجعة</p>
          <p className="mt-1 text-xs leading-relaxed text-ink-600">نبراس يولّد الحزمة، ثم يتحقق تربويًا، ثم يعرضها للمراجعة — أنت صاحب القرار النهائي.</p>
        </div>
        <GenerationProgress
          stages={stages}
          error={error}
          onRetry={() => {
            setError(null);
            setStages(Object.fromEntries(generationStages.map((s) => [s, "pending"])) as Record<GenerationStage, StageState>);
            const parsed = lessonPackageInputSchema.safeParse({ ...input, engine });
            if (parsed.success) void runGeneration(parsed.data);
          }}
          onCancel={() => {
            abortRef.current?.abort();
            setPhase("form");
            setError(null);
          }}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-ink-900">
            <Sparkles className="size-6 text-brand-700" aria-hidden />
            مولد الحزمة التعليمية
          </h1>
          <p className="mt-1 text-sm text-ink-500">
            {mode === "quick" ? "السياق فقط — ونبراس يقترح الباقي" : "6 خطوات: السياق → الأهداف → الكفاءة → الاستراتيجية → التوليد → المراجعة"}
          </p>
        </div>
      </div>

      <Stepper steps={steps} current={step} />

      {/* محرك المذكرة (قرار الأستاذ 2026-10-04): اختيار صريح بين الذكاء والمحلي المؤرض */}
      <div className="mb-3 flex flex-wrap items-center gap-2 rounded-2xl border border-sand-200 bg-sand-50 px-4 py-3">
        <span className="text-sm font-black text-ink-800">محرك المذكرة:</span>
        {(
          [
            ["ai", "ذكاء اصطناعي — يصمم المذكرة عبر سلسلة المزودين (أبطأ، أكثر تنويعًا)"],
            ["local", "محلي مؤرض — نص المذكرة الرسمية من القاعدة فورًا (أسرع، حرفي للعناوين الرسمية)"],
          ] as const
        ).map(([value, label]) => (
          <label key={value} className="flex cursor-pointer items-center gap-1.5 text-xs font-bold text-ink-700">
            <input
              type="radio"
              name="gen-engine"
              checked={engine === value}
              onChange={() => {
                setEngine(value);
                try {
                  localStorage.setItem("nibras_engine", value);
                } catch {
                  /* تخزين مقيد — لا يوقف الاختيار */
                }
              }}
              className="size-3.5 accent-brand-600"
            />
            {label}
          </label>
        ))}
      </div>

      <PlacementRow />

      <Card>
        <CardContent className="p-5 md:p-6">
          {step === 0 ? <LessonMetaStep /> : null}
          {step === 1 ? <ObjectivesStep /> : null}
          {step === 2 ? <CompetencyStep /> : null}
          {step === 3 ? <StrategyStep /> : null}

          <div className="mt-6 flex items-center justify-between border-t border-sand-200 pt-4">
            <Button
              variant="outline"
              onClick={() => setStep(mode === "quick" && step === 3 ? 0 : Math.max(0, step - 1))}
              disabled={step === 0}
            >
              <ArrowRight className="size-4 rtl:rotate-0 ltr:rotate-180" aria-hidden />
              السابق
            </Button>
            {step < steps.length - 1 ? (
              <Button onClick={next}>
                التالي
                <ArrowLeft className="size-4 rtl:rotate-0 ltr:rotate-180" aria-hidden />
              </Button>
            ) : (
              <Button size="lg" onClick={startGeneration}>
                <Rocket className="size-4" aria-hidden />
                جهّز الحزمة الكاملة
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

/* صف ربط التحضير بالتوزيع السنوي والجدول الأسبوعي (قرار الأستاذ 2026-10-05) */
function PlacementRow() {
  const { input, patchInput } = useWizardStore();
  const [slots, setSlots] = React.useState<
    { section: string; subject: string; day: number; startTime: string; endTime: string; room?: string }[]
  >([]);
  React.useEffect(() => {
    api<{ slots?: unknown[] }>("/api/timetable")
      .then((d) => setSlots((d.slots ?? []) as never))
      .catch(() => setSlots([]));
  }, []);
  const meta = input.meta;
  const candidates = React.useMemo(
    () => (meta?.level && meta?.subject ? matchingSlots(meta as never, slots) : []),
    [meta, slots],
  );
  const auto = React.useMemo(
    () => (meta?.level && meta?.title ? computePlacement(meta as never, slots) : undefined),
    [meta, slots],
  );
  const current = (input as { placement?: { section?: string; day?: number; startTime?: string } }).placement;
  if (!meta?.level || !meta?.subject || !meta?.title) return null;
  const label = placementLabel({ ...(auto ?? {}), ...(current ?? {}) });
  return (
    <div className="mb-3 flex flex-wrap items-center gap-2 rounded-2xl border border-sand-200 bg-sand-50 px-4 py-2 text-xs font-bold text-ink-700">
      <span>🔗 الربط السياقي:</span>
      <span className="font-semibold text-ink-600">
        {label || "لا حصة مطابقة في جدولك بعد — سيُربط التحضير بالتوزيع السنوي فقط."}
      </span>
      {candidates.length > 1 && (
        <select
          aria-label="اختيار حصة الجدول المرتبطة"
          className="rounded-lg border border-sand-300 bg-white px-2 py-1 text-[11px]"
          value={current ? `${current.section}|${current.day}|${current.startTime}` : ""}
          onChange={(e) => {
            const [section, day, startTime] = e.target.value.split("|");
            const slot = candidates.find(
              (c) => c.section === section && String(c.day) === day && c.startTime === startTime,
            );
            if (slot)
              patchInput({
                placement: { section: slot.section, day: slot.day, startTime: slot.startTime, endTime: slot.endTime, room: slot.room },
              });
          }}
        >
          <option value="">أول حصة مطابقة تلقائيًا</option>
          {candidates.map((c) => (
            <option key={`${c.section}|${c.day}|${c.startTime}`} value={`${c.section}|${c.day}|${c.startTime}`}>
              {DAY_NAMES[c.day]} {c.startTime} · {c.section}
              {c.room ? ` · ${c.room}` : ""}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}
