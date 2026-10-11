/* ============================================================
 * بطاقة الاستراتيجية — لغة بصرية مرجعية (صورة الأستاذ 2026-10-11)
 * ------------------------------------------------------------
 * عنوان بضربة فرشاة خلفه، شريط ثلاث خطوات بأيقونات وأسهم RTL
 * (اسحب البطاقة ← اقرأ المطلوب ← أنجز المهمة)، بطاقات مهام دافئة
 * بأرقام ملونة، وتذييل هادئ. طباعة A4 ملونة وتتدرج بكرامة للأبيض/أسود.
 * ============================================================ */
import * as React from "react";
import type { ActiveCardContent } from "@/schemas/active-learning";
import type { LessonMeta } from "@/schemas/lesson";

const INK = "#1f2937";
const SAND = "#f3ead9";
const SAND_LINE = "#e2d5bd";
const GREEN = "#14532d";
const AMBER = "#92400e";

function Brush({ children }: { children: React.ReactNode }) {
  return (
    <span style={{ position: "relative", display: "inline-block", padding: "0 6mm" }}>
      <svg
        viewBox="0 0 300 60"
        preserveAspectRatio="none"
        aria-hidden
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", zIndex: 0 }}
      >
        <path d="M6 34 C 40 18, 90 14, 150 16 C 210 18, 262 12, 296 26 L 292 44 C 240 54, 180 50, 120 50 C 70 50, 30 52, 8 46 Z" fill="#e9dcc3" />
      </svg>
      <span style={{ position: "relative", zIndex: 1 }}>{children}</span>
    </span>
  );
}

const IconDrag = (
  <svg viewBox="0 0 48 48" width="34" height="34" aria-hidden>
    <rect x="10" y="22" width="26" height="16" rx="2" fill="#fff" stroke={INK} strokeWidth="2.4" />
    <rect x="16" y="16" width="16" height="10" rx="1.5" fill="#d9a441" stroke={INK} strokeWidth="2" />
    <path d="M30 10 c6 -4 12 2 8 8 l-6 8" fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
  </svg>
);
const IconBook = (
  <svg viewBox="0 0 48 48" width="34" height="34" aria-hidden>
    <path d="M24 12 c-5 -4 -12 -4 -16 -2 v24 c4 -2 11 -2 16 2 c5 -4 12 -4 16 -2 v-24 c-4 -2 -11 -2 -16 2 z" fill="#fff" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
    <path d="M24 12 v24" stroke={INK} strokeWidth="2" />
  </svg>
);
const IconDo = (
  <svg viewBox="0 0 48 48" width="34" height="34" aria-hidden>
    <rect x="12" y="8" width="24" height="32" rx="2" fill="#fff" stroke={INK} strokeWidth="2.4" />
    <path d="M17 16 h14 M17 22 h14 M17 28 h9" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
  </svg>
);

export function StrategyCardSheet({
  content,
  meta,
  school,
}: {
  content: ActiveCardContent;
  meta: LessonMeta;
  school?: string;
}) {
  const missions: string[] = content.learnerInstructions ?? [];
  const tools: string[] = content.tools ?? [];
  const outcomes: string[] = content.outcomes ?? [];
  const placement = meta.placement as Record<string, unknown> | undefined;
  const steps = [
    { n: 1, icon: IconDrag, t: "اسحب البطاقة", c: GREEN },
    { n: 2, icon: IconBook, t: "اقرأ المطلوب", c: AMBER },
    { n: 3, icon: IconDo, t: "أنجز المهمة", c: GREEN },
  ];

  return (
    <div dir="rtl" style={{ color: INK, fontFamily: "inherit", fontSize: "11pt", lineHeight: 1.6 }}>
      {/* ترويسة سطرية */}
      <p style={{ margin: 0, fontSize: "8.5pt", color: "#6b7280" }}>
        {school || "الجمهورية الجزائرية الديمقراطية الشعبية — وزارة التربية الوطنية"} · {String(meta.level ?? "")} ·{" "}
        {String(meta.subject ?? "")}
        {placement?.section ? ` · قسم ${String(placement.section)}` : ""}
      </p>

      {/* البطل: الاستراتيجية بضربة الفرشاة */}
      <div style={{ textAlign: "center", marginTop: "6mm" }}>
        <p style={{ margin: 0, fontSize: "10pt", fontWeight: 800, color: AMBER }}>بطاقة تعلم نشط — استراتيجية</p>
        <h1 style={{ margin: "2mm 0 0", fontSize: "30pt", fontWeight: 900, lineHeight: 1.25 }}>
          <Brush>{content.strategy}</Brush>
        </h1>
        <p style={{ margin: "3mm 0 0", fontSize: "13pt", fontWeight: 800 }}>〈 {String(meta.title ?? "")} 〉</p>
        <p style={{ margin: "1mm 0 0", fontSize: "10pt", color: "#6b7280" }}>{content.objective}</p>
      </div>

      {/* شريط الخطوات الثلاث */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "4mm", marginTop: "7mm" }}>
        {steps.map((s, i) => (
          <React.Fragment key={s.n}>
            {i > 0 ? (
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden style={{ flexShrink: 0 }}>
                <path d="M15 4 L7 12 L15 20" fill="none" stroke={AMBER} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            ) : null}
            <div style={{ background: SAND, border: `0.4mm solid ${SAND_LINE}`, borderRadius: "4mm", padding: "3mm 5mm", textAlign: "center", width: "40mm" }}>
              <span
                style={{
                  display: "inline-flex",
                  width: "9mm",
                  height: "9mm",
                  borderRadius: "50%",
                  background: s.c,
                  color: "#fff",
                  fontWeight: 900,
                  fontSize: "13pt",
                  alignItems: "center",
                  justifyContent: "center",
                  marginBottom: "1.5mm",
                }}
              >
                {s.n}
              </span>
              <div style={{ display: "flex", justifyContent: "center" }}>{s.icon}</div>
              <p style={{ margin: "1mm 0 0", fontWeight: 900, fontSize: "11.5pt", whiteSpace: "nowrap" }}>{s.t}</p>
            </div>
          </React.Fragment>
        ))}
      </div>

      {/* المهام كبطاقات دافئة */}
      {missions.length > 0 && (
        <div style={{ marginTop: "7mm" }}>
          <p style={{ margin: "0 0 2mm", fontWeight: 900, fontSize: "12pt", color: GREEN }}>مهامك على البطاقة</p>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "3mm" }}>
            {missions.slice(0, 6).map((m, i) => (
              <div key={i} style={{ background: SAND, border: `0.4mm solid ${SAND_LINE}`, borderRadius: "3mm", padding: "3mm", display: "flex", gap: "2.5mm", alignItems: "flex-start", breakInside: "avoid" }}>
                <span
                  style={{
                    flexShrink: 0,
                    display: "inline-flex",
                    width: "7.5mm",
                    height: "7.5mm",
                    borderRadius: "50%",
                    background: i % 2 ? AMBER : GREEN,
                    color: "#fff",
                    fontWeight: 900,
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: "10.5pt",
                  }}
                >
                  {i + 1}
                </span>
                <span style={{ fontSize: "10.5pt" }}>{m}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* أدوات + زمن */}
      {(tools.length > 0 || Boolean(content.durationMin)) && (
        <p style={{ margin: "4mm 0 0", fontSize: "9.5pt", color: "#6b7280" }}>
          {content.durationMin ? `${content.durationMin} دقيقة · ` : ""}
          {content.grouping ? `${content.grouping} · ` : ""}
          {tools.length ? `عدة المهمة: ${tools.join(" · ")}` : ""}
        </p>
      )}

      {/* بعد الإنجاز */}
      {outcomes.length > 0 && (
        <div style={{ marginTop: "4mm", border: `0.4mm dashed ${AMBER}`, borderRadius: "3mm", padding: "3mm 4mm", breakInside: "avoid" }}>
          <p style={{ margin: 0, fontWeight: 900, fontSize: "10.5pt", color: AMBER }}>بعد الإنجاز… أستطيع أن أقول:</p>
          <ul style={{ margin: "1mm 0 0", paddingInlineStart: "5mm", fontSize: "10pt" }}>
            {outcomes.slice(0, 4).map((o, i) => (
              <li key={i}>{o}</li>
            ))}
          </ul>
        </div>
      )}

      <p style={{ margin: "5mm 0 0", textAlign: "center", fontSize: "8pt", color: "#9ca3af" }}>
        نبراس — بطاقة استراتيجية مولّدة من مذكرة «{String(meta.title ?? "")}»
      </p>
    </div>
  );
}
