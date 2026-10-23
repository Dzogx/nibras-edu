"use client";

import * as React from "react";
import { Sparkles, Wand2 } from "lucide-react";
import { Input, Label, Select } from "@/components/ui/form-controls";
import { Button } from "@/components/ui/button";
import { useCurriculum, unitsFor } from "@/hooks/use-curriculum";
import { useWizardStore } from "@/stores/wizard";
import { useAuthStore } from "@/stores/auth";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/api-client";
import { ReferenceDocumentUpload } from "./reference-document-upload";
import { LiveSupports } from "./live-supports";
import type { QuickSuggestion } from "@/schemas/lesson";
import {
  SOCIAL_SEGMENTS,
  fieldLabelsFor,
  isSocialStudies,
  situationTypeLabels,
} from "@/data/subject-families";
import { situationKindFromIndex, situationKindShortLabels } from "@/data/strategy-labels";
import { REGIONS } from "@/data/regions";
import { FOCUSED_COUNTRY, FOCUSED_CYCLE, FOCUSED_SUBJECTS } from "@/data/curriculum";
import { getSituations, SITUATIONS } from "@/data/situations";
import { getCompetencyData } from "@/data/competencies";
import { officialThisWeek, schoolWeek, suggestedSituationIndex, matchOfficialSituation } from "@/lib/school-pace";

/** المرحلة 1: معلومات الدرس — مع التوليد السريع */
export function LessonMetaStep() {
  const { data } = useCurriculum();
  const { push } = useToast();
  const { mode, setMode, input, setMeta, applySuggestion, suggestionApplied, patchInput } = useWizardStore();
  /* منتقي مستقر: نختار user نفسه (مرجع ثابت) ثم نشتق المستويات في العرض —
     المنتقي الذي يعيد [] جديدة كل مرة يفجر حلقة لا نهائية (React #185) */
  const authUser = useAuthStore((s) => s.user);
  const userLevels = authUser?.levels ?? [];
  const [suggesting, setSuggesting] = React.useState(false);
  /* الأستاذ الجديد لا يجب أن يُسأل ولايةً عرفتها المنصة منه عند التسجيل */
  const prefilled = React.useRef(false);
  React.useEffect(() => {
    const w = authUser?.wilaya;
    /* لا نقفل القفل قبل أن يصل الملف: ننتظر الولاية أو اختيار الأستاذ نفسه */
    if (prefilled.current || !w || input.meta?.region) return;
    prefilled.current = true;
    setMeta({ region: w });
  }, [authUser?.wilaya, input.meta?.region, setMeta]);
  const [manualUnit, setManualUnit] = React.useState(false);

  const labels = fieldLabelsFor(input.meta?.subject);
  const social = isSocialStudies(input.meta?.subject);

  // الوضعيات الرسمية المتاحة لهذا المقطع
  const levelShort =
    input.meta?.level?.includes("الأولى") ? "1AM" :
    input.meta?.level?.includes("الثانية") ? "2AM" :
    input.meta?.level?.includes("الثالثة") ? "3AM" :
    input.meta?.level?.includes("الرابعة") ? "4AM" : "";
  const subjectShort =
    input.meta?.subject === "التاريخ" ? "sub-hist" :
    input.meta?.subject === "الجغرافيا" ? "sub-geo" :
    input.meta?.subject === "التربية المدنية" ? "sub-civ" : "";
  const situations = input.meta?.unit
    ? getSituations(levelShort, subjectShort, input.meta.unit)
    : [];
  const learningSits = situations.filter((s) => !s.integration);
  const [taughtTitles, setTaughtTitles] = React.useState<string[]>([]);
  React.useEffect(() => {
    const level = input.meta?.level ?? "";
    const subject = input.meta?.subject ?? "";
    if (!level || !subject) return;
    const localKey = `nibras-taught:${level}|${subject}`;
    const local = (() => {
      try {
        return JSON.parse(localStorage.getItem(localKey) ?? "[]") as string[];
      } catch {
        return [];
      }
    })();
    api<{ lessons: { title: string; level?: string; subject?: string; unit?: string }[] }>("/api/lessons")
      .then((res) => {
        const fromLessons = (res.lessons ?? [])
          .filter((l) => l.level === level && l.subject === subject)
          .map((l) => l.title);
        setTaughtTitles([...new Set([...local, ...fromLessons])]);
      })
      .catch(() => setTaughtTitles(local));
  }, [input.meta?.level, input.meta?.subject]);

  function markTaught(title: string, done: boolean) {
    const level = input.meta?.level ?? "";
    const subject = input.meta?.subject ?? "";
    const localKey = `nibras-taught:${level}|${subject}`;
    setTaughtTitles((prev) => {
      const next = done ? [...new Set([...prev, title])] : prev.filter((t) => t !== title);
      try {
        localStorage.setItem(localKey, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  }

  const week = schoolWeek();
  const official = officialThisWeek(levelShort, subjectShort);
  const taughtInUnit = learningSits.filter((s) => taughtTitles.includes(s.title)).length;
  const suggestIdx = suggestedSituationIndex({ total: learningSits.length, taughtCount: taughtInUnit, week });
  const matchOfficial = matchOfficialSituation(official?.title, situations);
  /* عند وجود خانة رسمية لا نرجع للوضعية الأولى بالتقدير الأسبوعي */
  const suggested = matchOfficial ?? (official ? undefined : learningSits[suggestIdx]);

  React.useEffect(() => {
    if (!official?.segment || input.meta?.unit) return;
    setMeta({ unit: official.segment });
  }, [official?.segment, input.meta?.unit, setMeta]);

  React.useEffect(() => {
    if (!suggested || !input.meta?.unit) return;
    const current = input.meta.sequence ?? "";
    if (current && !taughtTitles.includes(current)) return;
    if (current === suggested.title) return;
    const sit = situations.find((s) => s.title === suggested.title);
    if (!sit) return;
    setMeta({ sequence: sit.title, title: sit.title, situationType: sit.integration ? "integration" : "learning" });
  }, [suggested?.title, input.meta?.unit, taughtTitles.join("|")]);

  // تركيز المنتج: الاجتماعيات — التعليم المتوسط — الجزائر
  const curriculum = data?.curriculum;
  const systems = curriculum?.systems ?? [];

  React.useEffect(() => {
    setMeta({ country: FOCUSED_COUNTRY, cycle: FOCUSED_CYCLE });
  }, [setMeta]);

  const selectedSystem = systems.find((s) => s.country === input.meta?.country) ?? systems[0];
  const cycles = selectedSystem?.cycles ?? [];
  const selectedCycle = cycles.find((c) => c.name === input.meta?.cycle);
  const levels = selectedCycle?.levels ?? [];

  const dbUnits = unitsFor(curriculum, input.meta?.level ?? "", input.meta?.subject ?? "");
  // fallback: عند غياب بيانات قاعدة البيانات، استعمل المقاطع الرسمية المدمجة
  const SEGMENT_NAMES: Record<string, string[]> = {};
  for (const subjects of Object.values(SITUATIONS)) {
    for (const [subjId, segments] of Object.entries(subjects)) {
      if (!SEGMENT_NAMES[subjId]) SEGMENT_NAMES[subjId] = [];
      for (const segName of Object.keys(segments)) {
        if (!SEGMENT_NAMES[subjId].includes(segName)) SEGMENT_NAMES[subjId].push(segName);
      }
    }
  }
  const fallbackUnits = social && dbUnits.length === 0
    ? SEGMENT_NAMES[(input.meta?.subject ?? "").includes("تاريخ") ? "sub-hist"
        : (input.meta?.subject ?? "").includes("جغراف") ? "sub-geo"
        : (input.meta?.subject ?? "").includes("مدني") ? "sub-civ" : ""] ?? []
    : [];
  const units = [...dbUnits, ...fallbackUnits.map((name, i) => ({
    id: `fb-${i}`,
    title: name,
    isDemo: false,
  }))].filter((u, idx, arr) => arr.findIndex((x) => x.title === u.title) === idx);
  const hasUnits = units.length > 0;

  /* الربط العميق من التوزيع السنوي يحمل اسم المقطع كما في الخريطة
     (مثل «المجال الجغرافي») — إن لم يكن ضمن الخيارات المعروضة ظهر
     الحقل فارغًا للأستاذ رغم أن القيمة محفوظة وتوليد الوضعية يعمل.
     الحل: تُعرض القيمة المحفوظة خيارًا إضافيًا حتى لا يضيع الربط. */
  const unitValue = input.meta?.unit ?? "";
  const unitListed =
    !unitValue ||
    unitValue === "__manual__" ||
    units.some((u) => u.title === unitValue) ||
    (social && !hasUnits && (SOCIAL_SEGMENTS as readonly string[]).includes(unitValue));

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
            className={`rounded-lg px-4 py-2.5 text-sm font-bold transition-colors ${mode === "quick" ? "bg-brand-700 text-white shadow-soft" : "text-ink-700 hover:bg-sand-100"}`}
            aria-pressed={mode === "quick"}
          >
            <Wand2 className="me-1 inline size-3.5" aria-hidden />
            توليد سريع
          </button>
          <button
            type="button"
            onClick={() => setMode("detailed")}
            className={`rounded-lg px-4 py-2.5 text-sm font-bold transition-colors ${mode === "detailed" ? "bg-brand-700 text-white shadow-soft" : "text-ink-700 hover:bg-sand-100"}`}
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
        <div className="sm:col-span-2">
          <Label>السياق</Label>
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-sand-200 bg-sand-50 px-4 py-2.5 text-sm font-bold text-ink-700">
            <span>🇩🇿 {FOCUSED_COUNTRY}</span>
            <span aria-hidden className="text-ink-200">|</span>
            <span>{FOCUSED_CYCLE}</span>
            <span aria-hidden className="text-ink-200">|</span>
            <span className="text-brand-700">اجتماعيات</span>
          </div>
          <input type="hidden" id="country" value={FOCUSED_COUNTRY} />
          <input type="hidden" id="cycle" value={FOCUSED_CYCLE} />
        </div>

        <div>
          <Label htmlFor="level" required>المستوى</Label>
          <Select
            id="level"
            value={input.meta?.level}
            onChange={(e) => setMeta({ level: e.target.value, unit: "" })}
          >
            <option value="">اختر المستوى…</option>
            {(() => {
              /* المستويات المسندة أولًا — من دخول المؤسسة (لا يتوه الأستاذ) */
              const assigned = levels.filter((l) => {
                const short = l.name.includes("الأولى") ? "1AM" : l.name.includes("الثانية") ? "2AM" : l.name.includes("الثالثة") ? "3AM" : l.name.includes("الرابعة") ? "4AM" : "";
                return userLevels.includes(short);
              });
              const others = levels.filter((l) => !assigned.includes(l));
              return (
                <>
                  {assigned.length > 0 && <optgroup label="— مستوياتك المسندة —">{assigned.map((l) => (
                    <option key={l.id} value={l.name}>{l.name}</option>
                  ))}</optgroup>}
                  {others.length > 0 && <optgroup label={assigned.length > 0 ? "— مستويات أخرى —" : ""}>{others.map((l) => (
                    <option key={l.id} value={l.name}>{l.name}</option>
                  ))}</optgroup>}
                </>
              );
            })()}
            {levels.length === 0 && input.meta?.level ? (
              <option value={input.meta.level}>{input.meta.level}</option>
            ) : null}
          </Select>
        </div>

        <div className="sm:col-span-2">
          <Label required>المادة</Label>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="اختيار المادة">
            {FOCUSED_SUBJECTS.map((name) => {
              const active = input.meta?.subject === name;
              return (
                <button
                  key={name}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setMeta({ subject: name, unit: "" })}
                  className={`rounded-xl border px-5 py-2.5 text-sm font-bold transition-colors ${
                    active
                      ? "border-brand-700 bg-brand-700 text-white shadow-soft"
                      : "border-sand-300 bg-white text-ink-700 hover:bg-sand-100"
                  }`}
                >
                  {name}
                </button>
              );
            })}
          </div>
        </div>

        <div className="sm:col-span-2">
          <Label htmlFor="unit" required>{labels.unit}</Label>
          {(social || (hasUnits && !manualUnit)) ? (
            <div className="flex gap-2">
              <Select
                id="unit"
                className="flex-1"
                value={unitValue}
                onChange={(e) => setMeta({ unit: e.target.value })}
              >
                <option value="">{labels.unitPlaceholder}</option>
                {!unitListed ? <option value={unitValue}>{unitValue}</option> : null}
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
              placeholder="اسم المقطع التعلمي"
              value={input.meta?.unit === "__manual__" ? "" : input.meta?.unit}
              onChange={(e) => setMeta({ unit: e.target.value })}
            />
          )}
          {hasUnits ? (
            <button
              type="button"
              onClick={() => setManualUnit((v) => !v)}
              className="mt-1 text-xs font-bold text-brand-700 hover:underline"
            >
              {manualUnit ? "العودة لقائمة المقاطع" : "إدخال اسم المقطع يدويًا"}
            </button>
          ) : null}
        </div>

        <div>
          <Label htmlFor="sequence">{labels.sequence}</Label>
          {situations.length > 0 ? (
            <>
              <Select
                id="sequence"
                value={input.meta?.sequence ?? ""}
                onChange={(e) => {
                  const sitTitle = e.target.value;
                  const situation = situations.find((s) => s.title === sitTitle);
                  // نوع الوضعية من ترتيبها في المقطع: 1=معرفية، 2=منهجية، 3=قيمية
                  const order = situation
                    ? situations.slice(0, situations.indexOf(situation)).filter((s) => !s.integration).length
                    : 0;
                  // املأ الكفاءة تلقائيًا من المخطط الرسمي
                  const comp = getCompetencyData(levelShort, input.meta?.subject ?? "", input.meta?.unit ?? "");
                  setMeta({
                    sequence: sitTitle,
                    title: sitTitle === "__manual__" ? "" : sitTitle,
                    situationType: situation?.integration ? "integration" : "learning",
                    situationKind: situation
                      ? situationKindFromIndex(order, situation.integration === true)
                      : undefined,
                    domain: comp.final || comp.comprehensive || "",
                  });
                  // ═══ مرّر الكفاءة الرسمية إلى خطوة الكفاءة (لا قالبية) ═══
                  if (comp.final) {
                    patchInput({
                      competency: {
                        target: comp.final,
                        finals: [comp.comprehensive].filter(Boolean),
                        components: [
                          "الملاءمة: توظيف المورد المعرفي الملائم للوضعية",
                          "الاستعمال السليم لأدوات المادة: منهجية التعامل مع السندات",
                          "الانسجام: تنظيم الإنتاج وترتيبه منطقيًا",
                          "الإتقان: لغة سليمة وعرض واضح",
                        ],
                        knowledgeResources: [
                          "المفاهيم والمصطلحات المرتبطة بالمقطع",
                          "مكتسبات المتعلم القبلية",
                          "معطيات الكتاب المدرسي والسندات",
                        ],
                        methodologicalResources: [
                          "منهجية تحليل الوثائق والسندات",
                          "تنظيم العمل الجماعي وتوزيع الأدوار",
                          "تقنيات العرض والتقويم الذاتي",
                        ],
                      },
                    });
                  }
                }}
              >
                <option value="">اختر الوضعية…</option>
                {situations.map((sit) => {
                  const done = taughtTitles.includes(sit.title);
                  const rec = suggested?.title === sit.title;
                  return (
                    <option key={sit.title} value={sit.title}>
                      {rec ? "→ " : ""}{done ? "✓ دُرست — " : ""}{sit.integration ? "★ " : ""}{sit.title}
                    </option>
                  );
                })}
                <option value="__manual__">✍️ إدخال يدوي…</option>
              </Select>
              <p className="mt-1 text-xs text-ink-500">
                الأسبوع {week} — تدرج ورقلة 2026/2027: {official ? `«${official.title}» (${official.segment || "—"})` : `المقترح «${suggested?.title ?? "—"}»`}. ★ = إدماج كلي.
              </p>
              {input.meta?.sequence && input.meta.sequence !== "__manual__" ? (
                <button
                  type="button"
                  className="mt-1 text-xs font-bold text-brand-800 hover:underline"
                  onClick={() => markTaught(input.meta!.sequence!, !taughtTitles.includes(input.meta!.sequence!))}
                >
                  {taughtTitles.includes(input.meta.sequence)
                    ? "إلغاء «أُنجزت في القسم»"
                    : "أُنجزت في القسم — لا تظهر أولًا في التحضير القادم"}
                </button>
              ) : null}
              {input.meta?.situationKind ? (
                <p className="mt-1 inline-flex items-center gap-1 rounded-lg bg-brand-50 border border-brand-200 px-2.5 py-1 text-xs font-bold text-brand-800">
                  <Sparkles className="size-3" aria-hidden />
                  نوع الوضعية المكتشف: {situationKindShortLabels[input.meta.situationKind]}
                </p>
              ) : null}
            </>
          ) : (
            <Input
              id="sequence"
              placeholder="اختر المقطع أولًا لتظهر الوضعيات…"
              value={input.meta?.sequence ?? ""}
              onChange={(e) => setMeta({ sequence: e.target.value, title: e.target.value })}
            />
          )}
        </div>



        <input type="hidden" id="title" value={input.meta?.title ?? ""} />

        {/* الكفاءة الختامية — تُملأ تلقائيًا من المخطط الرسمي */}
        {input.meta?.domain ? (
          <div className="sm:col-span-2">
            <Label>الكفاءة الختامية (من المخطط الرسمي)</Label>
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-900">
              {input.meta.domain}
            </div>
          </div>
        ) : null}

        {/* العنوان — يُملأ تلقائيًا من الوضعية */}
        {input.meta?.title ? (
          <div className="sm:col-span-2">
            <Label>عنوان الوضعية (تلقائي)</Label>
            <div className="rounded-xl border border-brand-200 bg-brand-50 px-4 py-2.5 text-base font-bold text-brand-900">
              {input.meta.title}
            </div>
          </div>
        ) : (
          <div className="sm:col-span-2">
            <Label required>عنوان الوضعية</Label>
            <Input
              placeholder="اكتب عنوان الوضعية إن لم تكن في القائمة"
              value={input.meta?.title ?? ""}
              onChange={(e) => setMeta({ title: e.target.value })}
              className="text-base font-bold"
            />
          </div>
        )}

        {social ? (
          <div className="sm:col-span-2">
            <Label>نوع الوضعية</Label>
            <div className="flex flex-wrap gap-2">
              {(["learning", "integration"] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  aria-pressed={(input.meta?.situationType ?? "learning") === st}
                  onClick={() =>
                    setMeta({
                      situationType: st,
                      situationKind:
                        st === "integration"
                          ? "integration"
                          : input.meta?.situationKind === "integration"
                            ? "cognitive"
                            : input.meta?.situationKind,
                    })
                  }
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
            <p className="mt-1 text-xs text-ink-500">
              بنية الاجتماعيات: 3 مقاطع لكل مادة، كل مقطع 3 وضعيات تعليمية على الأقل + وضعية إدماج كلي
            </p>
          </div>
        ) : null}

        <div>
          <Label htmlFor="region">ولاية المؤسسة (لوضعيات من واقع تلاميذك)</Label>
          <Select
            id="region"
            value={input.meta?.region ?? ""}
            onChange={(e) => setMeta({ region: e.target.value || undefined })}
          >
            <option value="">— اختر الولاية (اختياري) —</option>
            {REGIONS.map((r) => (
              <option key={r.code} value={r.name}>{r.code} — {r.name}</option>
            ))}
          </Select>
          <p className="mt-1 text-xs leading-relaxed text-ink-500">
            عند اختيارها، تنطلق الوضعيات المشكلة من معالم ولايتك واقتصادها وتاريخها — لا من قوالب عامة
          </p>
        </div>

        <div className="sm:col-span-2">
          <Label htmlFor="regionNotes">خصوصيات محيط مؤسستك (اختياري — يتصدر التوليد)</Label>
          <textarea
            id="regionNotes"
            rows={2}
            className="w-full rounded-xl border border-sand-300 bg-white px-3 py-2 text-sm"
            placeholder="مثال: مدينة ساحلية، أحياء شعبية قرب الميناء، تلاميذ من عائلات صيادين وفلاحين، مؤسسة ريفية…"
            value={input.meta?.regionNotes ?? ""}
            onChange={(e) => setMeta({ regionNotes: e.target.value || undefined })}
          />
          <p className="mt-1 text-xs leading-relaxed text-ink-500">
            أنت أدرى بمحيط تلاميذك: كل ما تكتبه هنا يتصدر اهتمام المحرك عند صياغة الوضعيات — أمثلة من حياتهم اليومية الحقيقية
          </p>
          <div className="mt-2">
            <LiveSupports />
          </div>
        </div>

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
        <div className="rounded-2xl border border-dashed border-brand-300 bg-brand-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-brand-900">
                <Sparkles className="me-1 inline size-4" aria-hidden />
                {suggestionApplied ? "تم تطبيق الاقتراح — عدّل التفاصيل كما تشاء" : "نقترح الباقي لك"}
              </p>
              <p className="mt-0.5 text-xs text-brand-800/80">
                يُقترح: المقطع، المجال، المدة، الأهداف، الكفاءة، والاستراتيجية الأنسب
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
