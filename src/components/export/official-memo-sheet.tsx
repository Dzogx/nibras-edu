import type * as React from "react";
import type { LessonPlanContent } from "@/schemas/lesson";
import { OfficialHeader } from "@/components/documents/design-system";

/* ============================================================
 * المذكرة الرسمية — النموذج الذي قدّمه الأستاذ بصورته (2026-10-15):
 * بطاقة معلومات علوية، أشرطة كفاءات، عنوان الوضعية، جدول منهجي
 بأربعة أعمدة (السندات والتعليمات | الاستراتيجيات | الأثر الكتابي |
 الزمن)، شريطا الإدماج الجزئي، ثم شرح المصطلحات بمربعات تأشير.
 *
 * أمانة الورقة: كل خلية تُملأ من مخزون المذكرة فقط (dailyMemo /
 * phases / keyTerms / methodologyTable). لا زمن ولا استراتيجية لكل
 * تعليمة في المخزون ← الخلية المدمجة تحمل الحقيقة المتاحة، والسطر
 * الفارغ يبقى منقّطًا يملؤه الأستاذ بيدِه — لا اختلاق أبدًا.
 * الحبر: أحادي اللون (رمادي فاتح للأشرطة بدل البترولي الداكن في
 * الصورة) لأن ورقة المدرسة تُصوَّر ولا تُطبع بالألوان.
 * ============================================================ */

const DAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس"];

const STRATEGY_AR: Record<string, string> = {
  inquiry_based: "الاستقصاء",
  problem_solving: "حلّ المشكلات",
  cooperative_learning: "التعلّم التعاوني",
  brainstorming: "العصف الذهني",
  think_pair_share: "التفكير الثنائي",
  jigsaw: "القطع المتبادلة",
  case_study: "دراسة الحالة",
  role_play: "لعب الأدوار",
  project_based: "المشروع",
  learning_stations: "محطات التعلّم",
  flipped_classroom: "القسم المقلوب",
};

const cell: React.CSSProperties = {
  border: "0.25mm solid #000",
  padding: "1.4mm 1.8mm",
  verticalAlign: "top",
  fontSize: "9pt",
  lineHeight: 1.55,
};
const head: React.CSSProperties = {
  ...cell,
  fontWeight: 800,
  textAlign: "center",
  /* حكم الأستاذ 2026-10-15 (بند 2): الرأس البترولي الداكن كما في صورته —
     عينه اختارت لون الورقة التي اعتادها، وprint-color-adjust يحمله للطابعة */
  background: "#205e6a",
  color: "#fff",
};
const band: React.CSSProperties = {
  ...cell,
  fontWeight: 800,
  textAlign: "center",
  background: "#dfe9ee",
  color: "#000",
};

/** خانة فارغة = سطر منقّط يملؤه الأستاذ بيدِه (ورقة رسمية، لا اختلاق) */
function Blank({ minW = "24mm" }: { minW?: string }) {
  return <span aria-hidden style={{ display: "inline-block", minWidth: minW, borderBottom: "0.3mm dotted #000" }} />;
}

const orBlank = (v: string | undefined | null, minW?: string) =>
  v && v.trim() ? v : <Blank minW={minW} />;

export function OfficialMemoSheet({
  content,
  school,
  wilaya,
  teacherName,
}: {
  content: LessonPlanContent;
  school?: string;
  wilaya?: string;
  teacherName?: string;
}) {
  const m = content.meta;
  const p = content.placement;
  const dm = content.dailyMemo;
  const phases = content.phases ?? [];
  const instructions = dm?.instructions ?? [];
  /* قرار الأستاذ 2026-10-15 (بند 3): إن حملت التعليمات استراتيجية/زمنًا لكل
     منها (بقلمه أو باقتراح المولّد) صارت الخلية لكل صف؛ وإلا خلية مدموجة
     تحمل الحقيقة المتاحة — لا اختلاق في الحالتين */
  const perRowStrategy = instructions.some((i) => (i.strategy ?? "").trim().length > 0);
  const perRowTime = instructions.some((i) => (i.durationMin ?? 0) > 0);
  const terms = content.keyTerms ?? [];
  const build = phases.find((ph) => (ph.title ?? "").includes("بناء")) ?? phases[1];
  const total = phases.reduce((s, ph) => s + Number(ph.durationMin ?? 0), 0);
  const sp = content.strategyProfile;
  const strategyLabel = sp?.name ? (STRATEGY_AR[sp.name] ?? "") : "";
  const methods = (content.teachingMethods ?? [])
    .map((t) => STRATEGY_AR[t] ?? "")
    .filter((t) => t && t !== strategyLabel);
  const timeSlot = p?.startTime
    ? `${DAYS[p.day ?? 0] ?? ""} ${p.startTime}-${p.endTime ?? ""}`.trim()
    : "";
  const memoNo = p?.annualIndex != null ? String(p.annualIndex).padStart(2, "0") : "";

  return (
    <div>
      <style>{`@page { size: A4 portrait; margin: 12mm 8mm; } body{font-family:"Segoe UI","Noto Naskh Arabic",Tahoma,sans-serif;color:#000} table{break-inside:auto} tr{break-inside:avoid} thead{display:table-header-group} td,th{print-color-adjust:exact}`}</style>

      <OfficialHeader teacher={{ wilaya, school }} />

      {/* ═══ بطاقة المعلومات (ثمانية خانات كما في نموذج الأستاذ) ═══ */}
      <table style={{ width: "100%", borderCollapse: "collapse", marginTop: "1mm" }}>
        <tbody>
          <tr>
            <td style={head}>المؤسسة</td>
            <td style={head}>المستوى</td>
            <td style={head}>المادة</td>
            <td style={head}>المقطع</td>
            <td style={head}>رقم المذكرة</td>
            <td style={head}>الأستاذ</td>
            <td style={head}>الوقت</td>
          </tr>
          <tr>
            <td style={{ ...cell, textAlign: "center" }}>{orBlank(school, "30mm")}</td>
            <td style={{ ...cell, textAlign: "center" }}>{orBlank(m.level, "18mm")}</td>
            <td style={{ ...cell, textAlign: "center" }}>{orBlank(m.subject, "14mm")}</td>
            <td style={{ ...cell, textAlign: "center" }}>{orBlank(m.unit, "20mm")}</td>
            <td style={{ ...cell, textAlign: "center", fontWeight: 800 }}>{orBlank(memoNo, "10mm")}</td>
            <td style={{ ...cell, textAlign: "center" }}>{orBlank(teacherName, "20mm")}</td>
            <td style={{ ...cell, textAlign: "center" }}>
              {timeSlot ? orBlank(`${timeSlot}${p?.section ? ` · ${p.section}` : ""}`, "20mm") : <Blank minW="20mm" />}
            </td>
          </tr>
        </tbody>
      </table>

      {/* ═══ الكفاءة الشاملة ═══ */}
      <table style={{ width: "100%", borderCollapse: "collapse", marginTop: "2mm" }}>
        <tbody>
          <tr>
            <td style={band}>الكفاءة الشاملة</td>
          </tr>
          <tr>
            <td style={cell}>{orBlank(content.competencyGlobal, "60mm")}</td>
          </tr>
        </tbody>
      </table>

      {/* ═══ مركب الكفاءة / الكفاءة الختامية ═══ */}
      <table style={{ width: "100%", borderCollapse: "collapse", marginTop: "2mm" }}>
        <tbody>
          <tr>
            <td style={{ ...band, width: "50%" }}>الكفاءة الختامية</td>
            <td style={{ ...band, width: "50%" }}>مركب الكفاءة</td>
          </tr>
          <tr>
            <td style={cell}>{orBlank(content.competencyFinal, "50mm")}</td>
            <td style={cell}>{orBlank(dm?.competencyComponent, "50mm")}</td>
          </tr>
        </tbody>
      </table>

      {/* ═══ عنوان الوضعية التعليمية ═══ */}
      <div
        style={{
          marginTop: "3mm",
          padding: "1.6mm 0",
          textAlign: "center",
          borderTop: "0.7mm double #000",
          borderBottom: "0.7mm double #000",
          fontWeight: 900,
          fontSize: "11.5pt",
        }}
      >
        الوضعية التعليمية: {m.title}
        {content.methodologyTable?.title ? ` — ${content.methodologyTable.title}` : ""}
      </div>

      {/* ═══ الوضعية المشكلة الجزئية ═══ */}
      <table style={{ width: "100%", borderCollapse: "collapse", marginTop: "3mm" }}>
        <tbody>
          <tr>
            <td style={band}>الوضعية المشكلة الجزئية للدرس</td>
          </tr>
          <tr>
            <td style={cell}>{orBlank(dm?.entrySituation, "70mm")}</td>
          </tr>
        </tbody>
      </table>

      {/* ═══ الجدول المنهجي بأربعة أعمدة (قلب المذكرة) ═══ */}
      <table style={{ width: "100%", borderCollapse: "collapse", marginTop: "3mm" }}>
        <thead>
          <tr>
            <td style={{ ...head, width: "36%" }}>السندات والتعليمات</td>
            <td style={{ ...head, width: "18%" }}>الاستراتيجيات</td>
            <td style={{ ...head, width: "34%" }}>الأثر الكتابي</td>
            <td style={{ ...head, width: "12%" }}>الزمن</td>
          </tr>
        </thead>
        <tbody>
          {instructions.length === 0 ? (
            <tr>
              <td style={cell} colSpan={4}>
                <Blank minW="80mm" />
              </td>
            </tr>
          ) : (
            instructions.map((ins, i) => (
              <tr key={i}>
                <td style={cell}>
                  <b>{i + 1}.</b> {ins.text}
                  {ins.sources ? (
                    <>
                      <br />
                      <span style={{ fontSize: "8pt" }}>— السندات: {ins.sources}</span>
                    </>
                  ) : null}
                </td>
                {perRowStrategy ? (
                  <td style={{ ...cell, textAlign: "center", verticalAlign: "middle" }}>
                    {(ins.strategy ?? "").trim() ? ins.strategy : <Blank minW="16mm" />}
                  </td>
                ) : i === 0 ? (
                  <td style={{ ...cell, textAlign: "center", verticalAlign: "middle" }} rowSpan={instructions.length}>
                    {strategyLabel ? (
                      <b>استراتيجية {strategyLabel}</b>
                    ) : (
                      <Blank minW="20mm" />
                    )}
                    {methods.length ? (
                      <div style={{ fontSize: "8pt", marginTop: "1mm" }}>وطرائق: {methods.join("، ")}</div>
                    ) : null}
                    {sp?.rationale ? (
                      <div style={{ fontSize: "7.5pt", marginTop: "1mm", lineHeight: 1.4 }}>{sp.rationale}</div>
                    ) : null}
                    {(content.materials ?? []).length ? (
                      <div style={{ fontSize: "7.5pt", marginTop: "1mm", textAlign: "right" }}>
                        <b>الوسائل:</b>
                        {(content.materials ?? []).map((mm, k) => (
                          <div key={k}>- {mm}</div>
                        ))}
                      </div>
                    ) : null}
                  </td>
                ) : null}
                <td style={{ ...cell, fontSize: "8.5pt" }}>{orBlank(ins.knowledge, "40mm")}</td>
                {perRowTime ? (
                  <td style={{ ...cell, textAlign: "center", verticalAlign: "middle", fontWeight: 800 }}>
                    {(ins.durationMin ?? 0) > 0 ? `${ins.durationMin} د` : <Blank minW="8mm" />}
                  </td>
                ) : i === 0 ? (
                  <td
                    style={{ ...cell, textAlign: "center", verticalAlign: "middle", fontWeight: 800 }}
                    rowSpan={instructions.length}
                  >
                    {build ? `${build.durationMin} د` : <Blank minW="8mm" />}
                  </td>
                ) : null}
              </tr>
            ))
          )}
        </tbody>
      </table>

      {/* توزيع الزمن الحقيقي للمراحل — سطر وزاري أحادي اللون */}
      {phases.length ? (
        <p style={{ fontSize: "8pt", margin: "1.2mm 0 0", textAlign: "center" }}>
          <b>سير الحصة: </b>
          {phases.map((ph) => `${ph.title} — ${ph.durationMin} د`).join(" · ")}
          {total ? ` (المجموع ${total} د)` : ""}
        </p>
      ) : null}

      {/* ═══ الإدماج الجزئي: نشاطه ومنتوجه ═══ */}
      <table style={{ width: "100%", borderCollapse: "collapse", marginTop: "3mm" }}>
        <tbody>
          <tr>
            <td style={{ ...band, width: "44%" }}>نشاط الإدماج الجزئي</td>
            <td style={{ ...band, width: "44%" }}>منتوج الإدماج الجزئي</td>
            <td style={{ ...band, width: "12%" }}>الوقت</td>
          </tr>
          <tr>
            <td style={cell}>{orBlank(dm?.integrationSituation, "40mm")}</td>
            <td style={cell}>{orBlank(dm?.product, "40mm")}</td>
            <td style={{ ...cell, textAlign: "center" }}>
              <Blank minW="10mm" />
            </td>
          </tr>
        </tbody>
      </table>

      {/* ═══ الخطوات المنهجية المرجعية (إن وجدت في المخزون) ═══ */}
      {(content.methodologyTable?.steps ?? []).length ? (
        <table style={{ width: "100%", borderCollapse: "collapse", marginTop: "3mm" }}>
          <tbody>
            <tr>
              <td style={band}>الخطوات المنهجية المرجعية</td>
            </tr>
            <tr>
              <td style={cell}>
                {(content.methodologyTable?.steps ?? []).map((s, i) => (
                  <div key={i}>{s}</div>
                ))}
              </td>
            </tr>
          </tbody>
        </table>
      ) : null}

      {/* ═══ شرح المصطلحات بمربعات تأشير (كما في نموذج الأستاذ) ═══ */}
      {terms.length ? (
        <table style={{ width: "100%", borderCollapse: "collapse", marginTop: "3mm" }}>
          <tbody>
            <tr>
              <td style={band}>شرح المصطلحات</td>
            </tr>
            <tr>
              <td style={cell}>
                {terms.map((t, i) => (
                  <div key={i} style={{ marginBottom: i === terms.length - 1 ? 0 : "1.2mm" }}>
                    <span
                      aria-hidden
                      style={{
                        display: "inline-block",
                        width: "3.2mm",
                        height: "3.2mm",
                        border: "0.35mm solid #000",
                        marginInlineEnd: "1.8mm",
                        verticalAlign: "middle",
                      }}
                    />
                    <b>{t.term}:</b> {t.definition}
                  </div>
                ))}
              </td>
            </tr>
          </tbody>
        </table>
      ) : null}

      {/* ═══ التوقيعات ═══ */}
      <table style={{ width: "100%", borderCollapse: "collapse", marginTop: "4mm" }}>
        <tbody>
          <tr>
            <td style={{ ...cell, height: "10mm", width: "50%" }}>
              <b>توقيع الأستاذ(ة):</b> <Blank minW="30mm" />
            </td>
            <td style={{ ...cell, height: "10mm", width: "50%" }}>
              <b>تأشير المدير(ة):</b> <Blank minW="30mm" />
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}
