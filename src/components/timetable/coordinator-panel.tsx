"use client";

import * as React from "react";
import { Building2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/form-controls";
import { api } from "@/lib/api-client";
import { useToast } from "@/components/ui/toast";

/* ============================================================
 * لوحة المنسّق (R4 طور 2) — لصق جدول المؤسسة متعدد الأساتذة،
 * حفظ مسودة، ثم نشر يربط كل سطر بأستاذِه الموسوم حتميًا.
 * ============================================================ */

interface DraftSlot {
  teacher: string;
  day: number;
  startTime: string;
  endTime: string;
  section: string;
  subject: string;
  linkedUserId: string | null;
}
interface PublishedState {
  school: string;
  publishedAt: string | null;
  slots: { teacher: string; day: number; startTime: string; endTime: string; section: string; subject: string; room?: string; linked: boolean }[];
  teachers: string[];
  conflicts: { day: number; startTime: string; kind: string; key: string; teachers: string[] }[];
}
interface DraftState {
  id: string;
  status: string;
  rawText: string;
  slots: DraftSlot[];
  conflicts: { day: number; startTime: string; kind: string; key: string; teachers: string[] }[];
  unlinked: number;
}

const DAY = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس"];

export function CoordinatorPanel({ school }: { school: string }) {
  const { push } = useToast();
  const [raw, setRaw] = React.useState("");
  const [draft, setDraft] = React.useState<DraftState | null>(null);
  const [pub, setPub] = React.useState<PublishedState | null>(null);
  const [busy, setBusy] = React.useState<"" | "save" | "publish">("");

  const load = React.useCallback(async () => {
    try {
      const d = await api<{ draft: DraftState | null }>("/api/timetable/institution/draft");
      setDraft(d.draft);
      if (d.draft) setRaw(d.draft.rawText);
    } catch {
      /* الميزة غير مهيأة (الهجرة غير مطبقة) — تُعلن عند أول حفظ */
    }
    try {
      const pv = await api<{ published: PublishedState | null }>("/api/timetable/institution/published");
      setPub(pv.published);
    } catch {
      /* الميزة غير مهيأة (الهجرة غير مطبقة) — تُعلن عند أول حفظ */
    }
  }, []);
  React.useEffect(() => {
    void load();
  }, [load]);

  async function save() {
    setBusy("save");
    try {
      const r = await api<{ rows: number; skipped: number; normalized: string[] }>("/api/timetable/institution/draft", {
        method: "PUT",
        body: JSON.stringify({ rawText: raw }),
      });
      push({
        tone: "success",
        title: `حُفظت المسودة: ${r.rows} سطرًا`,
        description: [
          r.skipped ? `${r.skipped} سطر غير مفهوم` : "",
          r.normalized.length ? `تطبيع جرس: ${r.normalized.slice(0, 2).join("، ")}` : "",
        ].filter(Boolean).join(" · ") || undefined,
      });
      await load();
    } catch (e) {
      push({ tone: "error", title: "تعذّر حفظ المسودة", description: e instanceof Error ? e.message : undefined });
    } finally {
      setBusy("");
    }
  }

  async function publish() {
    setBusy("publish");
    try {
      const r = await api<{ total: number; linked: number; teacherKnownSlotMissing: number; noTeacher: number; conflicts: unknown[] }>(
        "/api/timetable/institution/publish",
        { method: "POST" },
      );
      push({
        tone: r.noTeacher + r.teacherKnownSlotMissing === 0 ? "success" : "info",
        title: `نُشر جدول ${school}: ${r.linked}/${r.total} سطرًا مرتبطًا`,
        description:
          r.noTeacher + r.teacherKnownSlotMissing > 0
            ? `غير مرتبط: ${r.noTeacher} باسم أستاذ غير موسوم، ${r.teacherKnownSlotMissing} بخانة خارج جدوله`
            : "كل الأسطر ربطت بجداول أساتذتها الموسومة ✓",
      });
      await load();
    } catch (e) {
      push({ tone: "error", title: "تعذّر النشر", description: e instanceof Error ? e.message : undefined });
    } finally {
      setBusy("");
    }
  }

  return (
    <Card className="border-violet-200">
      <CardContent className="space-y-3 p-5">
        <h2 className="flex items-center gap-2 text-base font-black text-ink-900">
          <Building2 className="size-5 text-violet-700" aria-hidden />
          تنسيق جدول المؤسسة — {school}
        </h2>
        <p className="text-xs leading-relaxed text-ink-600">
          سطر لكل حصة بأي صيغة: «الأستاذ اليوم الفترة القسم [القاعة] المادة». عند النشر يُربط كل سطر
          حتميًا بجدول الأستاذ الموسوم (مشاركة مفعّلة بنفس المدرسة)؛ ما لا يطابق يبقى ظاهرًا غير مرتبط.
        </p>
        <Textarea
          value={raw}
          onChange={(e) => setRaw(e.target.value)}
          placeholder={"بن يوسف كريم الاثنين 08:00-09:00 4م2 ق2 التاريخ\nحمدي سارة الأحد 14:00-15:00 4م1 ق1 الجغرافيا"}
          className="min-h-28 text-xs"
          dir="rtl"
        />
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={() => void save()} disabled={busy !== ""}>
            {busy === "save" ? "يُحفظ…" : "💾 حفظ مسودة"}
          </Button>
          {pub ? (
            <Button variant="outline" onClick={() => window.open("/api/timetable/institution/print", "_blank")}>
              ⬇ ورقة A4 رسمية للجدول المنشور
            </Button>
          ) : null}
          <Button variant="outline" onClick={() => void publish()} disabled={busy !== "" || !draft}>
            {busy === "publish" ? "ينشر…" : "📣 نشر وربط بجداول الأساتذة"}
          </Button>
          {draft ? (
            <span className="text-xs font-bold text-ink-600">
              الحالة: {draft.status === "published" ? "منشور ✓" : "مسودة"} · {draft.slots.length} سطرًا
              {draft.unlinked ? ` · غير مرتبط ${draft.unlinked}` : ""}
            </span>
          ) : null}
        </div>
        {draft && draft.slots.length > 0 ? (
          <ul className="space-y-1 text-xs font-bold text-ink-700">
            {draft.slots.slice(0, 6).map((s, i) => (
              <li key={i} className="flex flex-wrap items-center gap-2">
                <span className={s.linkedUserId ? "text-emerald-700" : "text-amber-700"}>{s.linkedUserId ? "✓" : "○"}</span>
                {s.teacher} — {DAY[s.day]} {s.startTime} — {s.section} {s.subject}
              </li>
            ))}
            {draft.slots.length > 6 ? <li className="text-ink-500">… و{draft.slots.length - 6} سطرًا آخر</li> : null}
          </ul>
        ) : null}
        {pub && pub.slots.length > 0 ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
            <p className="text-xs font-black text-emerald-900">
              🏫 الجدول الرسمي المنشور لمؤسستك — {pub.teachers.length} أساتذة · {pub.slots.length} حصة
              {pub.publishedAt ? ` · نُشر ${new Date(pub.publishedAt).toLocaleDateString("ar-DZ")}` : ""}
            </p>
            <div className="mt-2 space-y-2">
              {[0, 1, 2, 3, 4].map((day) => {
                const rows = pub.slots.filter((x) => x.day === day);
                if (!rows.length) return null;
                return (
                  <div key={day}>
                    <p className="text-[11px] font-black text-ink-700">{DAY[day]}</p>
                    <ul className="mt-0.5 space-y-0.5">
                      {rows.map((r, i) => (
                        <li key={i} className="flex flex-wrap items-center gap-x-2 text-[11px] font-bold text-ink-700">
                          <span dir="ltr" className="font-['Cairo'] text-ink-500">{r.startTime}</span>
                          <span>{r.section}</span>
                          <span className="text-ink-500">{r.subject}</span>
                          <span className={r.linked ? "text-emerald-800" : "text-amber-700"}>{r.teacher}</span>
                          {r.room ? <span className="text-ink-400">{r.room}</span> : null}
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
            {pub.conflicts.length > 0 ? (
              <p className="mt-2 rounded-lg border-2 border-red-200 bg-red-50 p-2 text-[11px] font-black text-red-800">
                ⚠ {pub.conflicts.length} تعارضًا في الجدول المنشور — بلّغ منسّقك
              </p>
            ) : null}
          </div>
        ) : null}
        {draft && draft.conflicts.length > 0 ? (
          <p className="rounded-xl border-2 border-red-200 bg-red-50 p-2 text-xs font-black text-red-800">
            ⚠ {draft.conflicts.length} تعارضًا (قاعة/قسم في نفس الخانة):{" "}
            {draft.conflicts.slice(0, 3).map((c) => `${DAY[c.day]} ${c.startTime} ${c.kind === "room" ? "قاعة" : "قسم"} ${c.key}`).join(" · ")}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
