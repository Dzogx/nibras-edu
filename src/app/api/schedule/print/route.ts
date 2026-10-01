import { NextResponse } from "next/server";
import { handleRoute, fail } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { getAssessmentRule } from "@/data/assessment-rules";
import curriculumMap from "@/data/curriculum-map.json";
import { schoolYear } from "@/schemas/gradebook";
import { timetableSchema } from "@/schemas/timetable";

export const dynamic = "force-dynamic";

/* ============================================================
 * طباعة التوزيع السنوي — وثيقة رسمية A4 عمودية
 * (نفس بنية وثيقة الجدول الأسبوعي: ترويسة رسمية + جدول + توقيعان)
 * ============================================================ */

const LEVELS: Record<string, string> = {
  "1AM": "السنة الأولى متوسط",
  "2AM": "السنة الثانية متوسط",
  "3AM": "السنة الثالثة متوسط",
  "4AM": "السنة الرابعة متوسط",
};
const SUBJECTS: Record<string, string> = {
  "sub-hist": "التاريخ",
  "sub-geo": "الجغرافيا",
  "sub-civ": "التربية المدنية",
};
const HOURS: Record<string, Record<string, number[]>> = {
  "1AM": { "sub-hist": [8, 12, 7], "sub-geo": [10, 10, 7], "sub-civ": [10, 10, 7] },
  "2AM": { "sub-hist": [8, 10, 7], "sub-geo": [10, 10, 7], "sub-civ": [10, 9, 8] },
  "3AM": { "sub-hist": [8, 12, 7], "sub-geo": [10, 10, 7], "sub-civ": [10, 9, 8] },
  "4AM": { "sub-hist": [10, 10, 10], "sub-geo": [10, 10, 7], "sub-civ": [10, 9, 8] },
};
const TERM = ["الفصل الأول", "الفصل الثاني", "الفصل الثالث"];

export async function GET(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);

    const url = new URL(request.url);
    const level = url.searchParams.get("level") ?? "";
    const subject = url.searchParams.get("subject") ?? "";
    if (!LEVELS[level] || !SUBJECTS[subject]) {
      return fail("مستوى أو مادة غير معروفة.", "BAD_REQUEST", 400);
    }

    const levelName = LEVELS[level]!;
    const subjectName = SUBJECTS[subject]!;
    const repo = await getRepository();

    /* المؤسسة والاسم من إعدادات الجدول الأسبوعي */
    let schoolName = "";
    let teacherName = user.fullName ?? "";
    try {
      const profile = await repo.getProfile(user.id);
      teacherName = profile?.fullName || teacherName;
      const settings = (profile as { settings?: Record<string, unknown> } | null)?.settings;
      const timetable = timetableSchema.safeParse(settings?.timetable);
      if (timetable.success) schoolName = timetable.data.schoolName ?? "";
    } catch {
      /* بلا اسم مؤسسة — نقاط تملأ يدويًا */
    }

    /* المقاطع والمدد من الخريطة الرسمية (مصدر حقيقة واحد) مع سقوط احتياطي */
    type MapSit = { situationTitle: string; duration?: string; isIntegration?: boolean };
    type MapUnit = { unitNumber: number; unitTitle: string; unitDuration?: string; situations: MapSit[] };
    const levelUnits =
      (curriculumMap as Record<string, Record<string, { units: MapUnit[] }>>)[levelName]?.[subjectName]
        ?.units ?? [];
    const hoursFallback = HOURS[level]?.[subject] ?? [10, 10, 7];
    const rule = getAssessmentRule(levelName, subjectName);
    let week = 1;
    const rows = levelUnits.map((u, i) => {
      /* الأولوية للمخطط السنوي الرسمي (ساعات/فصل)؛ مدة المذكرة غطاء احتياطي فقط —
         وثيقة التوزيع رسمية ولا تُبنى على أغلفة المذكرات المتعارضة (بنود التقرير). */
      const mapHours = Number.parseInt((u.unitDuration ?? "").replace(/[^0-9]/g, ""), 10);
      const hours = hoursFallback[i] || mapHours || 10;
      const seg = {
        name: u.unitTitle,
        term: TERM[i] ?? "الفصل الثالث",
        hours,
        situations: u.situations.map((s) => ({
          title: s.situationTitle,
          duration: (s.duration ?? "").trim(),
          integration: s.isIntegration === true,
        })),
        startWeek: week,
        weeks: Math.max(3, Math.round(hours / 1.5)),
        examNote:
          i === 0
            ? "اختبار الفصل الأول (تقويم تشخيصي قبله)"
            : i === 1
              ? "اختبار الفصل الثاني"
              : "اختبار الفصل الثالث + مراجعة شاملة",
      };
      week += seg.weeks + 1;
      return seg;
    });

    const totalHours = rows.reduce((a, r) => a + r.hours, 0);
    const totalSituations = rows.reduce((a, r) => a + r.situations.length, 0);
    const totalWeeks = rows.reduce((a, r) => a + r.weeks, 0);
    const year = schoolYear();

    const cell = "border border-black/70 p-1.5";
    const bodyRows = rows
      .map((seg) => {
        const situationsList = seg.situations
          .map((s) => {
            const label = s.integration
              ? `<b style="color:#b45309">★ وضعية الإدماج الكلي</b>: ${s.title.replace(/^إدماج كلي:\s*/, "")}`
              : s.title;
            const dur = s.duration ? ` <span style="color:#555;font-size:8.5pt">(${s.duration})</span>` : "";
            return `<li style="margin-inline-start:5mm">${label}${dur}</li>`;
          })
          .join("");
        return `<tr style="vertical-align:top">
          <td class="${cell}" style="font-weight:bold">${seg.term}</td>
          <td class="${cell}" style="font-weight:bold;color:#174a41">${seg.name}</td>
          <td class="${cell}"><ol style="padding:0;margin:0">${situationsList}</ol></td>
          <td class="${cell}" style="text-align:center;font-weight:bold">${seg.hours} سا</td>
          <td class="${cell}" style="text-align:center">${seg.startWeek} ← ${seg.startWeek + seg.weeks - 1}</td>
          <td class="${cell}" style="font-size:8.5pt">${seg.examNote}</td>
        </tr>`;
      })
      .join("");
    const totalRow = `<tr style="background:#f0f0f0">
      <td class="${cell}" colspan="3" style="font-weight:800">المجموع السنوي</td>
      <td class="${cell}" style="text-align:center;font-weight:800">${totalHours} سا</td>
      <td class="${cell}" style="text-align:center;font-weight:700">${totalWeeks} أسبوعًا</td>
      <td class="${cell}" style="text-align:center;font-weight:700">${totalSituations} وضعية</td>
    </tr>`;

    const html = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8">
<title>التوزيع السنوي — ${subjectName} ${level}</title>
<style>
@page { size: A4 portrait; margin: 12mm 11mm; }
* { margin: 0; padding: 0; box-sizing: border-box; }
body { font-family: "Segoe UI", "Noto Naskh Arabic", Tahoma, Arial, sans-serif; color: #111; }
table { width: 100%; border-collapse: collapse; margin-top: 4mm; }
th, td { border: 1px solid #333; padding: 1.6mm; font-size: 9.5pt; text-align: start; }
th { background: #f0f0f0; font-weight: 800; }
.hdr { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #111; padding-bottom: 3mm; }
.sig { margin-top: 10mm; display: flex; justify-content: space-between; font-size: 10.5pt; font-weight: bold; }
@media print { .no-print { display: none !important; } }
.note { margin-top: 3mm; font-size: 8.5pt; color: #444; line-height: 1.8; }
</style>
</head>
<body onload="window.print()">
<div class="no-print" style="position:sticky;top:0;z-index:9;background:#f3f9f7;border:1.5px solid #1f7060;border-radius:10px;padding:10px 14px;display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:center;margin-bottom:4mm">
  <button id="pbtn" onclick="window.print()" style="background:#1f7060;color:#fff;border:none;border-radius:9px;padding:10px 22px;font-size:12.5pt;font-weight:800;font-family:inherit;cursor:pointer">🖨️ طباعة / حفظ PDF</button>
  <span style="font-size:9.5pt;color:#174a41">لم يظهر الحوار تلقائيًا؟ استعمل الزر — أو من قائمة المتصفح ⋮ اختر «طباعة» / «مشاركة ← طباعة»</span>
</div>
<div class="hdr">
  <div style="text-align:center;font-size:10.5pt;font-weight:bold;width:33%">
    الجمهورية الجزائرية الديمقراطية الشعبية<br/>وزارة التربية الوطنية
  </div>
  <div style="text-align:center;width:34%">
    <div style="font-size:14pt;font-weight:bold">التوزيع السنوي لمادة ${subjectName}</div>
    <div style="font-size:10.5pt">${levelName}</div>
    <div style="font-size:10pt">${schoolName || "متوسطة: ................"}</div>
    <div style="font-size:10pt">السنة الدراسية: ${year}</div>
  </div>
  <div style="text-align:center;font-size:10pt;width:33%">
    الأستاذ(ة): ${teacherName || "................"}<br/>
    وفق المخططات السنوية الرسمية 2022<br/>
    ${totalHours} ساعة · ${totalSituations} وضعية
  </div>
</div>
<table>
  <thead>
    <tr>
      <th style="width:9%">الفصل</th>
      <th style="width:17%">المقطع</th>
      <th style="width:40%">الوضعيات التعليمية (بالترتيب الرسمي)</th>
      <th style="width:9%">الحجم الساعي</th>
      <th style="width:11%">الأسابيع (تقديري)</th>
      <th style="width:14%">التقويم</th>
    </tr>
  </thead>
  <tbody>
    ${bodyRows}
    <tr style="background:#f7f7f7;font-weight:800">
      <td class="${cell}" colspan="3" style="text-align:center">المجموع السنوي</td>
      <td class="${cell}" style="text-align:center">${totalHours} سا</td>
      <td class="${cell}" style="text-align:center">≈ 32 أسبوعًا</td>
      <td class="${cell}" style="text-align:center">${rows.length} اختبارات</td>
    </tr>
  </tbody>
${totalRow}
</table>
<p class="note">
  ملاحظات: ★ الوضعية الإدماجية تُنجز خلال الأسبوع الذي يسبق كل اختبار • التوزيع الأسبوعي تقديري قابل
  للتكييف وفق الموقف الرسمي للسنة الدراسية • مدد المقاطع وفق المخطط السنوي الرسمي 2022 • الاختبارات: ${rule.subjectPoints} نقطة لمادة ${subjectName} حسب
  التنظيم الرسمي (${rule.description}).
</p>
<div class="sig">
  <div style="text-align:center;width:40%">توقيع الأستاذ(ة)<div style="margin-top:12mm;border-top:1px solid #444"></div></div>
  <div style="text-align:center;width:40%">تأشير المفتش(ة)<div style="margin-top:12mm;border-top:1px solid #444"></div></div>
</div>
<script>if (typeof window.print !== "function") { var b = document.getElementById("pbtn"); if (b) b.style.display = "none"; }</script>
</body>
</html>`;

    return new NextResponse(html, {
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  });
}
