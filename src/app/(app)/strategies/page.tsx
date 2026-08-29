"use client";

import * as React from "react";
import { BookOpen, ChevronDown, GraduationCap, Layers, Sparkles, Users } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Label, Select } from "@/components/ui/form-controls";
import {
  strategyProfileList,
  subjectKeyLabels,
  situationKindLabels,
  type SituationKind,
  type SubjectKey,
} from "@/data/strategies";
import { recommendStrategies } from "@/lib/strategies/recommend";
import { SITUATIONS, getSituations, getAvailableSegments } from "@/data/situations";

/* ============================================================
 * مرجع استراتيجيات التعلم النشط في الاجتماعيات
 * + محرك اقتراح الاستراتيجية المناسبة لكل وضعية رسمية
 * ============================================================ */

const LEVELS: { id: string; name: string }[] = [
  { id: "1AM", name: "السنة الأولى متوسط" },
  { id: "2AM", name: "السنة الثانية متوسط" },
  { id: "3AM", name: "السنة الثالثة متوسط" },
  { id: "4AM", name: "السنة الرابعة متوسط" },
];

const SUBJECTS: { id: string; name: string }[] = [
  { id: "sub-hist", name: "التاريخ" },
  { id: "sub-geo", name: "الجغرافيا" },
  { id: "sub-civ", name: "التربية المدنية" },
];

function StrategyDetail({ profile }: { profile: (typeof strategyProfileList)[number] }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <div className="rounded-lg border border-brand-200 bg-brand-50/70 p-3">
        <p className="text-xs font-bold text-brand-900">🎓 دور الأستاذ</p>
        <ul className="mt-1 space-y-1 text-xs leading-relaxed text-ink-700">
          {profile.teacherRole.map((role, i) => (
            <li key={i}>• {role}</li>
          ))}
        </ul>
      </div>
      <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3">
        <p className="text-xs font-bold text-emerald-900">🎒 دور المتعلم</p>
        <ul className="mt-1 space-y-1 text-xs leading-relaxed text-ink-700">
          {profile.learnerRole.map((role, i) => (
            <li key={i}>• {role}</li>
          ))}
        </ul>
      </div>
      <div className="sm:col-span-2 rounded-lg border border-sand-200 bg-white p-3">
        <p className="text-xs font-bold text-ink-800">خطوات التنفيذ</p>
        <ol className="mt-1 space-y-0.5 text-xs leading-relaxed text-ink-700">
          {profile.steps.map((step, i) => (
            <li key={i}>
              {i + 1}. <span className="font-bold">{step.title}</span> — {step.description}
            </li>
          ))}
        </ol>
        <p className="mt-2 text-[11px] text-ink-600">
          <span className="font-bold">التقنيات:</span> {profile.techniques.join("، ")}
        </p>
      </div>
    </div>
  );
}

function StrategyCard({
  profile,
  rank,
  score,
  rationale,
  subjectKey,
  defaultOpen,
}: {
  profile: (typeof strategyProfileList)[number];
  rank?: number;
  score?: number;
  rationale?: string;
  subjectKey: SubjectKey;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = React.useState(defaultOpen ?? false);
  return (
    <Card className={rank === 1 ? "border-brand-400 shadow-soft" : undefined}>
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="text-3xl leading-none" aria-hidden>
              {profile.icon}
            </span>
            <div>
              <p className="text-sm font-black text-ink-900">
                {profile.label}
                {rank ? (
                  <span
                    className={`ms-2 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      rank === 1 ? "bg-amber-100 text-amber-800" : "bg-sand-100 text-ink-600"
                    }`}
                  >
                    {rank === 1 ? "الأنسب ★" : `ترشيح ${rank}`}
                  </span>
                ) : null}
              </p>
              <p className="mt-0.5 text-xs font-semibold text-ink-600">{profile.tagline}</p>
              <p className="mt-1 text-[11px] text-ink-500">
                {profile.family} • {profile.grouping}
              </p>
            </div>
          </div>
          {score !== undefined ? (
            <span
              className={`shrink-0 rounded-lg px-2 py-1 text-[11px] font-bold ${
                score >= 75 ? "bg-emerald-100 text-emerald-800" : "bg-lime-100 text-lime-800"
              }`}
            >
              ملاءمة {score}٪
            </span>
          ) : (
            <span className="shrink-0 rounded-lg bg-sand-100 px-2 py-1 text-[11px] font-bold text-ink-600">
              {profile.durationHint}
            </span>
          )}
        </div>

        {rationale ? (
          <p className="mt-2 rounded-lg bg-brand-50 border border-brand-100 p-2 text-xs leading-relaxed text-ink-700">
            <Sparkles className="me-1 inline size-3.5 text-brand-700" aria-hidden />
            {rationale}
          </p>
        ) : (
          <p className="mt-2 text-xs leading-relaxed text-ink-600">{profile.description}</p>
        )}

        {/* ملاءمة المادة ونوع الوضعية */}
        <div className="mt-2 flex flex-wrap gap-1.5">
          {Object.entries(subjectKeyLabels).map(([key, label]) => (
            <span
              key={key}
              title={`ملاءمة ${label}`}
              className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${
                profile.subjectFit[key as SubjectKey] >= 3
                  ? "border-brand-300 bg-brand-100 text-brand-900"
                  : profile.subjectFit[key as SubjectKey] === 2
                    ? "border-sand-300 bg-sand-50 text-ink-600"
                    : "border-sand-200 bg-white text-ink-400"
              }`}
            >
              {label} {"★".repeat(profile.subjectFit[key as SubjectKey])}
            </span>
          ))}
        </div>

        <div className="mt-1 flex flex-wrap gap-1.5">
          {Object.entries(situationKindLabels).map(([key, label]) => (
            <span
              key={key}
              className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${
                profile.kindFit[key as SituationKind] >= 3
                  ? "border-emerald-300 bg-emerald-100 text-emerald-900"
                  : profile.kindFit[key as SituationKind] === 2
                    ? "border-sand-300 bg-sand-50 text-ink-600"
                    : "border-sand-200 bg-white text-ink-400"
              }`}
            >
              {label} {"●".repeat(profile.kindFit[key as SituationKind])}
            </span>
          ))}
        </div>

        {/* مثال تطبيقي من المخطط الرسمي */}
        <div className="mt-3 rounded-lg border border-dashed border-brand-300 bg-brand-50/50 p-2.5">
          <p className="text-[11px] font-bold text-brand-900">
            <BookOpen className="me-1 inline size-3" aria-hidden />
            مثال تطبيقي في {subjectKeyLabels[subjectKey]} (من المخطط السنوي):
          </p>
          <p className="mt-1 text-xs leading-relaxed text-ink-700">
            {profile.subjectExamples[subjectKey]}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-brand-700 hover:underline"
          aria-expanded={open}
        >
          <ChevronDown className={`size-3.5 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
          {open ? "إخفاء الأدوار والخطوات" : "دور الأستاذ ودور المتعلم والخطوات"}
        </button>

        {open ? (
          <div className="mt-2">
            <StrategyDetail profile={profile} />
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              <div className="rounded-lg border border-emerald-200 bg-white p-2.5">
                <p className="text-xs font-bold text-emerald-900">المزايا</p>
                <ul className="mt-1 space-y-0.5 text-[11px] leading-relaxed text-ink-700">
                  {profile.strengths.map((s, i) => (
                    <li key={i}>✓ {s}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-lg border border-amber-200 bg-white p-2.5">
                <p className="text-xs font-bold text-amber-900">احتياطات</p>
                <ul className="mt-1 space-y-0.5 text-[11px] leading-relaxed text-ink-700">
                  {profile.cautions.map((s, i) => (
                    <li key={i}>⚠ {s}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

export default function StrategiesPage() {
  /* مرشحات العرض */
  const [subjectKey, setSubjectKey] = React.useState<SubjectKey>("history");
  const [kind, setKind] = React.useState<SituationKind>("cognitive");

  /* أداة الاقتراح لوضعية رسمية */
  const [level, setLevel] = React.useState("1AM");
  const [subjectId, setSubjectId] = React.useState("sub-hist");
  const segments = React.useMemo(
    () => getAvailableSegments(level, subjectId),
    [level, subjectId],
  );
  const [segment, setSegment] = React.useState("");
  const situations = React.useMemo(
    () => (level && subjectId && segment ? getSituations(level, subjectId, segment) : []),
    [level, subjectId, segment],
  );
  const [situationTitle, setSituationTitle] = React.useState("");

  React.useEffect(() => {
    setSegment(segments[0] ?? "");
  }, [segments]);

  React.useEffect(() => {
    setSituationTitle(situations[0]?.title ?? "");
  }, [situations]);

  const situation = situations.find((s) => s.title === situationTitle);
  const situationOrder = situation
    ? situations.slice(0, situations.indexOf(situation)).filter((s) => !s.integration).length
    : 0;
  const situationKind: SituationKind = situation
    ? situation.integration
      ? "integration"
      : situationOrder === 1
        ? "methodological"
        : situationOrder === 2
          ? "affective"
          : "cognitive"
    : kind;

  const widgetRecommendations = React.useMemo(() => {
    if (!situationTitle) return [];
    const subjectName = SUBJECTS.find((s) => s.id === subjectId)?.name ?? "التاريخ";
    const levelName = LEVELS.find((l) => l.id === level)?.name;
    return recommendStrategies({
      subject: subjectName,
      kind: situationKind,
      title: situationTitle,
      level: levelName,
      count: 3,
    });
  }, [situationTitle, subjectId, level, situationKind]);

  const browseRecommendations = React.useMemo(() => {
    const subjectName = Object.entries(subjectKeyLabels).find(([, v]) => v === subjectKey)?.[1] ?? "التاريخ";
    return recommendStrategies({ subject: subjectName, kind, count: 3 });
  }, [subjectKey, kind]);

  const browseIds = new Set(browseRecommendations.map((r) => r.strategy));
  const others = strategyProfileList.filter((p) => !browseIds.has(p.id));

  const totalSituations = React.useMemo(() => {
    let count = 0;
    for (const subjects of Object.values(SITUATIONS)) {
      for (const segs of Object.values(subjects)) {
        for (const sits of Object.values(segs)) count += sits.length;
      }
    }
    return count;
  }, []);

  return (
    <div className="space-y-6">
      {/* الترويسة */}
      <div className="rounded-2xl border border-brand-200 bg-gradient-to-l from-brand-50 to-sand-50 p-5">
        <h1 className="flex items-center gap-2 text-xl font-black text-ink-900">
          <Sparkles className="size-6 text-brand-700" aria-hidden />
          استراتيجيات التعلم النشط في الاجتماعيات
        </h1>
        <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-ink-600">
          مرجع كامل لـ {strategyProfileList.length} استراتيجية مجرّبة في التاريخ والجغرافيا والتربية المدنية:
          دور الأستاذ ودور المتعلم في كل واحدة، خطوات التنفيذ، التقنيات، المزايا والاحتياطات، وأمثلة من المخطط
          السنوي الرسمي. المحرك يقترح الاستراتيجية الأنسب لكل وضعية من وضعيات البرنامج ({totalSituations} وضعية).
        </p>
      </div>

      {/* أداة: اقترح لوضعيتي */}
      <Card className="border-brand-300">
        <CardContent className="p-5">
          <h2 className="flex items-center gap-2 text-base font-black text-ink-900">
            <GraduationCap className="size-5 text-brand-700" aria-hidden />
            ما الاستراتيجية المناسبة لوضعيتي؟
          </h2>
          <p className="mt-1 text-xs text-ink-500">
            اختر المستوى والمادة والمقطع والوضعية — يرشّح المحرك أفضل 3 استراتيجيات مع الأدوار
          </p>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <Label htmlFor="strat-level">المستوى</Label>
              <Select id="strat-level" value={level} onChange={(e) => setLevel(e.target.value)}>
                {LEVELS.map((l) => (
                  <option key={l.id} value={l.id}>{l.name}</option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="strat-subject">المادة</Label>
              <Select id="strat-subject" value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
                {SUBJECTS.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="strat-segment">المقطع</Label>
              <Select id="strat-segment" value={segment} onChange={(e) => setSegment(e.target.value)}>
                {segments.length === 0 ? <option value="">—</option> : null}
                {segments.map((seg) => (
                  <option key={seg} value={seg}>{seg}</option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="strat-situation">الوضعية</Label>
              <Select id="strat-situation" value={situationTitle} onChange={(e) => setSituationTitle(e.target.value)}>
                {situations.length === 0 ? <option value="">اختر المقطع…</option> : null}
                {situations.map((s) => (
                  <option key={s.title} value={s.title}>
                    {s.integration ? "★ " : ""}{s.title}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          {situationTitle ? (
            <div className="mt-4 space-y-2">
              <p className="inline-flex items-center gap-1 rounded-lg border border-brand-200 bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand-800">
                <Layers className="size-3.5" aria-hidden />
                {situationTitle} — {situationKindLabels[situationKind]}
              </p>
              <div className="grid gap-2 lg:grid-cols-3">
                {widgetRecommendations.map((rec) => (
                  <div
                    key={rec.strategy}
                    className={`rounded-xl border p-3 ${
                      rec.rank === 1 ? "border-brand-400 bg-brand-50/60" : "border-sand-300 bg-white"
                    }`}
                  >
                    <p className="text-sm font-black text-ink-900">
                      {rec.profile.icon} {rec.profile.label}
                      {rec.rank === 1 ? (
                        <span className="ms-2 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                          الأنسب لهذه الوضعية
                        </span>
                      ) : null}
                    </p>
                    <p className="mt-1 text-[11px] font-semibold text-ink-600">{rec.profile.tagline}</p>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-ink-600">{rec.rationale}</p>
                    <div className="mt-2 grid gap-1.5">
                      <div className="rounded-lg bg-brand-50/70 border border-brand-100 p-2">
                        <p className="text-[10px] font-bold text-brand-900">🎓 دور الأستاذ</p>
                        <ul className="mt-0.5 space-y-0.5 text-[10px] leading-relaxed text-ink-700">
                          {rec.profile.teacherRole.slice(0, 3).map((role, i) => (
                            <li key={i}>• {role}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="rounded-lg bg-emerald-50/70 border border-emerald-100 p-2">
                        <p className="text-[10px] font-bold text-emerald-900">🎒 دور المتعلم</p>
                        <ul className="mt-0.5 space-y-0.5 text-[10px] leading-relaxed text-ink-700">
                          {rec.profile.learnerRole.slice(0, 3).map((role, i) => (
                            <li key={i}>• {role}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* المرجع القابل للتصفح */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-base font-black text-ink-900">
            <Users className="size-5 text-brand-700" aria-hidden />
            تصفّح الاستراتيجيات حسب مادتك ونوع وضعيتك
          </h2>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <Label>المادة</Label>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(subjectKeyLabels) as SubjectKey[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSubjectKey(key)}
                  aria-pressed={subjectKey === key}
                  className={`rounded-xl border px-4 py-2 text-sm font-bold transition-colors ${
                    subjectKey === key
                      ? "border-brand-700 bg-brand-700 text-white"
                      : "border-sand-300 bg-white text-ink-700 hover:bg-sand-100"
                  }`}
                >
                  {subjectKeyLabels[key]}
                </button>
              ))}
            </div>
          </div>
          <div>
            <Label>نوع الوضعية</Label>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(situationKindLabels) as SituationKind[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setKind(key)}
                  aria-pressed={kind === key}
                  className={`rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                    kind === key
                      ? "border-brand-700 bg-brand-700 text-white"
                      : "border-sand-300 bg-white text-ink-700 hover:bg-sand-100"
                  }`}
                >
                  {situationKindLabels[key]}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-4 space-y-3">
          <p className="text-xs font-bold text-ink-600">
            المرشّحة لـ«{subjectKeyLabels[subjectKey]} — {situationKindLabels[kind]}»:
          </p>
          {browseRecommendations.map((rec, i) => (
            <StrategyCard
              key={rec.strategy}
              profile={rec.profile}
              rank={i + 1}
              score={rec.score}
              rationale={rec.rationale}
              subjectKey={subjectKey}
              defaultOpen={i === 0}
            />
          ))}

          <details className="rounded-xl border border-sand-200 bg-white p-3">
            <summary className="cursor-pointer text-xs font-bold text-ink-700">
              بقية الاستراتيجيات ({others.length}) — أقل ملاءمة لهذا الاختيار لكنها مفيدة في سياقات أخرى
            </summary>
            <div className="mt-3 space-y-3">
              {others.map((profile) => (
                <StrategyCard key={profile.id} profile={profile} subjectKey={subjectKey} />
              ))}
            </div>
          </details>
        </div>
      </div>

      <Card>
        <CardContent className="p-4 text-xs leading-relaxed text-ink-600">
          <p className="font-bold text-ink-800">كيف يعمل المحرك؟</p>
          <p className="mt-1">
            يقيّم المحرك كل استراتيجية وفق ملاءمة المادة (وثائق التاريخ، خرائط الجغرافيا، حالات المدنية)،
            وملاءمة نوع الوضعية (معرفية/منهجية/قيمية/إدماج كلي)، والكلمات الدالة في عنوان الوضعية، وعمر متعلمي
            المستوى — ثم يعرضها مرتبة بدرجة ملاءمة مئوية. عند توليد أي حزمة تُدمج الاستراتيجية المختارة كاملةً
            (الأدوار والخطوات) في مذكرة الدرس وبطاقة التعلم النشط.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
