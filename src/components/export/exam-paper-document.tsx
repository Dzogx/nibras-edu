/**
 * النموذج المعتمد لورقة التقويم التحصيلي (A4):
 * ترويسة صفين، العنوان «التقويم التحصيلي … في مادة: …»، شارة المادة،
 * وضعيات مسطّرة، تذييل ثلاثي — وفق ورقة ميدانية 4م تاريخ/جغرافيا.
 */
import type * as React from "react";
import { assessmentKindLabels, type AssessmentContent, type AssessmentPaperSettings, type Question } from "@/schemas/assessment";
import { resolvePaperTitle, INTEGRATION_RUBRIC } from "@/data/assessment-rules";
import { buildMatchingDisplay, matchingSeed } from "@/lib/export/matching-display";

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

function QuestionBody({ q, number, includeAnswerKey }: { q: Question; number: number; includeAnswerKey: boolean }) {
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
        {/* ═══ لا تكرار للسياق ═══
            `text` يحمل «السياق: …» و`context` يحمل النص نفسه، وكان الاثنان
            يُطبعان فتُقرأ كلمة «السياق:» مرتين في كل وضعية إدماج (قِيس: 60/60).
            الآن: `text` يُطبع فقط إن كان نصًّا آخر غير السياق (سؤال مستقل)،
            وإلا فالسياق يُطبع مرة واحدة من `context`. */}
        {isIntegration && q.text && q.text.trim() !== (q.context ?? "").trim() && q.text !== `السياق: ${q.context ?? ""}` ? (
          <p className="exam-question-text">{q.text}</p>
        ) : null}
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
            {/* EXECUTION 06.3: كل سند يُنسب إلى مصدره صراحةً (مقطع/مذكرة) */}
            {source.provenance ? <span className="exam-origin"> [{source.provenance}]</span> : null}
            {/* ★ EXECUTION 06: علاقة السند بالمهمة تُصرَّح للتلميذ — كان السند
                يُعرض بلا بيان ما يُنتظر منه */}
            {source.relevance ? (
              <span className="exam-source-relevance">
                {" "}— {source.role === "problem" ? "وظيفته: سند المشكلة — " : source.role === "resource" ? "وظيفته: معطى للحلّ — " : ""}
                {source.relevance}
              </span>
            ) : null}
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
        {q.type === "matching" && q.pairs.length > 0 ? (() => {
          /* العمودان مستقلّان: الأيسر بترتيب `pairs`، والأيمن بخلط حتمي
             لا يكشف الحل. الحروف تُسند إلى الترتيب المعروض لا إلى البيانات. */
          const display = buildMatchingDisplay(q.pairs, matchingSeed(q));
          return (
            <table className="exam-match-table">
              <thead><tr><th>العناصر (اكتب الحرف المناسب أمام كل عنصر)</th><th>الاختيارات</th></tr></thead>
              <tbody>
                <tr>
                  <td>{display.left.map((row, i) => {
                    /* خانة إجابة صريحة لكل عنصر: التلميذ يكتب الحرف هنا */
                    const answer = display.right[i]?.mark ?? "";
                    return (
                      <div key={i} className="exam-match-row">
                        <span className="exam-match-mark">{row.mark}.</span>{" "}
                        <span className="exam-match-text">{row.text}</span>{" "}
                        <span className="exam-match-slot" aria-label="خانة الإجابة">[{answer === "" ? "…" : "  "}]</span>
                      </div>
                    );
                  })}</td>
                  <td>{display.right.map((row, i) => (
                    <div key={i} className="exam-match-row">
                      <span className="exam-match-mark">{row.mark}.</span>{" "}
                      <span className="exam-match-text">{row.text}</span>
                    </div>
                  ))}</td>
                </tr>
              </tbody>
            </table>
          );
        })() : null}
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
                  /* 06.2: الجواب في `answerTable` يُعرض في المفتاح فقط حين
                     يُعلن `studentVisibleCols`، وإلا تُطبع خانات المعطى وحدها
                     مثل جدول المعطيات الحالي. */
                  const visibleCols = q.answerTable?.studentVisibleCols;
                  const show =
                    includeAnswerKey ||
                    (visibleCols ? visibleCols.includes(j) : isStimulusTable(q) || j === 0);
                  return <td key={j}>{show && cell ? cell : "........................"}</td>;
                })}</tr>
              ))}
            </tbody>
          </table>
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

/** كتلة السلم المذيَّلة في نصّ المفتاح («السلم:» وما بعدها) تُطبع في جدول،
 *  فتُنزع من النصّ حتى لا يقرأها الأستاذ مرتين */
function stripRubricLines(answer: string | undefined): string {
  const lines = (answer ?? "").split("\n");
  const at = lines.findIndex((l) => l.trim() === "السلم:");
  const body = at >= 0 ? lines.slice(0, at) : lines;
  return body
    .filter((line) => !/^\s*•\s.*:\s*\d+(?:[.,]\d+)?\s*ن\s*$/.test(line))
    .join("\n")
    .trim();
}

function AnswerKey({ content }: { content: AssessmentContent }) {
  return (
    <section className="exam-answer-key">
      <h2>مفتاح التصحيح — للأستاذ فقط (لا يُوزَّع على التلاميذ)</h2>
      <p className="exam-key-note">عناصر الإجابة النموذجية وشبكة الإدماج الأربع وفق دليل بناء الاختبارات 2018.</p>
      {content.questions.map((q, i) => {
        const integration = q.type === "integration";
        const rubricPts = integration ? splitPoints(Number(q.points) || 0, INTEGRATION_RUBRIC.length) : [];
        /* ★ خانات السلم قد تحمل مستويات أداء (06)، وقد تأتي من السلم العام
           بلا مستويات — النوع موحّد هنا لتفادي خلط الشكلين في العرض */
        const rubricRows = (
          q.answerRubric?.length
            ? q.answerRubric
            : INTEGRATION_RUBRIC.map((row, ri) => ({
                rubric: row.name,
                indicator: row.indicators,
                points: rubricPts[ri] ?? 0,
              }))
        ) as {
          rubric: string;
          indicator: string;
          points: number;
          levels?: { label: string; criterion: string; points: number }[];
        }[];
        return (
          <article className="exam-key-item" key={q.id || i}>
            <p className="exam-key-head">
              <b>{q.subject ? `${q.subject} — ` : ""}الوضعية {q.part === 2 ? "الإدماجية" : i + 1}</b>
              <span>{q.points}ن</span>
            </p>
            <p style={{ whiteSpace: "pre-line" }}>
              <b>{q.answerRubric?.length ? "الحلّ النموذجي: " : "عناصر الإجابة: "}</b>
              {/* السلم المفصّل يُطبع في جدول أدناه ⇒ تُنزع سطوره من نصّ
                  الإجابة حتى لا يُقرأ مرتين */}
              {stripRubricLines(q.answer) || "غير متوفر في المرجع — يحرّرها الأستاذ."}
            </p>
            {q.type === "matching" && q.pairs.length ? (() => {
              /* مفتاح صريح بالحروف **وفق الترتيب المعروض في الورقة**، لا وفق
                 ترتيب البيانات: يُشتقّ من نفس دالة العرض، فلا يختلفان أبدًا. */
              const display = buildMatchingDisplay(q.pairs, matchingSeed(q));
              return (
                <table className="exam-key-rubric exam-match-key">
                  <thead>
                    <tr><th>العنصر في الورقة</th><th>الحرف الصحيح</th><th>نصّ الاختيار</th></tr>
                  </thead>
                  <tbody>
                    {display.key.map((row, ri) => (
                      <tr key={ri}>
                        <td>{display.left[ri]?.mark}. {row.left}</td>
                        <td><b>{row.letter}</b></td>
                        <td>{row.right}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              );
            })() : null}
            {integration ? (
              <table className="exam-key-rubric">
                <thead>
                  <tr>
                    <th>المعيار</th>
                    <th>المؤشر القابل للتصحيح</th>
                    <th>النقطة</th>
                  </tr>
                </thead>
                <tbody>
                  {(rubricRows as {
                    rubric: string;
                    indicator: string;
                    points: number;
                    levels?: { label: string; criterion: string; points: number }[];
                  }[]).map((row, ri) => (
                    <tr key={`${row.rubric}-${ri}`}>
                      <td>{row.rubric}</td>
                      <td>
                        {row.indicator}
                        {row.levels?.length ? (
                          <div className="exam-key-levels">
                            {row.levels.map((lv, li) => (
                              <div key={li}>
                                {lv.label}: {lv.criterion} — <b>{lv.points}ن</b>
                              </div>
                            ))}
                          </div>
                        ) : null}
                      </td>
                      <td>{row.points}ن</td>
                    </tr>
                  ))}
                  {q.answerRubric?.length ? (
                    <tr>
                      <td><b>المجموع</b></td>
                      <td>—</td>
                      <td><b>{q.answerRubric.reduce((a, r) => a + r.points, 0)}ن</b></td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            ) : null}
            {q.altAnswers?.length ? (
              <div className="exam-key-alt">
                <p><b>إجابات بديلة مقبولة:</b></p>
                <ul>
                  {q.altAnswers.map((alt, ai) => (
                    <li key={ai}>{alt}</li>
                  ))}
                </ul>
              </div>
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
  /* ملاحظات المولّد الحتمي: تُحفظ في content.notes ولا تُطبع في الورقة الرسمية.
     كانت تُحفظ ولا تُعرض، فيطبع الأستاذ ورقة يظنّها مكتملة وهي تحمل نقصًا معلَنًا. */
  const paperNotes: string[] = Array.isArray((content as { notes?: unknown }).notes)
    ? ((content as { notes?: unknown }).notes as unknown[])
        .filter((n): n is string => typeof n === "string" && n.trim().length > 0)
    : [];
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
        /* EXECUTION 06: بيان علاقة السند بالمهمة + البدائل المقبولة */
        .exam-source-relevance { display:block; font-size:${Math.max(8, settings.fontSizePt - 2)}pt; color:#444; font-style:italic; }
        .exam-key-levels { margin-top:3px; font-size:${Math.max(8, settings.fontSizePt - 2)}pt; color:#333; }
        .exam-key-levels > div { border-top:.3pt dotted #bbb; padding-top:1px; }
        .exam-key-alt { margin-top:6px; font-size:${Math.max(9, settings.fontSizePt - 1)}pt; }
        .exam-key-alt p { margin:0 0 2px; }
        .exam-key-alt ul { margin:0; padding-inline-start:18px; }
        .exam-options { display:grid; grid-template-columns:1fr 1fr; gap:1.8mm 8mm; list-style:none; padding:0; margin:2mm 0; }
        .exam-option-letter { display:inline-flex; border:0.4pt solid #333; width:5mm; height:5mm; align-items:center; justify-content:center; margin-left:2mm; }
        .exam-match-table { width:100%; max-width:100%; border-collapse:collapse; margin:2mm 0 3mm; table-layout:fixed; break-inside:avoid; page-break-inside:avoid; }
        .exam-geo-start { break-before:page; page-break-before:always; }
        .exam-match-table th,.exam-match-table td { border:${tableBorder}; padding:1.4mm; text-align:center; overflow-wrap:anywhere; }
        .exam-ordering-list > div { padding:1.4mm 0; }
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
      {showControls && paperNotes.length ? (
        <details className="no-print" style={{ marginBottom: "4mm", border: "1px solid #d9c89a", background: "#fdf9ef", borderRadius: "3px", padding: "2mm 3mm", fontSize: "9.5pt", color: "#4a3b1a" }}>
          <summary style={{ cursor: "pointer", fontWeight: 700 }}>
            ملاحظات المولّد — {paperNotes.length} {paperNotes.length === 1 ? "ملاحظة" : "ملاحظات"} تُراجَع قبل الاعتماد (لا تُطبع)
          </summary>
          <ul style={{ margin: "2mm 0 0", paddingInlineStart: "5mm", lineHeight: 1.7 }}>
            {paperNotes.map((n, i) => <li key={i}>{n}</li>)}
          </ul>
        </details>
      ) : null}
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
                {group.questions.map(({ q, index, number }) => <QuestionBody key={q.id || index} q={q} number={number} includeAnswerKey={includeAnswerKey} />)}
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
