"use client";

import * as React from "react";
import { CoordinatorPanel } from "@/components/timetable/coordinator-panel";
import { CalendarDays, Loader2, Plus, Printer, Trash2, X } from "lucide-react";
import { api } from "@/lib/api-client";
import { InstitutionCard } from "@/components/timetable/institution-card";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardContent } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/form-controls";
import { useToast } from "@/components/ui/toast";
import {
  DAYS,
  TIMETABLE_SUBJECTS,
  TIME_SLOTS,
  BREAKS,
  rowBells,
  canonicalTimeRange,
  DEFAULT_BREAKS,
  subjectColor,
  parseTimeRange,
  parsePastedSlots,
  newSlotId,
  type Slot,
  type Timetable,
} from "@/schemas/timetable";

/* ============================================================
 * الجدول الأسبوعي — شبكة أيام×ساعات قابلة للتحرير
 * ============================================================ */

export default function TimetablePage() {
  const { push } = useToast();
  const [timetable, setTimetable] = React.useState<Timetable | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [editingSlot, setEditingSlot] = React.useState<Slot | null>(null);
  const [sectionsInput, setSectionsInput] = React.useState("");
  const [pasteText, setPasteText] = React.useState("");

  React.useEffect(() => {
    api<{ timetable: Timetable }>("/api/timetable")
      .then((d) => {
        setTimetable(d.timetable);
        /* اسم المدرسة من الملف الشخصي — لا يُسأل الأستاذ مرتين */
        if (!d.timetable.schoolName) {
          api<{ user?: { school?: string } }>("/api/auth/me")
            .then((me) => {
              const sc = me.user?.school ?? "";
              if (sc) setTimetable((t) => (t && !t.schoolName ? { ...t, schoolName: sc } : t));
            })
            .catch(() => {});
        }
      })
      .catch(() => setTimetable({ slots: [], schoolName: "", assignedSections: [], share: false }))
      .finally(() => setLoading(false));
  }, []);

  async function save(next: Timetable) {
    setTimetable(next);
    setSaving(true);
    try {
      await api("/api/timetable", { method: "PUT", body: JSON.stringify(next) });
    } catch (e) {
      push({ tone: "error", title: "تعذّر الحفظ", description: e instanceof Error ? e.message : undefined });
    } finally {
      setSaving(false);
    }
  }

  function addOrEditSlot(slot: Slot) {
    const next = { ...timetable! };
    const idx = next.slots.findIndex((s) => s.id === slot.id);
    if (idx >= 0) next.slots[idx] = slot;
    else next.slots.push(slot);
    next.slots.sort((a, b) => a.day - b.day || a.startTime.localeCompare(b.startTime));
    setEditingSlot(null);
    void save(next);
  }

  function removeSlot(id: string) {
    const next = { ...timetable!, slots: timetable!.slots.filter((s) => s.id !== id) };
    setEditingSlot(null);
    void save(next);
  }

  const assigned = timetable?.assignedSections ?? [];
  function addSection() {
    const v = sectionsInput.trim();
    if (!v || !timetable || assigned.includes(v)) return;
    setSectionsInput("");
    void save({ ...timetable, assignedSections: [...assigned, v].sort() });
  }
  function removeSection(sec: string) {
    if (!timetable) return;
    void save({ ...timetable, assignedSections: assigned.filter((x) => x !== sec) });
  }
  function insertPasted() {
    if (!timetable) return;
    const bellsForPaste = timetable.breaks ?? DEFAULT_BREAKS;
    const { slots: parsed, skipped, normalized } = parsePastedSlots(pasteText, bellsForPaste);
    if (parsed.length === 0) {
      push({ tone: "error", title: "لا أسطر صالحة", description: "سطر لكل حصة: اليوم الفترة القسم المادة — مثال: الأحد 08:00-09:00 4/1 تاريخ" });
      return;
    }
    const next = { ...timetable };
    next.slots = [...next.slots, ...parsed.map((sl) => ({ ...sl, id: newSlotId() }))];
    next.slots.sort((a, b) => a.day - b.day || a.startTime.localeCompare(b.startTime));
    const newSections = [...new Set([...assigned, ...parsed.map((x) => x.section)])].sort();
    next.assignedSections = newSections;
    setPasteText("");
    void save(next);
    push({
      tone: "success",
      title: `أُدرجت ${parsed.length} حصة`,
      description:
        [
          skipped ? `${skipped} سطر غير مفهوم تُجاهل` : "",
          normalized.length
            ? `طُبّع جرس 55د على صف الورقة: ${normalized.slice(0, 3).join("، ")}${normalized.length > 3 ? "…" : ""} — إن كانت أجراس مدرستك مختلفة فعدّلها أسفل الترويسة`
            : "",
        ].filter(Boolean).join(" · ") || undefined,
    });
  }

  const [lessons, setLessons] = React.useState<{ id: string; title: string; meta?: { placement?: { section?: string; day?: number; startTime?: string } } }[]>([]);
  React.useEffect(() => {
    api<{ lessons?: unknown[] }>("/api/lessons")
      .then((d) => setLessons((d.lessons ?? []) as never))
      .catch(() => setLessons([]));
  }, []);
  const linkedPrep = (slot: { section: string; day: number; startTime: string }) =>
    lessons.find(
      (l) =>
        l.meta?.placement?.section === slot.section &&
        l.meta?.placement?.day === slot.day &&
        l.meta?.placement?.startTime === slot.startTime,
    )?.title;

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center gap-3 p-16 text-brand-800">
          <Loader2 className="size-6 animate-spin" aria-hidden />
          جارٍ تحميل الجدول…
        </CardContent>
      </Card>
    );
  }

  const slots = timetable?.slots ?? [];
  const uniqueSections = [...new Set(slots.map((s) => s.section))].sort();

  /* الفترات الرسمية دائمًا + أي فترة مخصصة أضافها الأستاذ */
  const officialTimes = [...TIME_SLOTS];
  const bells = timetable?.breaks ?? DEFAULT_BREAKS;
  const schoolName = timetable?.schoolName ?? "";
  const bellsByRow = rowBells(bells);
  const customTimes = [...new Set(slots.map((s) => { const c = canonicalTimeRange(s.startTime, s.endTime, bells); return `${c.start}-${c.end}`; }))]
    .filter((t) => !officialTimes.includes(t as (typeof TIME_SLOTS)[number]))
    .sort();
  const displayTimes = [...officialTimes, ...customTimes];

  return (
    <div className="space-y-4">
      {/* الترويسة */}
      <div className="rounded-2xl border border-brand-200 bg-gradient-to-l from-brand-50 to-sand-50 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-xl font-bold text-ink-900">
              <CalendarDays className="size-6 text-brand-700" aria-hidden />
              الجدول الأسبوعي
            </h1>
            <p className="mt-1 text-sm text-ink-600">
              انقر أي خانة فارغة لإضافة حصة — أو انقر حصة موجودة لتعديلها
            </p>
          </div>
          <div className="flex items-center gap-2">
            {saving ? (
              <span className="text-xs font-bold text-brand-600">يُحفظ…</span>
            ) : slots.length > 0 ? (
              <span className="text-xs font-bold text-emerald-700">✓ محفوظ</span>
            ) : null}
            <Button
              variant="outline"
              onClick={() => window.open("/api/timetable/print", "_blank")}
            >
              <Printer className="size-3.5" aria-hidden />
              ⬇ حفظ PDF
            </Button>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {assigned.map((sec) => (
            <Badge key={sec} tone="default">
              {sec}
              <button type="button" onClick={() => removeSection(sec)} className="ms-1 inline-flex size-6 items-center justify-center rounded-md text-ink-600 hover:bg-red-50 hover:text-red-600" aria-label={`حذف ${sec}`}>×</button>
            </Badge>
          ))}
          <Input
            value={sectionsInput}
            onChange={(e) => setSectionsInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addSection(); } }}
            placeholder="أقسامك المسندة: 4/1 ثم Enter"
            className="h-8 w-40 text-xs"
          />
          <Button variant="outline" className="h-8 px-2 text-xs" onClick={addSection}>+ قسم</Button>
        </div>
        {/* ═══ أجراس مدرستك ونهاية يومك — فرضٌ سابق صار إعدادًا (قرار الأستاذ 2026-10-12) ═══ */}
        <div className="mt-4 rounded-xl border border-sand-200 bg-white/70 p-3">
          <p className="text-xs font-black text-ink-800">🔔 أجراس استراحة مدرستك ومتى ينتهي يومك</p>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs font-bold text-ink-700">
            <label className="flex items-center gap-1">
              استراحة الصباح
              <Input type="time" value={bells.morningStart} onChange={(e) => timetable && save({ ...timetable, breaks: { ...bells, morningStart: e.target.value || bells.morningStart } })} className="h-8 w-24 text-xs" dir="ltr" />
              ←
              <Input type="time" value={bells.morningEnd} onChange={(e) => timetable && save({ ...timetable, breaks: { ...bells, morningEnd: e.target.value || bells.morningEnd } })} className="h-8 w-24 text-xs" dir="ltr" />
            </label>
            <label className="flex items-center gap-1">
              استراحة المساء
              <Input type="time" value={bells.eveningStart} onChange={(e) => timetable && save({ ...timetable, breaks: { ...bells, eveningStart: e.target.value || bells.eveningStart } })} className="h-8 w-24 text-xs" dir="ltr" />
              ←
              <Input type="time" value={bells.eveningEnd} onChange={(e) => timetable && save({ ...timetable, breaks: { ...bells, eveningEnd: e.target.value || bells.eveningEnd } })} className="h-8 w-24 text-xs" dir="ltr" />
            </label>
            <label className="flex items-center gap-1">
              يومي ينتهي
              <select
                value={timetable?.dayEndHour == null ? "auto" : String(timetable.dayEndHour)}
                onChange={(e) => timetable && save({ ...timetable, dayEndHour: e.target.value === "auto" ? undefined : Number(e.target.value) })}
                className="h-8 rounded-lg border border-sand-300 bg-white px-2 text-xs font-bold text-ink-800"
              >
                <option value="auto">تلقائيًا (نهاية آخر حصة)</option>
                {[12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23].map((h) => (
                  <option key={h} value={h}>من الساعة {h}:00</option>
                ))}
              </select>
              لتنتقل الشاشة إلى تحضير الغد
            </label>
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-ink-500">
            هذه الأجراس تُستعمل لتطبيع لصق الجداول (55د → صف الورقة) ولعرض الجرس الفعلي تحت كل خانة؛
            وشاشة اليوم تنتقل لتحضير الغد حين تنتهي آخر حصة في جدولك، أو من الساعة التي تختارها هنا.
          </p>
        </div>
        {schoolName ? <div className="mt-4"><CoordinatorPanel school={schoolName} /></div> : null}
        {uniqueSections.length > 0 ? (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {uniqueSections.map((sec) => (
              <Badge key={sec} tone="sand">{sec}</Badge>
            ))}
            <Badge tone="default">{slots.length} حصة/أسبوع</Badge>
          </div>
        ) : null}
      </div>

      {/* الشبكة */}
      <Card>
        <CardContent className="p-3 sm:p-4">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] border-collapse">
              <thead>
                <tr>
                  <th className="w-20 border-b-2 border-sand-300 p-2 text-center text-xs font-bold text-ink-500">
                    الساعة
                  </th>
                  {DAYS.map((d) => (
                    <th
                      key={d.id}
                      className="border-b-2 border-sand-300 p-2 text-center text-xs font-bold text-ink-900"
                    >
                      {d.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {displayTimes.map((time) => {
                  const { start, end } = parseTimeRange(time);
                  /* فترة راحة بعد هذه الحصة؟ */
                  const breakAfter = BREAKS.find((b) => b.after === time);
                  return (
                    <React.Fragment key={time}>
                    <tr>
                      <td className="border-b border-sand-100 p-1 text-center text-xs font-bold text-ink-500">
                        {start}
                        <br />
                        {end}
                        {bellsByRow[time] ? (
                          <>
                            <br />
                            <span className="text-[10px] font-normal text-ink-400">{bellsByRow[time]}</span>
                          </>
                        ) : null}
                      </td>
                      {DAYS.map((day) => {
                        const cellSlots = slots.filter((s) => {
                          if (s.day !== day.id) return false;
                          const c = canonicalTimeRange(s.startTime, s.endTime, bells);
                          return c.start === start && c.end === end;
                        });
                        return (
                          <td
                            key={day.id}
                            className="border-b border-sand-100 p-1"
                          >
                            {cellSlots.length > 0 ? (
                              cellSlots.map((slot) => {
                                const color = subjectColor(slot.subject);
                                return (
                                  <button
                                    key={slot.id}
                                    type="button"
                                    onClick={() => setEditingSlot(slot)}
                                    className={`mb-1 min-h-[44px] w-full rounded-xl border-2 p-2 text-center transition-transform hover:scale-[1.02] ${color.border} ${color.bg}`}
                                  >
                                    <p className={`text-sm font-bold ${color.text}`}>{slot.section}</p>
                                    <p className="text-xs font-bold text-ink-500">
                                      {slot.subject.replace("التربية ", "").replace("ال", "")}
                                      {slot.room ? ` · ${slot.room}` : ""}
                                    </p>
                                    {linkedPrep(slot) && (
                                      <p className="mt-0.5 truncate text-[9px] font-black text-brand-700" title={linkedPrep(slot)}>
                                        📄 {linkedPrep(slot)}
                                      </p>
                                    )}
                                  </button>
                                );
                              })
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  setEditingSlot({
                                    id: newSlotId(),
                                    day: day.id,
                                    startTime: start,
                                    endTime: end,
                                    section: "",
                                    subject: TIMETABLE_SUBJECTS[0],
                                  })
                                }
                                className="flex h-12 w-full items-center justify-center rounded-xl border-2 border-dashed border-sand-200 text-ink-300 transition-colors hover:border-brand-300 hover:bg-brand-50 hover:text-brand-500"
                                title="إضافة حصة"
                              >
                                <Plus className="size-4" aria-hidden />
                              </button>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                    {breakAfter ? (
                      <tr key={`break-${time}`}>
                        <td colSpan={6} className="p-1">
                          <div className="flex items-center justify-center gap-2 rounded-lg bg-sand-100 py-1 text-xs font-bold text-ink-500">
                            <span className="h-px flex-1 bg-sand-200" />
                            ☕ {breakAfter.label}
                            <span className="h-px flex-1 bg-sand-200" />
                          </div>
                        </td>
                      </tr>
                    ) : null}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* زر إضافة صف ساعات جديد */}
          <div className="mt-3 text-center">
            <Button
              variant="outline"
              onClick={() => {
                const next = { ...timetable! };
                const lastTime = displayTimes[displayTimes.length - 1] ?? "08:00-09:00";
                const { end } = parseTimeRange(lastTime);
                const [h, m] = end.split(":").map(Number);
                const hh = h ?? 8;
                const mm = m ?? 0;
                const newStart = `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
                const newEnd = `${String(hh + 1).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
                // أضف سطرًا جديدًا بجعل خانة وهمية فارغة — الشبكة تعيد الرسم تلقائيًا
                displayTimes.push(`${newStart}-${newEnd}`);
                void save(next);
              }}
            >
              <Plus className="size-3.5" aria-hidden />
              إضافة فترة زمنية
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* اللصق الجماعي: ورقة الأستاذ كاملة في حقل واحد */}
      <Card>
        <CardContent className="space-y-2 p-4">
          <Label>لصق الجدول من ورقتك — سطر لكل حصة</Label>
          <textarea
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            rows={4}
            dir="rtl"
            placeholder={"الأحد 08:00-09:00 4/1 تاريخ\nالاثنين 10:00-11:00 3/2 جغرافيا\nالثلاثاء 13:00-14:00 2/1 تربية مدنية"}
            className="w-full rounded-xl border border-sand-200 p-2 text-sm"
          />
          <div className="flex items-center justify-between">
            <span className="text-xs text-ink-500">اليوم بالاسم أو الرقم (0=الأحد)، الفترة ساعة-ساعة، ثم القسم والمادة</span>
            <Button onClick={insertPasted}>إدراج الحصص</Button>
          </div>
        </CardContent>
      </Card>

      {/* نافذة تعديل/إضافة حصة */}
      {editingSlot ? (
        <SlotEditor
          slot={editingSlot}
          existingSections={[...new Set([...assigned, ...uniqueSections])].sort()}
          onSave={addOrEditSlot}
          onDelete={removeSlot}
          onClose={() => setEditingSlot(null)}
        />
      ) : null}
    <InstitutionCard timetable={timetable} onSave={save} />
    </div>

  );
}

/* ═══ محرر الحصة ═══ */
function SlotEditor({
  slot,
  existingSections,
  onSave,
  onDelete,
  onClose,
}: {
  slot: Slot;
  existingSections: string[];
  onSave: (slot: Slot) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = React.useState<Slot>(slot);
  const isNew = slot.section === "";

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-t-3xl bg-white p-5 shadow-soft sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
        dir="rtl"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-ink-900">
            {isNew ? "إضافة حصة" : `تعديل: ${slot.section}`}
          </h2>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-ink-400 hover:bg-sand-100">
            <X className="size-5" aria-hidden />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <Label>القسم</Label>
            {existingSections.length > 0 ? (
              <Select
                value={draft.section}
                onChange={(e) => setDraft({ ...draft, section: e.target.value })}
              >
                <option value="">— اختر —</option>
                {existingSections.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
                <option value="__custom__">قسم آخر…</option>
              </Select>
            ) : null}
            <Input
              value={draft.section === "__custom__" ? "" : draft.section}
              onChange={(e) => setDraft({ ...draft, section: e.target.value })}
              placeholder="مثال: 4/1"
              className="mt-1"
            />
          </div>

          <div>
            <Label>المادة</Label>
            <Select
              value={draft.subject}
              onChange={(e) => setDraft({ ...draft, subject: e.target.value })}
            >
              {TIMETABLE_SUBJECTS.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </Select>
          </div>

          <div>
            <Label>اليوم</Label>
            <Select
              value={String(draft.day)}
              onChange={(e) => setDraft({ ...draft, day: Number(e.target.value) })}
            >
              {DAYS.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label>من</Label>
              <Input
                type="time"
                value={draft.startTime}
                onChange={(e) => setDraft({ ...draft, startTime: e.target.value })}
              />
            </div>
            <div>
              <Label>إلى</Label>
              <Input
                type="time"
                value={draft.endTime}
                onChange={(e) => setDraft({ ...draft, endTime: e.target.value })}
              />
            </div>
          </div>
        </div>

        <div className="mt-4 flex gap-2">
          <Button
            className="flex-1"
            onClick={() => {
              if (!draft.section.trim()) return;
              onSave({ ...draft, section: draft.section.trim() });
            }}
          >
            {isNew ? "إضافة" : "حفظ"}
          </Button>
          {!isNew ? (
            <Button
              variant="destructive"
              size="sm"
              onClick={() => onDelete(slot.id)}
              title="حذف الحصة"
            >
              <Trash2 className="size-4" aria-hidden />
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
