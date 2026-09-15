import { notFound, redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { PrintTrigger } from "@/components/export/print-trigger";
import { GovHeader, FormalFooter, INTEGRATION_RUBRIC_PRINT } from "@/components/export/formal-sheet";
import { buildStrategyKit, type CardShape, type WorksheetType } from "@/services/strategy-kit";
import type { Metadata } from "next";
import { Amiri } from "next/font/google";

const amiri = Amiri({ subsets: ["arabic", "latin"], weight: ["400", "700"], display: "swap", variable: "--font-amiri" });

export const metadata: Metadata = { title: "عدة الاستراتيجية" };

/* ═══ الهوية الإبداعية: لكل عائلة جوّها ═══ */
const THEME: Record<string, { bg: string; border: string; chip: string; accent: string; light: string }> = {
  "لعبية": { bg: "#fff4f1", border: "#e8613c", chip: "#e8613c", accent: "#ffd166", light: "#ffe8de" },
  "تعاونية": { bg: "#f0faf4", border: "#2d6a4f", chip: "#2d6a4f", accent: "#95d5b2", light: "#e0f5e8" },
  "حوارية": { bg: "#f0f6ff", border: "#3a6ea5", chip: "#3a6ea5", accent: "#a9d2ff", light: "#e3f0ff" },
  "استقصائية": { bg: "#fff9ec", border: "#c9a227", chip: "#8a6915", accent: "#ffe08a", light: "#fff3cc" },
  "تعبيرية": { bg: "#faf3ff", border: "#7c3aed", chip: "#7c3aed", accent: "#d8b4fe", light: "#f3e8ff" },
  "تدعيمية": { bg: "#faf8f1", border: "#b08d2e", chip: "#8a6915", accent: "#e9d28a", light: "#fdf6e0" },
};

/* ═══ أشكال البطاقات حسب الاستراتيجية ═══ */
const SHAPE_CSS: Record<CardShape, { container: string; badge: string; label: string }> = {
  puzzle: {
    container: "rounded-2xl border-[3px] border-dashed relative overflow-hidden",
    badge: "absolute -top-1 -right-1 flex size-8 items-center justify-center rounded-full text-white text-sm font-black",
    label: "🧩",
  },
  scroll: {
    container: "rounded-tl-full rounded-br-2xl rounded-tr-2xl rounded-bl-2xl border-[3px] border-double relative",
    badge: "absolute top-2 right-3 text-xl",
    label: "📜",
  },
  station: {
    container: "rounded-full aspect-square border-[4px] flex flex-col items-center justify-center text-center relative",
    badge: "absolute top-2 text-lg",
    label: "⭕",
  },
  snowflake: {
    container: "rounded-3xl border-[3px] border-dotted relative",
    badge: "absolute -top-2 right-4 text-lg",
    label: "🍂",
  },
  domino: {
    container: "rounded-xl border-[3px] border-solid relative overflow-visible",
    badge: "",
    label: "🁣",
  },
  ladder: {
    container: "rounded-l-3xl rounded-r-lg border-l-[8px] border-y-[3px] border-r-[3px] relative",
    badge: "absolute top-1 right-2 text-sm",
    label: "🪜",
  },
  star: {
    container: "rounded-2xl border-[3px] border-double relative",
    badge: "absolute -top-2 left-3 text-lg",
    label: "⭐",
  },
  mask: {
    container: "rounded-tl-[3rem] rounded-br-[3rem] rounded-tr-lg rounded-bl-lg border-[3px] border-double relative",
    badge: "absolute top-2 right-3 text-lg",
    label: "🎭",
  },
  hexagon: {
    container: "rounded-2xl border-[3px] border-solid relative",
    badge: "absolute top-1 right-2 text-sm",
    label: "⬡",
  },
  ticket: {
    container: "rounded-lg border-[3px] border-dashed relative overflow-hidden",
    badge: "absolute top-1 right-2 text-sm",
    label: "🎟️",
  },
  circle: {
    container: "rounded-full border-[4px] border-double flex flex-col items-center justify-center aspect-square text-center relative",
    badge: "",
    label: "🔢",
  },
  default: {
    container: "rounded-xl border-[3px] border-dashed relative",
    badge: "absolute top-1 right-2 text-sm",
    label: "📋",
  },
};

/* ═══ ورقة العمل حسب النوع ═══ */
function Worksheet({ type, title, sections, theme }: { type: WorksheetType; title: string; sections: { header: string; hint: string }[]; theme: typeof THEME[string] }) {
  if (type === "expertTable") {
    return (
      <div>
        <div className="rounded-lg px-3 py-2 text-center text-[14px] font-black text-white" style={{ background: theme.chip }}>{title}</div>
        <p className="mt-1.5 text-center text-[11px] font-bold text-ink-500">الخبير: ……… · المجموعة الأصلية: ………</p>
        <table className="mt-3 w-full border-collapse text-[12px]">
          <thead>
            <tr style={{ background: theme.chip }}>
              <th className="border border-gray-300 p-2 text-white">المعطى</th>
              <th className="border border-gray-300 p-2 text-white">من أي سند؟</th>
              <th className="border border-gray-300 p-2 text-white">ماذا يعني؟</th>
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: 5 }).map((_, i) => (
              <tr key={i}>
                <td className="border border-gray-300 p-2 h-10" />
                <td className="border border-gray-300 p-2" />
                <td className="border border-gray-300 p-2" />
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-3 rounded-lg p-2 text-center text-[12px] font-bold" style={{ background: theme.light, color: theme.chip }}>
          خلاصة المجموعة (بعد استماع كل الخبراء): …………………………………………………………………
        </p>
      </div>
    );
  }

  if (type === "treasureMap") {
    return (
      <div>
        <div className="rounded-lg px-3 py-2 text-center text-[14px] font-black text-white" style={{ background: theme.chip }}>{title}</div>
        <p className="mt-1.5 text-center text-[11px] font-bold text-ink-500">اسم مجموعة البحث: ………</p>
        <div className="mt-3 grid grid-cols-2 gap-3">
          {sections.slice(0, 3).map((sec, i) => (
            <div key={i} className="rounded-2xl border-[3px] border-dashed p-3" style={{ borderColor: theme.border, background: theme.bg }}>
              <p className="text-center text-[13px] font-black" style={{ color: theme.chip }}>{sec.header}</p>
              <p className="mt-1 text-center text-[10px] text-ink-500">{sec.hint}</p>
              <div className="mt-2 space-y-[1.2rem]">
                {Array.from({ length: 3 }).map((_, j) => <div key={j} className="border-b border-dotted border-gray-400" aria-hidden />)}
              </div>
            </div>
          ))}
        </div>
        <div className="mt-3 rounded-2xl border-[4px] p-4" style={{ borderColor: "#c9a227", background: "#faf8f1" }}>
          <p className="text-center text-[14px] font-black text-[#8a6915]">💎 {sections[3]?.header}</p>
          <div className="mt-2 space-y-[1.5rem]">
            {Array.from({ length: 5 }).map((_, j) => <div key={j} className="border-b border-dotted border-gray-400" aria-hidden />)}
          </div>
        </div>
      </div>
    );
  }

  if (type === "exitTicket") {
    return (
      <div className="mx-auto max-w-md">
        <div className="rounded-2xl border-[4px] border-dashed p-6" style={{ borderColor: theme.border, background: theme.bg }}>
          <p className="text-center text-[16px] font-black" style={{ color: theme.chip, fontFamily: "var(--font-cairo)" }}>🎟️ {title}</p>
          {sections.map((sec, i) => (
            <div key={i} className="mt-4">
              <p className="text-[13px] font-bold text-ink-800">{sec.header}</p>
              <div className="mt-1.5 space-y-[1.4rem]">
                {Array.from({ length: 3 }).map((_, j) => <div key={j} className="border-b border-dotted border-gray-500" aria-hidden />)}
              </div>
            </div>
          ))}
          <p className="mt-4 text-center text-[10px] font-bold text-ink-400">سلّمها للأستاذ عند الباب — بلا اسم</p>
        </div>
      </div>
    );
  }

  if (type === "dominoGrid") {
    return (
      <div>
        <div className="rounded-lg px-3 py-2 text-center text-[14px] font-black text-white" style={{ background: theme.chip }}>{title}</div>
        <div className="mt-3 space-y-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="flex items-stretch gap-0">
              <div className="flex-1 rounded-r-xl border-[3px] border-r-0 p-2.5 text-center" style={{ borderColor: theme.border, background: theme.bg }}>
                <p className="text-[10px] font-bold text-ink-500">المصطلح {i + 1}</p>
                <div className="mt-1 h-6 border-b border-dotted border-gray-400" />
              </div>
              <div className="w-0.5" style={{ background: theme.border }} />
              <div className="flex-1 rounded-l-xl border-[3px] border-l-0 p-2.5 text-center" style={{ borderColor: theme.border, background: theme.light }}>
                <p className="text-[10px] font-bold text-ink-500">التعريف {i + 1}</p>
                <div className="mt-1 h-6 border-b border-dotted border-gray-400" />
              </div>
            </div>
          ))}
        </div>
        <p className="mt-2 text-center text-[11px] font-bold" style={{ color: theme.chip }}>⚠️ تحقق: هل كل مصطلح يلتقي بتعريفه الصحيح؟</p>
      </div>
    );
  }

  if (type === "ideaWeb") {
    return (
      <div>
        <div className="rounded-lg px-3 py-2 text-center text-[14px] font-black text-white" style={{ background: theme.chip }}>{title}</div>
        <div className="relative mx-auto mt-4" style={{ width: "90%", height: "280px" }}>
          {/* المركز */}
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full px-5 py-3 text-center text-[13px] font-black text-white" style={{ background: theme.chip, minWidth: "120px" }}>
            {title.split("—")[1]?.trim() || "الموضوع"}
          </div>
          {/* الفروع */}
          {sections.map((sec, i) => {
            const angles = [-60, 60, 180];
            const angle = angles[i % 3]!;
            const rad = (angle * Math.PI) / 180;
            const x = 50 + 35 * Math.cos(rad);
            const y = 50 + 35 * Math.sin(rad);
            return (
              <div
                key={i}
                className="absolute rounded-2xl border-[2px] p-2 text-center"
                style={{
                  borderColor: theme.border,
                  background: theme.bg,
                  left: `${x}%`,
                  top: `${y}%`,
                  transform: "translate(-50%, -50%)",
                  width: "35%",
                }}
              >
                <p className="text-[10px] font-black" style={{ color: theme.chip }}>{sec.header}</p>
                <div className="mt-1 space-y-[0.8rem]">
                  {Array.from({ length: 2 }).map((_, j) => <div key={j} className="border-b border-dotted border-gray-400" aria-hidden />)}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (type === "characterCard") {
    return (
      <div>
        <div className="rounded-tl-[3rem] rounded-br-[3rem] rounded-tr-lg rounded-bl-lg border-[4px] p-5" style={{ borderColor: theme.border, background: theme.bg }}>
          <p className="text-center text-[15px] font-black" style={{ color: theme.chip, fontFamily: "var(--font-cairo)" }}>🎭 {title}</p>
          <p className="mt-1 text-center text-[11px] font-bold text-ink-500">اسمي في هذه الوضعية: …………………………</p>
          {sections.map((sec, i) => (
            <div key={i} className="mt-3 rounded-xl border-2 p-2.5" style={{ borderColor: theme.accent, background: "#fff" }}>
              <p className="text-[12px] font-black" style={{ color: theme.chip }}>{sec.header}</p>
              <p className="text-[10px] text-ink-500">{sec.hint}</p>
              <div className="mt-1 space-y-[1.2rem]">
                {Array.from({ length: i === 0 ? 2 : 3 }).map((_, j) => <div key={j} className="border-b border-dotted border-gray-400" aria-hidden />)}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  /* النوع الافتراضي: أقسام متدرجة */
  return (
    <div>
      <div className="rounded-lg px-3 py-2 text-center text-[14px] font-black text-white" style={{ background: theme.chip }}>{title}</div>
      <p className="mt-1.5 text-center text-[11px] font-bold text-ink-500">المجموعة: ……… · الأعضاء: ………</p>
      {sections.map((sec, i) => (
        <div key={i} className="mt-3">
          <p className="text-[13px] font-black" style={{ color: theme.chip }}>{sec.header}</p>
          <p className="text-[10px] text-ink-500">{sec.hint}</p>
          <div className="mt-1.5 space-y-[1.4rem] pt-1">
            {Array.from({ length: i === sections.length - 1 ? 3 : 5 }).map((_, j) => (
              <div key={j} className="border-b border-dotted border-gray-400" aria-hidden />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export default async function StrategyKitPage({
  searchParams,
}: {
  searchParams: Promise<{ strategy?: string; title?: string; subject?: string; level?: string }>;
}) {
  const user = await getSessionUser().catch(() => null);
  if (!user) redirect("/login");
  const q = await searchParams;
  if (!q.strategy || !q.title) notFound();
  let kit;
  try {
    kit = buildStrategyKit({
      strategyId: q.strategy,
      lesson: { title: q.title, subject: q.subject ?? "الاجتماعيات", level: q.level ?? "" },
    });
  } catch {
    notFound();
  }
  const theme = THEME[kit.family] ?? THEME["تدعيمية"]!;

  return (
    <div className={`${amiri.variable} min-h-screen bg-sand-100 py-6 print:bg-white print:py-0`} dir="rtl">
      <div className="mx-auto max-w-[820px] px-4 print:max-w-none print:px-0">
        <PrintTrigger className="mb-4" title={`عدة ${kit.strategyName} — ${kit.lesson.title}`} />

        {/* ═══ 1) ملصق السبورة بالمؤقت البصري ═══ */}
        <div className="print-sheet rounded-2xl border border-sand-200 bg-white p-8 shadow-soft" style={{ fontFamily: "var(--font-amiri), serif" }}>
          <GovHeader teacher={{ name: [user.firstName, user.lastName].filter(Boolean).join(" ") || undefined, wilaya: user.wilaya, school: user.school }} />
          <div className="mt-3 rounded-xl px-4 py-3 text-center text-white" style={{ background: theme.chip, fontFamily: "var(--font-cairo)" }}>
            <p className="text-[15px] font-black">📌 {kit.strategyName}</p>
          </div>
          <h1 className="mt-4 text-center text-[22px] font-black leading-relaxed" style={{ color: theme.chip }}>{kit.lesson.title}</h1>

          {/* المؤقت البصري: دائرة زمنية */}
          <div className="mx-auto mt-4 flex items-center justify-center gap-3">
            {kit.board.steps.map((step, i) => (
              <div key={i} className="flex items-center gap-2">
                <div
                  className="flex flex-col items-center justify-center rounded-full border-[4px]"
                  style={{
                    borderColor: theme.border,
                    background: i === 0 ? theme.light : "#fff",
                    width: "68px",
                    height: "68px",
                  }}
                >
                  <span className="text-[16px] font-black" style={{ color: theme.chip }}>{step.minutes}د</span>
                  <span className="text-[9px] font-bold text-ink-500">خطوة {i + 1}</span>
                </div>
                {i < kit.board.steps.length - 1 && (
                  <span className="text-[18px]" style={{ color: theme.accent }}>←</span>
                )}
              </div>
            ))}
          </div>

          {/* المهمة */}
          <p className="mt-4 rounded-lg border-[3px] p-3 text-center text-[14px] font-bold leading-8" style={{ borderColor: theme.accent, background: theme.bg }}>
            {kit.board.mission}
          </p>

          {/* الخطوات */}
          <div className="mt-4 space-y-2">
            {kit.board.steps.map((step, i) => (
              <div key={i} className="flex items-start gap-2.5 rounded-xl p-2.5" style={{ background: i % 2 === 0 ? theme.bg : "#fff" }}>
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full text-[12px] font-black text-white" style={{ background: theme.chip }}>
                  {i + 1}
                </span>
                <div>
                  <p className="text-[13px] font-bold leading-7 text-ink-900">{step.text}</p>
                  <p className="text-[10px] font-bold" style={{ color: theme.chip }}>⏱ {step.minutes} دقيقة</p>
                </div>
              </div>
            ))}
          </div>

          <p className="mt-4 rounded-lg p-2.5 text-center text-[13px] font-bold" style={{ background: theme.light, color: theme.chip }}>
            🏆 {kit.board.criteria}
          </p>
          <FormalFooter />
        </div>

        {/* ═══ 2) بطاقات المتعلمين — أشكال إبداعية ═══ */}
        <div className="print-break" />
        <div className="print-sheet mt-5 rounded-2xl border border-sand-200 bg-white p-7 shadow-soft print:mt-0" style={{ fontFamily: "var(--font-amiri), serif" }}>
          <p className="text-center text-[13px] font-black text-ink-500">✂️ بطاقات المتعلمين — تُقص وتوزع</p>
          <div className="mt-3 grid grid-cols-2 gap-3">
            {kit.studentCards.map((card, i) => {
              const shape = SHAPE_CSS[card.shape] ?? SHAPE_CSS.default!;
              return (
                <div
                  key={i}
                  className={shape.container}
                  style={{
                    borderColor: theme.border,
                    background: i % 2 === 0 ? theme.bg : theme.light,
                    minHeight: card.shape === "station" || card.shape === "circle" ? "140px" : "110px",
                    borderLeftWidth: card.shape === "ladder" ? "8px" : undefined,
                  }}
                >
                  {shape.badge && <span className={shape.badge}>{shape.label}</span>}
                  <div className="flex h-full flex-col items-center justify-center p-3.5">
                    <p className="text-center text-[13px] font-black" style={{ color: theme.chip, fontFamily: "var(--font-cairo)" }}>
                      {card.header}
                    </p>
                    <p className="mt-1.5 whitespace-pre-line text-center text-[12px] leading-7 text-ink-800">{card.body}</p>
                    <p className="mt-auto border-t border-dotted pt-1.5 text-center text-[10px] font-bold" style={{ borderColor: theme.accent, color: theme.chip }}>
                      {card.footer}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* ═══ 3) ورقة العمل المخصصة ═══ */}
        <div className="print-break" />
        <div className="print-sheet mt-5 rounded-2xl border border-sand-200 bg-white p-8 shadow-soft print:mt-0" style={{ fontFamily: "var(--font-amiri), serif" }}>
          <GovHeader teacher={{ wilaya: user.wilaya, school: user.school }} />
          <Worksheet type={kit.worksheet.type} title={kit.worksheet.title} sections={kit.worksheet.sections} theme={theme} />
          <p className="mt-5 rounded-lg border p-2 text-center text-[12px] font-bold" style={{ borderColor: theme.accent, background: theme.bg }}>
            📋 {kit.assessmentStrip}
          </p>
          <p className="mt-4 text-center text-[11px] font-bold text-ink-500">توقيع الأستاذ(ة): ....................</p>
          <FormalFooter />
        </div>
      </div>
    </div>
  );
}

export const dynamic = "force-dynamic";
