"use client";

/* ============================================================
 * وضع اللعب — البطاقة الاستراتيجية حيّة في القسم
 * ------------------------------------------------------------
 * كومة بطاقات مقلوبة ← سحب ← قلب ← مهمة مؤقّتة ← «أنجزنا» ←
 * التالية… ثم شاشة ختام بالسؤال الخطّاف. تعمل على حاسوب القسم
 * المسقِط وعلى هاتف الأستاذ؛ النقر كافٍ (السحب اختياري باللمس).
 * بلا ذكاء اصطناعي: كل شيء من محتوى البطاقة المعتمدة.
 * ============================================================ */
import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import { api } from "@/lib/api-client";
import { activeCardContentSchema } from "@/schemas/active-learning";

const GREEN = "#14532d";
const AMBER = "#92400e";
const SAND = "#f3ead9";

export default function PlayPage() {
  const { cardId } = useParams<{ cardId: string }>();
  const { data } = useQuery({
    queryKey: ["resource", "active_card", cardId],
    queryFn: () => api<{ resource: { content: unknown; title: string } }>(`/api/resources/active_card/${cardId}`),
  });
  const parsed = data?.resource ? activeCardContentSchema.safeParse(data.resource.content) : null;
  const card = parsed?.success ? parsed.data : null;

  const [idx, setIdx] = React.useState(-1); /* -1 = الكومة */
  const [flipped, setFlipped] = React.useState(false);
  const [done, setDone] = React.useState<number[]>([]);
  const [secs, setSecs] = React.useState(0);
  const [running, setRunning] = React.useState(false);

  const missions = card?.learnerInstructions ?? [];
  const perMission = card ? Math.max(30, Math.round(((card.durationMin || 20) * 60) / Math.max(1, missions.length))) : 60;

  React.useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setSecs((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, [running]);

  const draw = (i: number) => {
    setIdx(i);
    setFlipped(false);
    setSecs(perMission);
    setRunning(false);
    setTimeout(() => setFlipped(true), 120);
  };
  const allDone = missions.length > 0 && done.length === missions.length;

  const mm = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

  return (
    <div dir="rtl" className="min-h-screen bg-sand-100 px-4 py-6" style={{ fontFamily: "Cairo, system-ui, sans-serif" }}>
      <div className="mx-auto flex max-w-4xl flex-col gap-5">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-amber-800">وضع اللعب — استراتيجية</p>
            <h1 className="text-3xl font-black text-ink-900">{card?.strategy ?? "…"}</h1>
          </div>
          <Link href="/today" className="min-h-11 rounded-xl bg-ink-900 px-5 py-2 text-base font-bold text-white">
            ✕ خروج
          </Link>
        </header>

        {!card ? (
          <p className="text-lg font-bold text-ink-600">جارٍ تجهيز الكومة…</p>
        ) : allDone ? (
          <div className="rounded-3xl border-4 border-green-800 bg-white p-8 text-center">
            <p className="text-4xl font-black" style={{ color: GREEN }}>🎉 أُنجزت المهام كلها</p>
            <p className="mt-3 text-2xl font-bold text-ink-800">{missions.length} بطاقة أُنجزت في حصتك</p>
            <p className="mt-5 text-2xl font-black text-amber-900">نغلق الحصة بسؤال واحد:</p>
            <p className="mt-2 text-2xl font-bold text-ink-800">«ماذا لو غاب زميلك أسبوعًا: كيف تشرح له درس اليوم في دقيقتين؟»</p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link href="/today" className="min-h-12 rounded-xl px-6 py-3 text-lg font-black text-white" style={{ background: GREEN }}>
                🗣 سجّل صوت القسم
              </Link>
              <button
                onClick={() => {
                  setDone([]);
                  setIdx(-1);
                }}
                className="min-h-12 rounded-xl border-2 border-ink-900 bg-white px-6 py-3 text-lg font-black text-ink-900"
              >
                ↺ العب مجددًا
              </button>
            </div>
          </div>
        ) : idx === -1 ? (
          <div className="rounded-3xl border-4 border-amber-800 p-8 text-center" style={{ background: SAND }}>
            <p className="text-2xl font-black text-ink-900">الكومة: {missions.length - done.length} بطاقة مقلوبة</p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              {missions.map((_, i) =>
                done.includes(i) ? (
                  <span key={i} className="flex h-24 w-16 items-center justify-center rounded-xl border-2 border-green-800 bg-green-50 text-2xl font-black" style={{ color: GREEN }}>
                    ✓
                  </span>
                ) : (
                  <button
                    key={i}
                    onClick={() => draw(i)}
                    className="h-24 w-16 rounded-xl border-2 border-ink-900 bg-ink-900 text-3xl font-black text-white transition-transform hover:-translate-y-1"
                    aria-label={`اسحب البطاقة ${i + 1}`}
                  >
                    ؟
                  </button>
                ),
              )}
            </div>
            <p className="mt-5 text-lg font-bold text-ink-700">ممثل كل مجموعة يسحب بطاقة واحدة… ثم اقرأوا المطلوب معًا.</p>
          </div>
        ) : (
          <div className="rounded-3xl border-4 border-ink-900 bg-white p-7" style={{ perspective: "1000px" }}>
            <div
              style={{
                transform: flipped ? "rotateY(0deg)" : "rotateY(90deg)",
                transition: "transform .45s",
                transformStyle: "preserve-3d",
              }}
            >
              <p className="text-sm font-black text-amber-800">
                البطاقة {idx + 1} من {missions.length}
              </p>
              <p className="mt-3 text-3xl font-black leading-snug text-ink-900">{missions[idx]}</p>
              <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className="rounded-xl bg-ink-900 px-4 py-2 text-2xl font-black text-white" dir="ltr">
                    {mm(secs)}
                  </span>
                  <button
                    onClick={() => setRunning((r) => !r)}
                    className="min-h-11 rounded-xl border-2 border-ink-900 bg-white px-5 py-2 text-lg font-black text-ink-900"
                  >
                    {running ? "⏸ إيقاف مؤقت" : "▶ ابدأ المؤقت"}
                  </button>
                </div>
                <div className="flex gap-3">
                  <button
                    onClick={() => {
                      setDone((d) => [...d, idx]);
                      setIdx(-1);
                    }}
                    className="min-h-12 rounded-xl px-6 py-3 text-lg font-black text-white"
                    style={{ background: GREEN }}
                  >
                    ✓ أنجزنا
                  </button>
                  <button
                    onClick={() => setIdx(-1)}
                    className="min-h-12 rounded-xl border-2 border-ink-900 bg-white px-5 py-3 text-lg font-black text-ink-900"
                  >
                    ← الكومة
                  </button>
                </div>
              </div>
              {secs === 0 && running ? (
                <p className="mt-4 text-xl font-black" style={{ color: AMBER }}>
                  انتهى الزمن — مجموعة أخرى تكمل؟ أم نمدد دقيقتين بحكمة الأستاذ؟
                </p>
              ) : null}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
