/**
 * النموذج المعتمد لورقة التقويم التحصيلي (A4):
 * ترويسة صفين، العنوان «التقويم التحصيلي … في مادة: …»، شارة المادة،
 * وضعيات مسطّرة، تذييل ثلاثي — وفق ورقة ميدانية 4م تاريخ/جغرافيا.
 */
import type * as React from "react";
import { assessmentKindLabels, type AssessmentContent, type AssessmentPaperSettings, type Question } from "@/schemas/assessment";
import { resolvePaperTitle, INTEGRATION_RUBRIC, answersOnSameSheet, answerLineCount, needsWritingLines } from "@/data/assessment-rules";

export interface ExamPaperTeacher {
  wilaya?: string;
  school?: string;
}

const ORDINAL = ["", "الأولى", "الثانية", "الثالثة", "الرابعة", "الخامسة", "السادسة", "السابعة", "الثامنة"];

function situationLabel(number: number, integration: boolean) {
  if (integration) return "الوضعية الإدماجية";
  return `الوضعية ${ORDINAL[number] || number}`;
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

function field(text: string, blank = "............") {
  return text.trim() ? text : blank;
}

function durationPhrase(minutes?: number, subject?: string) {
  if (/مدني/.test(subject ?? "")) return "ساعة";
  if (minutes && minutes <= 60) return "ساعة";
  if (minutes && minutes >= 90) return "ساعة ونصف";
  return minutes ? `${minutes} دقيقة` : "ساعة ونصف";
}

function U({ children }: { children: React.ReactNode }) {
  return <u className="exam-u">{children}</u>;
}

function isStimulusTable(q: Question) {
  return /علق|إليك جدول|يمثل|مبيان|وثيقة المرفق/.test(`${q.text ?? ""} ${q.instruction ?? ""} ${q.document ?? ""}`);
}

/**
 * أسطر الكتابة على ورقة الأسئلة — للسنوات الأولى والثانية فقط (tgm158).
 * `answerLines` كان يُسقط في هذا المسار كليًا، فيراه الأستاذ في المحرّر
 * ولا يراه على الورقة. هنا يُطبع فعلًا، وبعدد الأسطر نفسه الذي يطبعه DOCX.
 */
function WritingLines({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <div className="exam-writing-lines" aria-label="أسطر الإجابة">
      {Array.from({ length: count }).map((_, i) => <div className="exam-writing-line" key={i} />)}
    </div>
  );
}

function QuestionBody({ q, number, includeAnswerKey, writeOnSheet }: { q: Question; number: number; includeAnswerKey: boolean; writeOnSheet: boolean }) {
  const isIntegration = q.type === "integration";
  const heading = situationLabel(number, isIntegration);
  return (
    <article className="exam-question" style={q.pageBreakBefore ? { breakBefore: "page", pageBreakBefore: "always" } : undefined}>
      <p className="exam-q-line">
        <U><b>{heading}:</b></U>
        {" "}
        {!isIntegration && q.text ? <span>{q.text} </span> : null}
        <b>{q.points}ن</b>
      </p>
      <div className="exam-question-body">
        {isIntegration && q.text ? <p className="exam-question-text">{q.text}</p> : null}
        {q.context ? (
          <p className="exam-context"><U><b>السياق:</b></U> {q.context}</p>
        ) : null}
        {q.document?.trim() ? (
          <p className="exam-document"><U><b>السند:</b></U> {q.document}</p>
        ) : null}
        {(q.sources ?? []).map((source, i) => (
          <p className="exam-document" key={`${source.label}-${i}`}>
            <U><b>{source.label || `السند ${i + 1}`}:</b></U> {source.text}
            {source.origin ? <span className="exam-origin"> ({source.origin})</span> : null}
          </p>
        ))}
        {q.instruction ? (
          <p className="exam-instruction"><U><b>التعليمة:</b></U> {q.instruction}</p>
        ) : isIntegration && !q.instruction && q.text ? null : null}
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
                <tr key={i}>{q.answerTable!.headers.map((_, j) => {
                  const cell = row[j]?.trim() ?? "";
                  const show = includeAnswerKey || isStimulusTable(q) || j === 0;
                  return <td key={j}>{show && cell ? cell : "........................"}</td>;
                })}</tr>
              ))}
            </tbody>
          </table>
        ) : null}
        {writeOnSheet && !includeAnswerKey && needsWritingLines(q) ? (
          <WritingLines count={answerLineCount(q)} />
        ) : null}
      </div>
    </article>
  );
}

function splitPoints(total: number, n: number): number[] {
  const base = Math.floor((total / n) * 2) / 2;
  const parts = Array.from({ length: n }, () => base);
  let rest = Math.round((total - base * n) * 2) / 2;
  let i = 0;
  while (rest > 0 && i < n) {
    parts[i] = (parts[i] ?? 0) + 0.5;
    rest -= 0.5;
    i++;
  }
  return parts;
}

function AnswerKey({ content }: { content: AssessmentContent }) {
  return (
    <section className="exam-answer-key">
      <h2>مفتاح التصحيح — للأستاذ فقط (لا يُوزَّع على التلاميذ)</h2>
      <p className="exam-key-note">عناصر الإجابة النموذجية وشبكة الإدماج الأربع وفق دليل بناء الاختبارات 2018.</p>
      {content.questions.map((q, i) => {
        const integration = q.type === "integration";
        const rubricPts = integration ? splitPoints(Number(q.points) || 0, INTEGRATION_RUBRIC.length) : [];
        return (
          <article className="exam-key-item" key={q.id || i}>
            <p className="exam-key-head">
              <b>{q.subject ? `${q.subject} — ` : ""}الوضعية {q.part === 2 ? "الإدماجية" : i + 1}</b>
              <span>{q.points}ن</span>
            </p>
            <p><b>عناصر الإجابة: </b>{q.answer || "غير متوفر في المرجع — يحرّرها الأستاذ."}</p>
            {integration ? (
              <table className="exam-key-rubric">
                <thead>
                  <tr>
                    <th>المعيار</th>
                    <th>المؤشرات</th>
                    <th>النقطة</th>
                  </tr>
                </thead>
                <tbody>
                  {INTEGRATION_RUBRIC.map((row, ri) => (
                    <tr key={row.name}>
                      <td>{row.name}</td>
                      <td>{row.indicators}</td>
                      <td>{rubricPts[ri] ?? ""}ن</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : null}
          </article>
        );
      })}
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
  const meta = (content as AssessmentContent & { examMeta?: { level?: string; subject?: string; unit?: string; sequence?: string; title?: string; semester?: number; semesterNumber?: number } }).examMeta;
  const level = settings.level || meta?.level || "";
  const subject = settings.subject || meta?.subject || "";
  const school = settings.institution || teacher?.school || "";
  const directorate = settings.directorate || (teacher?.wilaya ? `مديرية التربية لولاية ${teacher.wilaya}` : "");
  /* العنوان: المحفوظ الرسمي أولًا. `meta.sequence` اسم الوضعية — لا يُشتق منه عنوان
     الورقة (كان يُنتج «التقويم التحصيلي ........» في ورقة 2026-11-25). */
  const baseTitle = resolvePaperTitle({
    officialTitle: settings.examTitle || content.title || meta?.title,
    contentTitle: assessmentKindLabels[content.kind],
    sequence: meta?.sequence,
    unit: meta?.unit,
    subject,
    semesterNumber: meta?.semesterNumber ?? meta?.semester,
    kind: content.kind === "exam" ? "semester" : undefined,
  });
  /* وسم النسخة (أ/ب): الترويسة تُعاد صياغتها من المقطع فتسقط اللاحقة،
     فتُضاف صراحةً حتى لا يختلط تلميذ النسخة ب بتلميذ النسخة أ. */
  const variantMark = (content as unknown as { meta_info?: { variant?: string } }).meta_info?.variant;
  const title = variantMark ? `${baseTitle} — نسخة ${variantMark}` : baseTitle;
  /* السنوات الأولى والثانية: التلميذ يجيب على نفس الورقة، فلا تُطبع
     أسطر الكتابة في نسخة الأستاذ (المفتاح) حتى لا تختلط بالإجابة النموذجية. */
  const writeOnSheet = answersOnSameSheet(level);
  const groups = questionGroups(content.questions);
  const tableBorder = `${settings.tableBorderPt}pt solid #111`;
  const duration = durationPhrase(content.durationMin ?? content.examMeta?.durationMin ?? content.blueprint?.durationMin, subject);
  const subjectTotals = new Map<string, number>();
  for (const g of groups) {
    subjectTotals.set(g.subject, (subjectTotals.get(g.subject) ?? 0) + g.points);
  }

  return (
    <div className="exam-paper-frame" dir="rtl">
      <style>{`
        @page { size: A4 portrait; margin: ${settings.marginsMm}mm; }
        .exam-paper-frame { color:#111; font-family:${settings.fontFamily}, "Traditional Arabic", "Amiri", Arial, Tahoma, sans-serif; }
        .exam-a4 { box-sizing:border-box; background:#fff; }
        .exam-paper { box-sizing:border-box; width:100%; max-width:100%; background:#fff; color:#111; direction:rtl; font-size:${settings.fontSizePt}pt; line-height:${settings.lineHeight}; border:0.8pt solid #111; display:flex; flex-direction:column; overflow:visible; }
        .exam-header-grid { width:100%; max-width:100%; border-collapse:collapse; table-layout:fixed; }
        .exam-header-grid td { border:${tableBorder}; padding:0.55mm 1.2mm; vertical-align:middle; font-weight:600; font-size:${Math.max(8.5, settings.fontSizePt - 2.5)}pt; line-height:1.18; overflow-wrap:anywhere; word-break:break-word; }
        .exam-header-side { text-align:right; width:28%; }
        .exam-header-title { text-align:center; font-weight:700; width:44%; }
        .exam-header-meta { text-align:left; width:28%; }
        .exam-student-row { display:flex; gap:3mm; align-items:center; border-bottom:${tableBorder}; padding:1mm 2mm; flex-wrap:wrap; font-size:${Math.max(9, settings.fontSizePt - 2)}pt; }
        .exam-fill { display:inline-block; min-width:35mm; border-bottom:.35pt dotted #111; height:1.15em; }
        .exam-body { padding:3mm 4mm 2mm; flex:1; }
        .exam-subject-banner { display:inline-block; background:#d0d0d0; font-weight:800; padding:1.2mm 4mm; margin:0 0 3mm; }
        .exam-part-line { font-weight:800; margin:2.5mm 0 3mm; }
        .exam-u { text-underline-offset: 2px; }
        .exam-question { margin:0 0 3.5mm; break-inside:${settings.keepQuestionsTogether ? "avoid" : "auto"}; }
        .exam-q-line { margin:0 0 1.5mm; }
        .exam-question-body { padding:0 1mm 0 0; }
        .exam-context, .exam-document, .exam-instruction, .exam-question-text { margin:1.6mm 0; text-align:justify; }
        .exam-origin { font-size:${Math.max(8, settings.fontSizePt - 2)}pt; }
        .exam-options { display:grid; grid-template-columns:1fr 1fr; gap:1.8mm 8mm; list-style:none; padding:0; margin:2mm 0; }
        .exam-option-letter { display:inline-flex; border:0.4pt solid #333; width:5mm; height:5mm; align-items:center; justify-content:center; margin-left:2mm; }
        .exam-match-table { width:100%; max-width:100%; border-collapse:collapse; margin:2mm 0 3mm; table-layout:fixed; break-inside:avoid; page-break-inside:avoid; }
        .exam-geo-start { break-before:page; page-break-before:always; }
        .exam-match-table th,.exam-match-table td { border:${tableBorder}; padding:1.4mm; text-align:center; overflow-wrap:anywhere; }
        .exam-ordering-list > div { padding:1.4mm 0; }
        .exam-writing-lines { margin:1.5mm 0 3mm; break-inside:avoid; page-break-inside:avoid; }
        .exam-writing-line { border-bottom:0.35pt dotted #666; height:${(settings.fontSizePt * settings.lineHeight * 0.55).toFixed(1)}mm; }
        .exam-paper-footer { width:100%; max-width:100%; border-collapse:collapse; margin-top:auto; table-layout:fixed; }
        .exam-paper-footer td { border:${tableBorder}; padding:0.55mm 1.2mm; text-align:center; font-size:${Math.max(8, settings.fontSizePt - 3)}pt; font-weight:600; width:33.33%; overflow-wrap:anywhere; }
        .exam-answer-key { break-before:page; padding:4mm; }
        .exam-answer-key h2 { font-size:${settings.fontSizePt + 2}pt; border-bottom:1pt solid #111; padding-bottom:2mm; }
        .exam-key-note { font-size:${Math.max(8, settings.fontSizePt - 2)}pt; margin:0 0 3mm; }
        .exam-key-item { margin:3mm 0 5mm; break-inside:avoid; }
        .exam-key-head { display:flex; justify-content:space-between; font-weight:800; margin:0 0 1.5mm; }
        .exam-key-rubric { width:100%; border-collapse:collapse; margin-top:2mm; font-size:${Math.max(8, settings.fontSizePt - 2)}pt; }
        .exam-key-rubric th,.exam-key-rubric td { border:${tableBorder}; padding:1.4mm; text-align:right; }
        @media screen {
          .exam-a4 {
            width: 210mm;
            min-height: 297mm;
            margin: 0 auto;
            padding: ${settings.marginsMm}mm;
            box-shadow: 0 4px 18px #0002;
          }
          .exam-paper { min-height: calc(297mm - ${2 * settings.marginsMm}mm); }
        }
        @media print {
          .exam-a4 { width: auto; min-height: 0; margin: 0; padding: 0; box-shadow: none; }
          .exam-paper { display:block; overflow:visible; width: 100%; max-width: 100%; min-height: 0; margin: 0; box-shadow: none; }
          .no-print { display: none !important; }
        }
      `}</style>
      {showControls ? <div className="no-print" style={{ marginBottom: "4mm", color: "#555", fontSize: "9pt" }}>معاينة A4 — نفس ترويسة الورقة الرسمية (مديرية / عنوان / مدة).</div> : null}
      <div className="exam-a4">
      <main className="exam-paper">
        <table className="exam-header-grid">
          <tbody>
            <tr>
              <td className="exam-header-side">{settings.showDirectorate ? field(directorate, "مديرية التربية لولاية ............") : "\u00a0"}</td>
              <td className="exam-header-title">{settings.showInstitution ? <>متوسطة: {field(school)}</> : "\u00a0"}</td>
              <td className="exam-header-meta">المستوى: {field(level)}</td>
            </tr>
            <tr>
              <td className="exam-header-side">{field(settings.examDate, "..../../....")}</td>
              <td className="exam-header-title">{title}</td>
              <td className="exam-header-meta">المدة: {duration}</td>
            </tr>
          </tbody>
        </table>
        {settings.showStudentFields ? (
          <div className="exam-student-row">
            <b>اللقب والاسم:</b><span className="exam-fill" />
            <b>القسم:</b>{settings.className ? <span>{settings.className}</span> : <span className="exam-fill" style={{ minWidth: "18mm" }} />}
          </div>
        ) : null}
        <div className="exam-body">
          {content.instructions?.trim() ? <p style={{ marginBottom: "3mm" }}>{content.instructions}</p> : null}
          {groups.map((group, gi) => {
            const prev = groups[gi - 1];
            const newSubject = Boolean(group.subject) && group.subject !== prev?.subject;
            const newPart = !prev || prev.part !== group.part || newSubject;
            const subjectPts = subjectTotals.get(group.subject) ?? group.points;
            const pageBreak = newSubject && gi > 0;
            return (
              <section
                className={`exam-part${pageBreak ? " exam-geo-start" : ""}`}
                key={`${group.subject}-${group.part}-${gi}`}
                style={pageBreak ? { breakBefore: "page", pageBreakBefore: "always" } : undefined}
              >
                {newSubject && group.subject ? (
                  <div><span className="exam-subject-banner">مادة {group.subject}: {String(subjectPts).padStart(2, "0")}ن</span></div>
                ) : null}
                {newPart ? (
                  <p className="exam-part-line">
                    <U>{group.part === 1 ? "الجزء الأول" : "الجزء الثاني"}: {group.points}ن</U>
                  </p>
                ) : null}
                {group.questions.map(({ q, index, number }) => <QuestionBody key={q.id || index} q={q} number={number} includeAnswerKey={includeAnswerKey} writeOnSheet={writeOnSheet} />)}
              </section>
            );
          })}
        </div>
        <table className="exam-paper-footer">
          <tbody>
            <tr>
              <td>{settings.footerText.trim() || "بالتوفيق والنجاح"}</td>
              <td>الصفحة</td>
              <td>اقلب الصفحة</td>
            </tr>
          </tbody>
        </table>
        {includeAnswerKey ? <AnswerKey content={content} /> : null}
      </main>
      </div>
    </div>
  );
}
