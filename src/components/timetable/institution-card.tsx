"use client";

import * as React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { api } from "@/lib/api-client";
import type { Timetable } from "@/schemas/timetable";

/* ============================================================
 * R4 طور 1: بطاقة جدول المؤسسة (مشاركة طوعية + تعارضات + مصفوفة)
 * ============================================================ */

interface InstSlot { teacher: string; day: number; startTime: string; endTime: string; section: string; subject: string; room?: string }
interface InstConflict { day: number; startTime: string; endTime: string; kind: "room" | "section"; key: string; teachers: string[] }
interface Inst { school: string; teachers: { name: string; slots: number }[]; slots: InstSlot[]; conflicts: InstConflict[] }

const DAYS_NAMES = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس"];

export function InstitutionCard({ timetable, onSave }: { timetable: Timetable | null; onSave: (t: Timetable) => void }) {
  const [inst, setInst] = React.useState<Inst | null>(null);
  React.useEffect(() => {
    if (!timetable?.schoolName) return;
    api("/api/timetable/institution")
      .then((d) => setInst(d as never))
      .catch(() => setInst(null));
  }, [timetable?.schoolName, timetable?.share]);
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-black text-ink-900">🏫 جدول المؤسسة (طور تجريبي R4)</h2>
          <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-ink-700">
            <input
              type="checkbox"
              className="size-4 accent-brand-600"
              checked={timetable?.share === true}
              onChange={(e) => timetable && void onSave({ ...timetable, share: e.target.checked })}
            />
            أشارك جدولي طوعًا مع منسّق المؤسسة
          </label>
        </div>
        <p className="mt-1 text-xs text-ink-500">
          المشاركة طوعية تمامًا: لا يرى أحد جدولك إلا إن فعّلتها، ويقتصر الجمع على مدرسي مؤسستك نفسها.
        </p>
        {inst ? (
          <div className="mt-3 space-y-3">
            <p className="text-xs font-bold text-ink-700">
              {inst.school} — {inst.teachers.length} أستاذ(ة) مشارك(ة): {inst.teachers.map((t) => `${t.name} (${t.slots})`).join("، ")}
            </p>
            {inst.conflicts.length > 0 ? (
              <div className="rounded-xl border-2 border-red-300 bg-red-50 p-3">
                <p className="text-sm font-black text-red-800">⚠ تعارضات مكتشفة: {inst.conflicts.length}</p>
                <ul className="mt-1 space-y-1 text-xs font-bold text-red-700">
                  {inst.conflicts.map((c, i) => (
                    <li key={i}>
                      {DAYS_NAMES[c.day]} {c.startTime}-{c.endTime}: {c.kind === "room" ? `القاعة ${c.key}` : `القسم ${c.key}`} عند {c.teachers.join(" و ")}
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="rounded-xl border border-emerald-300 bg-emerald-50 p-2 text-xs font-bold text-emerald-800">
                ✓ لا تعارضات بين الجداول المشاركة
              </p>
            )}
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] border-collapse text-[10.5px]">
                <thead>
                  <tr>
                    <th className="border border-sand-300 bg-sand-100 p-1">اليوم/الحصة</th>
                    <th className="border border-sand-300 bg-sand-100 p-1">القسم</th>
                    <th className="border border-sand-300 bg-sand-100 p-1">الأستاذ(ة)</th>
                    <th className="border border-sand-300 bg-sand-100 p-1">القاعة</th>
                    <th className="border border-sand-300 bg-sand-100 p-1">المادة</th>
                  </tr>
                </thead>
                <tbody>
                  {inst.slots
                    .slice()
                    .sort((a, b) => a.day - b.day || a.startTime.localeCompare(b.startTime))
                    .map((s, i) => (
                      <tr key={i}>
                        <td className="border border-sand-200 p-1">{DAYS_NAMES[s.day]} {s.startTime}-{s.endTime}</td>
                        <td className="border border-sand-200 p-1 font-bold">{s.section}</td>
                        <td className="border border-sand-200 p-1">{s.teacher}</td>
                        <td className="border border-sand-200 p-1">{s.room ?? "—"}</td>
                        <td className="border border-sand-200 p-1">{s.subject}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <p className="mt-2 text-xs text-ink-400">فعّل المشاركة أو انتظر مشاركة زملائك لعرض الجدول المجمّع.</p>
        )}
      </CardContent>
    </Card>
  );
}
