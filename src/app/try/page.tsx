"use client";

import * as React from "react";
import Link from "next/link";
import { SITUATIONS } from "@/data/situations";

/* ============================================================
 * «المشغل الحي» — تجربة الزائر الأول: يختار مستواه ومادته
 * ووضعيته الرسمية واستراتيجيته… فتُبنى العدة الكاملة أمام عينيه
 * من مذكرات الميدان (المحرك المحلي المؤرَّض) — بلا حساب،
 * وقابلة للطباعة فورًا. هذه واجهة العرض للمنصة كلها.
 * ============================================================ */

/* ─── أنواع محلية (لا نستورد خدمة العدة حتى لا تُشحن قاعدة المذكرات للمتصفح) ─── */
type Item =
  | { kind: "bank"; words: string[] }
  | { kind: "fill"; n: number; before: string; after: string; answer: string }
  | { kind: "tf"; n: number; text: string; answer: boolean; why: string }
  | { kind: "mcq"; n: number; text: string; options: string[]; answer: number }
  | { kind: "match"; n: number; left: string[]; right: string[]; answer: string[] }
  | { kind: "question"; n: number; text: string; lines: number }
  | { kind: "task"; n: number; text: string; lines: number }
  | { kind: "clue"; n: number; clue: string; letters: number; answer: string };

interface DemoKit {
  strategyName: string;
  family: string;
  lesson: { title: string; subject: string; level: string };
  sourceLabel: string;
  board: {
    title: string;
    mission: string;
    steps: { text: string; minutes: number }[];
    criteria: string;
    targets: string[];
  };
  studentCards: { header: string; tag: string; body: string[]; mission: string; check: string; shape: string }[];
  worksheet: {
    title: string;
    type: string;
    intro: string;
    sections: { header: string; hint?: string; items: Item[] }[];
    answerKey: { label: string; answer: string }[];
  };
}

/* ─── هوية الألوان حسب العائلة (نفس لغة الطباعة داخل المنصة) ─── */
const THEME: Record<string, { bg: string; border: string; chip: string; accent: string; light: string }> = {
  لعبية: { bg: "#fff4f1", border: "#e8613c", chip: "#e8613c", accent: "#ffd166", light: "#ffe8de" },
  تعاونية: { bg: "#f0faf4", border: "#2d6a4f", chip: "#2d6a4f", accent: "#95d5b2", light: "#e0f5e8" },
  حوارية: { bg: "#f0f6ff", border: "#3a6ea5", chip: "#3a6ea5", accent: "#a9d2ff", light: "#e3f0ff" },
  استقصائية: { bg: "#fff9ec", border: "#c9a227", chip: "#8a6915", accent: "#ffe08a", light: "#fff3cc" },
  تعبيرية: { bg: "#faf3ff", border: "#7c3aed", chip: "#7c3aed", accent: "#d8b4fe", light: "#f3e8ff" },
  تدعيمية: { bg: "#faf8f1", border: "#b08d2e", chip: "#8a6915", accent: "#e9d28a", light: "#fdf6e0" },
};

const LEVELS = [
  { id: "1AM", name: "السنة الأولى متوسط", hint: "ما قبل التاريخ · الهوية" },
  { id: "2AM", name: "السنة الثانية متوسط", hint: "الحضارات · الوطن العربي" },
  { id: "3AM", name: "السنة الثالثة متوسط", hint: "العالم الحديث · التنمية" },
  { id: "4AM", name: "السنة الرابعة متوسط", hint: "الثورة · BEM" },
] as const;

const SUBJECTS = [
  { id: "history", key: "sub-hist", emoji: "📜", name: "التاريخ" },
  { id: "geography", key: "sub-geo", emoji: "🗺️", name: "الجغرافيا" },
  { id: "civics", key: "sub-civ", emoji: "⚖️", name: "التربية المدنية" },
] as const;

const STRATEGY_PICKS = [
  { id: "jigsaw", name: "جيكسو — مجموعات الخبراء", icon: "🧩", family: "تعاونية", blurb: "كل خبير يفكّ سنده ثم يعلّم زملاءه", kinds: ["cognitive", "methodological"] },
  { id: "role_play", name: "لعب الأدوار", icon: "🎭", family: "تعبيرية", blurb: "تلاميذك يجسّدون الوضعية بحجج من السند", kinds: ["affective"] },
  { id: "millionaire", name: "المليونير التعليمي", icon: "💰", family: "لعبية", blurb: "أسئلة متدرجة من مذكرتك بالخيارات الذكية", kinds: ["cognitive"] },
  { id: "treasure_hunt", name: "صيد الكنز", icon: "🗺️", family: "لعبية", blurb: "أدلة مخفية تُركَّب لتكشف جواب الوضعية", kinds: ["methodological"] },
  { id: "stations", name: "المحطات التعليمية", icon: "⭕", family: "تعاونية", blurb: "القسم يتنقل بين محطات بأوقات مضبوطة", kinds: ["methodological", "cognitive"] },
  { id: "exit_ticket", name: "بطاقة الخروج", icon: "🎟️", family: "تدعيمية", blurb: "دقيقتان قبل الجرس تكشف من فهم فعلًا", kinds: ["affective", "cognitive"] },
] as const;

const KIND_LABELS = ["وضعية معرفية", "وضعية منهجية", "وضعية قيمية"];

const BUILD_STEPS_KIT = [
  "مطابقة الوضعية بالبرنامج الرسمي 2022…",
  "استرجاع مذكرة الميدان المطابقة…",
  "استخراج المفاهيم والتعليمات والتواريخ الموثقة…",
  "بناء بطاقات المتعلمين بمهماتها…",
  "صياغة التمارين المتدرجة وسلم التصحيح…",
];

const BUILD_STEPS_MEMO = [
  "مطابقة الوضعية بالبرنامج الرسمي 2022…",
  "استرجاع كفاءة المذكرة ومعطيات الميدان…",
  "صياغة الوضعية الانطلاقية والتعليمات…",
  "بناء المراحل الرسمية بتوقيتاتها…",
  "تشكيل وضعية الإدماج من مكتسبات الدرس…",
];

const BUILD_STEPS_BEM = [
  "مطابقة الوضعية بمقرر الشهادة…",
  "استرجاع وضعية BEM رسمية فعلية…",
  "تنسيق الورقة: السياق والسندات والتعليمة…",
  "إعداد شبكة التصحيح بالمعايير الأربعة…",
];

interface DemoMemoBlock {
  label: string;
  instruction: string;
  source: string;
  content: string;
}

interface DemoMemoBody {
  globalCompetency: string;
  finalCompetency: string;
  cluster: string;
  conceptsLine: string;
  launch: string;
  blocks: DemoMemoBlock[];
}

interface DemoMemo {
  meta: { title: string; subject: string; level: string; unit: string; durationMin: number };
  competency: { target: string };
  objectives: { cognitive: string[]; skill: string[]; affective: string[] };
  dailyMemo: { entrySituation: string; instructions: { text: string; sources: string }[]; integrationSituation: string };
  phases: { title: string; durationMin: number }[];
  keyTerms: { term: string; definition: string }[];
}

interface DemoBem {
  year: number;
  subject: string;
  context: string;
  sources: string;
  instruction: string;
}

type Phase = "level" | "subject" | "situation" | "product" | "strategy" | "generating" | "done";
type Product = "memo" | "kit" | "bem";

export default function TryPage() {
  const [phase, setPhase] = React.useState<Phase>("level");
  const [level, setLevel] = React.useState<string>("");
  const [subject, setSubject] = React.useState<string>("");
  const [segment, setSegment] = React.useState<string>("");
  const [situation, setSituation] = React.useState<string>("");
  const [situationKind, setSituationKind] = React.useState(0);
  const [product, setProduct] = React.useState<Product>("kit");
  const [kit, setKit] = React.useState<DemoKit | null>(null);
  const [memo, setMemo] = React.useState<{
    memo: DemoMemo;
    memoBody: DemoMemoBody | null;
    launchFallback: string;
    competencyFallback: string;
    sourceLabel: string;
    concepts: string[];
    dates: { year: string; event: string }[];
  } | null>(null);
  const [bem, setBem] = React.useState<{ bem: DemoBem; coverage: { from: number; to: number; count: number }; totalReal: number } | null>(null);
  const [buildStep, setBuildStep] = React.useState(0);
  const [tab, setTab] = React.useState<"board" | "cards" | "worksheet" | "key">("board");
  const [error, setError] = React.useState("");

  const subjectDef = SUBJECTS.find((s) => s.id === subject);
  const segments = React.useMemo(() => {
    if (!level || !subject) return {};
    return (SITUATIONS as Record<string, Record<string, Record<string, { title: string; integration?: boolean }[]>>>)[level]?.[
      SUBJECTS.find((s) => s.id === subject)!.key
    ] ?? {};
  }, [level, subject]);

  async function runWithTheatre(stepsCount: number, url: string, payload: Record<string, string>, onDone: (data: Record<string, unknown>) => void, backPhase: Phase) {
    setPhase("generating");
    setBuildStep(0);
    setError("");
    const theatre = setInterval(() => setBuildStep((s) => Math.min(s + 1, stepsCount)), 420);
    const startedAt = Date.now();
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error ?? "تعذّر التوليد");
      /* ننتظر اكتمال العرض المسرحي إن سبقه الرد */
      const minimum = 300 + stepsCount * 420;
      const elapsed = Date.now() - startedAt;
      if (elapsed < minimum) await new Promise((r) => setTimeout(r, minimum - elapsed));
      onDone(data);
      setPhase("done");
    } catch (e) {
      setError(e instanceof Error ? e.message : "تعذّر التوليد — أعد المحاولة");
      setPhase(backPhase);
    } finally {
      clearInterval(theatre);
    }
  }

  function generateKit(strategyId: string) {
    setProduct("kit");
    void runWithTheatre(
      BUILD_STEPS_KIT.length,
      "/api/demo/kit",
      { level, subject, situation, strategy: strategyId },
      (data) => { setKit(data.kit as DemoKit); setTab("board"); },
      "strategy",
    );
  }

  function generateMemo() {
    setProduct("memo");
    void runWithTheatre(
      BUILD_STEPS_MEMO.length,
      "/api/demo/memo",
      { product: "memo", level, subject, situation },
      (data) => {
        setMemo(data as {
          memo: DemoMemo;
          memoBody: DemoMemoBody | null;
          launchFallback: string;
          competencyFallback: string;
          sourceLabel: string;
          concepts: string[];
          dates: { year: string; event: string }[];
        });
      },
      "product",
    );
  }

  function generateBem() {
    setProduct("bem");
    void runWithTheatre(
      BUILD_STEPS_BEM.length,
      "/api/demo/memo",
      { product: "bem", level, subject, situation },
      (data) => { setBem(data as { bem: DemoBem; coverage: { from: number; to: number; count: number }; totalReal: number }); },
      "product",
    );
  }

  const BUILD_STEPS = product === "memo" ? BUILD_STEPS_MEMO : product === "bem" ? BUILD_STEPS_BEM : BUILD_STEPS_KIT;

  const theme = kit ? (THEME[kit.family] ?? THEME["تدعيمية"]!) : THEME["تعاونية"]!;
  const stepIndex = { level: 0, subject: 1, situation: 2, product: 3, strategy: 3, generating: 4, done: 4 }[phase];

  return (
    <div dir="rtl" className="min-h-screen bg-sand-50 pb-16 text-ink-900" style={{ fontFamily: "var(--font-cairo, system-ui)" }}>
      {/* ═══ الترويسة ═══ */}
      <header className="no-print sticky top-0 z-20 border-b border-sand-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex size-9 items-center justify-center rounded-xl bg-brand-700 text-lg font-black text-white">ن</span>
            <div className="leading-tight">
              <p className="text-sm font-black text-ink-900">المشغّل الحي</p>
              <p className="text-[10px] font-bold text-ink-500">جرّب عدة كاملة — بلا حساب</p>
            </div>
          </Link>
          <div className="flex items-center gap-2">
            <span className="hidden rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-black text-emerald-800 sm:inline">
              من مذكرات الميدان · لا كلام عام
            </span>
            <Link href="/register" className="rounded-xl bg-brand-700 px-3.5 py-2 text-xs font-black text-white transition-colors hover:bg-brand-800">
              حساب مجاني
            </Link>
          </div>
        </div>
        {/* شريط الخطوات */}
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 pb-2">
          {["المستوى", "المادة", "الوضعية", "الاختيار", "العرض"].map((label, i) => (
            <React.Fragment key={label}>
              <div className="flex flex-col items-center gap-1">
                <span
                  className={`flex size-7 items-center justify-center rounded-full text-[11px] font-black transition-all ${
                    i < stepIndex
                      ? "bg-emerald-500 text-white"
                      : i === stepIndex
                        ? "scale-110 bg-brand-700 text-white ring-4 ring-brand-100"
                        : "bg-sand-200 text-ink-500"
                  }`}
                >
                  {i < stepIndex ? "✓" : i + 1}
                </span>
                <span className={`text-[9px] font-black ${i <= stepIndex ? "text-ink-800" : "text-ink-400"}`}>{label}</span>
              </div>
              {i < 4 && <div className={`mx-1 h-0.5 flex-1 rounded ${i < stepIndex ? "bg-emerald-400" : "bg-sand-200"}`} />}
            </React.Fragment>
          ))}
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4">
        {error && (
          <div className="no-print mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-bold text-red-800">{error}</div>
        )}

        {/* ═══ الخطوة 1: المستوى ═══ */}
        {phase === "level" && (
          <section className="mt-8 animate-[fadeIn_.4s_ease]">
            <h1 className="text-center text-2xl font-black md:text-3xl">لمستوى الذي تُدرّسه؟</h1>
            <p className="mt-1 text-center text-sm text-ink-500">ستبنى العدة من مقاطع البرنامج الرسمي 2022</p>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {LEVELS.map((l) => (
                <button
                  key={l.id}
                  onClick={() => { setLevel(l.id); setPhase("subject"); }}
                  className="group rounded-2xl border-2 border-sand-200 bg-white p-5 text-start transition-all hover:-translate-y-0.5 hover:border-brand-400 hover:shadow-soft"
                >
                  <p className="text-lg font-black text-ink-900">{l.name}</p>
                  <p className="mt-1 text-xs font-bold text-ink-500">{l.hint}</p>
                  <span className="mt-3 inline-flex items-center gap-1 text-xs font-black text-brand-700 opacity-0 transition-opacity group-hover:opacity-100">
                    اختر المادة ←
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* ═══ الخطوة 2: المادة ═══ */}
        {phase === "subject" && (
          <section className="mt-8 animate-[fadeIn_.4s_ease]">
            <button onClick={() => setPhase("level")} className="mb-3 text-xs font-black text-ink-500 hover:text-ink-800">→ المستوى: {LEVELS.find((l) => l.id === level)?.name}</button>
            <h1 className="text-center text-2xl font-black md:text-3xl">المادة؟</h1>
            <p className="mt-1 text-center text-sm text-ink-500">أستاذ الاجتماعيات يُدرّسها الثلاث — جرّب أيّتها</p>
            <div className="mt-6 grid gap-3 sm:grid-cols-3">
              {SUBJECTS.map((s) => (
                <button
                  key={s.id}
                  onClick={() => { setSubject(s.id); setSegment(""); setSituation(""); setPhase("situation"); }}
                  className="rounded-2xl border-2 border-sand-200 bg-white p-6 text-center transition-all hover:-translate-y-0.5 hover:border-brand-400 hover:shadow-soft"
                >
                  <span className="text-4xl">{s.emoji}</span>
                  <p className="mt-2 text-lg font-black text-ink-900">{s.name}</p>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* ═══ الخطوة 3: الوضعية ═══ */}
        {phase === "situation" && (
          <section className="mt-6 animate-[fadeIn_.4s_ease]">
            <button onClick={() => setPhase("subject")} className="mb-2 text-xs font-black text-ink-500 hover:text-ink-800">
              → {LEVELS.find((l) => l.id === level)?.name} · {subjectDef?.name}
            </button>
            <h1 className="text-center text-xl font-black md:text-2xl">اختر وضعية من برنامجك</h1>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {Object.keys(segments).map((seg) => (
                <button
                  key={seg}
                  onClick={() => setSegment(seg)}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-black transition-colors ${
                    segment === seg ? "border-brand-700 bg-brand-700 text-white" : "border-sand-300 bg-white text-ink-700 hover:border-brand-300"
                  }`}
                >
                  {seg}
                </button>
              ))}
            </div>
            {segment && (
              <div className="mt-4 grid gap-2.5 md:grid-cols-2">
                {(segments[segment] ?? [])
                  .filter((s) => !s.integration)
                  .map((s, i) => (
                    <button
                      key={s.title}
                      onClick={() => { setSituation(s.title); setSituationKind(i); setPhase("product"); }}
                      className="flex items-center justify-between gap-2 rounded-2xl border-2 border-sand-200 bg-white p-4 text-start transition-all hover:-translate-y-0.5 hover:border-brand-400 hover:shadow-soft"
                    >
                      <span className="text-sm font-black leading-6 text-ink-900">{s.title}</span>
                      <span className="shrink-0 rounded-lg bg-sand-100 px-2 py-1 text-[9px] font-black text-ink-600">{KIND_LABELS[i] ?? ""}</span>
                    </button>
                  ))}
              </div>
            )}
          </section>
        )}

        {/* ═══ الخطوة 4: المنتج ═══ */}
        {phase === "product" && (
          <section className="mt-6 animate-[fadeIn_.4s_ease]">
            <button onClick={() => setPhase("situation")} className="mb-2 text-xs font-black text-ink-500 hover:text-ink-800">→ غيّر الوضعية</button>
            <h1 className="text-center text-xl font-black md:text-2xl">«{situation}»</h1>
            <p className="mt-1 text-center text-sm text-ink-500">ماذا تريد أن نولّد لك أمام عينيك؟</p>
            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <button
                onClick={() => void generateMemo()}
                className="rounded-2xl border-2 border-brand-200 bg-white p-5 text-start transition-all hover:-translate-y-0.5 hover:border-brand-500 hover:shadow-soft"
              >
                <span className="text-3xl">📋</span>
                <p className="mt-2 text-base font-black text-ink-900">مذكرة الدرس</p>
                <p className="mt-1 text-[11px] leading-5 text-ink-500">هيكل رسمي كامل: الكفاءة، الأهداف، المراحل بتوقيتاتها — ووضعية انطلاقية وتعليمات من مذكرات الميدان</p>
                <span className="mt-2 inline-block rounded-full bg-brand-50 px-2 py-0.5 text-[9px] font-black text-brand-800">الأكثر طلبًا</span>
              </button>
              <button
                onClick={() => setPhase("strategy")}
                className="rounded-2xl border-2 border-sand-200 bg-white p-5 text-start transition-all hover:-translate-y-0.5 hover:border-brand-400 hover:shadow-soft"
              >
                <span className="text-3xl">🃏</span>
                <p className="mt-2 text-base font-black text-ink-900">عدة استراتيجية النشط</p>
                <p className="mt-1 text-[11px] leading-5 text-ink-500">بطاقات تُقص + ورقة عمل بتمارين متدرجة + سلم تصحيح — لـ47 استراتيجية</p>
              </button>
              {level === "4AM" && (
                <button
                  onClick={() => void generateBem()}
                  className="rounded-2xl border-2 border-emerald-200 bg-white p-5 text-start transition-all hover:-translate-y-0.5 hover:border-emerald-500 hover:shadow-soft"
                >
                  <span className="text-3xl">🎓</span>
                  <p className="mt-2 text-base font-black text-ink-900">وضعية BEM حقيقية</p>
                  <p className="mt-1 text-[11px] leading-5 text-ink-500">من امتحانات رسمية فعلية (2007-2024) مع شبكة التصحيح بالمعايير الأربعة</p>
                  <span className="mt-2 inline-block rounded-full bg-emerald-50 px-2 py-0.5 text-[9px] font-black text-emerald-800">خاص بالشهادة</span>
                </button>
              )}
            </div>
            {level !== "4AM" && (
              <p className="mt-3 text-center text-[11px] font-bold text-ink-400">ورق BEM تظهر للسنة الرابعة — فصلها من فحص آخر</p>
            )}
          </section>
        )}

        {/* ═══ الخطوة 5: الاستراتيجية (عند اختيار العدة) ═══ */}
        {phase === "strategy" && (
          <section className="mt-6 animate-[fadeIn_.4s_ease]">
            <button onClick={() => setPhase("product")} className="mb-2 text-xs font-black text-ink-500 hover:text-ink-800">→ غيّر المنتج</button>
            <h1 className="text-center text-xl font-black md:text-2xl">«{situation}»</h1>
            <p className="mt-1 text-center text-sm text-ink-500">بأي استراتيجية تريد أن نريك العدة؟ — الأنسب لنوع وضعيتك موسوم ⭐</p>
            <div className="mt-5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {STRATEGY_PICKS.map((s) => {
                const kindKey = (["cognitive", "methodological", "affective"] as const)[situationKind] ?? "cognitive";
                const recommended = (s.kinds as readonly string[]).includes(kindKey);
                return (
                  <button
                    key={s.id}
                    onClick={() => generateKit(s.id)}
                    className={`relative rounded-2xl border-2 bg-white p-4 text-start transition-all hover:-translate-y-0.5 hover:shadow-soft ${
                      recommended ? "border-amber-300" : "border-sand-200 hover:border-brand-400"
                    }`}
                  >
                    {recommended && (
                      <span className="absolute -top-2 right-3 rounded-full bg-amber-400 px-2 py-0.5 text-[9px] font-black text-amber-950">⭐ أنسب لوضعيتك</span>
                    )}
                    <span className="text-2xl">{s.icon}</span>
                    <p className="mt-1.5 text-sm font-black text-ink-900">{s.name}</p>
                    <p className="mt-0.5 text-[11px] leading-5 text-ink-500">{s.blurb}</p>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* ═══ العرض المسرحي للبناء ═══ */}
        {phase === "generating" && (
          <section className="mt-12 flex flex-col items-center">
            <div className="relative">
              <div className="size-20 animate-[spin_2s_linear_infinite] rounded-full border-4 border-brand-100 border-t-brand-700" />
              <span className="absolute inset-0 flex items-center justify-center text-2xl">⚙️</span>
            </div>
            <h2 className="mt-6 text-lg font-black text-ink-900">تُبنى العدة الآن من مذكرات الميدان</h2>
            <div className="mt-4 w-full max-w-md space-y-2">
              {BUILD_STEPS.map((label, i) => (
                <div
                  key={label}
                  className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 transition-all duration-300 ${
                    i < buildStep ? "border-emerald-200 bg-emerald-50" : i === buildStep ? "border-brand-300 bg-brand-50" : "border-sand-200 bg-white opacity-40"
                  }`}
                >
                  <span className={`flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] font-black text-white ${i < buildStep ? "bg-emerald-500" : "bg-sand-300"}`}>
                    {i < buildStep ? "✓" : "•"}
                  </span>
                  <span className="text-xs font-bold text-ink-800">{label}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ═══ النتيجة ═══ */}
        {phase === "done" && (kit || memo || bem) && (
          <section className="mt-6 animate-[fadeIn_.5s_ease]">
            <div className="no-print flex flex-wrap items-center justify-between gap-2">
              <div>
                <h1 className="text-xl font-black text-ink-900 md:text-2xl">
                  {product === "kit" && kit ? `${kit.strategyName} — «${kit.lesson.title}»` : ""}
                  {product === "memo" && memo ? `مذكرة درس — «${memo.memo.meta.title}»` : ""}
                  {product === "bem" && bem ? `وضعية BEM رسمية — دورة ${bem.bem.year}` : ""}
                </h1>
                <p className="mt-0.5 text-xs font-bold text-ink-500">
                  {product === "kit" && kit ? `${kit.lesson.subject} · ${kit.lesson.level}${kit.sourceLabel ? ` · 📚 المصدر: ${kit.sourceLabel}` : ""}` : ""}
                  {product === "memo" && memo ? `${memo.memo.meta.subject} · ${memo.memo.meta.level}${memo.sourceLabel ? ` · 📚 المصدر: ${memo.sourceLabel}` : ""}` : ""}
                  {product === "bem" && bem ? `${bem.bem.subject} · السنة الرابعة متوسط · من ${bem.coverage.from} إلى ${bem.coverage.to} (${bem.totalReal} وضعية حقيقية)` : ""}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => window.print()}
                  className="rounded-xl bg-brand-700 px-4 py-2.5 text-xs font-black text-white transition-colors hover:bg-brand-800"
                >
                  🖨️ {product === "kit" ? "اطبع العدة (PDF)" : product === "memo" ? "اطبع المذكرة (PDF)" : "اطبع الورقة (PDF)"}
                </button>
                <button
                  onClick={() => { setPhase("level"); setKit(null); setMemo(null); setBem(null); }}
                  className="rounded-xl border-2 border-sand-300 bg-white px-4 py-2.5 text-xs font-black text-ink-700 transition-colors hover:border-brand-400"
                >
                  ↺ وضعية أخرى
                </button>
              </div>
            </div>

            {/* تبويبات */}
            {product === "kit" && kit && (
            <div className="no-print mt-4 flex gap-1.5 overflow-x-auto rounded-2xl bg-white p-1.5 shadow-soft">
              {([["board", "📌 ملصق السبورة"], ["cards", `🃏 البطاقات (${kit.studentCards.length})`], ["worksheet", "📝 ورقة العمل"], ["key", "🔑 سلم التصحيح"]] as const).map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => setTab(id)}
                  className={`shrink-0 rounded-xl px-4 py-2 text-xs font-black transition-colors ${
                    tab === id ? "bg-brand-700 text-white" : "text-ink-600 hover:bg-sand-100"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            )}

            {product === "kit" && kit && (
            <div className="mt-4 space-y-6">
              {/* ─── ملصق السبورة ─── */}
              <div className={`${tab === "board" ? "" : "hidden"} print:block rounded-2xl border border-sand-200 bg-white p-6 shadow-soft`}>
                <p className="text-center text-[11px] font-black text-ink-500">ملصق السبورة — اليوم</p>
                <h2 className="mt-1 text-center text-xl font-black" style={{ color: theme.chip }}>{kit.lesson.title}</h2>
                <p className="mt-3 rounded-xl border-2 p-3 text-center text-sm font-bold leading-7" style={{ borderColor: theme.accent, background: theme.bg }}>{kit.board.mission}</p>
                {kit.board.targets.length > 0 && (
                  <div className="mt-3 rounded-xl border-2 p-3" style={{ borderColor: theme.border }}>
                    <p className="text-center text-xs font-black" style={{ color: theme.chip }}>🎯 معطيات اليوم المستهدفة (من المذكرة)</p>
                    <ul className="mt-1.5 space-y-1">
                      {kit.board.targets.map((t, i) => (
                        <li key={i} className="flex items-start gap-1.5 text-xs leading-6 text-ink-800">
                          <span className="mt-[7px] size-1.5 shrink-0 rounded-full" style={{ background: theme.chip }} />{t}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                  {kit.board.steps.map((s, i) => (
                    <div key={i} className="flex items-center gap-1.5">
                      <div className="flex flex-col items-center justify-center rounded-full border-[3px]" style={{ borderColor: theme.border, width: 54, height: 54 }}>
                        <span className="text-xs font-black" style={{ color: theme.chip }}>{s.minutes}د</span>
                        <span className="text-[8px] font-bold text-ink-500">خطوة {i + 1}</span>
                      </div>
                      {i < kit.board.steps.length - 1 && <span style={{ color: theme.accent }}>←</span>}
                    </div>
                  ))}
                </div>
                <p className="mt-3 rounded-lg p-2 text-center text-xs font-bold" style={{ background: theme.light, color: theme.chip }}>🏆 {kit.board.criteria}</p>
              </div>

              {/* ─── البطاقات ─── */}
              <div className={`${tab === "cards" ? "" : "hidden"} print:block`}>
                <p className="no-print mb-2 text-center text-[11px] font-black text-ink-500">بطاقات المتعلمين — تُقص وتوزع (كل بطاقة تحمل معطيات من مذكرة الوضعية)</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  {kit.studentCards.map((c, i) => (
                    <div
                      key={i}
                      className={`relative rounded-2xl border-[3px] p-4 ${c.shape === "circle" ? "rounded-full" : c.shape === "puzzle" ? "border-dashed" : ""}`}
                      style={{ borderColor: theme.border, background: i % 2 === 0 ? theme.bg : theme.light, minHeight: 110 }}
                    >
                      <span className="absolute left-2 top-1.5 text-[10px] text-ink-300 select-none" aria-hidden>✂</span>
                      <p className="text-center text-sm font-black" style={{ color: theme.chip }}>{c.header}</p>
                      <div className="mt-1.5 space-y-0.5 text-center">
                        {c.body.map((line, j) => (
                          <p key={j} className="text-[12px] leading-6 text-ink-900">{line}</p>
                        ))}
                      </div>
                      <p className="mt-1.5 rounded-lg bg-white px-2 py-1 text-center text-[11px] font-bold leading-5" style={{ color: theme.chip }}>🎯 {c.mission}</p>
                      <p className="mt-1 border-t border-dotted pt-1 text-center text-[10px] font-bold" style={{ borderColor: theme.accent, color: theme.chip }}>✔ {c.check}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* ─── ورقة العمل ─── */}
              <div className={`${tab === "worksheet" ? "" : "hidden"} print:block rounded-2xl border border-sand-200 bg-white p-6 shadow-soft`}>
                <div className="rounded-lg px-3 py-2 text-center text-sm font-black text-white" style={{ background: theme.chip }}>{kit.worksheet.title}</div>
                <p className="mt-1 text-center text-[11px] font-bold text-ink-500">{kit.worksheet.intro}</p>
                {kit.worksheet.sections.map((sec, i) => (
                  <div key={i} className="mt-3 rounded-2xl border-2 p-3" style={{ borderColor: theme.accent, background: i % 2 === 0 ? "#fff" : theme.bg }}>
                    <p className="text-sm font-black" style={{ color: theme.chip }}>{sec.header}</p>
                    {sec.hint && <p className="mt-0.5 text-[10.5px] font-bold text-ink-500">💡 {sec.hint}</p>}
                    {sec.items.map((it, j) => (
                      <div key={j} className="mt-2">
                        {it.kind === "bank" && (
                          <div className="flex flex-wrap justify-center gap-1.5 rounded-xl p-2" style={{ background: theme.light }}>
                            {it.words.map((w, k) => (
                              <span key={k} className="rounded-full border-2 bg-white px-2.5 py-0.5 text-xs font-bold text-ink-800" style={{ borderColor: theme.accent }}>{w}</span>
                            ))}
                          </div>
                        )}
                        {it.kind === "fill" && (
                          <p className="text-[13px] leading-8 text-ink-900">
                            <b style={{ color: theme.chip }}>{it.n}.</b> {it.before}
                            <span className="mx-1 inline-block h-4 w-24 border-b-[3px] border-dotted align-middle" style={{ borderColor: theme.chip }} />
                            {it.after}
                          </p>
                        )}
                        {it.kind === "tf" && (
                          <div className="flex items-center gap-2">
                            <span className="text-[13px] font-black" style={{ color: theme.chip }}>{it.n}.</span>
                            <p className="flex-1 text-[13px] leading-7 text-ink-900">{it.text}</p>
                            <span className="flex size-7 items-center justify-center rounded-lg border-2 text-[11px] font-black" style={{ borderColor: theme.border }}>صح</span>
                            <span className="flex size-7 items-center justify-center rounded-lg border-2 text-[11px] font-black" style={{ borderColor: theme.border }}>خطأ</span>
                          </div>
                        )}
                        {it.kind === "mcq" && (
                          <div>
                            <p className="text-[13px] font-bold leading-7 text-ink-900"><b style={{ color: theme.chip }}>{it.n}.</b> {it.text}</p>
                            <div className="mt-1 grid grid-cols-2 gap-1.5 pr-4">
                              {it.options.map((opt, k) => (
                                <p key={k} className="flex items-center gap-1.5 rounded-lg border-2 px-2 py-1 text-xs text-ink-800" style={{ borderColor: theme.accent, background: k % 2 === 0 ? "#fff" : theme.bg }}>
                                  <span className="flex size-5 items-center justify-center rounded-full text-[10px] font-black text-white" style={{ background: theme.chip }}>{["أ", "ب", "ج", "د"][k]}</span>
                                  {opt}
                                </p>
                              ))}
                            </div>
                          </div>
                        )}
                        {it.kind === "match" && (
                          <div className="grid grid-cols-2 gap-3 pr-4">
                            <div className="space-y-1.5">
                              {it.left.map((l, k) => (
                                <div key={k} className="flex items-center gap-1.5 rounded-lg border-2 px-2 py-1.5 text-xs font-bold" style={{ borderColor: theme.border }}>
                                  <span className="size-2 rounded-full" style={{ background: theme.chip }} />{l}
                                </div>
                              ))}
                            </div>
                            <div className="space-y-1.5">
                              {it.right.map((r, k) => (
                                <div key={k} className="flex items-center gap-1.5 rounded-lg border-2 px-2 py-1.5 text-xs" style={{ borderColor: theme.accent, background: theme.bg }}>
                                  <span className="size-2 rounded-full" style={{ background: theme.border }} />{r}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                        {it.kind === "clue" && (
                          <div>
                            <p className="text-[13px] font-bold leading-7 text-ink-900"><b style={{ color: theme.chip }}>{it.n}.</b> {it.clue}…</p>
                            <div className="mt-1.5 flex flex-row-reverse justify-end gap-1 pr-4">
                              {Array.from({ length: Math.min(it.letters, 14) }).map((_, k) => (
                                <span key={k} className="size-7 rounded-md border-2" style={{ borderColor: theme.border, background: theme.bg }} />
                              ))}
                            </div>
                          </div>
                        )}
                        {(it.kind === "question" || it.kind === "task") && (
                          <div>
                            <p className="text-[13px] font-bold leading-7 text-ink-900">
                              <b style={{ color: theme.chip }}>{it.n}.</b>{" "}
                              {it.kind === "task" && <span className="rounded px-1.5 py-0.5 text-[11px] font-black text-white" style={{ background: theme.chip }}>✍️ أنتج</span>} {it.text}
                            </p>
                            <div className="mt-1.5 space-y-[1.2rem] pr-4">
                              {Array.from({ length: it.lines }).map((_, k) => (
                                <div key={k} className="border-b border-dotted border-gray-400" />
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ))}
              </div>

              {/* ─── سلم التصحيح ─── */}
              <div className={`${tab === "key" ? "" : "hidden"} print:block rounded-2xl border-[3px] border-dashed bg-white p-5 shadow-soft`} style={{ borderColor: theme.border }}>
                <p className="text-center text-sm font-black" style={{ color: theme.chip }}>🔑 سلم التصحيح — يُقص قبل توزيع الأوراق</p>
                <div className="mt-3 space-y-1.5">
                  {kit.worksheet.answerKey.map((k, i) => (
                    <p key={i} className="flex items-start gap-2 rounded-lg px-2.5 py-1.5 text-xs leading-6 text-ink-900" style={{ background: i % 2 === 0 ? "#fff" : theme.light }}>
                      <span className="flex size-6 shrink-0 items-center justify-center rounded-full text-[10px] font-black text-white" style={{ background: theme.chip }}>{k.label}</span>
                      {k.answer}
                    </p>
                  ))}
                </div>
              </div>
            </div>
            )}

            {/* ─── مذكرة الدرس — الهيكل الرسمي من مذكرة الميدان ─── */}
            {product === "memo" && memo && (() => {
              const body = memo.memoBody;
              const hasReal = body && (body.blocks.length > 0 || body.launch);
              const launch = (body?.launch || memo.launchFallback || memo.memo.dailyMemo.entrySituation || "").slice(0, 420);
              const finalComp = body?.finalCompetency || memo.competencyFallback || memo.memo.competency.target;
              return (
              <div className="print:block rounded-2xl border border-sand-200 bg-white p-6 shadow-soft">
                <p className="text-center text-[11px] font-black text-ink-500">
                  مذكرة تربوية — {hasReal ? "مطابقة لهيكل مذكرات الميدان الرسمي" : "بنية رسمية"}
                </p>
                <h2 className="mt-1 text-center text-xl font-black text-ink-900">{memo.memo.meta.title}</h2>
                <p className="mt-0.5 text-center text-xs font-bold text-ink-500">
                  {memo.memo.meta.subject} · {memo.memo.meta.level} · مقطع {memo.memo.meta.unit} · {memo.memo.meta.durationMin} دقيقة
                </p>

                {/* الكفاءتان */}
                {body?.globalCompetency && (
                  <p className="mt-3 rounded-lg bg-sand-100 px-3 py-2 text-center text-[11.5px] leading-6 text-ink-700">
                    <b>الكفاءة الشاملة:</b> {body.globalCompetency}
                  </p>
                )}
                <div className="mt-2 rounded-xl border-2 border-brand-200 bg-brand-50/60 p-3.5">
                  <p className="text-xs font-black text-brand-900">🎯 الكفاءة الختامية</p>
                  <p className="mt-1 text-[13px] leading-7 text-ink-800">{finalComp}</p>
                </div>
                {body?.cluster && (
                  <p className="mt-2 rounded-xl border border-sand-200 px-3 py-2 text-[12px] leading-6 text-ink-800">
                    <b className="text-ink-700">مركب الكفاءة:</b> {body.cluster}
                  </p>
                )}

                {/* المفاهيم الأساسية */}
                {(memo.concepts.length > 0 || body?.conceptsLine) && (
                  <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                    {(body?.conceptsLine ? body.conceptsLine.split(/[-–—،,]/).map((c) => c.trim()).filter((c) => c.length >= 3) : memo.concepts).slice(0, 8).map((c, i) => (
                      <span key={i} className="rounded-full border-2 border-brand-100 bg-brand-50 px-2.5 py-0.5 text-[11px] font-bold text-brand-900">{c}</span>
                    ))}
                  </div>
                )}

                {/* مرحلة الانطلاق: الوضعية المشكلة الانطلاقية */}
                {launch && (
                  <div className="mt-4 rounded-xl border-2 border-dashed border-amber-400 bg-amber-50/70 p-4">
                    <p className="text-xs font-black text-amber-900">🚀 مرحلة الانطلاق — الوضعية المشكلة الانطلاقية</p>
                    <p className="mt-1.5 text-[13.5px] leading-8 text-ink-900">{launch}</p>
                  </div>
                )}

                {/* مرحلة بناء التعلمات: التعليمات بسندها ومضامينها */}
                {hasReal && (body!.blocks.length > 0) && (
                  <div className="mt-4">
                    <p className="rounded-lg bg-ink-900 px-3 py-2 text-center text-xs font-black text-white">🏗 مرحلة بناء التعلمات — التعليمات بسندها ومضامينها المعرفية</p>
                    <div className="mt-2.5 space-y-2.5">
                      {body!.blocks.map((blk, i) => (
                        <div key={i} className="rounded-xl border-2 border-sand-200 bg-sand-50/50 p-3.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-[13px] font-black text-ink-900">📋 {blk.instruction}</p>
                            {blk.source && (
                              <span className="shrink-0 rounded-full border border-brand-200 bg-brand-50 px-2.5 py-0.5 text-[10px] font-black text-brand-800">🗂 السند: {blk.source}</span>
                            )}
                          </div>
                          {blk.content && (
                            <div className="mt-2 rounded-lg border-r-4 border-brand-300 bg-white px-3 py-2">
                              <p className="text-[10px] font-black text-ink-500">📖 المضمون المعرفي (من المذكرة الأصلية)</p>
                              <p className="mt-0.5 text-[12.5px] leading-7 text-ink-800">{blk.content}</p>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {!hasReal && memo.memo.dailyMemo.instructions.length > 0 && (
                  <div className="mt-4 rounded-xl border border-sand-200 p-3.5">
                    <p className="text-xs font-black text-ink-700">📋 التعليمات</p>
                    <ol className="mt-1.5 space-y-1">
                      {memo.memo.dailyMemo.instructions.slice(0, 3).map((inst, i) => (
                        <li key={i} className="text-[12.5px] leading-7 text-ink-800">{i + 1}. {inst.text}</li>
                      ))}
                    </ol>
                  </div>
                )}

                {/* التوقيتات */}
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  {memo.memo.phases.map((ph, i) => (
                    <div key={i} className="flex items-center gap-1.5">
                      <div className="flex w-[130px] flex-col items-center justify-center rounded-xl border-2 border-brand-200 px-2 py-2 text-center">
                        <span className="text-[11px] font-black text-ink-800">{ph.title}</span>
                        <span className="text-[10px] font-bold text-brand-700">{ph.durationMin} دقيقة</span>
                      </div>
                      {i < memo.memo.phases.length - 1 && <span className="text-brand-300">←</span>}
                    </div>
                  ))}
                </div>

                {/* تواريخ موثقة */}
                {memo.dates.length > 0 && (
                  <div className="mt-3 rounded-xl bg-sand-100 p-3 text-center">
                    <p className="text-[11px] font-black text-ink-700">⏱ تواريخ موثقة للدرس:</p>
                    <p className="mt-1 text-[12px] font-bold leading-6 text-ink-800">
                      {memo.dates.map((d) => `${d.year} — ${d.event.length > 40 ? d.event.slice(0, 40) + "…" : d.event}`).join(" · ")}
                    </p>
                  </div>
                )}

                {/* وضعية الإدماج */}
                <div className="mt-3 rounded-xl border-2 border-emerald-200 bg-emerald-50/70 p-3.5">
                  <p className="text-xs font-black text-emerald-900">🧩 وضعية الإدماج</p>
                  <p className="mt-1 text-[13px] leading-7 text-ink-800">{memo.memo.dailyMemo.integrationSituation}</p>
                </div>
              </div>
              );
            })()}

            {/* ─── ورقة BEM الحقيقية ─── */}
            {product === "bem" && bem && (
              <div className="print:block rounded-2xl border border-sand-200 bg-white p-6 shadow-soft">
                <p className="text-center text-[11px] font-black text-ink-500">وضعية إدماجية — شهادة التعليم المتوسط (دورة {bem.bem.year} الفعلية)</p>
                <div className="mt-3 rounded-xl border-2 border-sand-200 bg-sand-50/70 p-3.5">
                  <p className="text-xs font-black text-ink-700">📌 السياق</p>
                  <p className="mt-1 text-[13px] leading-7 text-ink-800">{bem.bem.context}</p>
                </div>
                <div className="mt-3 rounded-xl border border-sand-200 p-3.5">
                  <p className="text-xs font-black text-ink-700">🗂 السندات</p>
                  <p className="mt-1 text-[12px] leading-7 text-ink-800">{bem.bem.sources}</p>
                </div>
                <div className="mt-3 rounded-xl border-2 border-dashed border-emerald-300 bg-emerald-50/70 p-3.5">
                  <p className="text-xs font-black text-emerald-900">✍️ التعليمة الرسمية</p>
                  <p className="mt-1 text-[13px] leading-7 font-bold text-ink-900">{bem.bem.instruction}</p>
                </div>
                <div className="mt-3 overflow-hidden rounded-xl border border-sand-300">
                  <div className="grid grid-cols-5 bg-sand-100 text-center text-[11px] font-black text-ink-800">
                    <div className="border-l border-sand-300 px-2 py-2">الوجاهة</div>
                    <div className="border-l border-sand-300 px-2 py-2">أدوات المادة</div>
                    <div className="border-l border-sand-300 px-2 py-2">الانسجام</div>
                    <div className="border-l border-sand-300 px-2 py-2">الإتقان</div>
                    <div className="px-2 py-2">المجموع</div>
                  </div>
                  <div className="grid h-12 grid-cols-5 text-center text-sm font-black text-ink-700">
                    <div className="flex items-center justify-center border-l border-sand-300">/5</div>
                    <div className="flex items-center justify-center border-l border-sand-300">/5</div>
                    <div className="flex items-center justify-center border-l border-sand-300">/5</div>
                    <div className="flex items-center justify-center border-l border-sand-300">/5</div>
                    <div className="flex items-center justify-center text-brand-800">/20</div>
                  </div>
                </div>
                <p className="mt-2 text-center text-[10px] font-bold text-ink-400">شبكة التصحيح الرسمية بالمعايير الأربعة — التصحيح الذكي الموجه داخل المنصة يقترح النقاط والملاحظات التربوية</p>
              </div>
            )}

            {/* ═══ نداء التسجيل ═══ */}
            <div className="no-print mt-8 overflow-hidden rounded-3xl bg-gradient-to-l from-brand-800 via-brand-700 to-brand-600 p-6 text-white shadow-warm-lg md:p-8">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-lg font-black md:text-xl">هذه العدة وُلّدت من مذكرات الميدان — لا من ذاكرة روبوت</p>
                  <p className="mt-1 text-sm font-bold text-white/85">
                    داخل المنصة: 108 وضعيات رسمية × 47 استراتيجية + مذكرات وتقويمات وتصحيح بالمعايير + رفيق حصة حي — مجانًا أثناء الإطلاق
                  </p>
                </div>
                <Link href="/register" className="shrink-0 rounded-xl bg-white px-6 py-3 text-sm font-black text-brand-800 shadow-soft transition-transform hover:scale-105">
                  أنشئ حسابي المجاني ←
                </Link>
              </div>
            </div>
          </section>
        )}
      </main>

      {/* طباعة: العدة كاملة فقط */}
      <style>{`
        @keyframes fadeIn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
        @media print {
          .no-print { display: none !important; }
          body { background: white !important; }
          main { max-width: none !important; padding: 0 !important; }
          .shadow-soft, .shadow-warm-lg { box-shadow: none !important; }
          .print\:block { display: block !important; }
          .page-break-before { page-break-before: always; }
        }
      `}</style>
    </div>
  );
}
