"use client";

import * as React from "react";
import {
  Armchair,
  BellRing,
  CalendarDays,
  Check,
  Plus,
  Shuffle,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  ATTENDANCE_LABELS,
  type AttendanceStatus,
  type Reminder,
  type Seating,
  type StudentRow,
} from "@/schemas/gradebook";

/* ============================================================
 * أدوات القسم اليومية — من أفكار Class Gradebook بروح نبراس:
 * 🔔 ذكّرني (تذكيرات مجدولة) · 📅 الحضور والغياب · 🪑 مخطط المقاعد
 * كل تغيير يُحفظ تلقائيًا مع الدفتر (PUT واحد موجود أصلًا).
 * ============================================================ */

export interface GradebookToolsPatch {
  reminders?: Reminder[];
  attendance?: Record<string, Record<string, AttendanceStatus>>;
  seating?: Seating;
}

interface ToolsProps {
  students: StudentRow[];
  reminders: Reminder[];
  attendance: Record<string, Record<string, AttendanceStatus>>;
  seating: Seating;
  onChange: (patch: GradebookToolsPatch) => void;
}

/* ─── أداة التاريخ ─── */
function isoDate(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

function dateLabel(iso: string): string {
  const [, m, d] = iso.split("-");
  return `${d}/${m}`;
}

/* ══════════════ 1) التذكيرات «ذكّرني» ══════════════ */

function RemindersPanel({
  students,
  reminders,
  onChange,
}: {
  students: StudentRow[];
  reminders: Reminder[];
  onChange: (patch: GradebookToolsPatch) => void;
}) {
  const [studentId, setStudentId] = React.useState(students[0]?.id ?? "");
  const [note, setNote] = React.useState("");
  const [dueDate, setDueDate] = React.useState(isoDate(1));
  const [showDone, setShowDone] = React.useState(false);

  const today = isoDate(0);
  const open = reminders
    .filter((r) => r.status === "open")
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const done = reminders.filter((r) => r.status === "done");

  function add() {
    if (!studentId || note.trim().length < 2) return;
    const reminder: Reminder = {
      id: `rem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      studentId,
      note: note.trim(),
      dueDate,
      status: "open",
      createdAt: new Date().toISOString(),
    };
    onChange({ reminders: [...reminders, reminder] });
    setNote("");
  }

  function toggle(id: string) {
    onChange({
      reminders: reminders.map((r) => (r.id === id ? { ...r, status: r.status === "open" ? "done" : "open" } : r)),
    });
  }

  function remove(id: string) {
    onChange({ reminders: reminders.filter((r) => r.id !== id) });
  }

  const nameOf = (id: string) => students.find((s) => s.id === id)?.name ?? "تلميذ محذوف";

  return (
    <div>
      {/* إضافة تذكير */}
      <div className="flex flex-wrap gap-2">
        <select
          value={studentId}
          onChange={(e) => setStudentId(e.target.value)}
          aria-label="التلميذ"
          className="min-w-40 flex-1 rounded-lg border border-sand-300 bg-sand-50 px-3 py-2 text-sm font-semibold text-ink-900"
        >
          {students.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && add()}
          placeholder="الملاحظة: نسيان الأدوات، عدم إنجاز الواجب…"
          className="min-w-52 flex-[2] rounded-lg border border-sand-300 bg-sand-50 px-3 py-2 text-sm text-ink-900"
          aria-label="نص التذكير"
        />
        <div className="flex items-center gap-1.5">
          {[
            { label: "غدًا", days: 1 },
            { label: "+3 أيام", days: 3 },
            { label: "الأسبوع", days: 7 },
          ].map((q) => (
            <button
              key={q.label}
              type="button"
              onClick={() => setDueDate(isoDate(q.days))}
              className={cn(
                "rounded-lg border px-2.5 py-2 text-xs font-bold transition-colors",
                dueDate === isoDate(q.days)
                  ? "border-brand-600 bg-brand-700 text-white"
                  : "border-sand-300 bg-sand-50 text-ink-700 hover:bg-sand-100",
              )}
            >
              {q.label}
            </button>
          ))}
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            aria-label="تاريخ مخصص"
            className="rounded-lg border border-sand-300 bg-sand-50 px-2 py-2 text-xs font-bold text-ink-900"
          />
          <button
            type="button"
            onClick={add}
            disabled={!studentId || note.trim().length < 2}
            className="flex items-center gap-1 rounded-lg bg-amber-600 px-3 py-2 text-xs font-bold text-white transition-colors hover:bg-amber-700 disabled:opacity-50"
          >
            <Plus className="size-3.5" aria-hidden />
            ذكّرني
          </button>
        </div>
      </div>

      {/* القائمة */}
      <div className="mt-3 space-y-1.5">
        {open.length === 0 ? (
          <p className="rounded-lg border border-dashed border-sand-300 px-3 py-3 text-center text-xs text-ink-500">
            لا تذكيرات مفتوحة — أضف واحدًا أعلاه وسيظهر مستحقه في «يوم الأستاذ» تلقائيًا 🔔
          </p>
        ) : (
          open.map((r) => {
            const overdue = r.dueDate < today;
            return (
              <div
                key={r.id}
                className={cn(
                  "flex flex-wrap items-center gap-2 rounded-lg border px-3 py-2 text-sm",
                  overdue
                    ? "border-red-200 bg-red-50"
                    : r.dueDate === today
                      ? "border-amber-200 bg-amber-50"
                      : "border-sand-200 bg-sand-50",
                )}
              >
                <span
                  className={cn(
                    "flex size-9 shrink-0 items-center justify-center rounded-lg text-[10px] font-black",
                    overdue ? "bg-red-100 text-red-700" : r.dueDate === today ? "bg-amber-100 text-amber-800" : "bg-sand-200 text-ink-700",
                  )}
                  title="تاريخ الاستحقاق"
                >
                  {dateLabel(r.dueDate)}
                </span>
                <span className="min-w-0 flex-1">
                  <b className="text-ink-900">{nameOf(r.studentId)}</b>
                  <span className="text-ink-500"> — {r.note}</span>
                </span>
                <button
                  type="button"
                  onClick={() => toggle(r.id)}
                  className="flex items-center gap-1 rounded-lg bg-brand-700 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-brand-800"
                >
                  <Check className="size-3.5" aria-hidden />
                  تم
                </button>
                <button
                  type="button"
                  onClick={() => remove(r.id)}
                  aria-label="حذف التذكير"
                  className="rounded-lg p-1.5 text-ink-400 hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 className="size-4" aria-hidden />
                </button>
              </div>
            );
          })
        )}

        {done.length > 0 && (
          <div>
            <button
              type="button"
              onClick={() => setShowDone((v) => !v)}
              className="mt-1 text-[11px] font-bold text-ink-500 hover:text-brand-700"
            >
              {showDone ? "إخفاء" : "عرض"} المكتملة ({done.length}) ▾
            </button>
            {showDone &&
              done.slice(-8).reverse().map((r) => (
                <div key={r.id} className="mt-1 flex items-center gap-2 rounded-lg bg-sand-100/60 px-3 py-1.5 text-xs text-ink-500 line-through">
                  <span className="flex-1">{nameOf(r.studentId)} — {r.note}</span>
                  <button type="button" onClick={() => toggle(r.id)} className="text-[10px] font-bold text-brand-700">إعادة فتح</button>
                  <button type="button" onClick={() => remove(r.id)} aria-label="حذف" className="text-ink-400 hover:text-red-600">
                    <X className="size-3.5" aria-hidden />
                  </button>
                </div>
              ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ══════════════ 2) الحضور والغياب ══════════════ */

function AttendancePanel({
  students,
  attendance,
  onChange,
}: {
  students: StudentRow[];
  attendance: Record<string, Record<string, AttendanceStatus>>;
  onChange: (patch: GradebookToolsPatch) => void;
}) {
  const [date, setDate] = React.useState(isoDate(0));
  const record = attendance[date] ?? {};

  function setStatus(studentId: string, status: AttendanceStatus) {
    const next = { ...record, [studentId]: status };
    onChange({ attendance: { ...attendance, [date]: next } });
  }

  const counts = {
    absent: students.filter((s) => record[s.id] === "absent").length,
    late: students.filter((s) => record[s.id] === "late").length,
  };
  const present = students.length - counts.absent - counts.late;
  const history = Object.keys(attendance).sort((a, b) => b.localeCompare(a)).slice(0, 8);

  const BTN: Record<AttendanceStatus, string> = {
    present: "bg-brand-700 text-white",
    absent: "bg-red-600 text-white",
    late: "bg-amber-500 text-white",
  };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          aria-label="تاريخ الحضور"
          className="rounded-lg border border-sand-300 bg-sand-50 px-3 py-2 text-sm font-bold text-ink-900"
        />
        <span className="flex flex-wrap gap-2 text-xs font-bold">
          <span className="rounded-full bg-brand-50 px-3 py-1 text-brand-800">حاضر {present}</span>
          <span className="rounded-full bg-amber-50 px-3 py-1 text-amber-800">متأخر {counts.late}</span>
          <span className="rounded-full bg-red-50 px-3 py-1 text-red-700">غائب {counts.absent}</span>
        </span>
        {history.length > 0 && (
          <span className="flex flex-wrap items-center gap-1 text-[11px] text-ink-500">
            <CalendarDays className="size-3.5" aria-hidden /> آخر التواريخ:
            {history.map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => setDate(h)}
                className={cn(
                  "rounded-md px-1.5 py-0.5 font-bold hover:bg-sand-200",
                  h === date ? "bg-brand-100 text-brand-800" : "bg-sand-100",
                )}
              >
                {dateLabel(h)}
              </button>
            ))}
          </span>
        )}
      </div>

      <div className="mt-3 max-h-72 overflow-y-auto rounded-xl border border-sand-200">
        {students.map((s, i) => {
          const status: AttendanceStatus = record[s.id] ?? "present";
          return (
            <div
              key={s.id}
              className={cn(
                "flex items-center justify-between gap-3 px-3 py-2",
                i % 2 === 0 ? "bg-sand-50" : "bg-white",
              )}
            >
              <span className="min-w-0 flex-1 truncate text-sm font-semibold text-ink-800">
                <span className="me-2 text-[10px] font-black text-ink-400">{String(i + 1).padStart(2, "0")}</span>
                {s.name}
              </span>
              <div className="flex gap-1" role="group" aria-label={`حالة ${s.name}`}>
                {(["present", "absent", "late"] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatus(s.id, st)}
                    className={cn(
                      "rounded-md border px-2.5 py-1 text-[11px] font-bold transition-colors",
                      status === st
                        ? `border-transparent ${BTN[st]}`
                        : "border-sand-300 bg-sand-50 text-ink-600 hover:bg-sand-100",
                    )}
                  >
                    {ATTENDANCE_LABELS[st]}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-2 text-[11px] text-ink-500">
        كل لمسة تُحفظ تلقائيًا مع الدفتر — غير المحدد يُعد حاضرًا، فعلّم الغياب والتأخر فقط.
      </p>
    </div>
  );
}

/* ══════════════ 3) مخطط المقاعد ══════════════ */

function SeatingChart({
  students,
  seating,
  onChange,
}: {
  students: StudentRow[];
  seating: Seating;
  onChange: (patch: GradebookToolsPatch) => void;
}) {
  const [selected, setSelected] = React.useState<string | null>(null);

  /* توافق خلفي: مفتاح قديم «r-c» يعامل كمقعد أول في طاولته */
  const seats = React.useMemo(() => {
    const map: Record<string, string> = {};
    for (const [k, v] of Object.entries(seating.seats)) {
      map[/^\d+-\d+$/.test(k) ? `${k}-1` : k] = v;
    }
    return map;
  }, [seating.seats]);

  const nameOf = (id: string) => students.find((s) => s.id === id)?.name ?? "؟";
  const seatedIds = new Set(Object.values(seats));
  const unseated = students.filter((s) => !seatedIds.has(s.id));

  /** مقعد: «صف-طاولة-جانب» (1 = يمين الطاولة، 2 = يسارها) */
  const seatKey = (r: number, c: number, side: 1 | 2) => `${r}-${c}-${side}`;

  function commit(next: Record<string, string>) {
    onChange({ seating: { ...seating, seats: next } });
    setSelected(null);
  }

  function onSeatClick(key: string) {
    if (selected === null) {
      setSelected(key);
      return;
    }
    if (selected === key) {
      setSelected(null);
      return;
    }
    /* تبديل/تحريك بين المقعدَين */
    const next = { ...seats };
    const a = next[selected];
    const b = next[key];
    if (a) next[key] = a;
    else delete next[key];
    if (b) next[selected] = b;
    else delete next[selected];
    commit(next);
  }

  function place(studentId: string) {
    if (!selected) return;
    commit({ ...seats, [selected]: studentId });
  }

  /** توزيع تلقائي: تلميذان في كل طاولة، صفًا صفًا */
  function autoArrange() {
    const next: Record<string, string> = {};
    let i = 0;
    for (let r = 1; r <= seating.rows; r++) {
      for (let c = 1; c <= seating.cols; c++) {
        for (const side of [1, 2] as const) {
          if (i < students.length) next[seatKey(r, c, side)] = students[i++]!.id;
        }
      }
    }
    commit(next);
  }

  function resize(rows: number, cols: number) {
    const next: Record<string, string> = {};
    for (let r = 1; r <= rows; r++) {
      for (let c = 1; c <= cols; c++) {
        for (const side of [1, 2] as const) {
          const v = seats[seatKey(r, c, side)];
          if (v) next[seatKey(r, c, side)] = v;
        }
      }
    }
    commit(next);
  }

  const capacity = seating.rows * seating.cols * 2;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold text-ink-600">الصفوف:</span>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => resize(Math.max(1, seating.rows - 1), seating.cols)} className="size-7 rounded-lg border border-sand-300 bg-sand-50 font-black text-ink-700">−</button>
          <span className="w-6 text-center text-sm font-black text-ink-900">{seating.rows}</span>
          <button type="button" onClick={() => resize(Math.min(12, seating.rows + 1), seating.cols)} className="size-7 rounded-lg border border-sand-300 bg-sand-50 font-black text-ink-700">+</button>
        </div>
        <span className="text-xs font-bold text-ink-600">الطاولات في الصف (تلميذان لكل طاولة):</span>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => resize(seating.rows, Math.max(1, seating.cols - 1))} className="size-7 rounded-lg border border-sand-300 bg-sand-50 font-black text-ink-700">−</button>
          <span className="w-6 text-center text-sm font-black text-ink-900">{seating.cols}</span>
          <button type="button" onClick={() => resize(seating.rows, Math.min(8, seating.cols + 1))} className="size-7 rounded-lg border border-sand-300 bg-sand-50 font-black text-ink-700">+</button>
        </div>
        <button
          type="button"
          onClick={autoArrange}
          className="flex items-center gap-1.5 rounded-lg bg-brand-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-brand-800"
        >
          <Shuffle className="size-3.5" aria-hidden />
          توزيع تلقائي
        </button>
        <span className="text-[11px] text-ink-500">
          السعة: {capacity} مقعدًا · انقر مقعدًا ثم آخر لتبديلهما
        </span>
      </div>

      <div className="mt-3 overflow-x-auto rounded-xl border border-sand-200 bg-sand-50 p-3">
        {/* المنصة والسبورة */}
        <div className="mx-auto mb-4 w-3/4 rounded-lg border-2 border-brand-700/40 bg-brand-50 px-4 py-1.5 text-center text-xs font-black text-brand-800">
          السبورة والمنصة
        </div>

        <div className="min-w-min space-y-3">
          {Array.from({ length: seating.rows }, (_, ri) => (
            <div key={ri} className="flex items-center gap-3">
              <span className="w-6 text-center text-[10px] font-black text-ink-400">{ri + 1}</span>
              <div className="flex gap-3">
                {Array.from({ length: seating.cols }, (_, ci) => (
                  <div
                    key={ci}
                    className="flex overflow-hidden rounded-xl border-2 border-sand-300 bg-white shadow-sm"
                    title={`الطاولة ${ri + 1}-${ci + 1}`}
                  >
                    {([1, 2] as const).map((side) => {
                      const key = seatKey(ri + 1, ci + 1, side);
                      const occupant = seats[key];
                      const isSel = selected === key;
                      return (
                        <button
                          key={side}
                          type="button"
                          onClick={() => onSeatClick(key)}
                          className={cn(
                            "h-12 w-[86px] truncate border-sand-200 px-1.5 text-[11px] font-bold transition-all",
                            side === 1 ? "border-e" : "border-s",
                            isSel
                              ? "bg-brand-100 text-brand-900 ring-2 ring-inset ring-brand-500"
                              : occupant
                                ? "bg-white text-ink-800 hover:bg-brand-50"
                                : "bg-sand-100/60 text-ink-300 hover:bg-sand-100",
                          )}
                          title={occupant ? nameOf(occupant) : "مقعد فارغ"}
                        >
                          {occupant ? nameOf(occupant) : "—"}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
        <p className="mt-3 text-center text-[10px] font-bold text-ink-400">الباب ↘</p>
      </div>

      {unseated.length > 0 && (
        <div className="mt-3">
          <p className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-ink-600">
            <Users className="size-3.5" aria-hidden />
            غير مُجلسين ({unseated.length}) — {selected ? "انقر اسمًا لإجلاسه في المقعد المحدد" : "حدّد مقعدًا فارغًا أولًا ثم انقر الاسم"}:
          </p>
          <div className="flex flex-wrap gap-1.5">
            {unseated.map((s) => (
              <button
                key={s.id}
                type="button"
                disabled={!selected}
                onClick={() => place(s.id)}
                className={cn(
                  "rounded-full border px-3 py-1 text-[11px] font-bold transition-colors",
                  selected
                    ? "border-brand-400 bg-white text-brand-800 hover:bg-brand-50"
                    : "border-sand-300 bg-sand-50 text-ink-500",
                )}
              >
                {s.name}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* ══════════════ الغلاف: ثلاثة أقسام قابلة للطي ══════════════ */

const SECTIONS = [
  { id: "reminders", label: "التذكيرات «ذكّرني»", icon: BellRing, desc: "ملاحظات مجدولة على التلاميذ — المستحق يظهر في «يوم الأستاذ»" },
  { id: "attendance", label: "الحضور والغياب", icon: Users, desc: "تسجيل يومي بنقرة: حاضر / غائب / متأخر — مع أرشيف" },
  { id: "seating", label: "مخطط المقاعد", icon: Armchair, desc: "طاولات مزدوجة (تلميذان لكل طاولة) — تبديل بنقرتين" },
] as const;

export function GradebookTools(props: ToolsProps) {
  const [openSection, setOpenSection] = React.useState<string | null>(null);

  return (
    <div className="space-y-3">
      {SECTIONS.map((section) => {
        const isOpen = openSection === section.id;
        const badge =
          section.id === "reminders"
            ? props.reminders.filter((r) => r.status === "open").length
            : section.id === "attendance"
              ? Object.keys(props.attendance).length
              : Object.keys(props.seating.seats).length;
        return (
          <div key={section.id} className="rounded-2xl border border-sand-200 bg-white shadow-sm">
            <button
              type="button"
              onClick={() => setOpenSection(isOpen ? null : section.id)}
              aria-expanded={isOpen}
              className="flex w-full items-center justify-between gap-3 px-4 py-3"
            >
              <span className="flex items-center gap-2.5">
                <span className="flex size-9 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                  <section.icon className="size-4.5" aria-hidden />
                </span>
                <span className="text-start">
                  <span className="block text-sm font-black text-ink-900">{section.label}</span>
                  <span className="block text-[11px] text-ink-500">{section.desc}</span>
                </span>
              </span>
              <span className="flex items-center gap-2">
                {badge > 0 && (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-black text-amber-800">
                    {badge}
                  </span>
                )}
                <span className="text-xs font-bold text-brand-700">{isOpen ? "▲" : "▼"}</span>
              </span>
            </button>
            {isOpen && (
              <div className="border-t border-sand-200 p-4">
                {section.id === "reminders" && (
                  <RemindersPanel
                    students={props.students}
                    reminders={props.reminders}
                    onChange={props.onChange}
                  />
                )}
                {section.id === "attendance" && (
                  <AttendancePanel
                    students={props.students}
                    attendance={props.attendance}
                    onChange={props.onChange}
                  />
                )}
                {section.id === "seating" && (
                  <SeatingChart
                    students={props.students}
                    seating={props.seating}
                    onChange={props.onChange}
                  />
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
