"use client";

import * as React from "react";
import { CalendarDays, Loader2, Plus, Printer, Trash2, X } from "lucide-react";
import { api } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardContent } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/form-controls";
import { useToast } from "@/components/ui/toast";
import {
  DAYS,
  TIMETABLE_SUBJECTS,
  TIME_SLOTS,
  BREAKS,
  subjectColor,
  parseTimeRange,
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

  React.useEffect(() => {
    api<{ timetable: Timetable }>("/api/timetable")
      .then((d) => setTimetable(d.timetable))
      .catch(() => setTimetable({ slots: [], schoolName: "" }))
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
  const customTimes = [...new Set(slots.map((s) => `${s.startTime}-${s.endTime}`))]
    .filter((t) => !officialTimes.includes(t as (typeof TIME_SLOTS)[number]))
    .sort();
  const displayTimes = [...officialTimes, ...customTimes];

  return (
    <div className="space-y-4">
      {/* الترويسة */}
      <div className="rounded-2xl border border-brand-200 bg-gradient-to-l from-brand-50 to-sand-50 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-xl font-black text-ink-900">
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
              <span className="text-xs font-bold text-emerald-600">✓ محفوظ</span>
            ) : null}
            <Button
              variant="outline"
              size="sm"
              onClick={() => window.open("/api/timetable/print", "_blank")}
            >
              <Printer className="size-3.5" aria-hidden />
              طباعة
            </Button>
          </div>
        </div>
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
                  <th className="w-20 border-b-2 border-gray-300 p-2 text-center text-[10px] font-black text-ink-500">
                    الساعة
                  </th>
                  {DAYS.map((d) => (
                    <th
                      key={d.id}
                      className="border-b-2 border-gray-300 p-2 text-center text-xs font-black text-ink-900"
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
                      <td className="border-b border-gray-100 p-1 text-center text-[10px] font-bold text-ink-500">
                        {start}
                        <br />
                        {end}
                      </td>
                      {DAYS.map((day) => {
                        const cellSlots = slots.filter(
                          (s) => s.day === day.id && s.startTime === start && s.endTime === end,
                        );
                        return (
                          <td
                            key={day.id}
                            className="border-b border-gray-100 p-1"
                          >
                            {cellSlots.length > 0 ? (
                              cellSlots.map((slot) => {
                                const color = subjectColor(slot.subject);
                                return (
                                  <button
                                    key={slot.id}
                                    type="button"
                                    onClick={() => setEditingSlot(slot)}
                                    className={`mb-1 w-full rounded-xl border-2 p-2 text-center transition-transform hover:scale-[1.02] ${color.border} ${color.bg}`}
                                  >
                                    <p className={`text-sm font-black ${color.text}`}>{slot.section}</p>
                                    <p className="text-[10px] font-bold text-ink-500">
                                      {slot.subject.includes("مدنية") ? "مدنية" : "تاريخ وجغرافيا"}
                                    </p>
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
                          <div className="flex items-center justify-center gap-2 rounded-lg bg-sand-100 py-1 text-[10px] font-bold text-ink-400">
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
              size="sm"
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

      {/* نافذة تعديل/إضافة حصة */}
      {editingSlot ? (
        <SlotEditor
          slot={editingSlot}
          existingSections={uniqueSections}
          onSave={addOrEditSlot}
          onDelete={removeSlot}
          onClose={() => setEditingSlot(null)}
        />
      ) : null}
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
          <h2 className="text-lg font-black text-ink-900">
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
