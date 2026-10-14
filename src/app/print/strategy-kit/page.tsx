import { notFound, redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { PrintTrigger } from "@/components/export/print-trigger";
import { GovHeader, FormalFooter } from "@/components/export/formal-sheet";
import {
  buildStrategyKit,
  type CardShape,
  type WorksheetItem,
  type WorksheetSection,
  type CrosswordPuzzle,
  type StudentCard,
  type StrategyKit,
} from "@/services/strategy-kit";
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

const FAMILY_ICON: Record<string, string> = {
  "لعبية": "🎮", "تعاونية": "🤝", "حوارية": "💬", "استقصائية": "🔍", "تعبيرية": "🎭", "تدعيمية": "📝",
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
    container: "rounded-[2.5rem] border-[4px] flex flex-col items-center justify-center text-center relative",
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
    container: "rounded-xl border-[3px] border-solid relative overflow-hidden",
    badge: "",
    label: "🎭",
  },
  hexagon: {
    container: "rounded-2xl border-[3px] border-solid relative",
    badge: "absolute top-1 right-2 text-sm",
    label: "⬡",
  },
  ticket: {
    container: "rounded-xl border-[3px] border-solid relative overflow-hidden",
    badge: "",
    label: "🎟️",
  },
  circle: {
    container: "rounded-full border-[4px] border-double flex flex-col items-center justify-center text-center relative",
    badge: "",
    label: "🔢",
  },
  default: {
    container: "rounded-xl border-[3px] border-dashed relative",
    badge: "absolute top-1 right-2 text-sm",
    label: "📋",
  },
};

/** رقم تسلسلي ثابت للوضعية (لتذاكر الخروج) */
function serialOf(title: string): string {
  let sum = 0;
  for (const ch of title) sum += ch.codePointAt(0) ?? 0;
  return `نبراس-${(sum % 9000) + 1000}`;
}

/* ═══ بطاقة بهوية بصرية حسب الشكل ═══ */
function CardVisual({ card, theme, serial }: { card: StudentCard; theme: (typeof THEME)[string]; serial: string }) {
  const shape = SHAPE_CSS[card.shape] ?? SHAPE_CSS.default!;

  /* 🎭 بطاقة تعريف الدور */
  if (card.shape === "mask") {
    return (
      <div className={`${shape.container} h-full`} style={{ borderColor: theme.border, background: "#fff" }}>
        <div className="flex items-stretch">
          <div className="flex w-[76px] shrink-0 flex-col items-center justify-center gap-1 py-3 text-white" style={{ background: theme.chip }}>
            <span className="text-3xl">🎭</span>
            <span className="text-[8px] font-black">بطاقة دور</span>
          </div>
          <div className="min-w-0 flex-1 p-3">
            <p className="truncate text-[13px] font-black" style={{ color: theme.chip, fontFamily: "var(--font-cairo)" }}>{card.header}</p>
            <div className="mt-1 space-y-0.5">
              {card.body.map((line, j) => (
                <p key={j} className="text-[11px] leading-6 text-ink-900">◈ {line}</p>
              ))}
            </div>
          </div>
        </div>
        <div className="mx-3 mb-2 rounded-lg border-2 border-dashed px-2 py-1 text-center text-[10.5px] font-bold leading-5" style={{ borderColor: theme.accent, color: theme.chip }}>
          🎯 {card.mission}
        </div>
        <p className="border-t border-dotted px-3 py-1 text-center text-[9px] font-bold" style={{ borderColor: theme.accent, color: theme.chip }}>✔ {card.check}</p>
      </div>
    );
  }

  /* 🎟️ تذكرة بمِضرب مثقوب ورقم تسلسلي */
  if (card.shape === "ticket") {
    return (
      <div className="flex h-full overflow-hidden rounded-xl border-[3px]" style={{ borderColor: theme.border, background: "#fff" }}>
        <div className="min-w-0 flex-1 p-3">
          <p className="text-center text-[13px] font-black" style={{ color: theme.chip, fontFamily: "var(--font-cairo)" }}>{card.header}</p>
          <p className="text-center text-[8px] font-bold text-ink-400">رقم التذكرة: {serial}</p>
          <div className="mt-1 space-y-0.5 text-center">
            {card.body.map((line, j) => (
              <p key={j} className="text-[11px] leading-6 text-ink-900">{line}</p>
            ))}
          </div>
          <p className="mt-1 rounded-lg px-2 py-1 text-center text-[10.5px] font-bold leading-5" style={{ background: theme.bg, color: theme.chip }}>🎯 {card.mission}</p>
        </div>
        <div className="flex w-[34px] shrink-0 items-center justify-center border-r-[3px] border-dashed" style={{ borderColor: theme.border, background: theme.light }}>
          <span className="text-[9px] font-black tracking-widest" style={{ color: theme.chip, writingMode: "vertical-rl" }}>✂ نبراس</span>
        </div>
      </div>
    );
  }

  /* 🁣 حجر دومينو بوجهين */
  if (card.shape === "domino" && card.body.length >= 2) {
    const faceA = card.body.find((l) => l.startsWith("الوجه الأول")) ?? card.body[0]!;
    const faceB = card.body.find((l) => l.startsWith("الوجه الثاني")) ?? card.body[1]!;
    const clean = (s: string) => s.replace(/^الوجه (الأول|الثاني)\s*:?\s*/, "");
    return (
      <div className="flex h-full flex-col rounded-xl border-[3px]" style={{ borderColor: theme.border, background: "#fff" }}>
        <div className="flex flex-1 items-center justify-center p-2.5 text-center">
          <p className="text-[12px] font-bold leading-7 text-ink-900">{clean(faceA)}</p>
        </div>
        <div className="relative mx-4 flex items-center justify-center border-t-[3px]" style={{ borderColor: theme.border }}>
          <span className="absolute -top-[7px] size-3.5 rounded-full border-2" style={{ borderColor: theme.border, background: "#fff" }} />
        </div>
        <div className="flex flex-1 items-center justify-center p-2.5 text-center">
          <p className="text-[11px] leading-6 text-ink-700">{clean(faceB)}</p>
        </div>
        <p className="border-t border-dotted px-2 py-1 text-center text-[9px] font-bold" style={{ borderColor: theme.accent, color: theme.chip }}>🎯 {card.mission}</p>
      </div>
    );
  }

  /* 🪜 سلم بدرجات متصاعدة */
  if (card.shape === "ladder") {
    return (
      <div className="h-full rounded-l-3xl rounded-r-lg border-y-[3px] border-r-[3px] border-l-[8px] p-3" style={{ borderColor: theme.border, background: "#fff" }}>
        <p className="text-center text-[13px] font-black" style={{ color: theme.chip, fontFamily: "var(--font-cairo)" }}>{card.header}</p>
        <div className="mt-1.5 space-y-1">
          {card.body.map((line, j) => (
            <p
              key={j}
              className="rounded-lg border-r-[5px] px-2 py-1 text-[11px] leading-6 text-ink-900"
              style={{ borderColor: theme.border, background: theme.light, marginRight: `${j * 10}px` }}
            >
              {line}
            </p>
          ))}
        </div>
        <p className="mt-1.5 text-center text-[10px] font-bold" style={{ color: theme.chip }}>🎯 {card.mission} · ✔ {card.check}</p>
      </div>
    );
  }

  /* ⭕ جواز محطات (بأختام) */
  if (card.shape === "station" && /جواز|مغادرة/.test(card.header)) {
    return (
      <div className="flex h-full flex-col items-center justify-center rounded-[2.5rem] border-[4px] p-3 text-center" style={{ borderColor: theme.border, background: theme.bg }}>
        <p className="text-[13px] font-black" style={{ color: theme.chip, fontFamily: "var(--font-cairo)" }}>{card.header}</p>
        <div className="mt-1 space-y-0.5">
          {card.body.map((line, j) => (
            <p key={j} className="text-[10.5px] leading-6 text-ink-900">{line}</p>
          ))}
        </div>
        <p className="text-[10px] font-bold" style={{ color: theme.chip }}>🎯 {card.mission}</p>
        <div className="mt-1.5 flex gap-2">
          {["محطة 1", "محطة 2", "محطة 3"].map((s, i) => (
            <span key={i} className="flex size-11 flex-col items-center justify-center rounded-full border-[3px] border-dashed text-[7px] font-black" style={{ borderColor: theme.border, color: theme.chip }}>
              {s}
            </span>
          ))}
        </div>
      </div>
    );
  }

  /* الشكل العام الأنيق */
  return (
    <div
      className={shape.container}
      style={{
        borderColor: theme.border,
        background: theme.bg,
        minHeight: card.shape === "circle" ? "150px" : "120px",
      }}
    >
      {shape.badge && <span className={shape.badge} style={{ background: shape.badge.includes("rounded-full") ? theme.chip : undefined }}>{shape.label}</span>}
      <div className="flex h-full flex-col p-3.5">
        <div className="flex items-center justify-center gap-2">
          <p className="text-center text-[13.5px] font-black" style={{ color: theme.chip, fontFamily: "var(--font-cairo)" }}>
            {card.header}
          </p>
          {card.tag && (
            <span className="rounded-full px-2 py-0.5 text-[9px] font-black text-white" style={{ background: theme.border }}>{card.tag}</span>
          )}
        </div>
        <div className="mt-1.5 space-y-1 text-center">
          {card.body.map((line, j) => (
            <p key={j} className="text-[12px] leading-7 text-ink-900">{line}</p>
          ))}
        </div>
        <p className="mt-1.5 rounded-lg px-2 py-1 text-center text-[11.5px] font-bold leading-6" style={{ background: "#fff", color: theme.chip }}>
          🎯 {card.mission}
        </p>
        <p className="mt-auto border-t border-dotted pt-1 text-center text-[10px] font-bold" style={{ borderColor: theme.accent, color: theme.chip }}>
          ✔ {card.check}
        </p>
      </div>
    </div>
  );
}

/* ═══ شبكة الكلمات المتقاطعة ═══ */
function CrosswordView({ puzzle, solved, theme, cell = 26 }: { puzzle: CrosswordPuzzle; solved?: boolean; theme: (typeof THEME)[string]; cell?: number }) {
  return (
    <div className="mt-3 flex flex-wrap items-start justify-center gap-5">
      <div dir="rtl" className="inline-grid gap-[2.5px]" style={{ gridTemplateColumns: `repeat(${puzzle.cols}, ${cell}px)` }}>
        {puzzle.cells.map((row, r) =>
          row.map((ch, c) => {
            if (ch === null) return <span key={`${r}-${c}`} style={{ width: cell, height: cell }} />;
            if (ch === " ") return <span key={`${r}-${c}`} className="rounded-[3px]" style={{ width: cell, height: cell, background: theme.border }} />;
            return (
              <span
                key={`${r}-${c}`}
                className="relative flex items-center justify-center rounded-[3px] border-2 font-black"
                style={{ width: cell, height: cell, borderColor: theme.border, background: solved ? theme.light : "#fff", fontSize: cell * 0.5, color: theme.chip }}
              >
                {puzzle.numbers[r]?.[c] ? (
                  <span className="absolute right-[2px] top-0 text-[7.5px] font-black leading-none" style={{ color: theme.chip }}>
                    {puzzle.numbers[r]![c]}
                  </span>
                ) : null}
                {solved ? ch : ""}
              </span>
            );
          }),
        )}
      </div>
      <div className="min-w-[190px] max-w-[46%] flex-1">
        <p className="text-[11.5px] font-black" style={{ color: theme.chip }}>🔵 أفقي (من اليمين إلى اليسار):</p>
        {puzzle.entries.filter((e) => e.dir === "across").map((e, i) => (
          <p key={i} className="text-[11px] leading-6 text-ink-900">
            <b style={{ color: theme.chip }}>{e.num}.</b> {e.clue.slice(0, 85)}… <span className="text-[9px] font-bold text-ink-400">({e.answer.replace(/\s/g, "").length} حروف)</span>
          </p>
        ))}
        <p className="mt-1.5 text-[11.5px] font-black" style={{ color: theme.chip }}>🟢 عمودي (من الأعلى إلى الأسفل):</p>
        {puzzle.entries.filter((e) => e.dir === "down").map((e, i) => (
          <p key={i} className="text-[11px] leading-6 text-ink-900">
            <b style={{ color: theme.chip }}>{e.num}.</b> {e.clue.slice(0, 85)}… <span className="text-[9px] font-bold text-ink-400">({e.answer.replace(/\s/g, "").length} حروف)</span>
          </p>
        ))}
      </div>
    </div>
  );
}

/* ═══ عارض تمرين واحد ═══ */
function starsFor(kind: WorksheetItem["kind"]): number {
  if (kind === "fill" || kind === "tf" || kind === "bank") return 1;
  if (kind === "task") return 3;
  return 2;
}

function Stars({ n, chip }: { n: number; chip: string }) {
  if (n <= 0) return null;
  return (
    <span className="text-[8px] leading-none" style={{ color: chip }} aria-label={`مستوى ${n}`}>
      {"★".repeat(n)}
    </span>
  );
}

function Item({ item, theme }: { item: WorksheetItem; theme: (typeof THEME)[string] }) {
  if (item.kind === "bank") {
    return (
      <div className="mt-1.5 flex flex-wrap justify-center gap-1.5 rounded-xl p-2" style={{ background: theme.light }}>
        <span className="w-full text-center text-[10px] font-black text-ink-500">🏦 رصيد المفاهيم (استعن به في التمارين):</span>
        {item.words.map((w, i) => (
          <span
            key={i}
            className="rounded-full border-2 px-2.5 py-0.5 text-[12px] font-bold text-ink-800"
            style={{ borderColor: theme.accent, background: "#fff" }}
          >
            {w}
          </span>
        ))}
      </div>
    );
  }

  if (item.kind === "fill") {
    return (
      <p className="mt-2 flex flex-wrap items-baseline gap-1 text-[13px] leading-9 text-ink-900">
        <span className="font-black" style={{ color: theme.chip }}>{item.n}.</span>
        <Stars n={starsFor(item.kind)} chip={theme.chip} />
        <span>{item.before}</span>
        <span
          className="mx-1 inline-block border-b-[3px] border-dotted"
          style={{ borderColor: theme.chip, minWidth: "90px", minHeight: "18px" }}
          aria-label="فراغ"
        />
        <span>{item.after}</span>
      </p>
    );
  }

  if (item.kind === "tf") {
    return (
      <div className="mt-2 flex items-start gap-2">
        <span className="mt-1.5 shrink-0 text-[13px] font-black" style={{ color: theme.chip }}>{item.n}.</span>
        <Stars n={starsFor(item.kind)} chip={theme.chip} />
        <p className="flex-1 text-[13px] leading-8 text-ink-900">{item.text}</p>
        <div className="mt-0.5 flex shrink-0 gap-1.5">
          <span className="flex size-7 items-center justify-center rounded-lg border-2 text-[11px] font-black" style={{ borderColor: theme.border }}>صح</span>
          <span className="flex size-7 items-center justify-center rounded-lg border-2 text-[11px] font-black" style={{ borderColor: theme.border }}>خطأ</span>
        </div>
      </div>
    );
  }

  if (item.kind === "mcq") {
    const letters = ["أ", "ب", "ج", "د"];
    return (
      <div className="mt-2.5">
        <p className="text-[13px] font-bold leading-8 text-ink-900">
          <span className="font-black" style={{ color: theme.chip }}>{item.n}.</span>{" "}
          <Stars n={starsFor(item.kind)} chip={theme.chip} /> {item.text}
        </p>
        <div className="mt-1 grid grid-cols-2 gap-1.5 pr-5">
          {item.options.map((opt, i) => (
            <p
              key={i}
              className="flex items-center gap-1.5 rounded-lg border-2 px-2 py-1 text-[12px] leading-6 text-ink-800"
              style={{ borderColor: theme.accent, background: i % 2 === 0 ? "#fff" : theme.bg }}
            >
              <span
                className="flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] font-black text-white"
                style={{ background: theme.chip }}
              >
                {letters[i]}
              </span>
              {opt}
            </p>
          ))}
        </div>
      </div>
    );
  }

  if (item.kind === "match") {
    return (
      <div className="mt-2.5">
        <p className="text-[13px] font-bold leading-8 text-ink-900">
          <span className="font-black" style={{ color: theme.chip }}>{item.n}.</span>{" "}
          <Stars n={starsFor(item.kind)} chip={theme.chip} /> أصل بخط بين كل عنصر وما يناسبه:
        </p>
        <div className="mt-1.5 grid grid-cols-2 gap-3 pr-5">
          <div className="space-y-1.5">
            {item.left.map((l, i) => (
              <div key={i} className="flex items-center gap-1.5 rounded-lg border-2 px-2 py-1.5 text-[12px] font-bold text-ink-800" style={{ borderColor: theme.border, background: "#fff" }}>
                <span className="size-2.5 shrink-0 rounded-full" style={{ background: theme.chip }} />
                {l}
              </div>
            ))}
          </div>
          <div className="space-y-1.5">
            {item.right.map((r, i) => (
              <div key={i} className="flex items-center gap-1.5 rounded-lg border-2 px-2 py-1.5 text-[12px] text-ink-700" style={{ borderColor: theme.accent, background: theme.bg }}>
                <span className="size-2.5 shrink-0 rounded-full" style={{ background: theme.border }} />
                {r}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (item.kind === "clue") {
    return (
      <div className="mt-2.5">
        <p className="text-[13px] font-bold leading-8 text-ink-900">
          <span className="font-black" style={{ color: theme.chip }}>{item.n}.</span>{" "}
          <Stars n={starsFor(item.kind)} chip={theme.chip} /> {item.clue}…
        </p>
        <div className="mt-1.5 flex flex-row-reverse justify-end gap-1 pr-5" dir="rtl">
          {Array.from({ length: Math.min(item.letters, 14) }).map((_, i) => (
            <span key={i} className="size-7 rounded-md border-2" style={{ borderColor: theme.border, background: theme.bg }} aria-hidden />
          ))}
          {item.letters > 14 && <span className="text-[11px] font-bold text-ink-500">+{item.letters - 14}</span>}
        </div>
      </div>
    );
  }

  /* question / task */
  const lines = item.kind === "question" || item.kind === "task" ? item.lines : 2;
  return (
    <div className="mt-2.5">
      <p className="text-[13px] font-bold leading-8 text-ink-900">
        <span className="font-black" style={{ color: theme.chip }}>{item.n}.</span>{" "}
        <Stars n={starsFor(item.kind)} chip={theme.chip} />
        {item.kind === "task" && <span className="rounded px-1.5 py-0.5 text-[11px] font-black text-white" style={{ background: theme.chip }}>✍️ أنتج</span>}{" "}
        {item.text}
      </p>
      <div className="mt-1.5 space-y-[1.35rem] pr-5">
        {Array.from({ length: lines }).map((_, i) => (
          <div key={i} className="border-b border-dotted border-gray-400" aria-hidden />
        ))}
      </div>
    </div>
  );
}

/* ═══ ورقة العمل: أقسام + تمارين + مسارات الصعوبة ═══ */
function Worksheet({ sections, type, title, intro, theme, puzzle }: {
  sections: WorksheetSection[];
  type: string;
  title: string;
  intro: string;
  theme: (typeof THEME)[string];
  puzzle?: CrosswordPuzzle | null;
}) {
  return (
    <div>
      <div className="rounded-lg px-3 py-2 text-center text-[14px] font-black text-white" style={{ background: theme.chip }}>{title}</div>
      <p className="mt-1.5 text-center text-[11px] font-bold text-ink-500">{intro}</p>
      <p className="mt-1 text-center text-[10.5px] font-bold text-ink-500">
        مسارات الصعوبة: <span style={{ color: theme.chip }}>★ دعم</span> · <span style={{ color: theme.chip }}>★★ إتقان</span> · <span style={{ color: theme.chip }}>★★★ تحدٍّ</span> — اختر مسارك وارتقِ
      </p>
      <p className="mt-1 text-center text-[11px] font-bold text-ink-500">
        الاسم: …………………… · القسم: ……… · المجموعة: ………
        {type === "treasureMap" && " · 🎫 اسم فريق البحث: ………"}
      </p>
      {sections.map((sec, i) => (
        <div
          key={i}
          className="mt-4 rounded-2xl border-2 p-3"
          style={{ borderColor: i === sections.length - 1 && type === "treasureMap" ? "#c9a227" : theme.accent, background: i % 2 === 0 ? "#fff" : theme.bg }}
        >
          <p className="text-[14px] font-black" style={{ color: theme.chip, fontFamily: "var(--font-cairo)" }}>
            {i === sections.length - 1 && type === "treasureMap" ? "💎 " : ""}{sec.header}
          </p>
          {sec.hint && <p className="mt-0.5 text-[10.5px] font-bold text-ink-500">💡 {sec.hint}</p>}
          {i === 0 && puzzle && type === "crossword" && <CrosswordView puzzle={puzzle} theme={theme} />}
          {sec.items.map((it, j) => (
            <Item key={j} item={it} theme={theme} />
          ))}
          {sec.items.length === 0 && (
            <div className="mt-2 space-y-[1.3rem]">
              {Array.from({ length: 3 }).map((_, k) => <div key={k} className="border-b border-dotted border-gray-400" aria-hidden />)}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

/* ═══ دينار المعرفة — عملات قابلة للقص ═══ */
function KnowledgeCoins({ theme }: { theme: (typeof THEME)[string] }) {
  const coins = [5, 5, 10, 10, 10, 20];
  return (
    <div className="mt-5 rounded-2xl border-[3px] border-dashed p-3" style={{ borderColor: theme.border, background: "#fff" }}>
      <p className="text-center text-[12px] font-black" style={{ color: theme.chip }}>
        ✂️ دينار المعرفة — تُقص وتُمنح عن كل إجابة صحيحة (تعزيز فوري هادئ)
      </p>
      <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
        {coins.map((v, i) => (
          <div
            key={i}
            className="flex size-[58px] flex-col items-center justify-center rounded-full border-[3px] border-double"
            style={{ borderColor: theme.border, background: v === 20 ? theme.light : theme.bg }}
          >
            <span className="text-[15px] font-black leading-none" style={{ color: theme.chip }}>{v}</span>
            <span className="text-[6.5px] font-black" style={{ color: theme.chip }}>دينار المعرفة</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ═══ بطاقة جيب الأستاذ ═══ */
function PocketCard({ kit, theme }: { kit: StrategyKit; theme: (typeof THEME)[string] }) {
  return (
    <div className="mx-auto max-w-[430px] rounded-2xl border-[3px] p-3.5" style={{ borderColor: theme.border, background: "#fff" }}>
      <div className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-white" style={{ background: theme.chip }}>
        <p className="text-[12.5px] font-black">📇 بطاقة جيب الأستاذ(ة)</p>
        <p className="truncate text-[9px] font-bold opacity-90">{kit.lesson.subject} · {kit.lesson.level}</p>
      </div>
      <p className="mt-1.5 text-center text-[13px] font-black text-ink-900">{kit.lesson.title}</p>
      {kit.pocket.dates.length > 0 && (
        <div className="mt-2">
          <p className="text-[10.5px] font-black" style={{ color: theme.chip }}>⏱ تواريخ لا أخطئ فيها:</p>
          {kit.pocket.dates.map((d, i) => (
            <p key={i} className="text-[10.5px] leading-6 text-ink-800">• <b>{d.year}</b> — {d.event}</p>
          ))}
        </div>
      )}
      {kit.pocket.definitions.length > 0 && (
        <div className="mt-1.5">
          <p className="text-[10.5px] font-black" style={{ color: theme.chip }}>📖 تعريفات جاهزة:</p>
          {kit.pocket.definitions.map((d, i) => (
            <p key={i} className="text-[10px] leading-5 text-ink-800">• <b>{d.term}:</b> {d.text.slice(0, 90)}{d.text.length > 90 ? "…" : ""}</p>
          ))}
        </div>
      )}
      {kit.pocket.warnings.length > 0 && (
        <div className="mt-1.5 rounded-lg px-2 py-1" style={{ background: theme.light }}>
          <p className="text-[10px] font-black" style={{ color: theme.chip }}>⚠️ انتبه للأخطاء الشائعة:</p>
          {kit.pocket.warnings.map((w, i) => (
            <p key={i} className="text-[9.5px] leading-5 text-ink-800">• {w}</p>
          ))}
        </div>
      )}
      <p className="mt-1.5 border-t border-dotted pt-1 text-center text-[8.5px] font-bold text-ink-400" style={{ borderColor: theme.accent }}>
        {kit.sourceLabel ? `المصدر: ${kit.sourceLabel}` : "من مراجع الوضعية"} · نبراس
      </p>
    </div>
  );
}

export default async function StrategyKitPage({
  searchParams,
}: {
  searchParams: Promise<{ strategy?: string; title?: string; subject?: string; level?: string; segment?: string }>;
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
      segment: q.segment,
    });
  } catch {
    notFound();
  }
  const theme = THEME[kit.family] ?? THEME["تدعيمية"]!;
  const teacherName = [user.firstName, user.lastName].filter(Boolean).join(" ") || undefined;
  const serial = serialOf(`${kit.lesson.title}${kit.strategyId}`);
  const itemCount = kit.worksheet.sections.reduce((n, s) => n + s.items.length, 0);
  const familyIcon = FAMILY_ICON[kit.family] ?? "📘";
  const showTimeline = kit.strategyId === "human_timeline" && kit.timeline.length >= 3;
  const pocketReady = kit.pocket.dates.length + kit.pocket.definitions.length + kit.pocket.warnings.length > 0;

  return (
    <div data-paper className={`${amiri.variable} min-h-screen bg-sand-100 py-6 print:bg-white print:py-0`} dir="rtl">
      <div className="mx-auto max-w-[820px] px-4 print:max-w-none print:px-0">
        <PrintTrigger className="mb-4" title={`عدة ${kit.strategyName} — ${kit.lesson.title}`} />

        {/* ═══ 0) غلاف العدة ═══ */}
        <div className="print-sheet rounded-2xl border border-sand-200 bg-white p-8 shadow-soft" style={{ fontFamily: "var(--font-amiri), serif" }}>
          <GovHeader teacher={{ name: teacherName, wilaya: user.wilaya, school: user.school }} />
          <div className="mt-6 flex flex-col items-center text-center">
            <span className="text-5xl">{familyIcon}</span>
            <p className="mt-2 text-[13px] font-black tracking-wide text-ink-500">عدة توظيف الاستراتيجية — جاهزة للطباعة والقص</p>
            <h1 className="mt-2 text-[30px] font-black leading-snug" style={{ color: theme.chip }}>{kit.strategyName}</h1>
            <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
              <span className="rounded-full px-3 py-1 text-[11px] font-black text-white" style={{ background: theme.chip }}>{kit.lesson.subject}</span>
              <span className="rounded-full border-2 px-3 py-1 text-[11px] font-black" style={{ borderColor: theme.border, color: theme.chip }}>{kit.lesson.level}</span>
              {q.segment && <span className="rounded-full border-2 border-dashed px-3 py-1 text-[11px] font-black text-ink-600" style={{ borderColor: theme.accent }}>{q.segment}</span>}
            </div>
            <p className="mt-4 max-w-[90%] text-[17px] font-black leading-relaxed text-ink-900">الوضعية: «{kit.lesson.title}»</p>
            {kit.sourceLabel && (
              <p className="mt-2 rounded-lg border-2 border-dashed px-3 py-1.5 text-[10.5px] font-bold text-ink-600" style={{ borderColor: theme.accent, background: theme.light }}>
                📚 محتوى هذه العدة مستمد من: {kit.sourceLabel}
              </p>
            )}
          </div>
          <div className="mx-auto mt-6 max-w-[430px] rounded-2xl border-2 p-3.5" style={{ borderColor: theme.border, background: theme.bg }}>
            <p className="text-center text-[12px] font-black" style={{ color: theme.chip }}>📦 في هذه العدة</p>
            <ul className="mt-1.5 space-y-1 text-[12px] leading-7 text-ink-800">
              <li>① ملصق السبورة بالمؤقت الزمني ومعطيات اليوم</li>
              <li>② {kit.studentCards.length} بطاقات متعلمين بهوية بصرية — تُقص وتوزع</li>
              <li>③ ورقة عمل بـ{itemCount} تمارين متدرجة (★ دعم · ★★ إتقان · ★★★ تحدٍّ)</li>
              <li>④ دينار المعرفة: 6 عملات تعزيز قابلة للقص</li>
              {showTimeline && <li>⑤ شريط الخط الزمني — يُلصق على جدار القسم</li>}
              {pocketReady && <li>بطاقة جيب الأستاذ(ة): التواريخ الحرجة بين يديك</li>}
              <li>سلم التصحيح — ورقة مستقلة تُقص قبل التوزيع{kit.worksheet.puzzle ? " + حل الشبكة المتقاطعة" : ""}</li>
            </ul>
          </div>
          <p className="mt-5 text-center text-[10px] font-bold text-ink-400">
            اطبع ما تحتاجه فقط من صفحات الطباعة · نبراس — منصة الأستاذ الجزائري للتعليم المتوسط
          </p>
          <FormalFooter />
        </div>

        {/* ═══ 1) ملصق السبورة ═══ */}
        <div className="print-break" />
        <div className="print-sheet mt-5 rounded-2xl border border-sand-200 bg-white p-8 shadow-soft print:mt-0" style={{ fontFamily: "var(--font-amiri), serif" }}>
          <GovHeader teacher={{ name: teacherName, wilaya: user.wilaya, school: user.school }} />
          <div className="mt-3 flex items-center justify-between gap-2">
            <div className="rounded-xl px-4 py-3 text-center text-white" style={{ background: theme.chip, fontFamily: "var(--font-cairo)" }}>
              <p className="text-[15px] font-black">📌 {kit.strategyName}</p>
              <p className="text-[10px] font-bold opacity-90">مادة {kit.lesson.subject} · {kit.lesson.level}</p>
            </div>
            {kit.sourceLabel && (
              <p className="max-w-[46%] rounded-lg border-2 border-dashed px-2.5 py-1.5 text-center text-[10px] font-bold leading-5 text-ink-600" style={{ borderColor: theme.accent, background: theme.light }}>
                📚 محتوى العدة مستمد من: {kit.sourceLabel}
              </p>
            )}
          </div>
          <h1 className="mt-4 text-center text-[22px] font-black leading-relaxed" style={{ color: theme.chip }}>{kit.lesson.title}</h1>

          {/* المؤقت البصري */}
          <div className="mx-auto mt-4 flex flex-wrap items-center justify-center gap-2">
            {kit.board.steps.map((step, i) => (
              <div key={i} className="flex items-center gap-1.5">
                <div
                  className="flex flex-col items-center justify-center rounded-full border-[4px]"
                  style={{ borderColor: theme.border, background: i === 0 ? theme.light : "#fff", width: "62px", height: "62px" }}
                >
                  <span className="text-[15px] font-black" style={{ color: theme.chip }}>{step.minutes}د</span>
                  <span className="text-[9px] font-bold text-ink-500">خطوة {i + 1}</span>
                </div>
                {i < kit.board.steps.length - 1 && <span className="text-[16px]" style={{ color: theme.accent }}>←</span>}
              </div>
            ))}
          </div>

          <p className="mt-4 rounded-lg border-[3px] p-3 text-center text-[14px] font-bold leading-8" style={{ borderColor: theme.accent, background: theme.bg }}>
            {kit.board.mission}
          </p>

          {/* المعطيات المستهدفة من المذكرة */}
          {kit.board.targets.length > 0 && (
            <div className="mt-3 rounded-xl border-2 p-3" style={{ borderColor: theme.border, background: "#fff" }}>
              <p className="text-center text-[12px] font-black" style={{ color: theme.chip }}>🎯 معطيات اليوم المستهدفة (من المذكرة)</p>
              <ul className="mt-1.5 space-y-1">
                {kit.board.targets.map((t, i) => (
                  <li key={i} className="flex items-start gap-1.5 text-[12.5px] leading-7 text-ink-800">
                    <span className="mt-[9px] size-1.5 shrink-0 rounded-full" style={{ background: theme.chip }} />
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          )}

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
          {kit.teacherNotes.length > 0 && (
            <div className="mt-2 rounded-lg border-2 border-dashed p-2.5" style={{ borderColor: theme.accent }}>
              <p className="text-[11px] font-black text-ink-600">🧭 تلميحات الأستاذ(ة): ماذا أفعل لو…؟</p>
              {kit.teacherNotes.map((t, i) => (
                <p key={i} className="mt-1 text-[11.5px] leading-6 text-ink-700">• {t}</p>
              ))}
            </div>
          )}
          <FormalFooter />
        </div>

        {/* ═══ 2) بطاقات المتعلمين — بهوية بصرية ═══ */}
        <div className="print-break" />
        <div className="print-sheet mt-5 rounded-2xl border border-sand-200 bg-white p-6 shadow-soft print:mt-0" style={{ fontFamily: "var(--font-amiri), serif" }}>
          <p className="text-center text-[13px] font-black text-ink-500">✂️ بطاقات المتعلمين — تُقص وتوزع (كل بطاقة تحمل مهمة ومعطيات من مذكرة الدرس)</p>
          <div className="mt-3 grid grid-cols-2 gap-3">
            {kit.studentCards.map((card, i) => (
              <div key={i} className="relative" style={{ minHeight: card.shape === "circle" ? "150px" : "120px" }}>
                <span className="absolute -top-1 left-1 z-10 text-[9px] text-ink-300 select-none" aria-hidden>✂</span>
                <CardVisual card={card} theme={theme} serial={serial} />
              </div>
            ))}
          </div>
        </div>

        {/* ═══ 3) ورقة العمل + دينار المعرفة ═══ */}
        <div className="print-break" />
        <div className="print-sheet mt-5 rounded-2xl border border-sand-200 bg-white p-8 shadow-soft print:mt-0" style={{ fontFamily: "var(--font-amiri), serif" }}>
          <GovHeader teacher={{ name: teacherName, wilaya: user.wilaya, school: user.school }} />
          <Worksheet
            sections={kit.worksheet.sections}
            type={kit.worksheet.type}
            title={kit.worksheet.title}
            intro={kit.worksheet.intro}
            theme={theme}
            puzzle={kit.worksheet.puzzle}
          />
          <KnowledgeCoins theme={theme} />
          <p className="mt-4 rounded-lg border p-2 text-center text-[12px] font-bold" style={{ borderColor: theme.accent, background: theme.bg }}>
            📋 {kit.assessmentStrip}
          </p>
          <p className="mt-3 text-center text-[11px] font-bold text-ink-500">توقيع الأستاذ(ة): .................... · توقيع الولي(ة): ....................</p>
          <FormalFooter />
        </div>

        {/* ═══ 4) شريط الخط الزمني (للاستراتيجيات الزمنية) ═══ */}
        {showTimeline && (
          <>
            <div className="print-break" />
            <div className="print-sheet mt-5 rounded-2xl border border-sand-200 bg-white p-6 shadow-soft print:mt-0" style={{ fontFamily: "var(--font-amiri), serif" }}>
              <p className="text-center text-[14px] font-black" style={{ color: theme.chip }}>📅 شريط الخط الزمني — «{kit.lesson.title}»</p>
              <p className="mt-1 text-center text-[10.5px] font-bold text-ink-500">✂️ يُقص ويُلصق على جدار القسم — كل متعلم يقف عند حدثه ويرويه</p>
              <div className="mt-4 flex flex-wrap items-stretch justify-center gap-1">
                {kit.timeline.map((t, i) => (
                  <div key={i} className="flex items-center gap-1">
                    <div
                      className="flex w-[120px] flex-col items-center justify-center rounded-xl border-[3px] p-2 text-center"
                      style={{ borderColor: theme.border, background: i % 2 === 0 ? theme.bg : theme.light }}
                    >
                      <span className="text-[16px] font-black" style={{ color: theme.chip }}>{t.year}</span>
                      <span className="mt-0.5 text-[9px] font-bold leading-4 text-ink-800">{t.event.length > 60 ? t.event.slice(0, 60) + "…" : t.event}</span>
                    </div>
                    {i < kit.timeline.length - 1 && <span className="text-[16px]" style={{ color: theme.accent }}>←</span>}
                  </div>
                ))}
              </div>
              <div className="mx-auto mt-4 max-w-[420px] rounded-xl border-2 border-dashed p-2.5 text-center" style={{ borderColor: theme.accent }}>
                <p className="text-[10.5px] font-bold text-ink-600">🏠 ما بعد القسم: ألصق الشريط في دفترك وأضف سهمًا لحدث تتوقعه بعده — علّل توقعك</p>
              </div>
              <FormalFooter />
            </div>
          </>
        )}

        {/* ═══ 5) بطاقة جيب الأستاذ ═══ */}
        {pocketReady && (
          <>
            <div className="print-break" />
            <div className="print-sheet mt-5 rounded-2xl border border-sand-200 bg-white p-6 shadow-soft print:mt-0" style={{ fontFamily: "var(--font-amiri), serif" }}>
              <p className="text-center text-[12px] font-black text-ink-500">📇 بطاقة جيب الأستاذ(ة) — ثلاث نسخ: لك ولمفتشك ولزميلك ✂</p>
              <div className="mt-3 space-y-4">
                {[0, 1, 2].map((i) => (
                  <div key={i}>
                    {i > 0 && <div className="mb-4 border-t-[3px] border-dashed" style={{ borderColor: theme.accent }} aria-hidden />}
                    <PocketCard kit={kit} theme={theme} />
                  </div>
                ))}
              </div>
              <FormalFooter />
            </div>
          </>
        )}

        {/* ═══ 6) سلم التصحيح — للأستاذ(ة) ═══ */}
        {kit.worksheet.answerKey.length > 0 && (
          <>
            <div className="print-break" />
            <div className="print-sheet mt-5 rounded-2xl border-2 border-dashed bg-white p-8 shadow-soft print:mt-0" style={{ fontFamily: "var(--font-amiri), serif", borderColor: theme.border }}>
              <div className="mx-auto max-w-[560px] rounded-2xl p-4" style={{ background: theme.light }}>
                <p className="text-center text-[16px] font-black" style={{ color: theme.chip, fontFamily: "var(--font-cairo)" }}>
                  🔑 سلم التصحيح — خاص بالأستاذ(ة)
                </p>
                <p className="mt-1 text-center text-[11px] font-bold text-ink-600">
                  {kit.worksheet.title} · استراتيجية «{kit.strategyName}»
                  {kit.sourceLabel ? ` · المعطيات من ${kit.sourceLabel}` : ""}
                </p>
                {kit.worksheet.puzzle && (
                  <div className="mt-3 rounded-xl bg-white p-2.5">
                    <p className="text-center text-[11px] font-black" style={{ color: theme.chip }}>حل الشبكة المتقاطعة:</p>
                    <CrosswordView puzzle={kit.worksheet.puzzle} solved theme={theme} cell={20} />
                  </div>
                )}
                <div className="mt-3 space-y-1.5">
                  {kit.worksheet.answerKey.map((k, i) => (
                    <p key={i} className="flex items-start gap-2 rounded-lg bg-white px-2.5 py-1.5 text-[12.5px] leading-7 text-ink-900">
                      <span
                        className="flex min-w-6 shrink-0 items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-black text-white"
                        style={{ background: theme.chip }}
                      >
                        {k.label}
                      </span>
                      {k.answer}
                    </p>
                  ))}
                </div>
                <p className="mt-3 border-t-2 border-dashed pt-2 text-center text-[11px] font-bold text-ink-500" style={{ borderColor: theme.accent }}>
                  ✂️ تُقص هذه الورقة قبل توزيع أوراق العمل على المتعلمين
                </p>
              </div>
              <FormalFooter />
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export const dynamic = "force-dynamic";
