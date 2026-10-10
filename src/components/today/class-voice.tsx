/* ============================================================
 * صوت القسم — نقرة الثلاثين ثانية بعد الحصة
 * ------------------------------------------------------------
 * بعد كل حصة: مزاج واحد + سطر واحد اختياري. يُحفظ في meta.classVoice
 * ويعرضه نبراس صباح الغد على حصة نفس القسم/المادة: «آخر مرة تعثرنا
 * في كذا — ابدأ اليوم بمراجعة خمس دقائق». ذاكرة تربوية لا دفتر درجات.
 * ============================================================ */
"use client";

import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form-controls";
import { api } from "@/lib/api-client";
import { useToast } from "@/components/ui/toast";

export type ClassVoice = { date: string; mood: "سرائر" | "تمام" | "متعثر"; note?: string };

const MOODS: { key: ClassVoice["mood"]; face: string; hint: string }[] = [
  { key: "سرائر", face: "🙂", hint: "فهموا ومشوا" },
  { key: "تمام", face: "😐", hint: "ما شاء الله — ولا حاجة" },
  { key: "متعثر", face: "🧗", hint: "وقفنا في موطن" },
];

export function ClassVoiceTap({ lessonId, meta }: { lessonId: string; meta: Record<string, unknown> }) {
  const [mood, setMood] = React.useState<ClassVoice["mood"] | null>(null);
  const [note, setNote] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const qc = useQueryClient();
  const { push } = useToast();
  const voices: ClassVoice[] = Array.isArray(meta?.classVoice) ? meta.classVoice : [];
  const last = voices[voices.length - 1];

  async function save() {
    if (!mood) return;
    setBusy(true);
    try {
      const next: ClassVoice = { date: new Date().toISOString().slice(0, 10), mood, note: note.trim() || undefined };
      await api(`/api/lessons/${lessonId}`, {
        method: "PATCH",
        body: JSON.stringify({ meta: { ...meta, classVoice: [...voices, next] } }),
      });
      push({ tone: "success", title: "سُمع صوت القسم — غدًا نبدأ منه" });
      qc.invalidateQueries();
      setMood(null); setNote("");
    } catch {
      push({ tone: "error", title: "تعذّر الحفظ — حاول مجددًا" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border border-sand-300 bg-sand-50 p-4">
      <p className="text-sm font-black text-ink-900">🗣 صوت القسم — ثلاثون ثانية بعد الحصة</p>
      {last && (
        <p className="mt-1 text-xs text-ink-600">
          آخر صوت ({last.date}): {last.mood}
          {last.note ? ` — «${last.note}»` : ""}
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {MOODS.map((m) => (
          <button
            key={m.key}
            type="button"
            onClick={() => setMood(m.key)}
            aria-pressed={mood === m.key}
            className={`min-h-11 rounded-xl border px-4 py-2 text-sm font-bold transition-colors ${
              mood === m.key ? "border-brand-700 bg-brand-700 text-white" : "border-sand-300 bg-white text-ink-700 hover:bg-brand-50"
            }`}
          >
            {m.face} {m.key}
            <span className="ms-1 text-[10px] font-normal opacity-80">{m.hint}</span>
          </button>
        ))}
      </div>
      {mood && (
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <Input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="سطر واحد: أين تعثروا؟ (اختياري)"
            aria-label="ملاحظة صوت القسم"
          />
          <Button onClick={save} loading={busy} className="min-h-11 shrink-0">
            حفظ الصوت
          </Button>
        </div>
      )}
    </div>
  );
}

/** آخر صوت لقسم+مادة عبر كل الدروس — لعرضه في شاشة الصباح */
export function lastVoiceFor(
  lessons: { meta?: Record<string, unknown> | null }[],
  section: string,
  day: number | undefined,
  startTime: string,
): { voice: ClassVoice; lessonTitle: string } | null {
  let best: { voice: ClassVoice; lessonTitle: string } | null = null;
  for (const l of lessons) {
    const m = (l.meta ?? {}) as Record<string, unknown>;
    const pl = (m.placement ?? {}) as Record<string, unknown>;
    if (pl.section !== section) continue;
    if (day !== undefined && pl.day !== day) continue;
    if (pl.startTime !== startTime) continue;
    const vs: ClassVoice[] = Array.isArray(m.classVoice) ? m.classVoice : [];
    const v = vs[vs.length - 1];
    if (v && (!best || v.date >= best.voice.date)) best = { voice: v, lessonTitle: String(m.title ?? "") };
  }
  return best;
}
