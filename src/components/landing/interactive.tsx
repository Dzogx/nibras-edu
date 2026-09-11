"use client";

import * as React from "react";
import Link from "next/link";
import {
  Armchair,
  BookOpen,
  ClipboardCheck,
  ClipboardList,
  FileText,
  FolderDown,
  GitBranch,
  GraduationCap,
  Layers,
  Lightbulb,
  ListChecks,
  Map,
  MessageCircle,
  PenTool,
  Printer,
  Smartphone,
  Sparkles,
  Users,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/* ============================================================
 * الأقسام التفاعلية لصفحة الهبوط — الهوية v1.1
 * 1) مصفاة الهيرو السريعة  2) تبويبات الميزات  3) أمثلة المواد
 * ============================================================ */

/* ────────────────────────────────────────────
 * 1) مصفاة الهيرو السريعة — انطباع تفاعلي فوري
 * ──────────────────────────────────────────── */

const SUBJECT_OPTIONS = [
  { id: "history", name: "التاريخ" },
  { id: "geography", name: "الجغرافيا" },
  { id: "civics", name: "التربية المدنية" },
];

const LEVEL_OPTIONS = [
  { id: "1am", name: "السنة الأولى متوسط" },
  { id: "2am", name: "السنة الثانية متوسط" },
  { id: "3am", name: "السنة الثالثة متوسط" },
  { id: "4am", name: "السنة الرابعة متوسط" },
];

export function HeroQuickFilter({ authenticated }: { authenticated: boolean }) {
  const [subject, setSubject] = React.useState("history");
  const [level, setLevel] = React.useState("4am");

  const subjectName = SUBJECT_OPTIONS.find((s) => s.id === subject)?.name ?? "";
  const levelName = LEVEL_OPTIONS.find((l) => l.id === level)?.name ?? "";
  const href = `${authenticated ? "/generate" : "/register"}?subject=${subject}&level=${level}`;

  const selectClass =
    "w-full appearance-none rounded-xl border border-sand-300 bg-sand-50 px-3.5 py-2.5 text-sm font-bold text-ink-900 shadow-sm outline-none transition-colors focus:border-brand-600 focus:ring-2 focus:ring-brand-200";

  return (
    <div className="glass-bar w-full max-w-md rounded-2xl p-4 shadow-sm">
      <div className="flex items-center gap-2.5">
        <label className="min-w-0 flex-1">
          <span className="mb-1 block text-[11px] font-bold text-ink-500">المادة</span>
          <select
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className={selectClass}
            aria-label="اختر المادة"
          >
            {SUBJECT_OPTIONS.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </label>
        <label className="min-w-0 flex-1">
          <span className="mb-1 block text-[11px] font-bold text-ink-500">المستوى</span>
          <select
            value={level}
            onChange={(e) => setLevel(e.target.value)}
            className={selectClass}
            aria-label="اختر المستوى"
          >
            {LEVEL_OPTIONS.map((l) => (
              <option key={l.id} value={l.id}>{l.name}</option>
            ))}
          </select>
        </label>
      </div>
      <p className="mt-3 flex min-h-6 items-center gap-1.5 text-xs font-semibold text-brand-800" aria-live="polite">
        <Sparkles className="size-3.5 shrink-0 text-amber-600" aria-hidden />
        جاهز: مذكرات {subjectName} وأدواتها — {levelName}، بمقاطع المخطط الرسمي 2022
      </p>
      <Link href={href} className="mt-2 block">
        <Button size="sm" className="btn-shimmer w-full">
          ابدأ بهذا الاختيار
          <span aria-hidden>←</span>
        </Button>
      </Link>
    </div>
  );
}

/* ────────────────────────────────────────────
 * 2) تبويبات الميزات — ثلاث عائلات × شبكة 2×2 زجاجية
 * ──────────────────────────────────────────── */

interface FeatureItem {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  text: string;
  tone: "teal" | "amber" | "deep" | "bronze";
}

const TONES: Record<FeatureItem["tone"], string> = {
  teal: "text-brand-700",
  amber: "text-amber-600",
  deep: "text-brand-800",
  bronze: "text-amber-600",
};

const FEATURE_TABS: {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  features: FeatureItem[];
}[] = [
  {
    id: "pedagogy",
    label: "البيداغوجيا والتحضير",
    icon: BookOpen,
    features: [
      {
        icon: FileText,
        tone: "teal",
        title: "مذكرة درس احترافية",
        text: "معلومات عامة، كفاءة، أهداف مرتبطة ببلوم، مكتسبات قبلية، وسائل، وسير حصة كامل بالأدوار والأزمنة.",
      },
      {
        icon: Users,
        tone: "amber",
        title: "بطاقة تعلم نشط",
        text: "بطاقة قابلة للطباعة لكل استراتيجية: تعليمات الأستاذ والمتعلمين، الخطوات، الأسئلة المحفزة والتقويم.",
      },
      {
        icon: Lightbulb,
        tone: "deep",
        title: "أنشطة صفية متنوعة",
        text: "فردي، ثنائي، جماعي، وضعية مشكلة، دراسة وثيقة… بتحكم كامل في الصعوبة والزمن والهدف.",
      },
      {
        icon: Layers,
        tone: "bronze",
        title: "مقاطع المنهاج الرسمي",
        text: "وضعيات المخططات السنوية 2022 مدمجة لكل المستويات: اختر المقطع والوضعية مباشرة دون بحث.",
      },
    ],
  },
  {
    id: "smart",
    label: "الأدوات الذكية (سند)",
    icon: Sparkles,
    features: [
      {
        icon: GitBranch,
        tone: "teal",
        title: "خريطة ذهنية تفاعلية",
        text: "عقد وعلاقات قابلة للتعديل والسحب والإضافة، مع تصدير PNG وPDF — لا مجرد قائمة نصية.",
      },
      {
        icon: ClipboardCheck,
        tone: "amber",
        title: "تقويمات واختبارات",
        text: "أسئلة مباشرة وفهم وتطبيق وتحليل، QCM وصح/خطأ ومطابقة وترتيب وملء فراغ ووضعيات إدماجية.",
      },
      {
        icon: ListChecks,
        tone: "deep",
        title: "شبكات تقييم بالمعايير",
        text: "معايير بمستويات أداء أربعة قابلة للتعديل، مع أوزان وأوصاف إجرائية.",
      },
      {
        icon: Zap,
        tone: "bronze",
        title: "الاحتياطي التربوي",
        text: "توليد محلي كامل عند انقطاع الأنترنت أو تعطل المزود — مذكرات وبطاقات وحزمة مضغوطة (تنزيلها وفتحها بعد ذلك) جاهز على هاتفك.",
      },
    ],
  },
  {
    id: "classroom",
    label: "القسم والتقويم",
    icon: GraduationCap,
    features: [
      {
        icon: ClipboardList,
        tone: "teal",
        title: "دفتر التنقيط الوزاري",
        text: "بنية 2025-2026 الرسمية: استيراد أرقام الرقمنة، علامات شهرية واستيفائيات، وطباعة A4 جاهزة للتفتيش.",
      },
      {
        icon: Armchair,
        tone: "amber",
        title: "حضور ومخطط جلوس ذكي",
        text: "تتبع يومي للحضور والتأخر، ومخطط ثلاثي الأبعاد للأقسام بجلوس ثنائي يحترم الفصل بين الجنسين.",
      },
      {
        icon: MessageCircle,
        tone: "deep",
        title: "تذكيرات وتقارير الأولياء",
        text: "تذكيراتك تظهر في صفحة اليوم، وتقرير ولد جاهز للإرسال عبر واتساب بضغطة واحدة.",
      },
      {
        icon: Smartphone,
        tone: "bronze",
        title: "نسخة الهاتف دون إنترنت",
        text: "زامن حزمتك الاحتياطية مرة واحدة إلى هاتفك — ثم افتح مذكراتك في القسم مهما انقطعت الشبكة.",
      },
    ],
  },
  {
    id: "export",
    label: "التصدير والطباعة",
    icon: Printer,
    features: [
      {
        icon: Printer,
        tone: "teal",
        title: "تصدير Word وPDF",
        text: "ملفات Word قابلة للتحرير باتجاه عربي سليم وتصميم A4 جاهز للطباعة — والخرائط الذهنية تُصدَّر PNG.",
      },
      {
        icon: PenTool,
        tone: "amber",
        title: "تعديل كامل وتاريخ نسخ",
        text: "كل ناتج قابل للتعديل والترتيب، مع استرجاع أي إصدار سابق متى شئت.",
      },
      {
        icon: FolderDown,
        tone: "deep",
        title: "ملف التفتيش الرسمي",
        text: "غلاف وفهرس ومذكرات وسجل تقويم في وثيقة رسمية واحدة — جاهزة لزيارة المفتش.",
      },
      {
        icon: Smartphone,
        tone: "bronze",
        title: "صفحة التلميذ الرقمية",
        text: "ملف HTML مستقل بوضعية تعليمية واختبار ذاتي التصحيح — شاركه مع القسم عبر واتساب.",
      },
    ],
  },
];

export function FeaturesTabs() {
  const [active, setActive] = React.useState(FEATURE_TABS[0]!.id);
  const tab = FEATURE_TABS.find((t) => t.id === active) ?? FEATURE_TABS[0]!;

  return (
    <div>
      <div
        role="tablist"
        aria-label="عائلات الميزات"
        className="glass-bar mx-auto mt-8 flex w-fit max-w-full flex-wrap justify-center gap-1.5 rounded-2xl p-1.5"
      >
        {FEATURE_TABS.map((t) => {
          const selected = t.id === active;
          return (
            <button
              key={t.id}
              role="tab"
              type="button"
              aria-selected={selected}
              onClick={() => setActive(t.id)}
              className={cn(
                "flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-all",
                selected
                  ? "bg-brand-700 text-white shadow-soft"
                  : "text-ink-700 hover:bg-sand-100 hover:text-brand-700",
              )}
            >
              <t.icon className="size-4 shrink-0" aria-hidden />
              {t.label}
            </button>
          );
        })}
      </div>

      <div role="tabpanel" className="mx-auto mt-8 grid max-w-4xl gap-5 sm:grid-cols-2">
        {tab.features.map((feature) => (
          <div
            key={feature.title}
            className="polish-card glass rounded-2xl p-5 shadow-sm"
          >
            <div
              className={cn(
                "icon-badge flex size-11 items-center justify-center rounded-full",
                TONES[feature.tone],
              )}
            >
              <feature.icon className="size-5" aria-hidden />
            </div>
            <h3 className="mt-3 text-sm font-black text-ink-900">{feature.title}</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-500">{feature.text}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ────────────────────────────────────────────
 * 3) أمثلة من النواتج — مبدّل المواد الثلاث
 * ──────────────────────────────────────────── */

interface MindNode {
  label: string;
  color: string;
  leaves: [string, string];
}

const SUBJECT_EXAMPLES: {
  id: string;
  emoji: string;
  name: string;
  badge: "amber" | "default" | "blue";
  level: string;
  segment: string;
  title: string;
  launch: string;
  instructions: { text: string; sources: string }[];
  integration: string;
  mapRoot: string;
  mapNodes: MindNode[];
}[] = [
  {
    id: "history",
    emoji: "📜",
    name: "التاريخ",
    badge: "amber",
    level: "4AM — السنة الرابعة متوسط",
    segment: "المقطع: الوثائق التاريخية",
    title: "دراسة نقدية لرسالة بولينياك (1827)",
    launch:
      "أثناء إعدادك بحثًا حول عوامل الاحتلال الفرنسي للجزائر، عثرت في مذكرات جدّك على إشارة إلى رسالة وزير الحربية الفرنسي بولينياك سنة 1827 التي اتخذتها فرنسا ذريعة لحملتها على الجزائر، فطلب منك أستاذك دراسة هذه الوثيقة دراسة نقدية.",
    instructions: [
      {
        text: "حدّد طبيعة الوثيقة ومصدرها ومضمونها.",
        sources: "نص الرسالة + الكتاب المدرسي ص 12–13",
      },
      {
        text: "بيّن قيمتها التاريخية في دراسة عوامل الاحتلال.",
        sources: "مكتسباتك + مجموع السندات",
      },
    ],
    integration:
      "حرّر فقرة موجزة تُظهر كيف تحوّلت رسالة دبلوماسية إلى ذريعة للاحتلال.",
    mapRoot: "الوثيقة التاريخية",
    mapNodes: [
      { label: "النقد الخارجي", color: "#d97706", leaves: ["الشهادات", "السندات"] },
      { label: "النقد الداخلي", color: "#7c3aed", leaves: ["المصنفات", "المؤلف"] },
      { label: "قيمة الوثيقة", color: "#dc2626", leaves: ["الأصل", "التاريخ"] },
      { label: "مصادر الوثيقة", color: "#2563eb", leaves: ["مصدر أولي", "مصدر ثانوي"] },
    ],
  },
  {
    id: "geography",
    emoji: "🗺️",
    name: "الجغرافيا",
    badge: "default",
    level: "4AM — السنة الرابعة متوسط",
    segment: "المقطع: المجال الجغرافي",
    title: "موقع الجزائر وأهميته",
    launch:
      "شاهدت في النشرة الجوية خريطة تُظهر موقع الجزائر وسط مفترق طرق بين حوض البحر الأبيض المتوسط وعمق القارة الإفريقية، فطلب منك أستاذ الجغرافيا إعداد بحث يبرز القيمة الاستراتيجية لهذا الموقع وانعكاساته على البلاد.",
    instructions: [
      {
        text: "استخرج من الخريطة معطيات الموقع الفلكي للجزائر.",
        sources: "خريطة الموقع + الكتاب المدرسي ص 8–9",
      },
      {
        text: "صنّف إيجابيات الموقع وتحدياته في جدول.",
        sources: "الخرائط + مبيانات الكتاب",
      },
    ],
    integration:
      "أعدّ فقرة تُقنع فيها زميلك بأن موقع الجزائر فرصة استراتيجية ينبغي استثمارها.",
    mapRoot: "موقع الجزائر",
    mapNodes: [
      { label: "الموقع الفلكي", color: "#d97706", leaves: ["37° شمالًا", "19° جنوبًا"] },
      { label: "مفترق الطرق", color: "#7c3aed", leaves: ["بين قارتين", "ممر الحضارات"] },
      { label: "الواجهة البحرية", color: "#2563eb", leaves: ["1200 كم ساحل", "أبواب تجارية"] },
      { label: "العمق الإفريقي", color: "#dc2626", leaves: ["امتداد صحراوي", "جسر نحو الساحل"] },
    ],
  },
  {
    id: "civics",
    emoji: "🏛️",
    name: "التربية المدنية",
    badge: "blue",
    level: "4AM — السنة الرابعة متوسط",
    segment: "المقطع: الحياة الديمقراطية",
    title: "احترام القانون أساس العدل والأمن",
    launch:
      "في جلسة حوار تلفزيونية حول احترام القانون، اتفق الحاضرون على وجوب احترام الجميع له — السلطاتِ والشعبَ — لكنهم أغفلوا الكيفية، فطلب منك شقيقك توضيحًا مدعومًا بالسندات ومكتسباتك.",
    instructions: [
      {
        text: "عرّف القانون وبيّن أهمية احترامه.",
        sources: "صور + مواد قانونية + الكتاب ص 68–73",
      },
      {
        text: "اذكر بعض سلوكات احترام القانون في المجتمع.",
        sources: "مكتسباتك + واقع محيطك",
      },
    ],
    integration:
      "صمّم ملصقًا مدرسيًا يُرشِّح قيم احترام القانون داخل المتوسطة.",
    mapRoot: "احترام القانون",
    mapNodes: [
      { label: "مفهومه", color: "#d97706", leaves: ["قواعد ملزمة", "تنظيم المجتمع"] },
      { label: "الجهات الملتزمة", color: "#7c3aed", leaves: ["الدولة", "المواطن"] },
      { label: "سلوكات الاحترام", color: "#2563eb", leaves: ["أداء الواجبات", "احترام الآخر"] },
      { label: "ثمراته", color: "#dc2626", leaves: ["العدل", "الأمن والسلم"] },
    ],
  },
];

/** خريطة مفاهيم مصغرة ديناميكية حسب المادة */
function MindMapSvg({ root, nodes }: { root: string; nodes: MindNode[] }) {
  const positions = [
    { x: 110, y: 55, lx: 40, ly: [20, 80] },
    { x: 370, y: 55, lx: 410, ly: [20, 80] },
    { x: 110, y: 205, lx: 40, ly: [230, 288] },
    { x: 370, y: 205, lx: 410, ly: [230, 288] },
  ];
  return (
    <svg viewBox="0 0 480 310" className="w-full" role="img" aria-label={`خريطة مفاهيم: ${root}`}>
      {nodes.map((node, i) => {
        const p = positions[i]!;
        return (
          <g key={node.label}>
            <line x1="240" y1="130" x2={p.x} y2={p.y} stroke="#d8cfba" strokeWidth="2" />
            <line x1={p.x} y1={p.y} x2={p.lx + 31} y2={p.ly[0]! + 10} stroke="#e9e4d8" strokeWidth="1.5" />
            <line x1={p.x} y1={p.y} x2={p.lx + 31} y2={p.ly[1]! + 10} stroke="#e9e4d8" strokeWidth="1.5" />
            <ellipse cx={p.x} cy={p.y} rx="56" ry="21" fill={node.color} />
            <text x={p.x} y={p.y + 5} textAnchor="middle" fill="white" fontSize="11" fontWeight="bold">
              {node.label}
            </text>
            {node.leaves.map((leaf, j) => (
              <g key={leaf}>
                <rect x={p.lx} y={p.ly[j]! - 10} width="62" height="20" rx="10" fill="#f5f2ea" stroke="#d8cfba" />
                <text x={p.lx + 31} y={p.ly[j]! + 4} textAnchor="middle" fill="#374151" fontSize="9.5">
                  {leaf}
                </text>
              </g>
            ))}
          </g>
        );
      })}
      <ellipse cx="240" cy="130" rx="80" ry="27" fill="#0d9488" />
      <text x="240" y="136" textAnchor="middle" fill="white" fontSize="14" fontWeight="bold">
        {root}
      </text>
    </svg>
  );
}

export function SubjectExamples() {
  const [subject, setSubject] = React.useState(SUBJECT_EXAMPLES[0]!.id);
  const example = SUBJECT_EXAMPLES.find((s) => s.id === subject) ?? SUBJECT_EXAMPLES[0]!;

  return (
    <div>
      {/* شريط تبديل المواد */}
      <div
        role="tablist"
        aria-label="اختر المادة"
        className="glass-bar mx-auto mt-8 flex w-fit max-w-full flex-wrap justify-center gap-1.5 rounded-2xl p-1.5"
      >
        {SUBJECT_EXAMPLES.map((s) => {
          const selected = s.id === subject;
          return (
            <button
              key={s.id}
              role="tab"
              type="button"
              aria-selected={selected}
              onClick={() => setSubject(s.id)}
              className={cn(
                "flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-all",
                selected
                  ? "bg-brand-700 text-white shadow-soft"
                  : "text-ink-700 hover:bg-sand-100 hover:text-brand-700",
              )}
            >
              <span aria-hidden>{s.emoji}</span>
              {s.name}
            </button>
          );
        })}
      </div>

      {/* بطاقة العرض الديناميكية */}
      <div key={example.id} className="mt-8 grid gap-6 lg:grid-cols-2">
        {/* نموذج المذكرة */}
        <div className="polish-card glass rounded-2xl p-6 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <Badge tone={example.badge}>مذكرة درس</Badge>
            <span className="text-xs font-bold text-ink-500">
              {example.level} — {example.segment}
            </span>
          </div>
          <h3 className="text-xl font-black text-ink-900">{example.title}</h3>
          <div className="mt-4 rounded-xl border border-sand-200 bg-sand-50 p-3.5">
            <p className="mb-1.5 text-[11px] font-black text-brand-700">الوضعية الانطلاقية</p>
            <p className="text-[13px] leading-relaxed text-ink-700">{example.launch}</p>
          </div>
          <div className="mt-3 space-y-2">
            {example.instructions.map((instruction, i) => (
              <div key={i} className="rounded-xl border border-sand-200 bg-sand-50 p-3">
                <p className="text-[13px] font-bold text-ink-900">
                  التعليمة {i + 1}: {instruction.text}
                </p>
                <p className="mt-1 text-[11px] font-semibold text-ink-500">
                  السندات: {instruction.sources}
                </p>
              </div>
            ))}
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
              <p className="text-[11px] font-black text-amber-600">الإدماج الجزئي (مضمّن في المذكرة)</p>
              <p className="mt-1 text-[13px] leading-relaxed text-amber-900">{example.integration}</p>
            </div>
          </div>
        </div>

        {/* المخطط المفاهيمي */}
        <div className="polish-card glass rounded-2xl p-6 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <Badge tone="violet">
              <Map className="size-3.5" aria-hidden />
              خريطة ذهنية تفاعلية
            </Badge>
            <span className="text-xs text-ink-500">سحب • تعديل • تصدير PNG</span>
          </div>
          <h3 className="text-lg font-black text-ink-900">مخطط مفاهيم الوضعية</h3>
          <p className="mt-1 text-xs text-ink-500">
            يُولَّد تلقائيًا من مذكرة {example.name} — قابل للتوسيع والتعديل داخل المنصة.
          </p>
          <div className="mt-3 rounded-xl border border-sand-200 bg-sand-50 p-3">
            <MindMapSvg root={example.mapRoot} nodes={example.mapNodes} />
          </div>
        </div>
      </div>
    </div>
  );
}
