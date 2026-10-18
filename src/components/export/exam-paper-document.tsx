import type * as React from "react";
import { assessmentKindLabels, type AssessmentContent, type AssessmentPaperSettings, type Question } from "@/schemas/assessment";
import { officialExamDisplayTitle } from "@/data/assessment-rules";

export interface ExamPaperTeacher {
  wilaya?: string;
  school?: string;
}

function questionPart(q: Question): number {
  return q.part ?? (q.type === "integration" ? 2 : 1);
}

function questionGroups(questions: Question[]) {
  const groups: { subject: string; part: number; questions: { q: Question; index: number; number: number }[]; points: number }[] = [];
  questions.forEach((q, index) => {
    const subject = q.subject?.trim() ?? "";
    const part = questionPart(q);
    let group = groups[groups.length - 1];
    if (!group || group.subject !== subject || group.part !== part) {
      group = { subject, part, questions: [], points: 0 };
      groups.push(group);
    }
    group.questions.push({ q, index, number: group.questions.length + 1 });
    group.points += Number(q.points) || 0;
  });
  return groups;
}

function field(text: string, blank = "........................") {
  return text.trim() ? text : blank;
}

function AnswerLines({ points, count }: { points: number; count?: number }) {
  const lines = count ?? Math.max(1, Math.min(10, Math.ceil(points * 1.25)));
  return (
    <div className="exam-answer-lines" aria-hidden>
      {Array.from({ length: lines }, (_, i) => <div key={i} className="exam-answer-line" />)}
    </div>
  );
}

function QuestionBody({ q, number }: { q: Question; number: number }) {
  const isIntegration = q.type === "integration";
  return (
    <article className={`exam-question${isIntegration ? " exam-question-integration" : ""}`} style={q.pageBreakBefore ? { breakBefore: "page", pageBreakBefore: "always" } : undefined}>
      <div className="exam-question-head">
        <strong>الوضعية {String(number).padStart(2, "0")}</strong>
        <b className="exam-question-points">{q.points} ن</b>
      </div>
      <div className="exam-question-body">
        {q.context ? (
          <p className="exam-context"><b>السياق: </b>{q.context}</p>
        ) : null}
        {q.document?.trim() ? (
          <div className="exam-document"><b>السند: </b>{q.document}</div>
        ) : null}
        {(q.sources ?? []).map((source, i) => (
          <div className="exam-document" key={`${source.label}-${i}`}>
            <b>{source.label || `السند ${i + 1}`}: </b>{source.text}
            {source.origin ? <span className="exam-origin"> ({source.origin})</span> : null}
          </div>
        ))}
        {q.text ? <p className="exam-question-text">{q.text}</p> : null}
        {isIntegration && q.instruction ? (
          <p className="exam-instruction"><b>التعليمة: </b>{q.instruction}</p>
        ) : null}
        {q.type === "mcq" && q.options.length > 0 ? (
          <ol className="exam-options">
            {q.options.map((option, i) => (
              <li key={i}><span className="exam-option-letter">{["أ", "ب", "ج", "د", "هـ"][i] ?? i + 1}</span>{option.text}</li>
            ))}
          </ol>
        ) : null}
        {q.type === "matching" && q.pairs.length > 0 ? (
          <table className="exam-match-table">
            <thead><tr><th>العناصر (اكتب الحرف المناسب)</th><th>الاختيارات</th></tr></thead>
            <tbody>
              <tr>
                <td>{q.pairs.map((pair, i) => <div key={i}>{i + 1}. {pair.left} <span>....</span></div>)}</td>
                <td>{q.pairs.map((pair, i) => <div key={i}>{["أ", "ب", "ج", "د", "هـ"][i] ?? i + 1}. {q.pairs[q.pairs.length - 1 - i]?.right}</div>)}</td>
              </tr>
            </tbody>
          </table>
        ) : null}
        {q.type === "ordering" && q.orderItems.length > 0 ? (
          <div className="exam-ordering-list">
            {q.orderItems.map((item, i) => <div key={i}>{i + 1}. {item} <span>........</span></div>)}
          </div>
        ) : null}
        {q.answerTable && q.answerTable.headers.length > 0 ? (
          <table className="exam-match-table">
            <thead><tr>{q.answerTable.headers.map((header, i) => <th key={i}>{header}</th>)}</tr></thead>
            <tbody>
              {q.answerTable.rows.map((row, i) => (
                <tr key={i}>{q.answerTable!.headers.map((_, j) => <td key={j}>{row[j]?.trim() || "　"}</td>)}</tr>
              ))}
            </tbody>
          </table>
        ) : null}
        {q.type !== "mcq" && q.type !== "matching" && q.type !== "ordering" && !q.answerTable ? (
          <AnswerLines points={q.points} count={q.answerLines ?? (isIntegration ? Math.max(4, Math.min(10, Math.ceil(q.points * 1.5))) : undefined)} />
        ) : null}
      </div>
    </article>
  );
}

function AnswerKey({ content }: { content: AssessmentContent }) {
  return (
    <section className="exam-answer-key">
      <h2>مفتاح التصحيح والإجابات النموذجية — للأستاذ</h2>
      {content.questions.map((q, i) => (
        <article className="exam-key-item" key={q.id || i}>
          <b>الوضعية {i + 1} ({q.points} ن): </b>{q.answer || "غير متوفر في المرجع"}
        </article>
      ))}
    </section>
  );
}

export function ExamPaperDocument({
  content,
  settings,
  teacher,
  includeAnswerKey = false,
  showControls = false,
}: {
  content: AssessmentContent;
  settings: AssessmentPaperSettings;
  teacher?: ExamPaperTeacher;
  includeAnswerKey?: boolean;
  showControls?: boolean;
}) {
  const meta = (content as AssessmentContent & { examMeta?: { level?: string; subject?: string; unit?: string; sequence?: string; title?: string } }).examMeta;
  const level = settings.level || meta?.level || "";
  const subject = settings.subject || meta?.subject || "";
  const school = settings.institution || teacher?.school || "";
  const directorate = settings.directorate || (teacher?.wilaya ? `مديرية التربية لولاية ${teacher.wilaya}` : "");
  const title = officialExamDisplayTitle(
    subject,
    meta?.sequence || settings.examTitle || content.title,
    settings.examTitle || content.title || assessmentKindLabels[content.kind],
  );
  const groups = questionGroups(content.questions);
  const tableBorder = `${settings.tableBorderPt}pt solid #111`;
  const screenPageHeight = `${297 - 2 * settings.marginsMm}mm`;

  return (
    <div className="exam-paper-frame" dir="rtl">
      <style>{`
        @page {
          size: A4 portrait;
          margin: ${settings.marginsMm}mm;
          ${settings.pageNumbers ? `@bottom-center { content: counter(page) " / " counter(pages); direction:ltr; unicode-bidi:isolate; font-family: Arial, sans-serif; font-size: 9pt; color: #333; }` : ""}
        }
        .exam-paper-frame { color:#111; font-family:Arial,"Noto Naskh Arabic",Tahoma,sans-serif; }
        .exam-paper { box-sizing:border-box; width:100%; min-height:270mm; background:#fff; color:#111; direction:rtl; font-family:${settings.fontFamily},Arial,"Noto Naskh Arabic",Tahoma,sans-serif; font-size:${settings.fontSizePt}pt; line-height:${settings.lineHeight}; border:1.1pt solid #111; padding:4mm; }
        .exam-sovereign { text-align:center; font-weight:800; margin-bottom:2.5mm; line-height:1.45; }
        .exam-header-grid { width:100%; border-collapse:collapse; table-layout:fixed; margin-bottom:${settings.sectionSpacingMm}mm; }
        .exam-header-grid td,.exam-header-grid th { border:${tableBorder}; padding:2mm 2.2mm; vertical-align:middle; }
        .exam-header-main { text-align:right; font-weight:600; font-size:${settings.fontSizePt}pt; line-height:1.55; }
        .exam-header-title { text-align:center; font-weight:800; font-size:${settings.fontSizePt + 1}pt; line-height:1.5; }
        .exam-header-label { font-weight:700; background:#f0f0f0; }
        .exam-paper-title { border:${tableBorder}; padding:2.5mm; text-align:center; font-weight:800; font-size:${settings.fontSizePt + 3}pt; margin-bottom:${settings.sectionSpacingMm}mm; }
        .exam-student-row { display:flex; gap:4mm; align-items:center; border:${tableBorder}; padding:2mm 2.5mm; margin-bottom:${settings.sectionSpacingMm}mm; flex-wrap:wrap; }
        .exam-fill { display:inline-block; min-width:35mm; border-bottom:.35pt dotted #111; height:1.15em; vertical-align:bottom; }
        .exam-general-instructions { border-right:1.4mm solid #333; background:#f4f4f4; padding:2mm 3mm; margin-bottom:${settings.sectionSpacingMm}mm; break-inside:avoid; }
        .exam-source-note { border:0.4pt solid #777; padding:1.5mm 2.5mm; margin-bottom:${settings.sectionSpacingMm}mm; font-size:${Math.max(8, settings.fontSizePt - 2)}pt; break-inside:avoid; }
        .exam-part { margin-top:${settings.sectionSpacingMm}mm; }
        .exam-part-heading { border-block:${tableBorder}; background:#ededed; padding:1.8mm 2.5mm; font-weight:800; font-size:${settings.fontSizePt + 1}pt; margin:0 0 3mm; break-after:avoid; page-break-after:avoid; }
        .exam-subject-heading { text-align:center; font-weight:800; margin:2mm 0; }
        .exam-question { margin:0 0 4mm; break-inside:${settings.keepQuestionsTogether ? "avoid" : "auto"}; page-break-inside:${settings.keepQuestionsTogether ? "avoid" : "auto"}; }
        .exam-question-integration { padding-top:1mm; }
        .exam-question-head { display:flex; justify-content:space-between; align-items:baseline; padding:0 0 1mm; break-after:avoid; font-weight:800; }
        .exam-question-points { white-space:nowrap; font-weight:800; }
        .exam-question-body { padding:0 0 1mm; }
        .exam-context { margin:0 0 2mm; }
        .exam-document { border:0.45pt solid #777; padding:2mm 2.5mm; margin:1.8mm 0; background:#fafafa; break-inside:avoid; page-break-inside:avoid; }
        .exam-origin { color:#444; font-size:${Math.max(8, settings.fontSizePt - 2)}pt; }
        .exam-question-text { margin:1.5mm 0; font-weight:600; }
        .exam-instruction { margin:2mm 0; font-weight:700; }
        .exam-options { display:grid; grid-template-columns:1fr 1fr; gap:1.8mm 8mm; list-style:none; padding:0; margin:2mm 0; }
        .exam-option-letter { display:inline-flex; border:0.4pt solid #333; width:5mm; height:5mm; align-items:center; justify-content:center; margin-left:2mm; }
        .exam-match-table { width:100%; border-collapse:collapse; margin:2mm 0; }
        .exam-match-table th,.exam-match-table td { border:${tableBorder}; padding:1.6mm; }
        .exam-match-table th { background:#eee; }
        .exam-ordering-list > div { padding:1.4mm 0; }
        .exam-ordering-list span { display:inline-block; min-width:24mm; border-bottom:.35pt dotted #111; }
        .exam-answer-lines { margin-top:2mm; }
        .exam-answer-line { height:7mm; border-bottom:.35pt dotted #666; break-inside:avoid; page-break-inside:avoid; }
        .exam-total { display:flex; justify-content:center; gap:4mm; align-items:center; margin-top:4mm; border:1.2pt solid #111; padding:2mm; font-weight:800; break-inside:avoid; }
        .exam-paper-footer { display:flex; justify-content:space-between; gap:2mm; align-items:center; margin-top:5mm; border:0.6pt solid #111; padding:1.4mm 2mm; font-size:${Math.max(8, settings.fontSizePt - 2)}pt; break-inside:avoid; }
        .exam-answer-key { break-before:page; page-break-before:always; }
        .exam-answer-key h2 { font-size:${settings.fontSizePt + 2}pt; border-bottom:1pt solid #111; padding-bottom:2mm; }
        .exam-key-item { margin:2.5mm 0; break-inside:avoid; }
        @media screen { .exam-paper { max-width:194mm; margin:0 auto; padding:8mm; border:1px solid #ddd; box-shadow:0 4px 20px #0001; background-image:repeating-linear-gradient(to bottom, transparent 0, transparent calc(${screenPageHeight} - .5mm), #b8b8b8 calc(${screenPageHeight} - .5mm), #b8b8b8 ${screenPageHeight}); } }
        @media print { .exam-paper { max-width:none; min-height:0; margin:0; padding:0; border:0; box-shadow:none; background-image:none; } .no-print { display:none !important; } }
      `}</style>
      {showControls ? <div className="no-print" style={{ marginBottom: "4mm", color: "#555", fontSize: "9pt" }}>معاينة A4 — تغييراتك تظهر هنا، والنسخة نفسها تُستخدم في صفحة الطباعة.</div> : null}
      <main className="exam-paper">
        <div className="exam-sovereign">
          <div>الجمهورية الجزائرية الديمقراطية الشعبية</div>
          <div>وزارة التربية الوطنية</div>
        </div>
        <table className="exam-header-grid">
          <tbody>
            <tr>
              <td className="exam-header-main" style={{ width: "34%" }}>
                {settings.showDirectorate ? <div>{field(directorate, "مديرية التربية لولاية: ............")}</div> : null}
                {settings.showInstitution ? <div>متوسطة: {field(school)}</div> : null}
                <div>السنة الدراسية: {field(settings.examDate)}</div>
              </td>
              <td className="exam-header-title" style={{ width: "32%" }}>{title}</td>
              <td className="exam-header-main" style={{ width: "34%" }}>
                <div>المستوى الدراسي: {field(level)}</div>
                <div>المادة: {field(subject)}</div>
                <div>المدة: {content.durationMin ?? content.examMeta?.durationMin ?? content.blueprint?.durationMin} دقيقة</div>
                <div>المعامل: {/مدني/.test(subject) ? "1" : "........"}</div>
              </td>
            </tr>
          </tbody>
        </table>
        {settings.showStudentFields ? (
          <div className="exam-student-row">
            <b>اللقب والاسم:</b><span className="exam-fill" />
            <b>القسم:</b>{settings.className ? <span>{settings.className}</span> : <span className="exam-fill" style={{ minWidth: "18mm" }} />}
          </div>
        ) : null}
        {content.instructions?.trim() ? <div className="exam-general-instructions"><b>تعليمات عامة: </b>{content.instructions}</div> : null}
        {groups.map((group, gi) => {
          const partLabel = group.part === 1 ? "الجزء الأول: الوضعيات البسيطة" : "الجزء الثاني: الوضعية الإدماجية";
          const subjectLabel = /تاريخ|جغراف/.test(group.subject) ? ` — ${group.subject}` : "";
          const firstGroupOfPart = groups.findIndex((g) => g.part === group.part) === gi;
          return (
            <section className="exam-part" key={`${group.subject}-${group.part}-${gi}`}>
              {firstGroupOfPart || group.subject ? (
                <h2 className="exam-part-heading">{partLabel}{subjectLabel} — {group.points} ن</h2>
              ) : null}
              {group.questions.map(({ q, index, number }) => <QuestionBody key={q.id || index} q={q} number={number} />)}
            </section>
          );
        })}
        <div className="exam-total"><span>العلامة الكلية</span><span>/ {content.totalPoints}</span></div>
        <div className="exam-paper-footer">
          <span>انتهى — {settings.footerText.trim() || "بالتوفيق"}</span>
          <span>الصفحة</span>
          <span>العلامة: / {content.totalPoints}</span>
        </div>
        {includeAnswerKey ? <AnswerKey content={content} /> : null}
      </main>
    </div>
  );
}
