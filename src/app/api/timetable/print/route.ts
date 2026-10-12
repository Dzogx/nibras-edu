import { NextResponse } from "next/server";
import { handleRoute } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { timetableSchema, DAYS, TIME_SLOTS, breaksRows, rowBells, canonicalTimeRange, DEFAULT_BREAKS } from "@/schemas/timetable";
import { schoolYear } from "@/schemas/gradebook";

/**
 * طباعة الجدول الأسبوعي — وضعان بقرار الأستاذ (2026-10-04):
 *  ?size=full : ورقة A4 أفقية واحدة مضمونة (مقياس محسوب من عدد الصفوف)
 *  ?size=half : نصف ورقة A4 (كتلة ≤96mm بخط قصّ) للقصة واللصق في الدفتر
 * القياس خادمي: عدد الصفوف معروف قبل الرسم فلا تخمين في الملاءمة.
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

    const url = new URL(request.url);
    const half = url.searchParams.get("size") === "half";

    const slots = tt.slots;
    const bells = parsed.success ? (parsed.data.breaks ?? DEFAULT_BREAKS) : DEFAULT_BREAKS;
    const BREAKS = breaksRows(bells);
    const ROW_BELLS = rowBells(bells);
    const canon = slots.map((s) => ({ s, c: canonicalTimeRange(s.startTime, s.endTime, bells) }));
    const customTimes = [...new Set(canon.map((x) => `${x.c.start}-${x.c.end}`))]
      .filter((t) => !TIME_SLOTS.includes(t as (typeof TIME_SLOTS)[number]))
      .sort();
    const times = [...TIME_SLOTS, ...customTimes];
    const breaksShown = half ? 0 : BREAKS.filter((b) => times.includes(b.after)).length;
    const totalRows = times.length + breaksShown + 1;
    const year = schoolYear();
    const teacherName = profile?.fullName ?? "";

    /* مقياس محسوب: ورقة أفقية 210mm؛ ميزانية الجدول بعد الترويسة (والتوقيع في الكامل) */
    const fs = half ? (totalRows <= 12 ? 7.5 : totalRows <= 15 ? 6.5 : 6) : totalRows <= 12 ? 9.5 : totalRows <= 15 ? 8.5 : 7.5;
    const pad = half ? (totalRows <= 12 ? 0.6 : 0.45) : totalRows <= 12 ? 1.2 : 0.9;
    const subFs = Math.max(5, fs - 2);
    const bellFs = Math.max(4.5, fs - 2.5);

    const cell = `border:0.25mm solid #000;padding:${pad}mm;text-align:center;font-size:${fs}pt`;
    const head = `${cell};background:#0000000a;font-weight:bold`;

    const breakFootnote = BREAKS.filter((b) => times.includes(b.after))
      .map((b) => b.label)
      .join(" · ");

    const rows = times
      .map((time) => {
        const [start, end] = time.split("-");
        const cells = DAYS.map((d) => {
          const hit = canon.find((x) => x.s.day === d.id && x.c.start === start && x.c.end === end);
          const s = hit?.s;
          return `<td style="${cell}">${
            s
              ? `<b>${s.section}</b><br/><span style="font-size:${subFs}pt">${s.subject.replace("التربية ", "")}${
                  s.room ? ` · ${s.room}` : ""
                }</span>`
              : ""
          }</td>`;
        }).join("");
        const breakAfter = !half ? BREAKS.find((b) => b.after === time) : undefined;
        const breakRow = breakAfter
          ? `<tr><td colspan="6" style="text-align:center;font-size:${bellFs}pt;color:#555;padding:${pad / 2}mm;border:none">☕ ${breakAfter.label}</td></tr>`
          : "";
        const bell = ROW_BELLS[time];
        return `<tr><td style="${head}">${start}<br/>${end}${
          bell ? `<br/><span style="font-size:${bellFs}pt;color:#444">${bell.replace("الجرس ", "")}</span>` : ""
        }</td>${cells}</tr>${breakRow}`;
      })
      .join("");

    const sigBlock = half
      ? `<div style="display:flex;justify-content:space-between;font-size:${Math.max(5.5, fs - 3)}pt;font-weight:bold;margin-top:2mm">
          <span>توقيع الأستاذ(ة): ............</span><span>تأشير المدير(ة): ............</span>
        </div>`
      : `<div class="sig" style="margin-top:8mm;display:flex;justify-content:space-between;font-size:${Math.max(8, fs - 1)}pt;font-weight:bold">
          <p>توقيع الأستاذ(ة)</p><p>تأشير المدير(ة)</p>
        </div>`;

    const html = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8">
<title>الجدول الأسبوعي</title>
<style>
@page { size: A4 landscape; margin: ${half ? 6 : 8}mm; }
* { margin: 0; padding: 0; box-sizing: border-box; }
body { font-family: "Segoe UI", "Noto Naskh Arabic", Tahoma, Arial, sans-serif; color: #111; }
table { width: 100%; border-collapse: collapse; margin-top: ${half ? 1.5 : 3}mm; page-break-inside: avoid; break-inside: avoid; table-layout: fixed; }
.hdr { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 0.5mm solid #111; padding-bottom: ${half ? 1 : 2}mm; }
.halfwrap { height: 96mm; overflow: hidden; border-bottom: 0.6mm dashed #000; padding-bottom: 2mm; }
.cutnote { font-size: 7pt; color: #777; margin-top: 1.5mm; }
@media print { .no-print { display: none !important; } }
</style>
</head>
<body>
<div class="no-print" style="position:sticky;top:0;z-index:9;background:#f0fdfa;border:0.4mm solid #0d9488;border-radius:10px;padding:8px 14px;display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:center;margin-bottom:3mm">
  <button id="pbtn" onclick="window.print()" style="background:#0d9488;color:#fff;border:none;border-radius:9px;padding:9px 20px;font-size:12pt;font-weight:800;font-family:inherit;cursor:pointer">🖨️ طباعة / حفظ PDF</button>
  <a href="?size=full" style="font-weight:800;color:${half ? "#0f766e" : "#111"};text-decoration:${half ? "none" : "underline"}">ورقة A4 كاملة</a>
  <a href="?size=half" style="font-weight:800;color:${half ? "#111" : "#0f766e"};text-decoration:${half ? "underline" : "none"}">نصف ورقة (للقصّ)</a>
  <span style="font-size:9pt;color:#0f766e">الاتجاه أفقي وحجم الورقة يُفرضان تلقائيًا — لا إعدادات يدوية</span>
</div>
<div class="${half ? "halfwrap" : ""}">
  <div class="hdr">
    <div style="text-align:center;font-size:${half ? 7 : 10}pt;font-weight:bold;width:33%">
      الجمهورية الجزائرية الديمقراطية الشعبية<br/>وزارة التربية الوطنية
    </div>
    <div style="text-align:center;width:34%">
      <div style="font-size:${half ? 10 : 14}pt;font-weight:bold">الجدول الأسبوعي</div>
      <div style="font-size:${half ? 7 : 9.5}pt">${tt.schoolName || "متوسطة: ................"}</div>
      <div style="font-size:${half ? 7 : 9.5}pt">السنة الدراسية: ${year}</div>
    </div>
    <div style="text-align:center;font-size:${half ? 7 : 9.5}pt;width:33%">
      الأستاذ(ة): ${teacherName}<br/>
      المادة: التاريخ والجغرافيا والتربية المدنية
    </div>
  </div>
  <table>
    <thead>
      <tr>
        <th style="${head};width:14mm">الساعة</th>
        ${DAYS.map((d) => `<th style="${head}">${d.name}</th>`).join("")}
      </tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>
  ${half && breakFootnote ? `<div style="font-size:${bellFs}pt;color:#444;margin-top:1mm">☕ ${breakFootnote}</div>` : ""}
  ${sigBlock}
</div>
${half ? `<div class="cutnote">✂ يقص عند الخط المتقطع — النصف الثاني من الورقة حرّ للاستعمال.</div>` : ""}
<script>if (typeof window.print !== "function") { var b = document.getElementById("pbtn"); if (b) b.style.display = "none"; }</script>
</body>
</html>`;

    return new NextResponse(html, {
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store" },
    }) as NextResponse;
  });
}
