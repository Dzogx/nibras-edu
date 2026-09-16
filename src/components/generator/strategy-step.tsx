"use client";

import * as React from "react";
import {
  ChevronDown,
  ClipboardList,
  FileText,
  GitBranch,
  Lightbulb,
  ListChecks,
  Sparkles,
  Users,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox, Label } from "@/components/ui/form-controls";
import { useWizardStore } from "@/stores/wizard";
import {
  situationKindShortLabels,
  inferSituationKind,
  strategyDisplayName,
  strategyDisplayDescription,
} from "@/data/strategy-labels";
import { STRATEGIES_BANK, filterStrategies, recommendFromBank, type BankRecommendation } from "@/data/strategies-bank";
import { isSocialStudies } from "@/data/subject-families";
import { suggestedBankResources, bankCategoryLabels } from "@/data/resource-bank";
import { ExternalLink } from "lucide-react";

/* ============================================================
 * المرحلة 4: استراتيجية التعلم النشط + اختيار المخرجات
 * يرشّح المحرك الاستراتيجية الأنسب لنوع الوضعية والمادة والمستوى،
 * ويعرض دور الأستاذ ودور المتعلم في كل استراتيجية.
 * ============================================================ */

const FAMILY_ICONS: Record<string, string> = {
  "تعاونية": "🤝", "حوارية": "💬", "استقصائية": "🔍", "تعبيرية": "🎭", "لعبية": "🎮", "تدعيمية": "📝",
};

const FITS_LABELS: Record<string, string> = {
  cognitive: "وضعيات معرفية",
  methodological: "وضعيات منهجية",
  affective: "وضعيات قيمية",
  integration: "إدماج كلي",
};

function RecommendationCard({
  rec,
  rank,
  selected,
  onSelect,
}: {
  rec: BankRecommendation;
  rank: number;
  selected: boolean;
  onSelect: () => void;
}) {
  const [open, setOpen] = React.useState(false);
  const { entry } = rec;
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`w-full rounded-xl border p-4 text-start transition-colors ${
        selected ? "border-brand-700 bg-brand-50 shadow-soft" : "border-sand-300 bg-white hover:bg-sand-50"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span className="text-2xl leading-none" aria-hidden>
            {FAMILY_ICONS[entry.family] ?? "📘"}
          </span>
          <div>
            <p className="text-sm font-bold text-ink-900">
              {entry.name}
              {rank === 1 ? (
                <span className="ms-2 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                  الأنسب لهذه الوضعية
                </span>
              ) : (
                <span className="ms-2 rounded-full bg-sand-100 px-2 py-0.5 text-[10px] font-bold text-ink-600">
                  بديل مناسب {rank === 2 ? "٢" : "٣"}
                </span>
              )}
            </p>
            <p className="mt-0.5 text-xs font-semibold text-ink-600">{entry.family} · {entry.definition.split("—")[0]}</p>
          </div>
        </div>
        <span
          className={`mt-1 shrink-0 rounded-lg px-2 py-1 text-[11px] font-bold ${
            rec.score >= 75
              ? "bg-emerald-100 text-emerald-800"
              : rec.score >= 60
                ? "bg-lime-100 text-lime-800"
                : "bg-sand-100 text-ink-600"
          }`}
          title="درجة الملاءمة"
        >
          ملاءمة {rec.score}٪
        </span>
      </div>

      <p className="mt-2 text-xs leading-relaxed text-ink-600">
        <Sparkles className="me-1 inline size-3.5 text-brand-700" aria-hidden />
        {rec.reason}
      </p>

      <div className="mt-2 flex flex-wrap gap-1.5">
        {entry.fits.slice(0, 2).map((f) => (
          <span key={f} className="rounded-md border border-brand-100 bg-brand-50 px-1.5 py-0.5 text-[10px] font-bold text-brand-800">
            {FITS_LABELS[f] ?? f}
          </span>
        ))}
        <span className="rounded-md border border-sand-200 bg-sand-50 px-1.5 py-0.5 text-[10px] font-bold text-ink-600">
          ⏱ من {entry.minTime} دقيقة
        </span>
      </div>

      {/* الخطوات والتكييف — تفصيل قابل للفتح */}
      <span
        role="button"
        tabIndex={0}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.stopPropagation();
            setOpen((v) => !v);
          }
        }}
        className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-brand-700 hover:underline"
        aria-expanded={open}
      >
        <ChevronDown className={`size-3.5 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
        خطوات التنفيذ والتكييف في الاجتماعيات ({entry.steps.length} خطوات)
      </span>

      {open ? (
        <div className="mt-2 grid gap-2 sm:grid-cols-2" onClick={(e) => e.stopPropagation()}>
          <div className="rounded-lg border border-sand-200 bg-sand-50 p-2.5 sm:col-span-2">
            <p className="text-[11px] font-bold text-ink-800">خطوات التنفيذ</p>
            <ol className="mt-1 space-y-0.5 text-[11px] leading-relaxed text-ink-700">
              {entry.steps.map((step, i) => (
                <li key={i}>{i + 1}. {step}</li>
              ))}
            </ol>
          </div>
          <div className="rounded-lg border border-brand-200 bg-brand-50/70 p-2.5 sm:col-span-2">
            <p className="text-[11px] font-bold text-brand-900">🇩🇿 التكييف في الاجتماعيات الجزائرية</p>
            <p className="mt-1 text-[11px] leading-relaxed text-ink-700">{entry.socialAdaptation}</p>
          </div>
        </div>
      ) : null}
    </button>
  );
}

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

  const social = isSocialStudies(input.meta?.subject);

  const kind = input.meta?.subject
    ? inferSituationKind({
        situationKind: input.meta.situationKind,
        situationType: input.meta.situationType,
        level: input.meta.level,
        subject: input.meta.subject,
        unit: input.meta.unit,
        sequence: input.meta.sequence,
        title: input.meta.title,
      })
    : null;

  /* ترشيحات من بنك الـ34 حسب نوع الوضعية والمادة */
  const recommendations = React.useMemo<BankRecommendation[]>(() => {
    if (!kind) return [];
    return recommendFromBank(kind, input.meta?.subject ?? "");
  }, [kind, input.meta?.subject]);

  const topPick = recommendations[0];

  /* سندات حقيقية مقترحة من بنك الزملاء لهذه الوضعية */
  const bankSuggestions = React.useMemo(() => {
    if (!input.meta?.subject) return [];
    return suggestedBankResources({
      level: input.meta.level,
      subject: input.meta.subject,
      title: input.meta.title,
      count: 4,
    });
  }, [input.meta?.subject, input.meta?.level, input.meta?.title]);

  const recommendedIds = new Set(recommendations.map((r) => r.entry.id));
  const otherStrategies = STRATEGIES_BANK.filter((s) => !recommendedIds.has(s.id)).map((s) => s.id);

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
        <Label>استراتيجية التعلم النشط</Label>

        {kind && social ? (
          <p className="mb-2 inline-flex items-center gap-1 rounded-lg border border-brand-200 bg-brand-50 px-2.5 py-1 text-[11px] font-bold text-brand-800">
            <Sparkles className="size-3" aria-hidden />
            هذه {situationKindShortLabels[kind]} — الترشيحات أدناه مبنية عليها
          </p>
        ) : null}

        {/* ═══ من مختبر الاستراتيجيات — موظفة بمواد قابلة للطباعة ═══ */}
        {(() => {
          const labPicks = kind ? filterStrategies({ kind }).slice(0, 4) : [];
          if (labPicks.length === 0) return null;
          const lessonTitle = input.meta?.sequence || input.meta?.title || "وضعيتي";
          const kitUrl = (sid: string) => `/print/strategy-kit?strategy=${sid}&title=${encodeURIComponent(lessonTitle)}&subject=${encodeURIComponent(input.meta?.subject ?? "")}&level=${encodeURIComponent(input.meta?.level ?? "")}&segment=${encodeURIComponent(input.meta?.unit ?? "")}`;
          return (
            <div className="mt-3 rounded-2xl border border-gold-300 bg-gradient-to-b from-gold-100/60 to-white p-3.5">
              <p className="mb-2 text-[11px] font-black text-gold-700">
                🧪 من مختبر الاستراتيجيات — مع عدة قابلة للطباعة (بطاقات + ورقة عمل + ملصق سبورة)
              </p>
              <div className="flex flex-wrap gap-1.5">
                {labPicks.map((st) => (
                  <a
                    key={st.id}
                    href={kitUrl(st.id)}
                    target="_blank"
                    className="rounded-xl border border-sand-200 bg-white px-3 py-2 text-xs font-bold text-ink-700 transition-colors hover:border-brand-400 hover:bg-brand-50"
                  >
                    {st.name}
                    <span className="ms-1 text-[10px] text-ink-400">({st.family})</span>
                  </a>
                ))}
              </div>
            </div>
          );
        })()}

        {/* الاختيار التلقائي */}
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => patchInput({ strategyMode: "auto" })}
            aria-pressed={strategyMode === "auto"}
            className={`w-full rounded-xl border p-4 text-start transition-colors ${
              strategyMode === "auto" ? "border-brand-700 bg-brand-50 shadow-soft" : "border-sand-300 bg-white hover:bg-sand-50"
            }`}
          >
            <p className="text-sm font-bold text-ink-900">
              🤖 اقترح لي أفضل استراتيجية لهذه الوضعية
            </p>
            {topPick ? (
              <p className="mt-1 text-xs leading-relaxed text-ink-600">
                سيختار المحرك: <span className="font-bold text-brand-800">{FAMILY_ICONS[topPick.entry.family] ?? "📘"} {topPick.entry.name}</span> — {topPick.entry.definition.split("—")[0]}
              </p>
            ) : (
              <p className="mt-0.5 text-xs text-ink-500">
                اختر المستوى والمادة أولًا ليصبح الترشيح دقيقًا
              </p>
            )}
          </button>

          {/* الترشيحات المرتبة لهذه الوضعية */}
          {recommendations.length > 0 ? (
            <div>
              <p className="mt-3 mb-2 text-xs font-bold text-ink-700">
                المرشّحة لهذه الوضعية (مرتبة بالملاءمة)
              </p>
              <div className="space-y-2">
                {recommendations.map((rec, i) => (
                  <RecommendationCard
                    key={rec.entry.id}
                    rec={rec}
                    rank={i + 1}
                    selected={strategyMode === "manual" && selected === rec.entry.id}
                    onSelect={() => patchInput({ strategyMode: "manual", strategy: rec.entry.id })}
                  />
                ))}
              </div>
            </div>
          ) : null}

          {/* بقية الاستراتيجيات */}
          {otherStrategies.length > 0 ? (
            <details className="rounded-xl border border-sand-200 bg-white p-3">
              <summary className="cursor-pointer text-xs font-bold text-ink-700">
                كل الاستراتيجيات ({otherStrategies.length}) — اعرضها
              </summary>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {otherStrategies.map((strategy) => (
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
                    <p className="text-sm font-bold text-ink-900">{strategyDisplayName(strategy)}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-ink-500">
                      {strategyDisplayDescription(strategy)}
                    </p>
                  </button>
                ))}
              </div>
            </details>
          ) : null}
        </div>

        <p className="mt-2 text-[11px] leading-relaxed text-ink-500">
          يُدمج ملف الاستراتيجية كاملًا (دور الأستاذ، دور المتعلم، خطوات التنفيذ) في مذكرة الدرس وبطاقة التعلم النشط.
        </p>
      </div>

      {/* سندات حقيقية مقترحة لهذه الوضعية — من بنك الزملاء */}
      {bankSuggestions.length > 0 ? (
        <div>
          <Label>سندات حقيقية مقترحة لهذه الوضعية 🗂️</Label>
          <div className="grid gap-2 sm:grid-cols-2">
            {bankSuggestions.map((r) => (
              <a
                key={r.id}
                href={r.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50/70 p-3 transition-colors hover:border-brand-400 hover:bg-brand-50/60"
              >
                <span className="text-xl leading-none" aria-hidden>
                  {bankCategoryLabels[r.category].icon}
                </span>
                <div className="flex-1">
                  <p className="text-xs font-bold text-ink-900 group-hover:text-brand-800">{r.title}</p>
                  <p className="mt-0.5 text-[10.5px] leading-relaxed text-ink-500">{r.description}</p>
                </div>
                <ExternalLink className="mt-0.5 size-3.5 shrink-0 text-brand-700" aria-hidden />
              </a>
            ))}
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-ink-500">
            💡 نصيحة مهنية: افتح السند المناسب واستعن به عند التوليد — أو أرفق صفحات الكتاب المدرسي
            كوثيقة مرجعية في الخطوة الأولى ليولّد المحرك من مصدر رسمي مباشرة.
          </p>
        </div>
      ) : null}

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
