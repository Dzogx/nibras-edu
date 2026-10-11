/* ============================================================
 * مخطط السبورة — كيف تُقسّم سبورتك قبل دخول القسم (بلا ذكاء)
 * ------------------------------------------------------------
 * ثلاثة أعمدة كما يفعل الأستاذ الخبير: يمين للوضعية والأسئلة،
 * وسط للبناء (مفاهيم + خطاطة)، يسار للخلاصة والواجب.
 * يُطبع A4 أفقية ويصلح صورةً للإسقاط أيضًا.
 * ============================================================ */
import type { LessonPlanContent, LessonMeta } from "@/schemas/lesson";

const MONO = "#111827";
const SOFT = "#6b7280";

type BoardSrc = {
  segmentLaunchSituation?: unknown;
  dailyMemo?: { entrySituation?: unknown };
  evaluation?: { formative?: unknown };
  keyTerms?: unknown[];
  summaryDiagram?: unknown;
  summary?: unknown;
  homework?: unknown;
};

export function BoardPlan({ content, meta }: { content: LessonPlanContent; meta: LessonMeta }) {
  const c = content as BoardSrc;
  const situation = String(c.segmentLaunchSituation ?? c.dailyMemo?.entrySituation ?? meta.title ?? "");
  const questions: string[] = (Array.isArray(c.evaluation?.formative) ? (c.evaluation!.formative as string[]) : []).slice(0, 3);
  const terms: { term: string }[] = (Array.isArray(c.keyTerms) ? c.keyTerms : [])
    .slice(0, 4)
    .map((t) => ({ term: String((t as { term?: unknown }).term ?? "") }));
  const diagram = String(c.summaryDiagram ?? "");
  const summary = String(c.summary ?? "");
  const homework = String(c.homework ?? "");

  const col: React.CSSProperties = {
    border: `0.5mm solid ${MONO}`,
    borderRadius: "3mm",
    padding: "3mm",
    flex: 1,
    minHeight: "150mm",
    background: "#fff",
  };
  const head: React.CSSProperties = { fontSize: "10pt", fontWeight: 900, borderBottom: `0.4mm solid ${MONO}`, paddingBottom: "1mm", marginBottom: "2mm" };

  return (
    <div dir="rtl" style={{ color: MONO, fontSize: "10pt", lineHeight: 1.55 }}>
      <p style={{ margin: "0 0 2mm", fontSize: "12pt", fontWeight: 900 }}>
        مخطط السبورة — {String(meta.subject ?? "")} · {String(meta.title ?? "")} · قسم{" "}
        {String((meta.placement as Record<string, unknown> | undefined)?.section ?? "……")}
      </p>
      <div style={{ display: "flex", gap: "3mm" }}>
        <div style={col}>
          <p style={head}>➊ يمين السبورة — الوضعية والأسئلة</p>
          <p style={{ margin: "0 0 2mm", fontSize: "9.5pt" }}>{situation.slice(0, 420)}</p>
          {questions.map((q, i) => (
            <p key={i} style={{ margin: "0 0 1mm", fontSize: "9.5pt" }}>
              س{i + 1}: {q}
            </p>
          ))}
        </div>
        <div style={col}>
          <p style={head}>➋ وسط السبورة — البناء</p>
          <p style={{ margin: "0 0 1mm", fontWeight: 800 }}>المفاهيم المفاتيح:</p>
          <p style={{ margin: "0 0 2mm", fontSize: "9.5pt" }}>{terms.map((t) => t.term).join(" · ") || "—"}</p>
          <pre style={{ margin: 0, whiteSpace: "pre-wrap", fontSize: "9pt", fontFamily: "inherit" }}>{diagram || "الإشكالية ↓ محوران ↓ مفاهيم ↓ منتوج"}</pre>
        </div>
        <div style={col}>
          <p style={head}>➌ يسار السبورة — الخلاصة والواجب</p>
          <p style={{ margin: "0 0 2mm", fontSize: "9.5pt" }}>{summary.slice(0, 380) || "تُكتب الخلاصة مع المتعلمين في آخر 7 دقائق."}</p>
          <p style={{ margin: 0, fontSize: "9.5pt", borderTop: `0.3mm dashed ${SOFT}`, paddingTop: "2mm" }}>
            <b>الواجب:</b> {homework || "تمرين الكتاب ص …"}
          </p>
        </div>
      </div>
      <p style={{ margin: "2mm 0 0", fontSize: "8.5pt", color: SOFT }}>
        قاعدة الأستاذ: لا تُمحَ الجهة اليمنى قبل التقويم؛ الخلاصة تُكتب بقلم المتعلم لا بقلمك.
      </p>
    </div>
  );
}
