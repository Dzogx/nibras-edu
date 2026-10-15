import { NextResponse } from "next/server";
import { fail } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { createServerClient } from "@/lib/data/supabase/client";
import { getRepository } from "@/lib/data";
import { timetableSchema, DAYS } from "@/schemas/timetable";
import { computeConflicts, type SharedSlot } from "@/services/institution";
import { schoolYear } from "@/schemas/gradebook";

/* ============================================================
 * ورقة A4 أفقية رسمية لجدول المؤسسة المنشور (R4 طور 2)
 * — تُعلَّق في غرفة الأساتذة: مصفوفة زمن×أيام بأسماء الأساتذة
 * والأقسام والقاعات، وخانات التعارض حمراء صريحة، وتوقيعا المنسق
 * والمدير. القياس خادمي كمSheet الجدول الشخصي: عدد الصفوف معروف
 * قبل الرسم فلا تخمين في الملاءمة.
 * ============================================================ */
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const user = await requireUser(request);
    const repo = await getRepository();
    const me = await repo.getProfile(user.id).catch(() => null);
    const tt = timetableSchema.safeParse((me as { settings?: Record<string, unknown> } | null)?.settings?.timetable);
    const school = tt.success ? tt.data.schoolName : "";
    if (!school) return fail("لا اسم مدرسة في جدولك بعد.", "NO_SCHOOL", 400);

    const sb = await createServerClient();
    if (!sb) return fail("قاعدة البيانات غير مهيأة.", "NO_DB", 503);
    const { data, error } = await sb
      .from("institution_timetables")
      .select("id, published_at")
      .eq("school", school)
      .eq("status", "published")
      .order("published_at", { ascending: false })
      .limit(1);
    if (error) {
      if (/PGRST205|schema cache/i.test(error.message))
        return fail("لا جدول منشور لمؤسستك بعد — ينشره المنسق من صفحة الجدول.", "NO_PUBLISHED", 404);
      return fail(error.message, "DB", 500);
    }
    const head = (data ?? [])[0] as { id: string; published_at: string | null } | undefined;
    if (!head) return fail("لا جدول منشور لمؤسستك بعد — ينشره المنسق من صفحة الجدول.", "NO_PUBLISHED", 404);
    const { data: slotRows, error: sErr } = await sb
      .from("institution_slots")
      .select("teacher_name, day, start_time, end_time, section, subject, room")
      .eq("timetable_id", head.id);
    if (sErr) return fail(sErr.message, "DB", 500);

    const slots = (slotRows ?? []).map((s: Record<string, unknown>) => ({
      teacher: String(s.teacher_name),
      day: Number(s.day),
      startTime: String(s.start_time),
      endTime: String(s.end_time),
      section: String(s.section),
      subject: String(s.subject),
      room: s.room ? String(s.room) : undefined,
    })) as SharedSlot[];
    const conflicts = computeConflicts(slots);
    const conflictKey = new Set(conflicts.map((c) => `${c.day}|${c.startTime}|${c.endTime}`));

    const times = [...new Set(slots.map((s) => `${s.startTime}-${s.endTime}`))].sort();
    const totalRows = times.length + 1;
    /* مقياس محسوب: أفقية 297mm عرضًا؛ الخلية تحمل سطرًا لكل أستاذ في الخانة */
    const fs = totalRows <= 9 ? 9 : totalRows <= 12 ? 8 : 7;
    const pad = totalRows <= 9 ? 1.1 : 0.8;
    const cell = `border:0.25mm solid #000;padding:${pad}mm;text-align:center;font-size:${fs}pt;vertical-align:middle`;
    const headCell = `${cell};background:#0000000a;font-weight:bold`;

    const bodyRows = times
      .map((time) => {
        const [start, end] = time.split("-");
        const cells = DAYS.map((d) => {
          const hits = slots.filter((s) => s.day === d.id && s.startTime === start && s.endTime === end);
          if (!hits.length) return `<td style="${cell}"></td>`;
          const isConf = conflictKey.has(`${d.id}|${start}|${end}`);
          const inner = hits
            .map(
              (h) =>
                `<div style="font-weight:bold">${h.section} · ${h.teacher}</div>` +
                `<div style="font-size:${Math.max(5, fs - 2)}pt">${h.subject}${h.room ? ` · ${h.room}` : ""}</div>`,
            )
            .join("");
          return `<td style="${cell};${isConf ? "background:#7f1d1d1a;outline:0.6mm solid #b91c1c" : ""}">${inner}</td>`;
        }).join("");
        return `<tr><td style="${headCell};white-space:nowrap" dir="ltr">${start} – ${end}</td>${cells}</tr>`;
      })
      .join("");

    const publishedAr = head.published_at
      ? new Date(head.published_at).toLocaleDateString("ar-DZ-u-nu-latn", { day: "numeric", month: "long", year: "numeric" })
      : "";
    const teachers = [...new Set(slots.map((s) => s.teacher))];
    const conflictsHtml = conflicts.length
      ? `<div style="margin-top:3mm;font-size:8pt;color:#7f1d1d;font-weight:bold">⚠ تعارضات مكشوفة (${conflicts.length}): ` +
        conflicts
          .map((c) => `${DAYS[c.day]?.name ?? ""} ${c.startTime} — ${c.kind === "room" ? "قاعة" : "قسم"} ${c.key}: ${c.teachers.join(" و")}`)
          .join(" · ") +
        `</div>`
      : "";

    const html = `<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8">
<title>جدول المؤسسة — ${school}</title>
<style>@page{size:A4 landscape;margin:8mm}body{font-family:'Cairo','Noto Naskh Arabic',serif;margin:0;color:#000}
table{border-collapse:collapse;width:100%}</style></head><body>
<div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:2mm">
  <div style="font-size:13pt;font-weight:900">${school} — الجدول الأسبوعي الموحّد</div>
  <div style="font-size:8pt">السنة الدراسية ${schoolYear()} · نُشر ${publishedAr} · ${teachers.length} أساتذة · ${slots.length} حصة</div>
</div>
<table><thead><tr><th style="${headCell}">الوقت</th>${DAYS.map((d) => `<th style="${headCell}">${d.name}</th>`).join("")}</tr></thead>
<tbody>${bodyRows}</tbody></table>
${conflictsHtml}
<div style="margin-top:6mm;display:flex;justify-content:space-between;font-size:8.5pt;font-weight:bold">
  <span>توقيع المنسق: ............................</span>
  <span>توقيع المدير: ............................</span>
  <span style="font-weight:normal">أُنشئت آليًا من الجداول المشاركة طوعًا في نبراس — بلا إدخال يدوي</span>
</div>
<script>window.onload=()=>setTimeout(()=>window.print(),300)</script>
</body></html>`;
    return new NextResponse(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "جلسة غير صالحة — سجّل الدخول أولًا." }, { status: 401 });
  }
}
