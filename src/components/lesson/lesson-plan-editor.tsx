"use client";

import * as React from "react";
import { KnowledgeBlocks } from "@/components/lesson/knowledge-blocks";
import { InspectorHead, InspectorTail } from "@/components/lesson/inspector-sections";
import { placementLabel } from "@/services/placement";
import { TruncationBadge } from "@/components/lesson/knowledge-blocks";
import { FamilyLegend, FAMILIES } from "@/components/lesson/family-card";
import { FamilyIcon } from "@/components/lesson/family-icons";
import { CapIcon } from "@/components/lesson/mini-icons";
import {
  ArrowDown,
  ArrowUp,
  Award,
  BookOpen,
  ClipboardCheck,
  Gauge,
  KeyRound,
  Lightbulb,
  ListChecks,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Users,
  Wrench,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardContent, Progress } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/form-controls";
import { bloomLevels, bloomLevelLabels, type BloomLevel } from "@/schemas/common";
import { lessonPlanContentSchema, type LessonPhase, type LessonPlanContent, type Objective } from "@/schemas/lesson";
import { useResourceEditor } from "./use-resource-editor";
import { useToast } from "@/components/ui/toast";
import type { ResourceInfo } from "./lesson-view";

/* ============================================================
 * محرر مذكرة الدرس — تعديل كامل: الأهداف، المراحل، الأزمنة…
 * ============================================================ */

export function LessonPlanEditor({ resource }: { resource: ResourceInfo }) {
  const { content, patch, dirty, saving, save } = useResourceEditor<LessonPlanContent>(
    resource,
    lessonPlanContentSchema,
  );
  const { push } = useToast();

  const totalDuration = content.phases.reduce((a, p) => a + p.durationMin, 0);
  const durationDiff = totalDuration - content.meta.durationMin;
  const score = content.pedagogicalScore?.score ?? 0;

  function updatePhase(index: number, phasePatch: Partial<LessonPhase>) {
    patch((prev) => ({
      ...prev,
      phases: prev.phases.map((p, i) => (i === index ? { ...p, ...phasePatch } : p)),
    }));
  }

  function movePhase(index: number, direction: -1 | 1) {
    patch((prev) => {
      const phases = [...prev.phases];
      const target = index + direction;
      if (target < 0 || target >= phases.length) return prev;
      [phases[index], phases[target]] = [phases[target]!, phases[index]!];
      return { ...prev, phases };
    });
  }

  function addPhase() {
    patch((prev) => ({
      ...prev,
      phases: [
        ...prev.phases,
        {
          id: Math.random().toString(36).slice(2, 10),
          title: "مرحلة جديدة",
          durationMin: 10,
          teacherRole: "",
          learnerRole: "",
          activity: "",
          tools: [],
          assessment: "",
          promptingQuestions: [],
          expectedOutput: "",
          remediationTips: "",
        },
      ],
    }));
  }

  function removePhase(index: number) {
    if (content.phases.length <= 1) {
      push({ tone: "warning", title: "لا يمكن حذف كل المراحل — أبقِ مرحلة واحدة على الأقل" });
      return;
    }
    patch((prev) => ({ ...prev, phases: prev.phases.filter((_, i) => i !== index) }));
  }

  function autoBalanceDurations() {
    patch((prev) => {
      const total = prev.meta.durationMin;
      const count = prev.phases.length;
      const base = Math.max(5, Math.floor(total / count / 5) * 5);
      const phases = prev.phases.map((p) => ({ ...p, durationMin: base }));
      let sum = base * count;
      let i = 0;
      while (sum !== total && i < 200) {
        const idx = sum < total ? 0 : phases.findIndex((p) => p.durationMin > 5);
        if (idx === -1) break;
        phases[idx]!.durationMin += sum < total ? 5 : -5;
        sum = phases.reduce((a, p) => a + p.durationMin, 0);
        i++;
      }
      return { ...prev, phases };
    });
    push({ tone: "info", title: "أُعيد توزيع الزمن بالتساوي", description: "عدّل الأزمنة يدويًا كما تحتاج" });
  }

  return (
    <div className="space-y-5">
      {/* شريط الحفظ والمؤشر التربوي */}
      <Card className="sticky top-16 z-10">
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="flex flex-wrap items-center gap-4">
            <div className="min-w-44">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="flex items-center gap-1 text-ink-700">
                  <Gauge className="size-3.5 text-brand-700" aria-hidden />
                  المؤشر التربوي
                </span>
                <span className={score >= 80 ? "text-emerald-700" : score >= 60 ? "text-amber-600" : "text-red-600"}>
                  {score}/100
                </span>
              </div>
              <Progress value={score} className="mt-1.5" label="المؤشر التربوي" />
            </div>
            <div className="text-xs">
              <p className={durationDiff === 0 ? "font-bold text-emerald-700" : "font-bold text-amber-600"}>
                مجموع أزمنة المراحل: {totalDuration} د {durationDiff === 0 ? "✓ مطابق للمدة" : `(المدة ${content.meta.durationMin} د)`}
              </p>
              {durationDiff !== 0 ? (
                <button type="button" onClick={autoBalanceDurations} className="mt-1 font-bold text-brand-700 hover:underline">
                  إعادة توزيع تلقائية
                </button>
              ) : null}
            </div>
          </div>
          <Button onClick={save} loading={saving} disabled={!dirty}>
            <Save className="size-4" aria-hidden />
            {dirty ? "حفظ التعديلات" : "محفوظ ✓"}
          </Button>
        </CardContent>
      </Card>

      {/* المؤشرات التفصيلية */}
      {content.pedagogicalScore && content.pedagogicalScore.score > 0 ? (
        <Card>
          <CardContent className="grid gap-4 p-5 md:grid-cols-3">
            <div>
              <p className="mb-2 text-xs font-black text-emerald-700">نقاط القوة</p>
              <ul className="space-y-1 text-xs text-ink-700">
                {content.pedagogicalScore.strengths.slice(0, 4).map((s, i) => (
                  <li key={i}>✓ {s}</li>
                ))}
              </ul>
            </div>
            <div>
              <p className="mb-2 text-xs font-black text-red-600">نقاط الضعف</p>
              <ul className="space-y-1 text-xs text-ink-700">
                {content.pedagogicalScore.weaknesses.length > 0 ? (
                  content.pedagogicalScore.weaknesses.slice(0, 4).map((s, i) => <li key={i}>• {s}</li>)
                ) : (
                  <li className="text-ink-500">لا شيء يُذكر</li>
                )}
              </ul>
            </div>
            <div>
              <p className="mb-2 text-xs font-black text-brand-700">اقتراحات التحسين</p>
              <ul className="space-y-1 text-xs text-ink-700">
                {content.pedagogicalScore.suggestions.slice(0, 4).map((s, i) => (
                  <li key={i}>← {s}</li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* المعلومات العامة */}
      <Card>
        <CardContent className="p-5">
          <h2 className="mb-4 flex items-center gap-2 text-base font-black text-ink-900">
            <BookOpen className="size-5 text-brand-700" aria-hidden />
            المعلومات العامة
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label>عنوان الدرس</Label>
              <Input aria-label="عنوان الدرس" value={content.meta.title} onChange={(e) => patch((p) => ({ ...p, meta: { ...p.meta, title: e.target.value } }))} />
            </div>
            <div>
              <Label>المادة</Label>
              <Input aria-label="المادة" value={content.meta.subject} onChange={(e) => patch((p) => ({ ...p, meta: { ...p.meta, subject: e.target.value } }))} />
            </div>
            <div>
              <Label>المستوى</Label>
              <Input aria-label="المستوى" value={content.meta.level} onChange={(e) => patch((p) => ({ ...p, meta: { ...p.meta, level: e.target.value } }))} />
            </div>
            <div>
              <Label>المقطع</Label>
              <Input aria-label="المقطع" value={content.meta.unit} onChange={(e) => patch((p) => ({ ...p, meta: { ...p.meta, unit: e.target.value } }))} />
            </div>
            <div>
              <Label>مدة الحصة (دقيقة)</Label>
              <Input
                aria-label="مدة الحصة بالدقائق"
                type="number"
                min={15}
                max={240}
                value={content.meta.durationMin}
                onChange={(e) => patch((p) => ({ ...p, meta: { ...p.meta, durationMin: Number(e.target.value) } }))}
              />
            </div>
            <div>
              <Label>عدد المتعلمين</Label>
              <Input
                aria-label="عدد المتعلمين"
                type="number"
                min={1}
                max={120}
                value={content.meta.learnerCount ?? 30}
                onChange={(e) => patch((p) => ({ ...p, meta: { ...p.meta, learnerCount: Number(e.target.value) } }))}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* الكفاءة */}
      <Card>
        <CardContent className="p-5">
          <h2 className="mb-4 flex items-center gap-2 text-base font-black text-ink-900">
            <Award className="size-5 text-brand-700" aria-hidden />
            الكفاءة
          </h2>
          <div className="space-y-3">
            <div>
              <Label>الكفاءة المستهدفة</Label>
              <Textarea aria-label="الكفاءة المستهدفة" rows={2} value={content.competency.target}
                onChange={(e) => patch((p) => ({ ...p, competency: { ...p.competency, target: e.target.value } }))} />
            </div>
            {(
              [
                ["finals", "الكفاءة الشاملة للمادة"],
                ["components", "مركبات الكفاءة"],
                ["knowledgeResources", "الموارد المعرفية"],
                ["methodologicalResources", "الموارد المنهجية"],
              ] as const
            ).map(([key, label]) => (
              <div key={key}>
                <Label>{label}</Label>
                <Textarea
                  aria-label={label}
                  rows={2}
                  value={content.competency[key].join("\n")}
                  placeholder="كل عنصر في سطر"
                  onChange={(e) =>
                    patch((p) => ({
                      ...p,
                      competency: {
                        ...p.competency,
                        [key]: e.target.value.split("\n").map((s) => s.trim()).filter(Boolean),
                      },
                    }))
                  }
                />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* الأهداف */}
      <Card>
        <CardContent className="p-5">
          <h2 className="mb-4 flex items-center gap-2 text-base font-black text-ink-900">
            <ListChecks className="size-5 text-brand-700" aria-hidden />
            الأهداف التعليمية
          </h2>
          <div className="space-y-4">
            {(
              [
                ["cognitive", "أهداف معرفية"],
                ["skill", "أهداف مهارية"],
                ["affective", "أهداف وجدانية"],
              ] as const
            ).map(([key, label]) => (
              <div key={key} className="rounded-xl border border-sand-200 p-3">
                <p className="mb-2 text-sm font-bold text-ink-900">{label}</p>
                <div className="space-y-2">
                  {content.objectives[key].map((objective, i) => (
                    <div key={i} className="flex items-start gap-2">
                      <Input
                        value={objective.text}
                        onChange={(e) =>
                          patch((p) => ({
                            ...p,
                            objectives: {
                              ...p.objectives,
                              [key]: p.objectives[key].map((o, j) =>
                                j === i ? { ...o, text: e.target.value } : o,
                              ),
                            },
                          }))
                        }
                        aria-label={`${label} ${i + 1}`}
                      />
                      <Select
                        className="w-32 shrink-0"
                        value={objective.bloom}
                        onChange={(e) =>
                          patch((p) => ({
                            ...p,
                            objectives: {
                              ...p.objectives,
                              [key]: p.objectives[key].map((o, j) =>
                                j === i ? { ...o, bloom: e.target.value as BloomLevel } : o,
                              ),
                            },
                          }))
                        }
                        aria-label={`مستوى بلوم ${i + 1}`}
                      >
                        {bloomLevels.map((b) => (
                          <option key={b} value={b}>{bloomLevelLabels[b]}</option>
                        ))}
                      </Select>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="shrink-0 text-red-500 hover:bg-red-50"
                        onClick={() =>
                          patch((p) => ({
                            ...p,
                            objectives: { ...p.objectives, [key]: p.objectives[key].filter((_, j) => j !== i) },
                          }))
                        }
                        aria-label={`حذف ${label} ${i + 1}`}
                      >
                        <Trash2 aria-hidden />
                      </Button>
                    </div>
                  ))}
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      patch((p) => ({
                        ...p,
                        objectives: {
                          ...p.objectives,
                          [key]: [...p.objectives[key], { text: "", bloom: "understand" } as Objective],
                        },
                      }))
                    }
                  >
                    <Plus className="size-3.5" aria-hidden />
                    إضافة هدف
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* التخطيط: مكتسبات ووسائل وطرائق */}
      <Card>
        <CardContent className="grid gap-4 p-5 md:grid-cols-3">
          <div>
            <Label><ClipboardCheck className="me-1 inline size-3.5" aria-hidden />المكتسبات القبلية</Label>
            <Textarea aria-label="المكتسبات القبلية" rows={4} value={content.prerequisites.join("\n")} placeholder="كل عنصر في سطر"
              onChange={(e) => patch((p) => ({ ...p, prerequisites: e.target.value.split("\n").map((s) => s.trim()).filter(Boolean) }))} />
          </div>
          <div>
            <Label><Wrench className="me-1 inline size-3.5" aria-hidden />الوسائل التعليمية</Label>
            <Textarea aria-label="الوسائل" rows={4} value={content.materials.join("\n")} placeholder="كل وسيلة في سطر"
              onChange={(e) => patch((p) => ({ ...p, materials: e.target.value.split("\n").map((s) => s.trim()).filter(Boolean) }))} />
          </div>
          <div>
            <Label><Lightbulb className="me-1 inline size-3.5" aria-hidden />طرائق التدريس</Label>
            <Textarea aria-label="طرائق التدريس" rows={4} value={content.teachingMethods.join("\n")} placeholder="كل طريقة في سطر"
              onChange={(e) => patch((p) => ({ ...p, teachingMethods: e.target.value.split("\n").map((s) => s.trim()).filter(Boolean) }))} />
          </div>
        </CardContent>
      </Card>

      {/* ملف استراتيجية التعلم النشط — دور الأستاذ ودور المتعلم */}
      {content.strategyProfile && content.strategyProfile.name ? (
        <Card className="border-brand-200 bg-brand-50">
          <CardContent className="p-5">
            {/* P7 «الدرس أولًا»: سطر الربط — التفاصيل في بطاقة الاستراتيجية المستقلة */}
            <div className="flex flex-wrap items-center gap-2">
              <Users className="size-5 text-brand-700" aria-hidden />
              <p className="text-sm font-black text-ink-900">
                الاستراتيجية المعتمدة: {content.strategyProfile.name}
              </p>
              <Badge tone="blue">🧩 التفاصيل في بطاقة الاستراتيجية</Badge>
            </div>
            {content.strategyProfile.rationale ? (
              <p className="mt-1.5 text-xs leading-relaxed text-ink-600">
                <Sparkles className="me-1 inline size-3.5 text-brand-700" aria-hidden />
                {content.strategyProfile.rationale}
              </p>
            ) : null}
            {(content.strategyProfile.teacherRole?.length ?? 0) === 0 &&
            (content.strategyProfile.implementationSteps?.length ?? 0) === 0 ? null : (
              <details className="mt-2">
                <summary className="cursor-pointer list-none text-xs font-bold text-brand-700">
                  ▸ تفاصيل الاستراتيجية (من نسخة قديمة من المذكرة)
                </summary>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-black text-ink-900">
                استراتيجية التعلم النشط: {content.strategyProfile.name}
              </h2>
              {content.strategyProfile.grouping ? (
                <Badge tone="blue">{content.strategyProfile.grouping}</Badge>
              ) : null}
            </div>
            {content.strategyProfile.rationale ? (
              <p className="mb-4 text-sm leading-relaxed text-ink-700">
                <Sparkles className="me-1 inline size-3.5 text-brand-700" aria-hidden />
                {content.strategyProfile.rationale}
              </p>
            ) : null}
            <div className="grid gap-3 md:grid-cols-2">
              <div className="rounded-xl border border-brand-200 bg-white p-3.5">
                <p className="text-sm font-bold text-brand-900"><CapIcon className="inline size-4" /> دور الأستاذ</p>
                <ul className="mt-1.5 space-y-1 text-sm leading-relaxed text-ink-700">
                  {content.strategyProfile.teacherRole.map((role, i) => (
                    <li key={i}>• {role}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-white p-3.5">
                <p className="text-sm font-bold text-emerald-900">🎒 دور المتعلم</p>
                <ul className="mt-1.5 space-y-1 text-sm leading-relaxed text-ink-700">
                  {content.strategyProfile.learnerRole.map((role, i) => (
                    <li key={i}>• {role}</li>
                  ))}
                </ul>
              </div>
            </div>
            {content.strategyProfile.implementationSteps.length > 0 ? (
              <div className="mt-3 rounded-xl border border-sand-200 bg-white p-3.5">
                <p className="text-sm font-bold text-ink-900">خطوات التنفيذ</p>
                <ol className="mt-1.5 space-y-1 text-sm leading-relaxed text-ink-700">
                  {content.strategyProfile.implementationSteps.map((step, i) => (
                    <li key={i}>
                      {i + 1}. <span className="font-bold">{step.title}</span>
                      {step.description ? ` — ${step.description}` : ""}
                    </li>
                  ))}
                </ol>
                {content.strategyProfile.techniques.length > 0 ? (
                  <p className="mt-2 text-xs text-ink-600">
                    <span className="font-bold">تقنيات مرافقة:</span>{" "}
                    {content.strategyProfile.techniques.join("، ")}
                  </p>
                ) : null}
              </div>
            ) : null}
              </details>
            )}
          </CardContent>
        </Card>
      ) : null}

      {/* سندات حقيقية مقترحة من بنك الزملاء */}
      {(content.bankResources ?? []).length > 0 ? (
        <Card className="border-amber-300 bg-amber-50">
          <CardContent className="p-5">
            <h2 className="mb-1 flex items-center gap-2 text-base font-black text-ink-900">
              🗂️ سندات حقيقية لهذه الوضعية — من بنك الزملاء
            </h2>
            <p className="mb-3 text-xs text-ink-500">
              4,533+ ملف وسند جمعها أساتذة ومفتشون — افتحها لتحضير السندات قبل الحصة
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {(content.bankResources ?? []).map((r, i) => (
                <a
                  key={i}
                  href={r.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group rounded-xl border border-amber-300 bg-white p-3 transition-colors hover:border-brand-400 hover:bg-brand-50"
                >
                  <p className="text-xs font-bold text-ink-900 group-hover:text-brand-800">
                    {r.title}
                  </p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-ink-500">{r.description}</p>
                  {r.category ? (
                    <span className="mt-1 inline-block rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                      {r.category}
                    </span>
                  ) : null}
                </a>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* المذكرة اليومية الرسمية — النسق الجزائري (وضعيات مشكلة + جدول التعليمات) */}
      {content.dailyMemo && (content.dailyMemo.entrySituation || content.dailyMemo.instructions.length > 0) ? (
        <Card className="border-emerald-300">
          <CardContent className="p-5">
            <h2 className="mb-3 flex items-center gap-2 text-base font-black text-ink-900">
              <ClipboardCheck className="size-5 text-emerald-700" aria-hidden />
              المذكرة اليومية الرسمية
            </h2>

            {content.dailyMemo.competencyComponent ? (
              <div className="mb-3 grid gap-2 sm:grid-cols-2">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                  <p className="text-[11px] font-bold text-emerald-900">مركب الكفاءة</p>
                  <p className="mt-1 text-xs leading-relaxed text-ink-700">{content.dailyMemo.competencyComponent}</p>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                  <p className="text-[11px] font-bold text-emerald-900">المنتوج المتوقع (الأثر الكتابي)</p>
                  <p className="mt-1 text-xs leading-relaxed text-ink-700">{content.dailyMemo.product || "—"}</p>
                </div>
              </div>
            ) : null}

            {content.dailyMemo.entrySituation ? (
              <div className="mb-4 rounded-xl border-2 border-amber-300 bg-amber-50 p-3.5">
                <p className="text-xs font-black text-amber-900">🎯 الوضعية المشكلة الجزئية (لهذا الدرس — مشتقة من إطلاقية المقطع)</p>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-800">{content.dailyMemo.entrySituation}</p>
              </div>
            ) : null}

            {content.placement && (
              <div className="rounded-xl border border-sand-200 bg-sand-50 px-3 py-2 text-[11px] font-bold text-ink-700">
                🔗 {placementLabel(content.placement)}
              </div>
            )}
            <FamilyLegend />
            <InspectorHead content={content} />

            {content.dailyMemo.instructions.length > 0 ? (
              <div data-family-zone className="overflow-x-auto rounded-2xl border-2 p-2" style={{ borderColor: FAMILIES.action.color, background: FAMILIES.action.bg }}>
                <p className="mb-1 text-[10px] font-bold text-ink-400 md:hidden">اسحب الجدول جانبًا ↔</p>
                <p className="mb-2 text-xs font-black" style={{ color: FAMILIES.action.color }}>🧾 مرحلة بناء التعلمات — جدول التعليمات</p>
                <table className="w-full min-w-[560px] border-collapse text-[11.5px]">
                  <thead>
                    <tr>
                      <th className="border p-2 text-start sticky start-0 z-10" style={{ borderColor: FAMILIES.action.color, background: "#ffffff", color: FAMILIES.action.color }}>السندات والتعليمات</th>
                      <th className="border p-2 text-start" style={{ borderColor: FAMILIES.action.color, background: "#ffffff", color: FAMILIES.action.color }}>المضامين المعرفية</th>
                      <th className="border p-2 text-start" style={{ borderColor: FAMILIES.action.color, background: "#ffffff", color: FAMILIES.action.color }}>المفاهيم الأساسية</th>
                      <th className="border p-2 text-start" style={{ borderColor: FAMILIES.action.color, background: "#ffffff", color: FAMILIES.action.color }}>مؤشرات الكفاءة</th>
                      <th className="border p-2 text-start" style={{ borderColor: FAMILIES.action.color, background: "#ffffff", color: FAMILIES.action.color }}>استراتيجيتها (قلمك)</th>
                      <th className="border p-2 text-start" style={{ borderColor: FAMILIES.action.color, background: "#ffffff", color: FAMILIES.action.color }}>زمنها (د)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {content.dailyMemo.instructions.map((inst, i) => (
                      <tr key={i} className="align-top">
                        <td className="border border-emerald-200 bg-white p-2 leading-relaxed">
                          <p className="font-bold text-ink-900">{inst.text || "—"}</p>
                          {inst.sources ? (
                            <p className="mt-1 text-[10.5px] text-emerald-800">📄 {inst.sources}</p>
                          ) : null}
                        </td>
                        <td className="border border-emerald-200 bg-white p-2 leading-relaxed">
                          <TruncationBadge text={inst.knowledge} />
                          <KnowledgeBlocks text={inst.knowledge} />
                        </td>
                        <td className="border border-emerald-200 bg-white p-2">
                          {(inst.concepts ?? []).length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {(inst.concepts ?? []).map((c, j) => (
                                <span key={j} className="rounded-md bg-sand-100 px-1.5 py-0.5 text-[10px] font-bold text-ink-700">
                                  {c}
                                </span>
                              ))}
                            </div>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="border border-emerald-200 bg-white p-2 leading-relaxed">{inst.indicators || "—"}</td>
                        <td className="border border-emerald-200 bg-white p-2">
                          {/* قرار الأستاذ 2026-10-15: استراتيجية لكل تعليمة بقلمه —
                              المولّد لا يختلقها، والخانة فارغة حتى يسطّرها */}
                          <Input
                            aria-label={`استراتيجية التعليمة ${i + 1}`}
                            value={inst.strategy ?? ""}
                            placeholder="اكتبها بقلمك…"
                            onChange={(e) =>
                              patch((p) => {
                                const dm0 = p.dailyMemo ?? {
                                  competencyComponent: "",
                                  product: "",
                                  entrySituation: "",
                                  partialSituations: [],
                                  instructions: [],
                                  integrationSituation: "",
                                };
                                return {
                                  ...p,
                                  dailyMemo: {
                                    ...dm0,
                                    instructions: dm0.instructions.map((x, j) =>
                                      j === i ? { ...x, strategy: e.target.value } : x,
                                    ),
                                  },
                                };
                              })
                            }
                          />
                        </td>
                        <td className="border border-emerald-200 bg-white p-2">
                          <Input
                            type="number"
                            min={0}
                            max={180}
                            aria-label={`زمن التعليمة ${i + 1} بالدقائق`}
                            value={inst.durationMin ?? 0}
                            onChange={(e) =>
                              patch((p) => {
                                const dm0 = p.dailyMemo ?? {
                                  competencyComponent: "",
                                  product: "",
                                  entrySituation: "",
                                  partialSituations: [],
                                  instructions: [],
                                  integrationSituation: "",
                                };
                                return {
                                  ...p,
                                  dailyMemo: {
                                    ...dm0,
                                    instructions: dm0.instructions.map((x, j) =>
                                      j === i ? { ...x, durationMin: Math.max(0, Number(e.target.value) || 0) } : x,
                                    ),
                                  },
                                };
                              })
                            }
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}

            {(content.dailyMemo.partialSituations ?? []).length > 0 ? (
              <div className="mt-3 rounded-xl border border-sand-300 bg-white p-3">
                <p className="text-xs font-black text-ink-900">الوضعيات المشكلة الجزئية</p>
                <ul className="mt-1.5 space-y-1.5 text-xs leading-relaxed text-ink-700">
                  {(content.dailyMemo.partialSituations ?? []).map((s, i) => (
                    <li key={i} className="rounded-lg bg-sand-50 p-2">• {s}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            {content.dailyMemo.integrationSituation ? (
              <div className="mt-3 rounded-xl border-2 border-dashed border-emerald-400 bg-emerald-50 p-3">
                <p className="text-xs font-black text-emerald-900">🔗 وضعية الإدماج الجزئي</p>
                <p className="mt-1 text-xs leading-relaxed text-ink-700">{content.dailyMemo.integrationSituation}</p>
              </div>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      {/* سير الحصة */}
      <Card>
        <CardContent className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-black text-ink-900">
              <BookOpen className="size-5 text-brand-700" aria-hidden />
              سير الحصة ({content.phases.length} مراحل)
            </h2>
            <Button variant="secondary" size="sm" onClick={addPhase}>
              <Plus className="size-3.5" aria-hidden />
              إضافة مرحلة
            </Button>
          </div>

          <div className="space-y-4">
            {content.phases.map((phase, i) => (
              <div key={phase.id} className="rounded-2xl border border-sand-200 p-4">
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <Badge tone="default">المرحلة {i + 1}</Badge>
                  <Input
                    className="h-9 max-w-52 flex-1"
                    value={phase.title}
                    onChange={(e) => updatePhase(i, { title: e.target.value })}
                    aria-label="عنوان المرحلة"
                  />
                  <div className="flex items-center gap-1">
                    <Input
                      type="number"
                      min={0}
                      max={180}
                      className="h-9 w-20"
                      value={phase.durationMin}
                      onChange={(e) => updatePhase(i, { durationMin: Number(e.target.value) })}
                      aria-label="زمن المرحلة بالدقائق"
                    />
                    <span className="text-xs font-bold text-ink-500">دقيقة</span>
                  </div>
                  <div className="ms-auto flex items-center gap-0.5">
                    <Button variant="ghost" size="icon" className="size-8" onClick={() => movePhase(i, -1)} disabled={i === 0} aria-label="نقل المرحلة للأعلى">
                      <ArrowUp className="size-4" aria-hidden />
                    </Button>
                    <Button variant="ghost" size="icon" className="size-8" onClick={() => movePhase(i, 1)} disabled={i === content.phases.length - 1} aria-label="نقل المرحلة للأسفل">
                      <ArrowDown className="size-4" aria-hidden />
                    </Button>
                    <Button variant="ghost" size="icon" className="size-8 text-red-500 hover:bg-red-50" onClick={() => removePhase(i)} aria-label="حذف المرحلة">
                      <Trash2 className="size-4" aria-hidden />
                    </Button>
                  </div>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  <div>
                    <Label>دور الأستاذ</Label>
                    <Textarea aria-label={`دور الأستاذ في المرحلة ${i + 1}`} rows={3} value={phase.teacherRole} onChange={(e) => updatePhase(i, { teacherRole: e.target.value })} />
                  </div>
                  <div>
                    <Label>دور المتعلم</Label>
                    <Textarea aria-label={`دور المتعلم في المرحلة ${i + 1}`} rows={3} value={phase.learnerRole} onChange={(e) => updatePhase(i, { learnerRole: e.target.value })} />
                  </div>
                  <div>
                    <Label>النشاط</Label>
                    <Textarea aria-label={`سير النشاط في المرحلة ${i + 1}`} rows={3} value={phase.activity} onChange={(e) => updatePhase(i, { activity: e.target.value })} />
                  </div>
                  <div className="space-y-3">
                    <div>
                      <Label>الوسائل</Label>
                      <Textarea aria-label={`وسائل المرحلة ${i + 1}`} rows={1} value={phase.tools.join("، ")} placeholder="وسيلة، وسيلة…"
                        onChange={(e) => updatePhase(i, { tools: e.target.value.split(/[،,]/).map((s) => s.trim()).filter(Boolean) })} />
                    </div>
                    <div>
                      <Label>التقويم</Label>
                      <Textarea aria-label={`تقويم المرحلة ${i + 1}`} rows={1} value={phase.assessment} onChange={(e) => updatePhase(i, { assessment: e.target.value })} />
                    </div>
                    <div>
                      <Label>المنتوج المنتظر</Label>
                      <Textarea aria-label={`المنتوج المنتظر في المرحلة ${i + 1}`} rows={1} value={phase.expectedOutput ?? ""} placeholder="ماذا ينتج المتعلم في هذه المرحلة؟"
                        onChange={(e) => updatePhase(i, { expectedOutput: e.target.value })} />
                    </div>
                    <div>
                      <Label>تدخل الأستاذ عند التعثر</Label>
                      <Textarea aria-label={`نصائح المعالجة في المرحلة ${i + 1}`} rows={1} value={phase.remediationTips ?? ""} placeholder="كيف يتدخل الأستاذ إذا تعثر المتعلمون؟"
                        onChange={(e) => updatePhase(i, { remediationTips: e.target.value })} />
                    </div>
                  </div>
                  <div className="md:col-span-2">
                    <Label>الأسئلة الموجهة (سؤال في كل سطر)</Label>
                    <Textarea aria-label={`الأسئلة الموجهة في المرحلة ${i + 1}`} rows={2} value={(phase.promptingQuestions ?? []).join("\n")} placeholder={"سؤال موجه بفعل إجرائي…\nسؤال آخر…"}
                      onChange={(e) => updatePhase(i, { promptingQuestions: e.target.value.split("\n").map((x) => x.trim()).filter(Boolean) })} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* التقويم العام والملخص والمفاهيم */}
      <Card>
        <CardContent className="space-y-4 p-5">
          <h2 className="flex items-center gap-2 text-base font-black text-ink-900">
            <ClipboardCheck className="size-5 text-brand-700" aria-hidden />
            التقويم والخلاصة
          </h2>
          <div>
            <Label>خطة التقويم العام</Label>
            <Textarea aria-label="التقويم" rows={2} value={content.assessment} onChange={(e) => patch((p) => ({ ...p, assessment: e.target.value }))} />
          </div>
          <div className="rounded-2xl border-2 p-2" style={{ borderColor: FAMILIES.notebook.color, background: FAMILIES.notebook.bg }}>
            <Label>ملخص الدرس</Label>
            <Textarea aria-label="الخلاصة" rows={3} value={content.summary} onChange={(e) => patch((p) => ({ ...p, summary: e.target.value }))} />
          </div>
          <div className="rounded-2xl border-2 p-2" style={{ borderColor: FAMILIES.notebook.color, background: FAMILIES.notebook.bg }}>
            <Label><KeyRound className="me-1 inline size-3.5" aria-hidden />الكلمات والمفاهيم الأساسية</Label>
            <div className="space-y-2">
              {content.keyTerms.map((term, i) => (
                <div key={i} className="flex items-start gap-2">
                  <Input
                    className="max-w-48"
                    value={term.term}
                    placeholder="المفهوم"
                    onChange={(e) =>
                      patch((p) => ({
                        ...p,
                        keyTerms: p.keyTerms.map((t, j) => (j === i ? { ...t, term: e.target.value } : t)),
                      }))
                    }
                    aria-label={`مفهوم ${i + 1}`}
                  />
                  <Input
                    value={term.definition}
                    placeholder="التعريف"
                    onChange={(e) =>
                      patch((p) => ({
                        ...p,
                        keyTerms: p.keyTerms.map((t, j) => (j === i ? { ...t, definition: e.target.value } : t)),
                      }))
                    }
                    aria-label={`تعريف ${i + 1}`}
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    className="shrink-0 text-red-500 hover:bg-red-50"
                    onClick={() => patch((p) => ({ ...p, keyTerms: p.keyTerms.filter((_, j) => j !== i) }))}
                    aria-label={`حذف مفهوم ${i + 1}`}
                  >
                    <Trash2 aria-hidden />
                  </Button>
                </div>
              ))}
              <Button
                variant="secondary"
                size="sm"
                onClick={() => patch((p) => ({ ...p, keyTerms: [...p.keyTerms, { term: "", definition: "" }] }))}
              >
                <Plus className="size-3.5" aria-hidden />
                إضافة مفهوم
              </Button>
            </div>
          </div>
          <InspectorTail content={content} />
            {(content.writtenProduct ?? []).length > 0 && (
              <div data-family-zone className="rounded-2xl border-2 p-3" style={{ borderColor: FAMILIES.notebook.color, background: FAMILIES.notebook.bg }}>
                <p className="text-xs font-black" style={{ color: FAMILIES.notebook.color }}><FamilyIcon family="notebook" className="inline size-4" /> المنتوج الكتابي — الدرس الكامل للكراس</p>
                {(content.writtenProduct ?? []).map((sec, i) => (
                  <div key={i} className="mt-2">
                    <p className="text-[11px] font-black text-ink-800">{sec.title}</p>
                    <pre className="whitespace-pre-wrap text-[11px] leading-relaxed text-ink-700">{sec.body}</pre>
                  </div>
                ))}
              </div>
            )}
        </CardContent>
      </Card>

      {/* زر حففظ سفلي */}
      <div className="flex justify-end">
        <Button size="lg" onClick={save} loading={saving} disabled={!dirty}>
          <Save className="size-4" aria-hidden />
          {dirty ? "حفظ التعديلات" : "محفوظ ✓"}
        </Button>
      </div>
    </div>
  );
}
