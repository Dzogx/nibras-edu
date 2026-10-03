import { NextResponse } from "next/server";
import { handleRoute } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { timetableSchema, DAYS, TIME_SLOTS, BREAKS, ROW_BELLS, canonicalTimeRange } from "@/schemas/timetable";
import { schoolYear } from "@/schemas/gradebook";

/**
 * طباعة الجدول الأسبوعي — A4 أفقي، وثيقة رسمية
 */
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const repo = await getRepository();
    const profile = await repo.getProfile(user.id).catch(() => null);
    const settings = (profile as { settings?: Record<string, unknown> } | null)?.settings ?? {};
    const parsed = timetableSchema.safeParse(settings.timetable);
    const tt = parsed.success ? parsed.data : { slots: [], schoolName: "" };

    const slots = tt.slots;
    const canon = slots.map((s) => ({ s, c: canonicalTimeRange(s.startTime, s.endTime) }));
    const customTimes = [...new Set(canon.map((x) => `${x.c.start}-${x.c.end}`))]
      .filter((t) => !TIME_SLOTS.includes(t as (typeof TIME_SLOTS)[number]))
      .sort();
    const times = [...TIME_SLOTS, ...customTimes];
    const year = schoolYear();
    const teacherName = profile?.fullName ?? "";

    const cell = "border border-black/70 px-1 py-1.5 text-center";
    const head = `${cell} bg-black/[0.04] font-bold`;

    const rows = times
      .map((time) => {
        const [start, end] = time.split("-");
        const cells = DAYS.map((d) => {
          const hit = canon.find((x) => x.s.day === d.id && x.c.start === start && x.c.end === end);
          const s = hit?.s;
          return `<td class="${cell}">${s ? `${s.section}<br/><span style="font-size:8px">${s.subject.replace("التربية ", "")}${s.room ? ` · ${s.room}` : ""}</span>` : ""}</td>`;
        }).join("");
        const breakAfter = BREAKS.find((b) => b.after === time);
        const breakRow = breakAfter
          ? `<tr><td colspan="6" style="text-align:center;font-size:8pt;color:#666;padding:1mm;border:none">☕ ${breakAfter.label}</td></tr>`
          : "";
        const bell = ROW_BELLS[time];
        return `<tr><td class="${head}">${start}<br/>${end}${bell ? `<br/><span style="font-size:7.5pt;color:#555">${bell.replace("الجرس ", "")}</span>` : ""}</td>${cells}</tr>${breakRow}`;
      })
      .join("");

    const html = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8">
<title>الجدول الأسبوعي</title>
<style>
@page { size: A4 landscape; margin: 12mm; }
* { margin: 0; padding: 0; box-sizing: border-box; }
body { font-family: "Segoe UI", "Noto Naskh Arabic", Tahoma, Arial, sans-serif; color: #111; }
table { width: 100%; border-collapse: collapse; margin-top: 4mm; }
th, td { border: 1px solid #222; padding: 2mm; text-align: center; font-size: 11pt; }
th { background: #f0f0f0; }
.hdr { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #111; padding-bottom: 3mm; }
.sig { margin-top: 12mm; display: flex; justify-content: space-between; font-size: 11pt; font-weight: bold; }
@media print { .no-print { display: none !important; } }
</style>
</head>
<body>
<div class="no-print" style="position:sticky;top:0;z-index:9;background:#f0fdfa;border:1.5px solid #0d9488;border-radius:10px;padding:10px 14px;display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:center;margin-bottom:4mm">
  <button id="pbtn" onclick="window.print()" style="background:#0d9488;color:#fff;border:none;border-radius:9px;padding:10px 22px;font-size:12.5pt;font-weight:800;font-family:inherit;cursor:pointer">🖨️ طباعة / حفظ PDF</button>
  <span style="font-size:9.5pt;color:#0f766e">لم يظهر الحوار تلقائيًا؟ استعمل الزر — أو من قائمة المتصفح ⋮ اختر «طباعة» / «مشاركة ← طباعة»</span>
</div>
<div class="hdr">
  <div style="text-align:center;font-size:11pt;font-weight:bold;width:33%">
    الجمهورية الجزائرية الديمقراطية الشعبية<br/>وزارة التربية الوطنية
  </div>
  <div style="text-align:center;width:33%">
    <div style="font-size:14pt;font-weight:bold">الجدول الأسبوعي</div>
    <div style="font-size:10pt">${tt.schoolName || "متوسطة: ................"}</div>
    <div style="font-size:10pt">السنة الدراسية: ${year}</div>
  </div>
  <div style="text-align:center;font-size:10pt;width:33%">
    الأستاذ(ة): ${teacherName}<br/>
    المادة: التاريخ والجغرافيا والتربية المدنية
  </div>
</div>
<table>
  <thead>
    <tr>
      <th style="width:60px">الساعة</th>
      ${DAYS.map((d) => `<th>${d.name}</th>`).join("")}
    </tr>
  </thead>
  <tbody>${rows}</tbody>
</table>
<div class="sig">
  <p>توقيع الأستاذ(ة)</p>
  <p>تأشير المدير(ة)</p>
</div>
<script>if (typeof window.print !== "function") { var b = document.getElementById("pbtn"); if (b) b.style.display = "none"; }</script>
</body>
</html>`;

    return new NextResponse(html, {
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store" },
    }) as NextResponse;
  });
}
