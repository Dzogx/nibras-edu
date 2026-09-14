"use client";

import * as React from "react";
import {
  Armchair,
  BarChart3,
  BellRing,
  Box,
  DoorOpen,
  LifeBuoy,
  Trophy,
  CalendarDays,
  Check,
  Plus,
  Shuffle,
  Trash2,
  Users,
  X,
  Printer,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { arrangeByGender, effectiveGender, isMixedDesk } from "@/lib/gender";
import { strategyDesks, STRATEGY_LABELS, type SeatingStrategy } from "@/lib/seating-strategies";
import { continuousScore, type MarkColumn } from "@/schemas/gradebook";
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
  /** تحديث جنس التلاميذ (يُحفظ مع الدفتر) */
  students?: StudentRow[];
}

interface ToolsProps {
  students: StudentRow[];
  columns: MarkColumn[];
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
  columns,
  seating,
  className: sectionName,
  onChange,
}: {
  students: StudentRow[];
  columns: MarkColumn[];
  seating: Seating;
  className?: string;
  onChange: (patch: GradebookToolsPatch) => void;
}) {
  const [selected, setSelected] = React.useState<string | null>(null);
  const [flash, setFlash] = React.useState<Set<string>>(new Set());
  const [view3d, setView3d] = React.useState(true);
  const [strategy, setStrategy] = React.useState<SeatingStrategy>("ordered");

  /* توافق خلفي: مفتاح قديم «r-c» يعامل كمقعد أول في طاولته */
  const seats = React.useMemo(() => {
    const map: Record<string, string> = {};
    for (const [k, v] of Object.entries(seating.seats)) {
      map[/^\d+-\d+$/.test(k) ? `${k}-1` : k] = v;
    }
    return map;
  }, [seating.seats]);

  const nameOf = (id: string) => students.find((s) => s.id === id)?.name ?? "؟";
  const initialsOf = (name: string) =>
    name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("");

  /* ألوان تدل على الجنس: فيروزي للذكور · كهرماني للإناث · محايد للمجهول */
  const gradientOf = (student: StudentRow) => {
    const g = effectiveGender(student);
    if (g === "m") return "from-brand-400 to-brand-700";
    if (g === "f") return "from-amber-400 to-amber-600";
    return "from-stone-400 to-stone-600";
  };

  const seatedIds = new Set(Object.values(seats));
  const unseated = students.filter((s) => !seatedIds.has(s.id));

  /** مقعد: «صف-طاولة-جانب» (1 = يمين الطاولة، 2 = يسارها) */
  const seatKey = (r: number, c: number, side: 1 | 2) => `${r}-${c}-${side}`;

  function flashSeats(keys: string[]) {
    setFlash(new Set(keys));
    window.setTimeout(() => setFlash(new Set()), 800);
  }

  function commit(next: Record<string, string>, touched: string[] = []) {
    onChange({ seating: { ...seating, seats: next } });
    setSelected(null);
    if (touched.length > 0) flashSeats(touched);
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
    const next = { ...seats };
    const a = next[selected];
    const b = next[key];
    if (a) next[key] = a;
    else delete next[key];
    if (b) next[selected] = b;
    else delete next[selected];
    commit(next, [selected, key]);
  }

  function place(studentId: string) {
    if (!selected) return;
    commit({ ...seats, [selected]: studentId }, [selected]);
  }

  /**
   * التوزيع التلقائي الذكي — وفق الاستراتيجية المختارة،
   * وكل الاستراتيجيات تحترم الفصل (لا طاولة تجمع ذكرًا بأنثى).
   */
  function autoArrange() {
    const desks =
      strategy === "ordered"
        ? arrangeByGender(students)
        : strategyDesks(
            strategy,
            students.map((s) => ({
              id: s.id,
              name: s.name,
              gender: s.gender,
              score: continuousScore(s, columns),
            })),
          );
    const next: Record<string, string> = {};
    let index = 0;
    for (let r = 1; r <= seating.rows && index < desks.length; r++) {
      for (let c = 1; c <= seating.cols && index < desks.length; c++) {
        const desk = desks[index++]!;
        if (desk.a) next[seatKey(r, c, 1)] = desk.a;
        if (desk.b) next[seatKey(r, c, 2)] = desk.b;
      }
    }
    commit(next);
  }

  /** تحديث جنس تلميذ (يحفظ مع بيانات الدفتر) */
  function setGender(studentId: string, gender: "m" | "f") {
    onChange({
      students: students.map((s) => (s.id === studentId ? { ...s, gender } : s)),
    });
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

  function printChart() {
    /* اسم ملف PDF = اسم الوثيقة لا اسم الصفحة (المتصفح يأخذه من عنوان الصفحة) */
    const prevTitle = document.title;
    document.title = `خطة القسم - ${sectionName ?? "القسم"}`;
    document.body.classList.add("printing-seating");
    window.print();
    window.setTimeout(() => {
      document.body.classList.remove("printing-seating");
      document.title = prevTitle;
    }, 400);
  }

  const capacity = seating.rows * seating.cols * 2;
  const seatedCount = Object.keys(seats).length;

  /* نافذة قاعة بسماء صيفية — تُبنى مرتين (يمين ويسار السبورة) */
  const WindowPane = ({ side }: { side: "start" | "end" }) => (
    <div className={`absolute top-2 ${side === "start" ? "start-3" : "end-3"} hidden h-[74px] w-[92px] overflow-hidden rounded-md border-4 border-amber-800/70 bg-gradient-to-b from-sky-300 via-sky-200 to-amber-50 shadow-inner sm:block`} aria-hidden>
      {/* صليب الإطار */}
      <span className="absolute inset-y-0 left-1/2 w-[3px] -translate-x-1/2 bg-amber-800/70" />
      <span className="absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 bg-amber-800/70" />
      {/* شمس */}
      <span className={`absolute top-1.5 size-4 rounded-full bg-yellow-300/90 shadow-[0_0_12px_4px_rgba(253,224,71,.55)] ${side === "start" ? "left-2" : "right-2"}`} />
    </div>
  );

  const [genderPanel, setGenderPanel] = React.useState(false);
  const autoDetected = students.filter((s) => !s.gender).length;

  return (
    <div>
      {/* لوحة جنس التلاميذ — تصحيح سريع فوق الكشف التلقائي */}
      <div className="mb-3 rounded-xl border border-sand-200 bg-sand-50">
        <button
          type="button"
          onClick={() => setGenderPanel((v) => !v)}
          aria-expanded={genderPanel}
          className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5"
        >
          <span className="text-xs font-black text-ink-800">
            ♂♀ جنس التلاميذ — للتوزيع الذي يحترم الفصل (لا طاولة تجمع ذكرًا بأنثى)
          </span>
          <span className="text-[10px] font-bold text-brand-700">
            {autoDetected > 0 ? `${autoDetected} يُكشف تلقائيًا` : "الكل محدد ✓"} {genderPanel ? "▲" : "▼"}
          </span>
        </button>
        {genderPanel && (
          <div className="border-t border-sand-200 p-3">
            <p className="mb-2 text-[11px] leading-relaxed text-ink-500">
              الكشف تلقائي من الاسم الشخصي (سارة/حمدي/مصطفى…) — راجعه وصحّح ما يلزم بلمسة، ثم استعمل «التوزيع التلقائي»:
              ذكر مع ذكر، أنثى مع أنثى. الألوان دليلك: <b className="text-brand-700">فيروزي = ذكر</b> · <b className="text-amber-600">كهرماني = أنثى</b> · <b className="text-stone-500">رمادي = غير معروف</b>.
            </p>
            <div className="grid max-h-56 gap-1.5 overflow-y-auto sm:grid-cols-2">
              {students.map((s) => {
                const g = effectiveGender(s);
                const isAuto = !s.gender;
                return (
                  <div key={s.id} className="flex items-center gap-2 rounded-lg border border-sand-200 bg-white px-2.5 py-1.5">
                    <span className="min-w-0 flex-1 truncate text-xs font-bold text-ink-800">{s.name}</span>
                    {isAuto && <span className="shrink-0 rounded bg-sand-100 px-1.5 py-0.5 text-[9px] font-bold text-ink-400">تلقائي</span>}
                    <div className="flex shrink-0 gap-1" role="group" aria-label={`جنس ${s.name}`}>
                      <button
                        type="button"
                        onClick={() => setGender(s.id, "m")}
                        aria-pressed={g === "m"}
                        className={`rounded-md px-2 py-1 text-[11px] font-black transition-colors ${
                          g === "m" ? "bg-brand-700 text-white" : "bg-sand-100 text-ink-500 hover:bg-brand-100"
                        }`}
                      >
                        ♂
                      </button>
                      <button
                        type="button"
                        onClick={() => setGender(s.id, "f")}
                        aria-pressed={g === "f"}
                        className={`rounded-md px-2 py-1 text-[11px] font-black transition-colors ${
                          g === "f" ? "bg-amber-500 text-white" : "bg-sand-100 text-ink-500 hover:bg-amber-100"
                        }`}
                      >
                        ♀
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* شريط التحكم */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold text-ink-600">الصفوف:</span>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => resize(Math.max(1, seating.rows - 1), seating.cols)} className="size-7 rounded-lg border border-sand-300 bg-sand-50 font-black text-ink-700 transition-colors hover:bg-sand-100">−</button>
          <span className="w-6 text-center text-sm font-black text-ink-900">{seating.rows}</span>
          <button type="button" onClick={() => resize(Math.min(12, seating.rows + 1), seating.cols)} className="size-7 rounded-lg border border-sand-300 bg-sand-50 font-black text-ink-700 transition-colors hover:bg-sand-100">+</button>
        </div>
        <span className="text-xs font-bold text-ink-600">الطاولات بالصف:</span>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => resize(seating.rows, Math.max(1, seating.cols - 1))} className="size-7 rounded-lg border border-sand-300 bg-sand-50 font-black text-ink-700 transition-colors hover:bg-sand-100">−</button>
          <span className="w-6 text-center text-sm font-black text-ink-900">{seating.cols}</span>
          <button type="button" onClick={() => resize(seating.rows, Math.min(8, seating.cols + 1))} className="size-7 rounded-lg border border-sand-300 bg-sand-50 font-black text-ink-700 transition-colors hover:bg-sand-100">+</button>
        </div>
        <select
          value={strategy}
          onChange={(e) => setStrategy(e.target.value as SeatingStrategy)}
          aria-label="استراتيجية التوزيع التربوي"
          title={STRATEGY_LABELS[strategy].hint}
          className="rounded-lg border border-sand-300 bg-sand-50 px-2.5 py-1.5 text-xs font-bold text-ink-800"
        >
          {(Object.keys(STRATEGY_LABELS) as SeatingStrategy[]).map((k) => (
            <option key={k} value={k}>{STRATEGY_LABELS[k].label}</option>
          ))}
        </select>
        <button
          type="button"
          onClick={autoArrange}
          title={STRATEGY_LABELS[strategy].hint}
          className="flex items-center gap-1.5 rounded-lg bg-brand-700 px-3 py-1.5 text-xs font-bold text-white shadow-soft transition-all hover:-translate-y-0.5 hover:bg-brand-800"
        >
          <Shuffle className="size-3.5" aria-hidden />
          توزيع ذكي
        </button>
        <span className="hidden max-w-xs truncate text-[10.5px] font-semibold text-ink-400 lg:inline" title={STRATEGY_LABELS[strategy].hint}>
          {STRATEGY_LABELS[strategy].hint}
        </span>
        <button
          type="button"
          onClick={() => setView3d((v) => !v)}
          aria-pressed={view3d}
          className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition-all hover:-translate-y-0.5 ${
            view3d
              ? "border-brand-500 bg-brand-50 text-brand-800"
              : "border-sand-300 bg-sand-50 text-ink-700 hover:text-brand-700"
          }`}
          title="التبديل بين منظور القاعة والعرض المسطح"
        >
          <Box className="size-3.5" aria-hidden />
          {view3d ? "منظور القاعة 3D" : "عرض مسطح"}
        </button>
        <button
          type="button"
          onClick={printChart}
          className="flex items-center gap-1.5 rounded-lg border border-sand-300 bg-sand-50 px-3 py-1.5 text-xs font-bold text-ink-700 transition-all hover:-translate-y-0.5 hover:border-brand-400 hover:text-brand-700"
        >
          <Printer className="size-3.5" aria-hidden />
          طباعة المخطط
        </button>
        <span className="text-[11px] font-semibold text-ink-500">
          {seatedCount}/{capacity} مقعدًا · انقر مقعدًا ثم آخر لتبديلهما
        </span>
      </div>

      {/* ═══ القاعة ═══ */}
      <div className="seating-print-area relative mt-4 overflow-x-auto rounded-2xl border border-sand-200 bg-gradient-to-b from-sand-100 to-sand-50 p-4 shadow-inner">
        {/* رأس الطباعة (يظهر في الورق فقط) */}
        <div className="mb-2 hidden text-center print:block">
          <p className="text-sm font-black text-ink-900">مخطط أماكن الجلوس — {sectionName ?? "القسم"}</p>
          <p className="text-[11px] text-ink-500">{new Date().toLocaleDateString("ar-DZ")}</p>
        </div>

        {/* ── الجدار الخلفي ── */}
        <div className="relative mb-1 rounded-t-xl border border-sand-200 bg-gradient-to-b from-brand-50/70 to-sand-100 pb-14 pt-3">
          <WindowPane side="start" />
          <WindowPane side="end" />

          {/* الراية الوطنية فوق السبورة */}
          <div className="absolute start-1/2 top-1 flex -translate-x-1/2 items-center gap-1" aria-hidden>
            <div className="flex h-[15px] w-[23px] overflow-hidden rounded-[2px] border border-ink-300/60 shadow-sm">
              <div className="h-full w-1/2 bg-emerald-700" />
              <div className="relative h-full w-1/2 bg-white">
                <span className="absolute left-[38%] top-1/2 size-[9px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-red-700" />
                <span className="absolute left-[52%] top-1/2 size-[7px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white" />
                <span className="absolute left-[60%] top-1/2 -translate-x-1/2 -translate-y-1/2 text-[6px] leading-none text-red-700">★</span>
              </div>
            </div>
            <div className="h-4 w-[2px] bg-ink-400/70" />
          </div>

          {/* السبورة بإطارها الخشبي ورف الطباشير */}
          <div className="relative mx-auto mt-3 w-[72%]">
            <div className="rounded-lg border-[6px] border-amber-800/80 bg-brand-950 px-8 py-3 shadow-[0_8px_18px_-8px_rgba(28,25,23,.5),inset_0_2px_12px_rgba(0,0,0,.4)]">
              <span
                className="block -rotate-1 text-center text-[15px] font-bold tracking-wide text-brand-50/85"
                style={{ fontFamily: "'Segoe Print', 'Comic Sans MS', cursive" }}
              >
                مرحبا بكم في قسم {sectionName ?? "الاجتماعيات"}
              </span>
              {/* بقايا طباشير */}
              <span className="absolute bottom-1.5 start-6 h-[2px] w-10 rounded-full bg-white/20" aria-hidden />
              <span className="absolute bottom-2.5 end-8 h-[2px] w-6 rounded-full bg-white/10" aria-hidden />
            </div>
            {/* رف الطباشير */}
            <div className="relative mx-auto -mt-0.5 h-3 w-[78%] rounded-b-md border border-amber-800/70 bg-amber-700/80 shadow-sm">
              <span className="absolute bottom-0.5 start-6 h-[7px] w-6 rounded-full bg-white shadow-sm" aria-hidden />
              <span className="absolute bottom-0.5 start-14 h-[7px] w-5 rounded-full bg-amber-100 shadow-sm" aria-hidden />
              <span className="absolute -top-2 end-8 h-2.5 w-8 rounded-sm bg-brand-700/80 shadow-sm" aria-hidden />
            </div>
          </div>
        </div>

        {/* ── الأرضية بمنظور القاعة ── */}
        <div style={{ perspective: "1100px" }} className="relative">
          {/* بلاط الأرضية */}
          <div
            className="rounded-b-xl border border-sand-200 bg-sand-50"
            style={{
              backgroundImage:
                "repeating-linear-gradient(0deg, transparent, transparent 46px, rgba(120,113,108,.08) 46px, rgba(120,113,108,.08) 48px), repeating-linear-gradient(90deg, transparent, transparent 46px, rgba(120,113,108,.08) 46px, rgba(120,113,108,.08) 48px)",
            }}
          >
            <div
              className={`min-w-min px-2 pb-5 pt-6 transition-transform duration-500 ${view3d ? "room-tilt" : ""}`}
              style={{ transformStyle: "preserve-3d" }}
            >
              <div className="space-y-5">
                {Array.from({ length: seating.rows }, (_, ri) => (
                  <div key={ri} className="flex items-center gap-4">
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-sand-300 bg-white text-[11px] font-black text-ink-500 shadow-sm">
                      {ri + 1}
                    </span>
                    <div className="flex gap-4">
                      {Array.from({ length: seating.cols }, (_, ci) => (
                        <div
                          key={ci}
                          className="relative rounded-xl border border-amber-900/25 bg-gradient-to-b from-amber-50 to-amber-100/80 p-1.5 shadow-[0_10px_22px_-12px_rgba(120,53,15,.45)]"
                          title={`الطاولة ${ri + 1}-${ci + 1}`}
                        >
                          {/* حافة الطاولة الأمامية — عمق */}
                          <span className="absolute inset-x-1.5 -bottom-2 h-2 rounded-b-xl bg-amber-800/25 shadow-sm" aria-hidden />
                          {isMixedDesk(
                            seats[seatKey(ri + 1, ci + 1, 1)]
                              ? students.find((st) => st.id === seats[seatKey(ri + 1, ci + 1, 1)])
                              : undefined,
                            seats[seatKey(ri + 1, ci + 1, 2)]
                              ? students.find((st) => st.id === seats[seatKey(ri + 1, ci + 1, 2)])
                              : undefined,
                          ) && (
                            <span
                              className="absolute -top-2 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-[9px] font-black text-red-700 shadow-sm"
                              title="طاولة مختلطة — راجع التوزيع"
                            >
                              ⚠ مختلطة
                            </span>
                          )}
                          <div className="flex">
                            {([1, 2] as const).map((side) => {
                              const key = seatKey(ri + 1, ci + 1, side);
                              const occupant = seats[key];
                              const isSel = selected === key;
                              const isFlash = flash.has(key);
                              const name = occupant ? nameOf(occupant) : "";
                              const occupantStudent = occupant ? students.find((st) => st.id === occupant) : undefined;
                              return (
                                <button
                                  key={side}
                                  type="button"
                                  onClick={() => onSeatClick(key)}
                                  className={`flex w-[104px] flex-col items-center gap-1.5 rounded-lg px-1 py-2 transition-all duration-300 ${
                                    side === 1 ? "me-0.5" : "ms-0.5"
                                  } ${isSel ? "bg-amber-100/90" : "hover:-translate-y-0.5 hover:bg-amber-50/60"} ${
                                    isFlash ? "seat-land bg-amber-100/90" : ""
                                  }`}
                                  title={occupant ? name : "مقعد فارغ"}
                                >
                                  {/* مقعد التلميذ (كرسي من الأعلى) */}
                                  <span
                                    className={`flex size-[52px] items-center justify-center rounded-2xl border-2 ${
                                      occupant ? "border-amber-900/15 bg-white/70" : "border-dashed border-sand-300 bg-transparent"
                                    }`}
                                    aria-hidden
                                  >
                                    <span
                                      className={`flex size-11 items-center justify-center rounded-full text-[15px] font-black text-white transition-all duration-300 ${
                                        occupant
                                          ? `bg-gradient-to-br ${occupantStudent ? gradientOf(occupantStudent) : "from-stone-400 to-stone-600"} shadow-[0_5px_12px_-4px_rgba(120,53,15,.5)]`
                                          : "text-ink-300"
                                      } ${
                                        isSel
                                          ? "animate-pulse ring-4 ring-amber-400 ring-offset-2 ring-offset-amber-50"
                                          : ""
                                      } ${isFlash ? "ring-2 ring-amber-400" : ""}`}
                                    >
                                      {occupant ? initialsOf(name) : <Plus className="size-4" />}
                                    </span>
                                  </span>
                                  <span
                                    className={`w-full truncate rounded px-1 text-center text-[10.5px] font-bold ${
                                      occupant ? "text-ink-800" : "text-ink-300"
                                    }`}
                                  >
                                    {occupant ? name : "فارغ"}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* شعاع ضوء من النافذة */}
          <div
            className="pointer-events-none absolute -top-2 start-0 h-full w-1/3 bg-gradient-to-l from-transparent via-amber-100/25 to-transparent"
            style={{ clipPath: "polygon(65% 0, 100% 0, 45% 100%, 0% 100%)" }}
            aria-hidden
          />
        </div>

        {/* الباب */}
        <div className="mt-4 flex items-center justify-end gap-1.5 text-[11px] font-bold text-ink-400">
          <DoorOpen className="size-4" aria-hidden />
          الباب
        </div>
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
                className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold transition-all ${
                  selected
                    ? "border-brand-400 bg-white text-brand-800 shadow-sm hover:-translate-y-0.5 hover:bg-brand-50"
                    : "border-sand-300 bg-sand-50 text-ink-500"
                }`}
              >
                <span className={`flex size-5 items-center justify-center rounded-full bg-gradient-to-br ${gradientOf(s)} text-[9px] font-black text-white`} aria-hidden>
                  {initialsOf(s.name)}
                </span>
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
  { id: "snapshot", label: "بطاقة القسم", icon: BarChart3, desc: "توزيع المستويات ولوحة الشرف وقائمة الدعم — من نقاطك الفعلية" },
  { id: "reminders", label: "التذكيرات «ذكّرني»", icon: BellRing, desc: "ملاحظات مجدولة على التلاميذ — المستحق يظهر في «يوم الأستاذ»" },
  { id: "attendance", label: "الحضور والغياب", icon: Users, desc: "تسجيل يومي بنقرة: حاضر / غائب / متأخر — مع أرشيف" },
  { id: "seating", label: "مخطط المقاعد", icon: Armchair, desc: "طاولات مزدوجة وتوزيع تربوي ذكي يحترم الفصل" },
] as const;

/* ══════════════ بطاقة القسم — من النقاط الفعلية ══════════════ */

const LEVEL_BANDS: { label: string; min: number; color: string }[] = [
  { label: "ممتاز (16-20)", min: 16, color: "bg-emerald-500" },
  { label: "جيد جدًا (14-16)", min: 14, color: "bg-brand-500" },
  { label: "جيد (12-14)", min: 12, color: "bg-brand-500" },
  { label: "متوسط (10-12)", min: 10, color: "bg-amber-400" },
  { label: "دون المتوسط (8-10)", min: 8, color: "bg-orange-500" },
  { label: "غير مستوفٍ (<8)", min: 0, color: "bg-red-500" },
];

function ClassSnapshot({
  students,
  columns,
  attendance,
}: {
  students: StudentRow[];
  columns: MarkColumn[];
  attendance: Record<string, Record<string, AttendanceStatus>>;
}) {
  const scored = students
    .map((s) => ({ student: s, score: continuousScore(s, columns) }))
    .filter((x): x is { student: StudentRow; score: number } => x.score !== null)
    .sort((a, b) => b.score - a.score);

  if (scored.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-sand-300 px-4 py-6 text-center text-sm text-ink-500">
        أدخل نقاطًا في جدول التنقيط وستظهر بطاقة القسم فورًا: توزيع المستويات ولوحة الشرف وقائمة الدعم 📊
      </p>
    );
  }

  const bands = LEVEL_BANDS.map((band) => ({
    ...band,
    count: scored.filter((x) => x.score >= band.min && x.score < (LEVEL_BANDS.find((b) => b.min > band.min)?.min ?? 21)).length,
  }));
  const honor = scored.slice(0, 3);
  const support = scored.filter((x) => x.score < 10).reverse();
  const maxCount = Math.max(...bands.map((b) => b.count), 1);

  /* غيابات التلاميذ */
  const absenceCount = (studentId: string) =>
    Object.values(attendance).filter((day) => day[studentId] === "absent").length;
  const mostAbsent = students
    .map((s) => ({ name: s.name, count: absenceCount(s.id) }))
    .filter((x) => x.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 3);

  return (
    <div className="space-y-4">
      {/* توزيع المستويات */}
      <div>
        <p className="mb-2 text-xs font-black text-ink-700">توزيع المستويات ({scored.length} منقوطًا)</p>
        <div className="space-y-1.5">
          {bands.map((band) => (
            <div key={band.label} className="flex items-center gap-2">
              <span className="w-32 shrink-0 text-[11px] font-bold text-ink-600">{band.label}</span>
              <div className="h-5 flex-1 overflow-hidden rounded-full bg-sand-100">
                <div
                  className={`h-full rounded-full ${band.color} transition-all duration-700`}
                  style={{ width: `${(band.count / maxCount) * 100}%` }}
                />
              </div>
              <span className="w-8 text-center text-xs font-black text-ink-800">{band.count}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {/* لوحة الشرف */}
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3">
          <p className="mb-2 flex items-center gap-1.5 text-xs font-black text-amber-800">
            <Trophy className="size-4" aria-hidden />
            لوحة الشرف
          </p>
          {honor.map((x, i) => (
            <p key={x.student.id} className="flex items-center gap-2 py-0.5 text-sm font-bold text-ink-800">
              <span className="text-base">{["🥇", "🥈", "🥉"][i]}</span>
              <span className="min-w-0 flex-1 truncate">{x.student.name}</span>
              <span className="rounded-md bg-white px-1.5 py-0.5 text-xs font-black text-amber-700">{x.score}/20</span>
            </p>
          ))}
        </div>

        {/* قائمة الدعم */}
        <div className="rounded-xl border border-red-200 bg-red-50/60 p-3">
          <p className="mb-2 flex items-center gap-1.5 text-xs font-black text-red-700">
            <LifeBuoy className="size-4" aria-hidden />
            يحتاجون دعمًا ({support.length})
          </p>
          {support.length === 0 ? (
            <p className="py-1 text-xs text-ink-500">لا أحد تحت 10/20 — ما شاء الله ✨</p>
          ) : (
            support.slice(0, 6).map((x) => (
              <p key={x.student.id} className="flex items-center gap-2 py-0.5 text-sm font-bold text-ink-800">
                <span className="min-w-0 flex-1 truncate">{x.student.name}</span>
                <span className="rounded-md bg-white px-1.5 py-0.5 text-xs font-black text-red-600">{x.score}/20</span>
              </p>
            ))
          )}
          {support.length > 0 && (
            <p className="mt-2 text-[10.5px] font-semibold text-red-600/80">
              💡 أجلسهم أمامًا من مخطط المقاعد باستراتيجية «الدعم أمامًا»
            </p>
          )}
        </div>
      </div>

      {/* الغيابات */}
      {mostAbsent.length > 0 && (
        <div className="rounded-xl border border-sand-200 bg-sand-50 p-3">
          <p className="mb-1.5 text-xs font-black text-ink-700">أكثر الغياب</p>
          <div className="flex flex-wrap gap-2">
            {mostAbsent.map((x) => (
              <span key={x.name} className="rounded-full bg-white px-3 py-1 text-xs font-bold text-ink-700 shadow-sm">
                {x.name} · <b className="text-red-600">{x.count}</b> غياب
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function GradebookTools(props: ToolsProps & { className?: string }) {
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
              : section.id === "seating"
                ? Object.keys(props.seating.seats).length
                : 0;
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
                {section.id === "snapshot" && (
                  <ClassSnapshot
                    students={props.students}
                    columns={props.columns}
                    attendance={props.attendance}
                  />
                )}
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
                    columns={props.columns}
                    seating={props.seating}
                    className={props.className}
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
