"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronLeft,
  ClipboardList,
  Cloud,
  CloudOff,
  Loader2,
  Smartphone,
  Users,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { CONTINUOUS_GROUPS, type StudentRow, type MarkColumn } from "@/schemas/gradebook";
import { classProgress, fieldsForStudent, liveContinuous, markingStatus, type MobileField } from "@/services/gradebook/mobile-marking";

/* ============================================================
 * التنقيط الهاتفي — تلميذ واحد في كل مرة
 * بديل الجدول الكثيف أفقياً: بطاقة رأسية + أزرار إبهام
 * الحفظ: نفس PATCH الحفظ التلقائي للدفتر (بلا خادم جديد)
 * ============================================================ */

interface Content {
  students: StudentRow[];
  columns: MarkColumn[];
}

export function MobileMarking({
  gradebookId,
  className,
  level,
  semester,
  initialContent,
}: {
  gradebookId: string;
  className: string;
  level: string;
  semester: number;
  initialContent: Content;
}) {
  const [content, setContent] = React.useState<Content>(initialContent);
  const [index, setIndex] = React.useState<number | null>(null); // null = القائمة
  const [saveState, setSaveState] = React.useState<"idle" | "saving" | "saved" | "error">("idle");
  const dirtyRef = React.useRef(false);
  const stateRef = React.useRef(content);
  stateRef.current = content;

  /* ── الحفظ التلقائي المؤجّل (نفس نمط صفحة الدفتر) ── */
  const timerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const flush = React.useCallback(async () => {
    if (!dirtyRef.current) return;
    setSaveState("saving");
    try {
      await api(`/api/gradebooks/${gradebookId}`, {
        method: "PATCH",
        body: JSON.stringify({
          className,
          level,
          semester,
          content: stateRef.current,
        }),
      });
      dirtyRef.current = false;
      setSaveState("saved");
    } catch {
      setSaveState("error");
    }
  }, [gradebookId, className, level, semester]);

  function scheduleSave() {
    dirtyRef.current = true;
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => void flush(), 900);
  }

  React.useEffect(() => {
    const onHide = () => void flush();
    window.addEventListener("beforeunload", onHide);
    return () => window.removeEventListener("beforeunload", onHide);
  }, [flush]);

  /* ── كتابة علامة ── */
  function setMark(studentId: string, field: MobileField, value: number | null) {
    setContent((prev) => ({
      ...prev,
      students: prev.students.map((s) => {
        if (s.id !== studentId) return s;
        const marks = { ...s.marks };
        if (value === null) delete marks[field.columnId];
        else marks[field.columnId] = Math.min(field.max, Math.max(0, value));
        return { ...s, marks };
      }),
      /* إن كان العمود جديداً (معرف new-*) أضفه إلى الأعمدة */
      columns: field.columnId.startsWith("new-") && !prev.columns.some((c) => c.id === field.columnId)
        ? [...prev.columns, { id: field.columnId, kind: field.kind, label: field.label } as MarkColumn]
        : prev.columns,
    }));
    scheduleSave();
  }

  function setNote(studentId: string, note: string) {
    setContent((prev) => ({
      ...prev,
      students: prev.students.map((s) => (s.id === studentId ? { ...s, note: note.slice(0, 300) } : s)),
    }));
    scheduleSave();
  }

  const students = content.students;
  const progress = classProgress(students, content.columns);
  const current = index !== null ? students[index] : null;
  const fields = current ? fieldsForStudent(current, content.columns) : [];
  const continuous = current ? liveContinuous(current, content.columns) : null;

  /* ═══ المرحلة 1: قائمة التلاميذ ═══ */
  if (!current) {
    return (
      <div className="mx-auto max-w-xl space-y-4 pb-24">
        <header className="rounded-2xl border border-brand-200 bg-gradient-to-l from-brand-50 to-sand-50 p-4">
          <h1 className="flex items-center gap-2 text-lg font-bold text-ink-900">
            <Smartphone className="size-5 text-brand-700" aria-hidden />
            التنقيط الهاتفي — {className}
          </h1>
          <p className="mt-1 text-xs text-ink-500">
            {level} · تلميذ واحد في كل مرة — الأزرار بإبهامك، والحفظ تلقائي
          </p>
          <div className="mt-3 flex items-center gap-2 text-xs font-bold">
            <span className="rounded-full bg-white px-3 py-1.5 text-emerald-700">✓ {progress.done} مكتمل</span>
            <span className="rounded-full bg-white px-3 py-1.5 text-amber-700">◐ {progress.partial} جزئي</span>
            <span className="rounded-full bg-white px-3 py-1.5 text-ink-500">○ {progress.untouched} لم يُنقّط</span>
          </div>
        </header>

        {saveState !== "idle" && <SaveBadge state={saveState} />}

        <div className="divide-y divide-sand-100 rounded-2xl border border-sand-200 bg-white">
          {students.map((s, i) => {
            const st = markingStatus(s, content.columns);
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => { setIndex(i); window.scrollTo({ top: 0 }); }}
                className="flex w-full items-center gap-3 px-4 py-3.5 text-start transition-colors hover:bg-sand-50"
              >
                <span className={`flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                  st.label === "مكتمل" ? "bg-emerald-100 text-emerald-700"
                  : st.label === "جزئي" ? "bg-amber-100 text-amber-700"
                  : "bg-sand-100 text-ink-500"
                }`}>
                  {st.label === "مكتمل" ? <Check className="size-4" aria-hidden /> : i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold text-ink-900">{s.name}</span>
                  <span className="block text-xs text-ink-500">{st.filled}/{st.total} حقلاً — {st.label}</span>
                </span>
                <ChevronLeft className="size-4 shrink-0 text-ink-300" aria-hidden />
              </button>
            );
          })}
        </div>

        <Link href={`/gradebook/${gradebookId}`} className="block">
          <Button variant="outline" className="w-full">
            <ClipboardList className="size-4" aria-hidden />
            الجدول الكامل (للحاسوب والطباعة)
          </Button>
        </Link>
      </div>
    );
  }

  /* ═══ المرحلة 2: بطاقة التلميذ ═══ */
  const status = markingStatus(current, content.columns);
  return (
    <div className="mx-auto max-w-xl space-y-4 pb-28">
      {/* شريط التنقل والتقدم */}
      <header className="sticky top-0 z-10 rounded-b-2xl border-b border-sand-200 bg-white/95 p-3 backdrop-blur">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => { void flush(); setIndex(null); }}
            className="flex min-h-11 items-center gap-1 rounded-xl px-3 text-sm font-bold text-brand-700 transition-colors hover:bg-brand-50"
          >
            <ArrowRight className="size-4" aria-hidden />
            القائمة
          </button>
          <span className="text-xs font-bold text-ink-500">
            {index! + 1} / {students.length}
          </span>
          <SaveBadge state={saveState} compact />
        </div>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-sand-100">
          <div
            className="h-full rounded-full bg-brand-600 transition-all"
            style={{ width: `${Math.round(((index! + 1) / students.length) * 100)}%` }}
          />
        </div>
      </header>

      {/* اسم التلميذ + المجموع الحي */}
      <div className="rounded-2xl border border-brand-200 bg-gradient-to-l from-brand-50 to-sand-50 p-4">
        <h2 className="text-lg font-bold text-ink-900">{current.name}</h2>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs font-bold">
          <span className="rounded-full bg-white px-3 py-1.5 text-ink-600">الحالة: {status.label}</span>
          <span className={`rounded-full px-3 py-1.5 ${continuous !== null && continuous >= 10 ? "bg-emerald-100 text-emerald-700" : "bg-white text-ink-600"}`}>
            التقويم المستمر: {continuous !== null ? `${continuous}/20` : "—"}
          </span>
        </div>
      </div>

      {/* الحقول */}
      <div className="space-y-3">
        {CONTINUOUS_GROUPS.map((group) => (
          <section key={group.label} className="rounded-2xl border border-sand-200 bg-white p-4">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-ink-900">
              <Users className="size-4 text-brand-700" aria-hidden />
              {group.label}
            </h3>
            <div className="space-y-3">
              {fields.filter((f) => group.kinds.includes(f.kind)).map((f) => (
                <FieldRow key={f.columnId} field={f} onSet={(v) => setMark(current.id, f, v)} />
              ))}
            </div>
          </section>
        ))}

        <section className="rounded-2xl border border-sand-200 bg-white p-4">
          <h3 className="mb-3 text-sm font-bold text-ink-900">الفروض والاختبار الفصلي (/20)</h3>
          <div className="space-y-3">
            {fields.filter((f) => f.kind === "devoir" || f.kind === "assessment").map((f) => (
              <FieldRow key={f.columnId} field={f} onSet={(v) => setMark(current.id, f, v)} />
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-sand-200 bg-white p-4">
          <h3 className="mb-2 text-sm font-bold text-ink-900">ملاحظة نوعية</h3>
          <textarea
            value={current.note ?? ""}
            onChange={(e) => setNote(current.id, e.target.value)}
            rows={2}
            maxLength={300}
            placeholder="ملاحظة عن هذا التلميذ (تظهر في بطاقة القسم)"
            className="w-full rounded-xl border border-sand-200 bg-sand-50 p-3 text-sm leading-relaxed text-ink-800 outline-none focus:border-brand-500 focus:bg-white"
          />
        </section>
      </div>

      {/* أزرار التنقل بالإبهام */}
      <div className="fixed inset-x-0 bottom-0 z-50 border-t border-sand-200 bg-white p-3 shadow-soft">
        {/* z-50: فوق شريط التنقل السفلي — وضع تركيز أثناء التنقيط، لا لمس عرضي */}
        <div className="mx-auto flex max-w-xl gap-2">
          <Button
            variant="outline"
            className="min-h-12 flex-1"
            disabled={index === 0}
            onClick={() => { void flush(); setIndex((i) => (i !== null ? i - 1 : null)); window.scrollTo({ top: 0 }); }}
          >
            <ArrowRight className="size-4" aria-hidden />
            السابق
          </Button>
          {index! < students.length - 1 ? (
            <Button
              className="min-h-12 flex-[2] bg-gold-500 text-brand-950 hover:bg-gold-400"
              onClick={() => { void flush(); setIndex((i) => (i !== null ? i + 1 : null)); window.scrollTo({ top: 0 }); }}
            >
              التالي: {students[index! + 1]?.name}
              <ArrowLeft className="size-4" aria-hidden />
            </Button>
          ) : (
            <Button
              className="min-h-12 flex-[2] bg-emerald-700 hover:bg-emerald-800"
              onClick={() => { void flush(); setIndex(null); }}
            >
              <Check className="size-4" aria-hidden />
              أنهيت القسم
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

/** صف حقل واحد: تسمية + قيمة + أزرار سريعة أو إدخال حر */
function FieldRow({ field, onSet }: { field: MobileField; onSet: (v: number | null) => void }) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <span className="text-sm font-bold text-ink-800">{field.label}</span>
        <span className="text-xs font-bold text-ink-400">/{field.max}</span>
      </div>
      {field.quickChips ? (
        <div className="flex gap-1.5">
          {[0, 1, 2, 3, 4, 5].map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => onSet(field.current === v ? null : v)}
              className={`min-h-11 flex-1 rounded-xl border-2 text-sm font-bold transition-colors ${
                field.current === v
                  ? "border-brand-600 bg-brand-700 text-white"
                  : "border-sand-200 bg-white text-ink-700 hover:border-brand-300"
              }`}
            >
              {v}
            </button>
          ))}
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <input
            type="number"
            inputMode="decimal"
            min={0}
            max={field.max}
            step={0.5}
            value={field.current ?? ""}
            placeholder="—"
            onChange={(e) => {
              const raw = e.target.value;
              if (raw === "") { onSet(null); return; }
              const v = Number(raw);
              if (!Number.isNaN(v)) onSet(v);
            }}
            className="min-h-11 w-24 rounded-xl border-2 border-sand-200 bg-white px-3 text-center text-base font-bold text-ink-900 outline-none focus:border-brand-500"
          />
          <div className="flex flex-1 gap-1.5">
            {[field.max * 0.25, field.max * 0.5, field.max * 0.75, field.max].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => onSet(v)}
                className="min-h-11 flex-1 rounded-xl border border-sand-200 bg-sand-50 text-xs font-bold text-ink-600 transition-colors hover:border-brand-300"
              >
                {v}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function SaveBadge({ state, compact }: { state: "idle" | "saving" | "saved" | "error"; compact?: boolean }) {
  if (state === "idle") return null;
  const map = {
    saving: { icon: <Loader2 className="size-3.5 animate-spin" aria-hidden />, text: "يُحفظ…", cls: "text-brand-700" },
    saved: { icon: <Cloud className="size-3.5" aria-hidden />, text: "محفوظ ✓", cls: "text-emerald-700" },
    error: { icon: <CloudOff className="size-3.5" aria-hidden />, text: "تعذّر الحفظ — أعد المحاولة", cls: "text-red-600" },
  } as const;
  const m = map[state];
  return (
    <span className={`flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-bold ${m.cls} ${compact ? "" : "border border-sand-200"}`}>
      {m.icon}
      {m.text}
    </span>
  );
}
