import { generateDemoEvaluation } from "@/lib/ai/demo-engine";

export const dynamic = "force-static";

/**
 * عيّنة الدروس — نموذج المستخدم (التلميذ).
 * الورقة كما يراها التلميذ: ترويسة رسمية + حقول الهوية + الوضعيات
 * المتدرجة (بسيطة ← إدماجية) + مساحات الإجابة + شبكة التقويم.
 * لا إجابات نموذجية هنا — تلك في نموذج المعلّم.
 */
export default function DemoQuestionsPage() {
  const doc = generateDemoEvaluation({
    subject: "التاريخ والجغرافيا",
    level: "السنة الرابعة متوسط",
    theme: "التقويم التحصيلي الثاني",
    branch: "جذع مشترك",
    period: "الفصل الثالث",
    questionCount: 6,
    durationMinutes: 90,
    sourceDocument: "التقويم التحصيلي الثاني في مادة: التاريخ والجغرافيا",
    seed: "عيّنة-المستخدم-2026",
  });

  const fontFamily = '"Traditional Arabic", "Amiri", "Noto Naskh Arabic", serif';
  const wrap: React.CSSProperties = {
    direction: "rtl",
    fontFamily,
    background: "#f6f1e7",
    minHeight: "100vh",
    padding: "18px 12px 40px",
  };
  const sheet: React.CSSProperties = {
    maxWidth: 860,
    margin: "0 auto",
    background: "#fffdf8",
    border: "1.5px solid #1a1a1a",
    boxShadow: "0 2px 10px rgba(0,0,0,.12)",
    padding: "26px 28px 34px",
  };
  const topTitle: React.CSSProperties = {
    border: "2px solid #1a1a1a",
    padding: "12px 10px",
    textAlign: "center",
    fontWeight: 700,
    fontSize: 21,
    lineHeight: 1.9,
  };
  const idRow: React.CSSProperties = {
    display: "flex",
    flexWrap: "wrap",
    gap: 10,
    justifyContent: "space-between",
    margin: "14px 0 4px",
    fontSize: 14.5,
    fontWeight: 700,
  };
  const idCell: React.CSSProperties = {
    borderBottom: "1.4px dotted #333",
    minWidth: 150,
    paddingBottom: 2,
  };
  const infoBar: React.CSSProperties = {
    background: "#1a1a1a",
    color: "#fff",
    padding: "7px 12px",
    margin: "14px 0 10px",
    fontSize: 14,
    fontWeight: 700,
  };
  const eavLine: React.CSSProperties = {
    fontSize: 12.5,
    color: "#444",
    background: "#f2ecdd",
    borderInlineStart: "4px solid #b08d43",
    padding: "5px 9px",
    margin: "6px 0 10px",
  };
  const qBox: React.CSSProperties = {
    border: "1.2px solid #222",
    padding: "12px 14px",
    margin: "14px 0",
    background: "#fff",
    breakInside: "avoid",
  };
  const qHead: React.CSSProperties = {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "baseline",
    gap: 10,
    fontWeight: 700,
    fontSize: 15.5,
    lineHeight: 2,
  };
  const instr: React.CSSProperties = {
    background: "#f7f2e4",
    borderInlineStart: "4px solid #1a1a1a",
    padding: "7px 10px",
    margin: "8px 0",
    fontSize: 14,
  };
  const srcBox: React.CSSProperties = {
    border: "1px dashed #6b5b2e",
    background: "#fbf7ec",
    padding: "8px 11px",
    margin: "8px 0",
    fontSize: 13.5,
    lineHeight: 2.1,
  };
  const answerLines: React.CSSProperties = {
    borderTop: "1px dotted #999",
    marginTop: 12,
    height: 96,
  };
  const gridTable: React.CSSProperties = {
    width: "100%",
    borderCollapse: "collapse",
    margin: "10px 0",
    fontSize: 13.5,
  };
  const thtd: React.CSSProperties = { border: "1.2px solid #222", padding: "7px 9px", textAlign: "center" };
  const footerNote: React.CSSProperties = {
    textAlign: "center",
    fontSize: 12.5,
    color: "#555",
    marginTop: 22,
    borderTop: "1px solid #ccc",
    paddingTop: 10,
    lineHeight: 2,
  };

  let n = 0;
  return (
    <main style={wrap}>
      <div style={sheet}>
        <div style={topTitle}>
          الجمهورية الجزائرية الديمقراطية الشعبية
          <br />
          وزارة التربية الوطنية
          <br />
          {doc.title}
          <br />
          المستوى: السنة الرابعة متوسط — القسم: ............
        </div>

        <div style={idRow}>
          <span style={idCell}>الاسم واللقب: ......................................</span>
          <span style={idCell}>السنة الدراسية: 2025 / 2026</span>
          <span style={idCell}>المادة: الاجتماعيات</span>
        </div>

        <div style={infoBar}>التعليمات: {doc.instructions}</div>

        {doc.questions.map((q, qi) => {
          n += 1;
          const m = (q.meta ?? {}) as Record<string, unknown>;
          const fields = [
            m.envTag ? `بيئة: ${m.envTag}` : null,
            m.sourcePackId ? `السند: ${m.sourcePackId}` : null,
            m.timeEffect ? `الأثر الزمني: ${m.timeEffect}` : null,
            m.verbBloom ? `فعل التعليمات: ${m.verbBloom}` : null,
          ].filter(Boolean);
          const isIntegration = q.type === "integration";
          return (
            <section key={q.id ?? qi} style={qBox}>
              <div style={qHead}>
                <span>
                  {n}- {q.text}
                </span>
                <span style={{ fontSize: 13, fontWeight: 400, whiteSpace: "nowrap" }}>
                  ({q.points} نقطة)
                </span>
              </div>

              {fields.length > 0 ? <div style={eavLine}>{fields.join("  |  ")}</div> : null}

              {q.instruction ? <div style={instr}>المطلوب: {q.instruction.replace(/^المطلوب:\s*/, "")}</div> : null}

              {(q.sources ?? []).map((s, si) => (
                <div key={si} style={srcBox}>
                  <b>{s.label} — {s.origin ?? "مرجع دراسي"}:</b> «{s.text}»
                </div>
              ))}

              {q.answerTable && q.answerTable.headers.length > 0 ? (
                <table style={gridTable}>
                  <thead>
                    <tr>
                      {q.answerTable.headers.map((h, hi) => (
                        <th key={hi} style={{ ...thtd, background: "#f2ecdd", fontWeight: 700 }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {q.answerTable.rows.map((row, ri) => (
                      <tr key={ri}>
                        {row.map((cell, ci) => (
                          <td key={ci} style={thtd}>{cell}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : null}

              {isIntegration ? (
                <div style={{ margin: "10px 0 2px" }}>
                  <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>
                    شبكة التقويم (تُستعمل في التصحيح):
                  </div>
                  <table style={gridTable}>
                    <thead>
                      <tr>
                        <th style={{ ...thtd, background: "#f2ecdd" }}>المعيار</th>
                        <th style={{ ...thtd, background: "#f2ecdd" }}>مُحقَّق</th>
                        <th style={{ ...thtd, background: "#f2ecdd" }}>مُحقَّق جزئيًا</th>
                        <th style={{ ...thtd, background: "#f2ecdd" }}>غير مُحقَّق</th>
                      </tr>
                    </thead>
                    <tbody>
                      {["الملاءمة مع الوضعية", "استعمال أدوات المادة", "الترابط والانسجام", "إتقان المكتسبات"].map((c) => (
                        <tr key={c}>
                          <td style={{ ...thtd, textAlign: "right", fontWeight: 700 }}>{c}</td>
                          <td style={thtd}>□</td>
                          <td style={thtd}>□</td>
                          <td style={thtd}>□</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}

              <div style={answerLines} />
            </section>
          );
        })}

        <div style={footerNote}>
          نموذج المستخدم — عيّنة الدروس (اجتماعيات السنة الرابعة متوسط)
          <br />
          زمن الإنجاز: {doc.durationMin} دقيقة — عدد الوضعيات: {doc.questions.length} — المجموع: {doc.totalPoints} نقطة
        </div>
      </div>
    </main>
  );
}
