import type { LessonPlanContent } from "@/schemas/lesson";

/* ============================================================
 * الملف التحضيري الكامل — بطاقات مرتبة ومميزة بصريًا (قرار الأستاذ 2026-10-05)
 * كل قسم بطاقة بلون وهوية بصرية؛ تُطبع بخلفيات مضبوطة print-color-adjust.
 * المذكرة اليومية الرسمية تبقى في daily-sheet (صفحة إلى صفحتين).
 * ============================================================ */

const DAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس"];

interface CardSpec {
  icon: string;
  title: string;
  color: string;
  bg: string;
  body: React.ReactNode;
}

const cardStyle = (c: string): React.CSSProperties => ({
  border: `0.6mm solid ${c}`,
  borderRadius: "4mm",
  background: "#ffffff",
  breakInside: "avoid",
  marginBottom: "3mm",
  overflow: "hidden",
});
const headStyle = (c: string, bg: string): React.CSSProperties => ({
  background: bg,
  color: c,
  padding: "1.5mm 3mm",
  fontSize: "10.5pt",
  fontWeight: 900,
  borderBottom: `0.4mm solid ${c}`,
});
const bodyStyle: React.CSSProperties = { padding: "2.5mm 3mm", fontSize: "9pt", lineHeight: 1.55 };
const tbl: React.CSSProperties = { width: "100%", borderCollapse: "collapse", fontSize: "8.5pt" };
const td: React.CSSProperties = { border: "0.25mm solid #00000055", padding: "1mm 1.5mm", verticalAlign: "top" };
const th: React.CSSProperties = { ...td, background: "#00000008", fontWeight: 800 };

export function PrepCards({ content, school }: { content: LessonPlanContent; school?: string }) {
  const m = content.meta;
  const p = content.placement;
  const dm = content.dailyMemo;
  const cards: CardSpec[] = [];

  cards.push({
    icon: "🎯",
    title: "بطاقة الهوية والكفاءات",
    color: "#0f766e",
    bg: "#f0fdfa",
    body: (
      <table style={tbl}>
        <tbody>
          <tr>
            <td style={th}>المؤسسة</td>
            <td style={td}>{school || "—"}</td>
            <td style={th}>الأستاذ(ة)</td>
            <td style={td}>—</td>
          </tr>
          <tr>
            <td style={th}>المادة/المستوى</td>
            <td style={td}>
              {m.subject} / {m.level}
            </td>
            <td style={th}>المقطع</td>
            <td style={td}>{m.unit}</td>
          </tr>
          <tr>
            <td style={th}>الوضعية</td>
            <td style={td} colSpan={3}>
              {m.title}
            </td>
          </tr>
          <tr>
            <td style={th}>المدة/الربط</td>
            <td style={td} colSpan={3}>
              {m.durationMin} د
              {p?.annualIndex
                ? ` · الوضعية ${p.annualIndex}/${p.annualTotal} من التوزيع السنوي (المقطع ${p.segmentIndex})`
                : ""}
              {p?.section ? ` · الجدول: ${DAYS[p.day ?? 0]} ${p.startTime}-${p.endTime} · ${p.section}${p.room ? ` · ${p.room}` : ""}` : ""}
            </td>
          </tr>
          <tr>
            <td style={th}>الكفاءة الشاملة</td>
            <td style={td} colSpan={3}>
              {content.competencyGlobal}
            </td>
          </tr>
          <tr>
            <td style={th}>الكفاءة الختامية</td>
            <td style={td} colSpan={3}>
              {content.competencyFinal}
            </td>
          </tr>
        </tbody>
      </table>
    ),
  });

  cards.push({
    icon: "🧩",
    title: "الوضعيتان: الانطلاقية والجزئية",
    color: "#b45309",
    bg: "#fffbeb",
    body: (
      <>
        <p style={{ fontWeight: 800 }}>الانطلاقية (للمقطع ككل — تُحل تدريجيًا):</p>
        <p>{content.segmentLaunchSituation}</p>
        <p style={{ fontWeight: 800, marginTop: "1.5mm" }}>الجزئية (لهذا الدرس — مشتقة منها):</p>
        <p>{dm?.entrySituation}</p>
      </>
    ),
  });

  if (content.methodologyTable?.steps?.length)
    cards.push({
      icon: "🧭",
      title: content.methodologyTable.title || "الجدول المنهجي المرجعي",
      color: "#6d28d9",
      bg: "#f5f3ff",
      body: (
        <ol style={{ margin: 0, paddingInlineStart: "5mm" }}>
          {content.methodologyTable.steps.map((s, i) => (
            <li key={i}>{s}</li>
          ))}
        </ol>
      ),
    });

  cards.push({
    icon: "🎯",
    title: "الأهداف التعليمية المصنفة",
    color: "#1d4ed8",
    bg: "#eff6ff",
    body: (
      <table style={tbl}>
        <tbody>
          {(["cognitive", "skill", "affective"] as const).map((g) => (
            <tr key={g}>
              <td style={{ ...th, width: "18%" }}>
                {g === "cognitive" ? "معرفية" : g === "skill" ? "مهارية" : "وجدانية"}
              </td>
              <td style={td}>
                {(content.objectives?.[g] ?? []).map((o, i) => (
                  <p key={i}>
                    • {o.text} <span style={{ opacity: 0.6 }}>({o.bloom})</span>
                  </p>
                ))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    ),
  });

  cards.push({
    icon: "",
    title: "سير الحصة (توقيت وأدوار)",
    color: "#0f766e",
    bg: "#f0fdfa",
    body: (
      <table style={tbl}>
        <tbody>
          <tr>
            <th style={th}>المرحلة</th>
            <th style={th}>التوقيت</th>
            <th style={th}>دور الأستاذ</th>
            <th style={th}>دور المتعلم</th>
            <th style={th}>المنتوج</th>
          </tr>
          {(content.phases ?? []).map((ph, i) => (
            <tr key={i}>
              <td style={td}>{ph.title}</td>
              <td style={td}>{ph.durationMin} د</td>
              <td style={td}>{ph.teacherRole}</td>
              <td style={td}>{ph.learnerRole}</td>
              <td style={td}>{ph.expectedOutput}</td>
            </tr>
          ))}
        </tbody>
      </table>
    ),
  });

  if ((dm?.instructions ?? []).length)
    cards.push({
      icon: "📚",
      title: "تعليمات بناء التعلمات وسنداتها",
      color: "#b45309",
      bg: "#fffbeb",
      body: (
        <table style={tbl}>
          <tbody>
            <tr>
              <th style={th}>التعليمة</th>
              <th style={th}>السندات</th>
              <th style={th}>المضامين المعرفية</th>
            </tr>
            {(dm?.instructions ?? []).map((ins, i) => (
              <tr key={i}>
                <td style={td}>{ins.text}</td>
                <td style={td}>{ins.sources || "—"}</td>
                <td style={td}>{ins.knowledge || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ),
    });

  if ((content.keyTerms ?? []).length)
    cards.push({
      icon: "🔑",
      title: "المفاهيم الأساسية",
      color: "#6d28d9",
      bg: "#f5f3ff",
      body: (
        <table style={tbl}>
          <tbody>
            {(content.keyTerms ?? []).map((t, i) => (
              <tr key={i}>
                <td style={{ ...th, width: "30%" }}>{t.term}</td>
                <td style={td}>{t.definition || "(تُدوَّن أثناء الحصة)"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ),
    });

  if ((content.writtenProduct ?? []).length)
    cards.push({
      icon: "📓",
      title: "المنتوج الكتابي — الدرس الكامل للكراس",
      color: "#15803d",
      bg: "#f0fdf4",
      body: (
        <>
          {(content.writtenProduct ?? []).map((s, i) => (
            <div key={i} style={{ marginBottom: "1.5mm" }}>
              <p style={{ fontWeight: 800 }}>{s.title}</p>
              <pre style={{ whiteSpace: "pre-wrap", margin: 0, fontSize: "8.5pt" }}>{s.body}</pre>
            </div>
          ))}
        </>
      ),
    });

  cards.push({
    icon: "✅",
    title: "التقويم والنشاط المنزلي والكفاءة العرضية",
    color: "#be123c",
    bg: "#fff1f2",
    body: (
      <>
        <p>
          <b>مرحلي:</b> {(content.evaluation?.formative ?? []).join(" · ")}
        </p>
        <p>
          <b>ختامي:</b> {(content.evaluation?.summative ?? []).join(" · ")}
        </p>
        <p>
          <b>النشاط المنزلي:</b> {content.homework}
        </p>
        <p>
          <b>الكفاءة العرضية:</b> {content.transversalCompetency}
        </p>
        {content.bemFocus ? (
          <p>
            <b>تركيز BEM:</b> {content.bemFocus}
          </p>
        ) : null}
      </>
    ),
  });

  return (
    <div style={{ printColorAdjust: "exact", WebkitPrintColorAdjust: "exact" }}>
      <style>{`@page { size: A4 portrait; margin: 8mm; }`}</style>
      {cards.map((c, i) => (
        <section key={i} style={cardStyle(c.color)}>
          <header style={headStyle(c.color, c.bg)}>
            {c.icon} {c.title}
          </header>
          <div style={bodyStyle}>{c.body}</div>
        </section>
      ))}
      <p style={{ fontSize: "8.5pt", fontWeight: 700, marginTop: "2mm" }}>
        توقيع الأستاذ(ة): .................... &nbsp;&nbsp; تأشير المدير(ة): ....................
      </p>
    </div>
  );
}
