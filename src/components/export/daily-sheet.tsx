import type * as React from "react";
import type { LessonPlanContent } from "@/schemas/lesson";

/* ============================================================
 * المذكرة اليومية الرسمية — صفحة A4 واحدة أفقية (قرار المفتش 2026-10-05):
 * ما يُستعمل في القسم ويُسلَّم؛ الملف الكامل يبقى مرجعًا تحضيريًا.
 * ============================================================ */

const DAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس"];

const mkCell = (S: number): React.CSSProperties => ({
  border: "0.25mm solid #000",
  padding: "0.8mm 1mm",
  fontSize: `${8 * S}pt`,
  verticalAlign: "top",
});
const mkHead = (S: number): React.CSSProperties => ({ ...mkCell(S), fontWeight: 800, background: "#00000010" });

export function DailySheet({
  content,
  school,
  comfort = false,
  wilaya,
}: {
  content: LessonPlanContent;
  school?: string;
  comfort?: boolean;
  wilaya?: string;
}) {
  const S = comfort ? 1.22 : 1;
  const cell = mkCell(S);
  const head = mkHead(S);
  const m = content.meta;
  const p = content.placement;
  const dm = content.dailyMemo;
  const clamp = (s: string, n: number) => (s.length > n ? s.slice(0, n) + "…" : s);
  void clamp;
  return (
    <div>
      <style>{`@page { size: A4 landscape; margin: 6mm; } body{font-family:"Segoe UI","Noto Naskh Arabic",Tahoma,sans-serif;color:#000} table{break-inside:auto} tr{break-inside:avoid} td,th{print-color-adjust:exact}`}</style>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <tbody>
          <tr>
            <td style={{ ...head, textAlign: "center" } as React.CSSProperties} colSpan={4}>
              الجمهورية الجزائرية الديمقراطية الشعبية — وزارة التربية الوطنية
              {wilaya ? ` — مديرية التربية لولاية ${wilaya}` : ""}
              <br />
              {school ?? ""} — مذكرة يومية: {m.title} · السنة الدراسية {new Date().getFullYear()}/{new Date().getFullYear() + 1}
            </td>
          </tr>
          <tr>
            <td style={head}>المادة: {m.subject}</td>
            <td style={head}>المستوى: {m.level}</td>
            <td style={head}>المقطع: {m.unit}</td>
            <td style={head}>
              المدة: {m.durationMin} د
              {p?.section ? ` · ${DAYS[p.day ?? 0]} ${p.startTime}-${p.endTime} · ${p.section}${p.room ? ` · ${p.room}` : ""}` : ""}
            </td>
          </tr>
          <tr>
            <td style={cell} colSpan={4}>
              {/* سير الحصة سطريٌّ أحادي اللون: ساعة الألوان تبقى للسبورة حيث تُقرأ كبيرة؛
                 على الورقة كانت «خربشة ملونة» بملاحظة الأستاذ 2026-10-14 */}
              <span style={{ fontWeight: 800 }}>سير الحصة: </span>
              {(content.phases ?? []).map((ph, i) => (
                <span
                  key={i}
                  style={{
                    display: "inline-block",
                    border: "0.3mm solid #000",
                    padding: "0.4mm 2mm",
                    marginInlineEnd: "2mm",
                    marginTop: "1mm",
                    background: "#fff",
                  }}
                >
                  {String(ph.title ?? "")} — {Number(ph.durationMin ?? 0)} د
                </span>
              ))}
            </td>
          </tr>
          <tr>
            <td style={cell} colSpan={2}>
              <b>الكفاءة الشاملة:</b> {content.competencyGlobal ?? ""}
            </td>
            <td style={cell} colSpan={2}>
              <b>الكفاءة الختامية:</b> {content.competencyFinal ?? ""}
            </td>
          </tr>
          <tr>
            <td style={cell} colSpan={2}>
              <b>الوضعية الانطلاقية (المقطع):</b> {content.segmentLaunchSituation ?? ""}
            </td>
            <td style={cell} colSpan={2}>
              <b>الوضعية الجزئية (الدرس):</b> {dm?.entrySituation ?? ""}
            </td>
          </tr>
        </tbody>
      </table>

      <table style={{ width: "100%", borderCollapse: "collapse", marginTop: "1.5mm" }}>
        <tbody>
          <tr>
            <td style={head}>التعليمة</td>
            <td style={head}>السندات</td>
            <td style={head}>المضامين المعرفية (المنتوج الكتابي)</td>
          </tr>
          {(dm?.instructions ?? []).map((ins, i) => (
            <tr key={i}>
              <td style={{ ...cell, width: "30%" }}>
                {i + 1}. {ins.text}
              </td>
              <td style={{ ...cell, width: "20%" }}>{ins.sources || "—"}</td>
              <td style={{ ...cell, width: "50%", fontSize: `${7.5 * S}pt` }}>{ins.knowledge || "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <table style={{ width: "100%", borderCollapse: "collapse", marginTop: "1.5mm" }}>
        <tbody>
          <tr>
            <td style={head}>المرحلة</td>
            <td style={head}>التوقيت</td>
            <td style={head}>دور الأستاذ</td>
            <td style={head}>دور المتعلم</td>
            <td style={head}>المنتوج</td>
          </tr>
          {(content.phases ?? []).map((ph, i) => (
            <tr key={i}>
              <td style={{ ...cell, width: "16%" }}>{ph.title}</td>
              <td style={{ ...cell, width: "8%" }}>{ph.durationMin} د</td>
              <td style={{ ...cell, width: "28%", fontSize: `${7.5 * S}pt` }}>{ph.teacherRole}</td>
              <td style={{ ...cell, width: "24%", fontSize: `${7.5 * S}pt` }}>{ph.learnerRole}</td>
              <td style={{ ...cell, width: "24%", fontSize: `${7.5 * S}pt` }}>{ph.expectedOutput}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <table style={{ width: "100%", borderCollapse: "collapse", marginTop: "1.5mm" }}>
        <tbody>
          <tr>
            <td style={cell}>
              <b>التقويم:</b> مرحلي: {(content.evaluation?.formative ?? []).join(" · ")} | ختامي:{" "}
              {(content.evaluation?.summative ?? []).join(" · ")}
            </td>
          </tr>
          <tr>
            <td style={cell}>
              <b>النشاط المنزلي:</b> {content.homework ?? ""} — <b>الكفاءة العرضية:</b>{" "}
              {content.transversalCompetency ?? ""}
            </td>
          </tr>
          <tr>
            <td style={{ ...cell, height: "8mm" }}>
              توقيع الأستاذ(ة): .................... &nbsp;&nbsp;&nbsp; تأشير المدير(ة): ....................
              <span style={{ float: "left", fontSize: `${7 * S}pt`, color: "#888" }}>نبراس</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}
