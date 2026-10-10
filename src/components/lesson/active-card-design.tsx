/* ============================================================
 * بطاقة التعلم النشط — التصميم المميز (شاشة + طباعة)
 * قرار الأستاذ 2026-10-10: بطاقة بتصميم مميز وملائمة للوضعية.
 *
 * الهوية البصرية: عائلات الألوان الست لمنصة نبراس، لكن بتركيب
 * «ورقة نشاط» لا «قسم تقرير»: ختم الاستراتيجية المائل، عصبة
 * الوضعية المقتبسة من درس الأستاذ نفسه، مسار مهام مرقّم، فقاعات
 * أسئلة، ومربعات إنجاز تُؤشر في القسم. كل الأنماط inline لتسلم
 * الطباعة A4 كما تعرض الشاشة (RTL محفوظ).
 * ============================================================ */
import type { ActiveCardContent } from "@/schemas/active-learning";
import type { LessonMeta } from "@/schemas/lesson";

const C = {
  situation: "#92400e",
  situationBg: "#fffbeb",
  action: "#155e75",
  actionBg: "#ecfeff",
  notebook: "#065f46",
  notebookBg: "#ecfdf5",
  closure: "#9f1239",
  closureBg: "#fff1f2",
  gold: "#8a6915",
  goldBg: "#fdf9ec",
  ink: "#0e211d",
  inkSoft: "#5b7570",
  line: "#e5dfd2",
};


/* أيقونات SVG خطية — لا إيموجي: وفاء الطباعة على آلة بلا خط إيموجي */
function Ic({ d, color }: { d: string; color: string }) {
  return (
    <svg viewBox="0 0 24 24" width="11" height="11" aria-hidden="true" style={{ display: "inline-block", verticalAlign: "-1px" }}>
      <path d={d} fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
const IC = {
  puzzle: (c: string) => <Ic color={c} d="M4 7h4V4a2 2 0 1 1 4 0v3h4v4h3a2 2 0 1 1 0 4h-3v4H8v-4H4z" />,
  tools: (c: string) => <Ic color={c} d="M14 6l4 4-8 8-4-4zM3 21l3-3M17 3l4 4" />,
  spark: (c: string) => <Ic color={c} d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M18 6l-2.5 2.5M8.5 15.5L6 18" />,
  target: (c: string) => <Ic color={c} d="M12 12m-8 0a8 8 0 1 0 16 0a8 8 0 1 0 -16 0M12 12m-3 0a3 3 0 1 0 6 0a3 3 0 1 0 -6 0" />,
  book: (c: string) => <Ic color={c} d="M4 5a2 2 0 0 1 2-2h14v18H6a2 2 0 0 0-2 2zM4 19V5M9 7h7M9 11h7" />,
  bubble: (c: string) => <Ic color={c} d="M4 5h16v10H9l-5 4z" />,
  check: (c: string) => <Ic color={c} d="M4 12l5 5L20 6" />,
  alert: (c: string) => <Ic color={c} d="M12 3l10 18H2zM12 10v5M12 18v.5" />,
  route: (c: string) => <Ic color={c} d="M6 4v6a4 4 0 0 0 4 4h4a4 4 0 0 1 4 4v2M6 4h4M6 4H3" />,
};

const box = (bg: string, border: string): React.CSSProperties => ({
  background: bg,
  border: `0.5mm solid ${border}`,
  borderRadius: "3mm",
  padding: "3mm 4mm",
});

export function ActiveCardDesigned({
  content,
  lessonMeta,
}: {
  content: ActiveCardContent;
  lessonMeta?: Partial<LessonMeta> | null;
}) {
  const t: React.CSSProperties = { color: C.ink, fontSize: "10pt", lineHeight: 1.65 };
  return (
    <div dir="rtl" style={{ ...t, display: "flex", flexDirection: "column", gap: "3mm" }}>
      {/* ── الختم والهوية ─────────────────────────────── */}
      <div style={{ display: "flex", alignItems: "stretch", gap: "3mm" }}>
        <div
          style={{
            ...box(C.actionBg, C.action),
            transform: "rotate(-1.5deg)",
            minWidth: "34mm",
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            alignItems: "center",
            textAlign: "center",
          }}
        >
          <span style={{ fontSize: "7.5pt", fontWeight: 700, color: C.action }}>استراتيجية</span>
          <span style={{ fontSize: "12pt", fontWeight: 900, color: C.action }}>{content.strategy}</span>
          <span style={{ fontSize: "7.5pt", color: C.action }}>
            {content.durationMin} د · {content.learnerCount} متعلمًا
            {content.grouping ? ` · ${content.grouping}` : ""}
          </span>
        </div>
        <div style={{ ...box("#ffffff", C.line), flex: 1 }}>
          <span style={{ fontSize: "7.5pt", fontWeight: 700, color: C.inkSoft }}>الهدف من النشاط</span>
          <p style={{ margin: 0, fontWeight: 800 }}>{content.objective || "—"}</p>
          {content.tools.length > 0 && (
            <p style={{ margin: "1mm 0 0", fontSize: "8pt", color: C.inkSoft }}>
              {IC.tools(C.inkSoft)} {content.tools.join(" · ")}
            </p>
          )}
        </div>
      </div>

      {/* ── عصبة الوضعية: البطاقة من وضعية درسك ───────── */}
      {content.situationRef ? (
        <div style={{ ...box(C.situationBg, C.situation), borderStyle: "dashed" }}>
          <span style={{ fontSize: "8pt", fontWeight: 900, color: C.situation }}>
            {IC.puzzle(C.situation)} من وضعية درسك{lessonMeta?.title ? `: «${lessonMeta.title}»` : ""}
          </span>
          <p style={{ margin: "1mm 0 0", fontSize: "9.5pt", color: "#7c3a0d" }}>{content.situationRef}</p>
        </div>
      ) : null}

      {/* ─ لماذا وكيف مع هذا الدرس ─ */}
      {content.whyThisLesson || content.lessonApplication ? (
        <div style={{ display: "flex", gap: "3mm" }}>
          {content.whyThisLesson && (
            <div style={{ ...box(C.goldBg, C.gold), flex: 1 }}>
              <span style={{ fontSize: "8pt", fontWeight: 900, color: C.gold }}>{IC.spark(C.gold)} لماذا تناسب هذا الدرس؟</span>
              <p style={{ margin: "1mm 0 0", fontSize: "9pt" }}>{content.whyThisLesson}</p>
            </div>
          )}
          {content.lessonApplication && (
            <div style={{ ...box(C.goldBg, C.gold), flex: 1 }}>
              <span style={{ fontSize: "8pt", fontWeight: 900, color: C.gold }}>{IC.spark(C.gold)} كيف تُطبَّق عليه؟</span>
              <p style={{ margin: "1mm 0 0", fontSize: "9pt" }}>{content.lessonApplication}</p>
            </div>
          )}
        </div>
      ) : null}

      {/* ── مسار المهام المرقّم ────────────────────────── */}
      {content.steps.length > 0 && (
        <div style={{ ...box("#ffffff", C.line) }}>
          <span style={{ fontSize: "8pt", fontWeight: 900, color: C.action }}>{IC.route(C.action)} مسار المهام</span>
          <div style={{ display: "flex", flexDirection: "column", gap: 0, marginTop: "2mm" }}>
            {content.steps.map((s, i) => (
              <div key={i} style={{ display: "flex", gap: "3mm", alignItems: "flex-start" }}>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                  <span
                    style={{
                      width: "7mm",
                      height: "7mm",
                      borderRadius: "50%",
                      background: C.action,
                      color: "#fff",
                      fontWeight: 900,
                      fontSize: "9pt",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                    }}
                  >
                    {i + 1}
                  </span>
                  {i < content.steps.length - 1 && (
                    <span style={{ width: 0, borderInlineStart: `0.5mm dashed ${C.action}`, alignSelf: "stretch", minHeight: "4mm" }} />
                  )}
                </div>
                <div style={{ paddingBottom: "2.5mm" }}>
                  <p style={{ margin: 0, fontWeight: 800 }}>
                    {s.title}
                    {s.durationMin ? <span style={{ fontSize: "7.5pt", fontWeight: 700, color: C.inkSoft }}> · {s.durationMin} د</span> : null}
                  </p>
                  {s.description && <p style={{ margin: 0, fontSize: "9pt", color: "#335049" }}>{s.description}</p>}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── تعليمات الفريقين ──────────────────────────── */}
      <div style={{ display: "flex", gap: "3mm" }}>
        {content.learnerInstructions.length > 0 && (
          <div style={{ ...box(C.actionBg, C.action), flex: 1 }}>
            <span style={{ fontSize: "8pt", fontWeight: 900, color: C.action }}>{IC.target(C.action)} مهام المتعلمين — أشّروا عند الإنجاز</span>
            <ul style={{ margin: "1.5mm 0 0", padding: 0, listStyle: "none" }}>
              {content.learnerInstructions.map((x, i) => (
                <li key={i} style={{ display: "flex", gap: "2mm", alignItems: "flex-start", marginBottom: "1.2mm" }}>
                  <span
                    style={{
                      width: "3.6mm",
                      height: "3.6mm",
                      border: `0.4mm solid ${C.action}`,
                      borderRadius: "1mm",
                      flexShrink: 0,
                      marginTop: "0.8mm",
                      background: "#fff",
                    }}
                  />
                  <span style={{ fontSize: "9pt" }}>{x}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {content.teacherInstructions.length > 0 && (
          <div style={{ ...box(C.notebookBg, C.notebook), flex: 1 }}>
            <span style={{ fontSize: "8pt", fontWeight: 900, color: C.notebook }}>{IC.book(C.notebook)} دور الأستاذ أثناء النشاط</span>
            <ol style={{ margin: "1.5mm 0 0", paddingInlineStart: "4mm", fontSize: "9pt" }}>
              {content.teacherInstructions.map((x, i) => (
                <li key={i} style={{ marginBottom: "1.2mm" }}>{x}</li>
              ))}
            </ol>
          </div>
        )}
      </div>

      {/* ── فقاعات الأسئلة المحفزة ────────────────────── */}
      {content.promptingQuestions.length > 0 && (
        <div style={{ ...box(C.goldBg, C.gold) }}>
          <span style={{ fontSize: "8pt", fontWeight: 900, color: C.gold }}>{IC.bubble(C.gold)} أسئلة تُفجّر التفكير</span>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "2mm", marginTop: "1.5mm" }}>
            {content.promptingQuestions.map((q, i) => (
              <span
                key={i}
                style={{
                  background: "#fff",
                  border: `0.4mm solid ${C.gold}`,
                  borderRadius: "4mm 4mm 4mm 0",
                  padding: "1.2mm 3mm",
                  fontSize: "8.5pt",
                  fontWeight: 700,
                  color: "#6e5210",
                }}
              >
                {q}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* ── النواتج والانتباه والتقويم ────────────────── */}
      <div style={{ display: "flex", gap: "3mm" }}>
        {content.outcomes.length > 0 && (
          <div style={{ ...box(C.notebookBg, C.notebook), flex: 1 }}>
            <span style={{ fontSize: "8pt", fontWeight: 900, color: C.notebook }}>{IC.check(C.notebook)} نواتج منتظرة</span>
            <ul style={{ margin: "1.5mm 0 0", paddingInlineStart: "4mm", fontSize: "9pt" }}>
              {content.outcomes.map((x, i) => (
                <li key={i}>{x}</li>
              ))}
            </ul>
          </div>
        )}
        {content.watchouts.length > 0 && (
          <div style={{ ...box(C.closureBg, C.closure), flex: 1 }}>
            <span style={{ fontSize: "8pt", fontWeight: 900, color: C.closure }}>{IC.alert(C.closure)} نقاط انتباه</span>
            <ul style={{ margin: "1.5mm 0 0", paddingInlineStart: "4mm", fontSize: "9pt" }}>
              {content.watchouts.map((x, i) => (
                <li key={i}>{x}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
      {content.assessment && (
        <div style={{ ...box("#ffffff", C.line), borderStyle: "dotted" }}>
          <span style={{ fontSize: "8pt", fontWeight: 900, color: C.inkSoft }}>كيف تُقيّم النشاط؟</span>
          <p style={{ margin: "1mm 0 0", fontSize: "9pt" }}>{content.assessment}</p>
          <p style={{ margin: "1mm 0 0", fontSize: "7.5pt", color: C.inkSoft }}>
            يُصحَّح بمعايير نبراس الأربعة: الوجاهة · استعمال الأدوات · الانسجام · الإتقان
          </p>
        </div>
      )}
    </div>
  );
}
