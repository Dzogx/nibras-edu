import { notFound, redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { PrintTrigger } from "@/components/export/print-trigger";
import { GovHeader, FormalFooter } from "@/components/export/formal-sheet";
import { buildStrategyKit } from "@/services/strategy-kit";
import type { Metadata } from "next";
import { Amiri } from "next/font/google";

const amiri = Amiri({ subsets: ["arabic", "latin"], weight: ["400", "700"], display: "swap", variable: "--font-amiri" });

export const metadata: Metadata = { title: "عدة الاستراتيجية" };

/* ═══ الهوية الإبداعية: لكل عائلة جوها اللوني ═══ */
const FAMILY_THEME: Record<string, { bg: string; border: string; chip: string; accent: string }> = {
  "لعبية": { bg: "#fff4f1", border: "#e8613c", chip: "#e8613c", accent: "#ffd166" },
  "تعاونية": { bg: "#f0faf4", border: "#2d6a4f", chip: "#2d6a4f", accent: "#95d5b2" },
  "حوارية": { bg: "#f0f6ff", border: "#3a6ea5", chip: "#3a6ea5", accent: "#a9d2ff" },
  "استقصائية": { bg: "#fff9ec", border: "#c9a227", chip: "#8a6915", accent: "#ffe08a" },
  "تعبيرية": { bg: "#faf3ff", border: "#7c3aed", chip: "#7c3aed", accent: "#d8b4fe" },
  "تدعيمية": { bg: "#faf8f1", border: "#b08d2e", chip: "#8a6915", accent: "#e9d28a" },
};

/** عدة توظيف الاستراتيجية — مواد مطبوعة: ملصق سبورة + بطاقات تُقص + ورقة عمل */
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

  return (
    <div className={`${amiri.variable} min-h-screen bg-sand-100 py-6 print:bg-white print:py-0`} dir="rtl">
      <div className="mx-auto max-w-[820px] px-4 print:max-w-none print:px-0">
        <PrintTrigger className="mb-4" title={`عدة ${kit.strategyName} — ${kit.lesson.title}`} />

        {/* ═══ 1) بطاقة السبورة — كبيرة وواضحة للتعليق ═══ */}
        <div className="print-sheet rounded-2xl border border-sand-200 bg-white p-8 shadow-soft" style={{ fontFamily: "var(--font-amiri), serif" }}>
          <GovHeader teacher={{ name: [user.firstName, user.lastName].filter(Boolean).join(" ") || undefined, wilaya: user.wilaya, school: user.school }} />
          <div className="mt-3 rounded-xl px-4 py-3 text-center text-white" style={{ fontFamily: "var(--font-cairo), sans-serif", background: FAMILY_THEME[kit.family]?.chip ?? "#046a38" }}>
            <p className="text-[15px] font-black">📌 بطاقة السبورة — {kit.strategyName}</p>
          </div>
          <h1 className="mt-4 text-center text-[22px] font-black leading-relaxed text-[#133e37]">{kit.lesson.title}</h1>
          <p className="mt-3 rounded-lg border-2 border-[#c9a227] bg-[#faf8f1] p-3 text-center text-[15px] font-bold leading-8">{kit.board.mission}</p>
          <p className="mt-4 text-[13px] font-black text-[#046a38]">خطواتنا:</p>
          <ol className="mt-1.5 list-decimal space-y-2 pe-6 text-[14px] leading-8">
            {kit.board.steps.map((st, i) => <li key={i}><b>{st.split(":")[0]}</b>{st.includes(":") ? `:${st.split(":").slice(1).join(":")}` : ""}</li>)}
          </ol>
          <p className="mt-4 rounded-lg bg-[#e8f3ee] p-2.5 text-center text-[13px] font-bold text-[#174a41]">🏆 {kit.board.criteria}</p>
          <FormalFooter />
        </div>

        {/* ═══ 2) بطاقات المتعلمين — تُقص بالخط المتقطع ═══ */}
        <div className="print-break" />
        <div className="print-sheet mt-5 rounded-2xl border border-sand-200 bg-white p-7 shadow-soft print:mt-0" style={{ fontFamily: "var(--font-amiri), serif" }}>
          <p className="text-center text-[13px] font-black text-ink-500">✂️ بطاقات المتعلمين — تُقص على الخط المتقطع وتوزع</p>
          <div className="mt-3 grid grid-cols-2 gap-3">
            {kit.studentCards.map((c, i) => (
              <div key={i} className="rounded-xl border-2 border-dashed p-3.5" style={{ borderColor: FAMILY_THEME[kit.family]?.border ?? "#b08d2e", background: FAMILY_THEME[kit.family]?.bg ?? "#fffdf7" }}>
                <p className="text-center text-[13px] font-black" style={{ fontFamily: "var(--font-cairo), sans-serif", color: FAMILY_THEME[kit.family]?.chip ?? "#046a38" }}>{c.header}</p>
                <p className="mt-1.5 whitespace-pre-line text-center text-[12.5px] leading-7 text-ink-800">{c.body}</p>
                <p className="mt-2 border-t border-dotted pt-1.5 text-center text-[10.5px] font-bold" style={{ borderColor: FAMILY_THEME[kit.family]?.accent ?? "#c9a227", color: FAMILY_THEME[kit.family]?.chip ?? "#8a6915" }}>{c.footer}</p>
              </div>
            ))}
          </div>
        </div>

        {/* ═══ 3) ورقة العمل ═══ */}
        <div className="print-break" />
        <div className="print-sheet mt-5 rounded-2xl border border-sand-200 bg-white p-8 shadow-soft print:mt-0" style={{ fontFamily: "var(--font-amiri), serif" }}>
          <GovHeader teacher={{ wilaya: user.wilaya, school: user.school }} />
          <div className="mt-3 rounded-lg bg-[#046a38] px-3 py-2 text-center text-[14px] font-black text-white">{kit.worksheet.title}</div>
          <p className="mt-2 text-center text-[12px] font-bold text-ink-600">المجموعة: ........................... · الأعضاء: ...........................</p>
          {kit.worksheet.sections.map((sec, i) => (
            <div key={i} className="mt-4">
              <p className="text-[13px] font-black text-[#046a38]">{sec.header}</p>
              <p className="text-[11px] text-ink-500">{sec.hint}</p>
              <div className="mt-1.5 space-y-[1.4rem] pt-1">
                {Array.from({ length: i === 2 ? 3 : 5 }).map((_, j) => (
                  <div key={j} className="border-b border-dotted border-gray-400" aria-hidden />
                ))}
              </div>
            </div>
          ))}
          <p className="mt-5 rounded-lg border border-[#c9a227] bg-[#faf8f1] p-2 text-center text-[12px] font-bold">📋 {kit.assessmentStrip}</p>
          <p className="mt-4 text-center text-[11px] font-bold text-ink-500">توقيع الأستاذ(ة): ....................</p>
          <FormalFooter />
        </div>
      </div>
    </div>
  );
}

export const dynamic = "force-dynamic";
