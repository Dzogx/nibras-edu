import type { LessonPlanContent } from "@/schemas/lesson";
import type { ActiveCardContent } from "@/schemas/active-learning";
import type { ActivitiesContent } from "@/schemas/activities";
import type { AssessmentContent } from "@/schemas/assessment";
import type { RubricContent } from "@/schemas/rubric";
import { bloomLevelLabels } from "@/schemas/common";
import { activityTypeLabels } from "@/schemas/activities";
import { assessmentPaperSettingsSchema } from "@/schemas/assessment";
import { officialExamDisplayTitle, INTEGRATION_RUBRIC } from "@/data/assessment-rules";
/* W2: إفصاح الورقة التجريبية داخل ملف LaTeX نفسه مشتق من المحتوى المخزّن */
import { hasDemoGenerationMark, DEMO_PAPER_NOTICE } from "@/lib/document-lifecycle";

/* ============================================================
 * تصدير LaTeX (XeLaTeX + polyglossia + خط أميري)
 * الوثيقة جاهزة للتجميع محليًا أو مجانًا على overleaf.com
 * ============================================================ */

/** تهريب محارف LaTeX الخاصة */
function esc(text: string): string {
  return text
    .replace(/\\/g, "\\textbackslash{}")
    .replace(/([&%$#_{}])/g, "\\$1")
    .replace(/~/g, "\\textasciitilde{}")
    .replace(/\^/g, "\\textasciicircum{}")
    .replace(/\r\n/g, "\n");
}

/** فقرات: سطر فارغ = فقرة جديدة */
function par(text: string): string {
  return esc(text)
    .split(/\n{2,}/)
    .map((p) => p.replace(/\n/g, " "))
    .join("\n\n");
}

/** قائمة نقطية */
function itemize(items: string[]): string {
  if (items.length === 0) return "";
  return `\\begin{itemize}\n${items.map((i) => `  \\item ${par(i)}`).join("\n")}\n\\end{itemize}`;
}

const PREAMBLE = `\\documentclass[12pt,a4paper]{article}
\\usepackage[margin=1.4cm,bottom=2.4cm]{geometry}
\\usepackage{booktabs,longtable,array,xcolor,colortbl}
\\usepackage{fancyhdr}
\\usepackage{polyglossia}

\\setmainlanguage{arabic}

\\setotherlanguage{english}

\\setmainfont{Amiri}

\\newfontfamily\\arabicfont{Amiri}

\\definecolor{brand}{HTML}{0D9488}
\\definecolor{brandlight}{HTML}{F0FDFA}
\\definecolor{inkgray}{HTML}{6B7280}
\\pagestyle{fancy}
\\fancyhf{}
\\renewcommand{\\headrulewidth}{0.4pt}
\\renewcommand{\\footrulewidth}{0.2pt}
\\fancyfoot[C]{\\small\\textcolor{inkgray}{أُنشئ بواسطة منصة نبراس التعليمية — Nibras Edu}}
\\fancyfoot[L]{\\small\\textcolor{inkgray}{\\thepage}}
\\setlength{\\parindent}{0pt}
\\setlength{\\parskip}{4pt}
\\renewcommand{\\arraystretch}{1.5}
\\newcommand{\\sectiontitle}[1]{%
  \\vspace{6pt}\\noindent{\\color{brand}\\rule{\\linewidth}{1.2pt}}\\newline
  \\noindent{\\large\\textbf{#1}}\\vspace{2pt}\\newline
  \\noindent{\\color{brand}\\rule{\\linewidth}{0.3pt}}\\vspace{4pt}
}
\\newcommand{\\docfooter}{\\vspace{12pt}\\noindent{\\color{brand}\\rule{\\linewidth}{0.6pt}}\\newline
\\centerline{\\small\\textcolor{inkgray}{أُنشئ بواسطة منصة نبراس التعليمية (Nibras Edu)}}}

\\begin{document}`;

const FOOTER = "\\end{document}";

/** ترويسة رسمية جزائرية */
function officialHeader(lines: { main: string; sub?: string }): string {
  return `\\begin{center}
{\\normalsize الجمهورية الجزائرية الديمقراطية الشعبية}\\\\[2pt]
{\\normalsize وزارة التربية الوطنية}
\\end{center}
\\vspace{-4pt}
\\begin{center}
{\\Large\\textbf{${esc(lines.main)}}}\\\\[3pt]
${lines.sub ? `{\\small\\textcolor{inkgray}{${esc(lines.sub)}}}` : ""}
\\end{center}
\\vspace{-2pt}
\\noindent{\\color{brand}\\rule{\\linewidth}{1.2pt}}
\\vspace{6pt}`;
}

/* ============================================================
 * مذكرة الدرس
 * ============================================================ */

export function lessonPlanToTex(plan: LessonPlanContent): string {
  const m = plan.meta;
  const infoRows: [string, string][] = [
    ["المستوى", m.level],
    ["المادة", m.subject],
    ["الوحدة / المقطع", m.unit || "—"],
    ["المجال", m.domain || "—"],
    ["العنوان", m.title],
    ["المدة", `${m.durationMin} دقيقة`],
    ["عدد المتعلمين", String(m.learnerCount ?? "—")],
    ["الكفاءة المستهدفة", plan.competency.target || "—"],
  ];

  const objectives = [
    ...plan.objectives.cognitive.map((o) => `معرفي (${bloomLevelLabels[o.bloom]}): ${o.text}`),
    ...plan.objectives.skill.map((o) => `مهاري (${bloomLevelLabels[o.bloom]}): ${o.text}`),
    ...plan.objectives.affective.map((o) => `وجداني (${bloomLevelLabels[o.bloom]}): ${o.text}`),
  ];

  const body = [
    officialHeader({ main: `مذكرة درس: ${m.title}`, sub: `${m.cycle} — ${m.country}` }),

    "\\sectiontitle{المعلومات العامة}",
    `\\begin{longtable}{p{0.28\\linewidth}p{0.68\\linewidth}}`,
    ...infoRows.map(
      ([k, v]) => `{\\textbf{${esc(k)}}} & ${par(v)} \\\\ \\addlinespace[2pt]`,
    ),
    "\\end{longtable}",

    "\\sectiontitle{الأهداف التعليمية}",
    itemize(objectives),

    plan.competency.components.length
      ? `\\sectiontitle{مركبات الكفاءة}\n${itemize(plan.competency.components)}`
      : "",
    plan.prerequisites.length
      ? `\\sectiontitle{المكتسبات القبلية}\n${itemize(plan.prerequisites)}`
      : "",
    plan.materials.length
      ? `\\sectiontitle{الوسائل التعليمية}\n${itemize(plan.materials)}`
      : "",
    plan.teachingMethods.length
      ? `\\sectiontitle{طرائق التدريس}\n${itemize(plan.teachingMethods)}`
      : "",

    plan.strategyProfile && plan.strategyProfile.name
      ? `\\sectiontitle{استراتيجية التعلم النشط: ${esc(plan.strategyProfile.name)}}\n${
          plan.strategyProfile.rationale ? `${par(plan.strategyProfile.rationale)}\n` : ""
        }${
          plan.strategyProfile.grouping
            ? `{\\small\\textbf{التنظيم الصفي:} ${esc(plan.strategyProfile.grouping)}}\\par\\vspace{4pt}\n`
            : ""
        }${
          plan.strategyProfile.teacherRole.length
            ? `{\\textbf{دور الأستاذ:}}\n${itemize(plan.strategyProfile.teacherRole)}\n`
            : ""
        }${
          plan.strategyProfile.learnerRole.length
            ? `{\\textbf{دور المتعلم:}}\n${itemize(plan.strategyProfile.learnerRole)}\n`
            : ""
        }${
          plan.strategyProfile.implementationSteps.length
            ? `{\\textbf{خطوات التنفيذ:}}\n${itemize(
                plan.strategyProfile.implementationSteps.map(
                  (s) => `${esc(s.title)}${s.description ? ` — ${esc(s.description)}` : ""}`,
                ),
              )}\n`
            : ""
        }${
          plan.strategyProfile.techniques.length
            ? `{\\small\\textbf{تقنيات مرافقة:} ${esc(plan.strategyProfile.techniques.join("، "))}}\n`
            : ""
        }`
      : "",

    "\\sectiontitle{سير الحصة}",
    ...plan.phases.flatMap((phase) => [
      `\\vspace{4pt}\\noindent{\\color{brandlight}\\rule[-4pt]{\\linewidth}{22pt}}\\hspace{-\\linewidth}{\\textbf{${esc(phase.title)} — ${phase.durationMin} دقيقة}}\\vspace{6pt}`,
      `\\begin{longtable}{p{0.2\\linewidth}p{0.76\\linewidth}}`,
      `{\\textbf{دور الأستاذ}} & ${par(phase.teacherRole || "—")} \\\\`,
      `{\\textbf{دور المتعلم}} & ${par(phase.learnerRole || "—")} \\\\`,
      `{\\textbf{النشاط}} & ${par(phase.activity || "—")} \\\\`,
      `{\\textbf{الوسائل}} & ${esc(phase.tools.join("، ") || "—")} \\\\`,
      `{\\textbf{التقويم}} & ${par(phase.assessment || "—")} \\\\`,
      "\\end{longtable}",
    ]),

    plan.assessment ? `\\sectiontitle{خطة التقويم}\n${par(plan.assessment)}` : "",

    plan.keyTerms.length
      ? `\\sectiontitle{الكلمات والمفاهيم الأساسية}\n\\begin{longtable}{p{0.3\\linewidth}p{0.66\\linewidth}}\n${plan.keyTerms
          .map((t) => `{\\textbf{${esc(t.term)}}} & ${par(t.definition)} \\\\`)
          .join("\n")}\\end{longtable}`
      : "",

    plan.summary ? `\\sectiontitle{ملخص الدرس}\n${par(plan.summary)}` : "",

    "\\docfooter",
  ]
    .filter(Boolean)
    .join("\n");

  return `${PREAMBLE}\n${body}\n${FOOTER}`;
}


/* ============================================================
 * الرئة الرسمية للاختبارات — منقولة من قالب Nibras_dz
 * (ترويسة إدارية، خانات التلميذ، أجزاء بالشارات، تذييل رسمي)
 * ============================================================ */

const OFFICIAL_PREAMBLE = `\\documentclass[12pt,a4paper]{article}
\\usepackage[a4paper,margin=1.28cm,headheight=14pt]{geometry}
\\usepackage{fontspec}
\\usepackage{xcolor}
\\usepackage{array,longtable,booktabs,enumitem,fancyhdr,lastpage,colortbl}
\\usepackage{bidi}
\\usepackage{polyglossia}

\\setmainlanguage{arabic}

\\setotherlanguage{english}

\\definecolor{NibrasInk}{HTML}{000000}
\\definecolor{NibrasLight}{HTML}{F1F1F1}
\\definecolor{NibrasAccent}{HTML}{6C6C6C}
\\definecolor{NibrasLine}{HTML}{8A8A8A}
\\definecolor{brand}{HTML}{1E3A5F}
\\definecolor{brandlight}{HTML}{F5F0E6}
\\definecolor{inkgray}{HTML}{57534E}
\\newfontfamily\\arabicfont[Script=Arabic,Scale=1.04]{Amiri}
\\newfontfamily\\englishfont{Latin Modern Roman}
\\setlength{\\parindent}{0pt}
\\setlength{\\parskip}{0.32em}
\\renewcommand{\\arraystretch}{1.26}
\\arrayrulecolor{NibrasInk}
\\newcommand{\\AssessmentTitle}[1]{\\begin{center}\\vspace{-0.10em}{\\Large\\bfseries\\underline{#1}}\\end{center}}
\\newcommand{\\OfficialHeader}[5]{\\begin{center}\\renewcommand{\\arraystretch}{1.42}\\begin{tabular}{|>{\\centering\\arraybackslash}p{0.30\\linewidth}|>{\\centering\\arraybackslash}p{0.34\\linewidth}|>{\\centering\\arraybackslash}p{0.26\\linewidth}|}\\hline\\small\\textbf{مديرية التربية لولاية:} & \\small\\textbf{المؤسسة: #1} & \\small\\textbf{المستوى: #2} \\\\\\ \\hline\\small\\textbf{التاريخ: #3} & \\small\\textbf{#4} & \\small\\textbf{المدة: #5} \\\\\\ \\hline\\end{tabular}\\end{center}}
\\newcommand{\\StudentField}[1]{\\scriptsize\\textbf{#1}\\par\\vspace{0.45em}\\rule{0.90\\linewidth}{0.45pt}}
\\newcommand{\\StudentInfoBlock}{\\begin{center}\\renewcommand{\\arraystretch}{1.55}\\begin{tabular}{|>{\\centering\\arraybackslash}p{0.48\\linewidth}|>{\\centering\\arraybackslash}p{0.20\\linewidth}|>{\\centering\\arraybackslash}p{0.20\\linewidth}|}\\hline\\StudentField{اللقب والاسم} & \\StudentField{القسم} & \\StudentField{العلامة} \\\\\\ \\hline\\end{tabular}\\end{center}}
\\newcommand{\\InstructionPanel}[1]{\\vspace{0.10em}\\noindent\\hrule height 0.45pt\\vspace{0.18em}{\\small\\textbf{تعليمات:} #1}\\vspace{0.18em}\\noindent\\hrule height 0.45pt\\vspace{0.18em}}
\\newcommand{\\PointBadge}[1]{\\hfill\\textbf{\\underline{#1}}\\par\\vspace{-0.10em}}
\\newcommand{\\FormalPartHeading}[2]{\\vspace{0.46em}\\noindent\\colorbox{NibrasLight}{\\parbox{0.975\\linewidth}{\\vspace{0.18em}\\hspace{0.45em}\\textbf{#1}\\hfill\\colorbox{NibrasAccent}{\\textcolor{white}{\\small\\bfseries #2}}\\hspace{0.45em}\\vspace{0.18em}}}\\par\\vspace{0.12em}}
\\newcommand{\\QuestionItem}[2]{\\vspace{0.16em}\\noindent\\textbf{#1.}\\hspace{0.35em}#2\\par}
\\newcommand{\\AnswerLines}{\\vspace{0.08em}\\noindent\\textcolor{NibrasLine}{\\rule{0.98\\linewidth}{0.36pt}}\\par\\vspace{0.28em}\\noindent\\textcolor{NibrasLine}{\\rule{0.98\\linewidth}{0.36pt}}\\par\\vspace{0.16em}}
\\newcommand{\\AnswerLinesBig}{\\vspace{0.08em}\\noindent\\textcolor{NibrasLine}{\\rule{0.98\\linewidth}{0.36pt}}\\par\\vspace{0.34em}\\noindent\\textcolor{NibrasLine}{\\rule{0.98\\linewidth}{0.36pt}}\\par\\vspace{0.34em}\\noindent\\textcolor{NibrasLine}{\\rule{0.98\\linewidth}{0.36pt}}\\par\\vspace{0.34em}\\noindent\\textcolor{NibrasLine}{\\rule{0.98\\linewidth}{0.36pt}}\\par\\vspace{0.34em}\\noindent\\textcolor{NibrasLine}{\\rule{0.98\\linewidth}{0.36pt}}\\par\\vspace{0.16em}}
\\newcommand{\\AssessmentFooter}[1]{\\vfill\\begin{center}\\renewcommand{\\arraystretch}{1.20}\\begin{tabular}{|>{\\centering\\arraybackslash}p{0.31\\linewidth}|>{\\centering\\arraybackslash}p{0.26\\linewidth}|>{\\centering\\arraybackslash}p{0.33\\linewidth}|}\\hline\\small\\textbf{بالتوفيق والنجاح} & \\small\\textbf{صفحة \\thepage\\ من \\pageref{LastPage}} & \\small\\textbf{علامة التقويم: #1} \\\\\\ \\hline\\end{tabular}\\end{center}}
\\pagestyle{fancy}
\\fancyhf{}
\\renewcommand{\\headrulewidth}{0pt}
\\renewcommand{\\footrulewidth}{0pt}
\\begin{document}`;

/* ============================================================
 * الاختبار / التقويم (مع السندات)
 * ============================================================ */

/**
 * وثيقة اختبار رسمية موحّدة (منقولة من قالب Nibras_dz):
 * ترويسة إدارية، خانات التلميذ، أجزاء بالشارات، أسطر إجابة، تذييل رسمي.
 * التاريخ والجغرافيا في ورقة واحدة (الاختبار المشترك).
 */
export function assessmentToTex(assessment: AssessmentContent, meta?: {
  level?: string;
  subject?: string;
  school?: string;
  date?: string;
  includeAnswerKey?: boolean;
}): string {
  const settings = assessmentPaperSettingsSchema.parse(assessment.paperSettings ?? {});
  const examMeta = (assessment as AssessmentContent & { examMeta?: { level?: string; subject?: string } }).examMeta;
  const level = settings.level || meta?.level || examMeta?.level || "";
  const subjectLabel = settings.subject || meta?.subject || examMeta?.subject || "";
  const school = settings.institution || meta?.school || "................................";
  const directorate = settings.directorate || "مديرية التربية لولاية ................................";
  const date = settings.examDate || meta?.date || "..../..../........";
  const title = officialExamDisplayTitle(
    subjectLabel,
    settings.examTitle || assessment.title,
    settings.examTitle || assessment.title || "التقويم التحصيلي",
  );
  const includeAnswerKey = Boolean(meta?.includeAnswerKey);
  const isCombined = assessment.questions.some((q) => q.subject === "الجغرافيا") && assessment.questions.some((q) => q.subject === "التاريخ");

  const bySubjectPart = (subject: string, part: number) =>
    assessment.questions.filter((q) => (q.subject ?? (isCombined ? subjectLabel : "")) === subject && (q.part ?? 1) === part);
  const groupQuestions = () => {
    if (!isCombined) {
      const p1 = assessment.questions.filter((q) => (q.part ?? 1) === 1);
      const p2 = assessment.questions.filter((q) => (q.part ?? 1) === 2);
      return [
        { title: "الجزء الأول: وضعيات بسيطة", questions: p1 },
        { title: "الجزء الثاني: الوضعية الإدماجية", questions: p2 },
      ].filter((g) => g.questions.length > 0);
    }
    const h1 = bySubjectPart("التاريخ", 1);
    const h2 = bySubjectPart("التاريخ", 2);
    const g1 = bySubjectPart("الجغرافيا", 1);
    const g2 = bySubjectPart("الجغرافيا", 2);
    return [
      { title: `الجزء الأول: التاريخ (${(h1.length + h2.length) > 0 ? (h1.reduce((a, q) => a + q.points, 0) + h2.reduce((a, q) => a + q.points, 0)) : assessment.totalPoints} ن)`, questions: [...h1, ...h2] },
      { title: `الجزء الثاني: الجغرافيا (${g1.reduce((a, q) => a + q.points, 0) + g2.reduce((a, q) => a + q.points, 0)} ن)`, questions: [...g1, ...g2] },
    ].filter((g) => g.questions.length > 0);
  };

  const renderQuestion = (q: AssessmentContent["questions"][number], n: number): string => {
    const parts: string[] = [];
    parts.push(`\\QuestionItem{${n}}{\\textbf{الوضعية ${n}} \\PointBadge{${q.points} ن}}`);
    if (q.context) parts.push(`\\noindent\\textbf{السياق:} ${par(q.context)}\\par`);
    if (q.document) {
      parts.push(
        `\\vspace{2pt}\\noindent\\fcolorbox{NibrasInk}{NibrasLight}{\\parbox{0.96\\linewidth}{\\small\\textbf{السند:} ${par(q.document)}}}\\vspace{3pt}`,
      );
    }
    for (const src of q.sources ?? []) {
      const origin = src.origin ? ` {\\small(${esc(src.origin)})}` : "";
      parts.push(
        `\\vspace{2pt}\\noindent\\fcolorbox{NibrasInk}{white}{\\parbox{0.96\\linewidth}{\\small\\textbf{${esc(src.label || "السند")}:} ${par(src.text)}${origin}}}\\vspace{3pt}`,
      );
    }
    if (q.text) parts.push(`\\noindent ${par(q.text)}\\par`);
    if (q.instruction) parts.push(`\\noindent\\textbf{التعليمة:} ${par(q.instruction)}\\par`);
    if (q.type === "mcq" && q.options.length) {
      parts.push(itemize(q.options.map((o, j) => `${["أ", "ب", "ج", "د", "هـ"][j] ?? j + 1}) ${esc(o.text)}`)));
    }
    if (q.type === "matching" && q.pairs.length) {
      const right = q.pairs.map((pair) => pair.right).reverse();
      parts.push(
        `\\begin{longtable}{|p{0.46\\linewidth}|p{0.46\\linewidth}|}\\hline\n\\textbf{العناصر} & \\textbf{الاختيارات} \\\\\\\\ \\hline\n${q.pairs.map((pair, j) => `${j + 1}. ${esc(pair.left)} .... & ${["أ", "ب", "ج", "د", "هـ"][j] ?? j + 1}. ${esc(right[j] ?? "")} \\\\\\\\`).join("\n")}\\hline\\end{longtable}`,
      );
    }
    if (q.type === "ordering" && q.orderItems.length) {
      parts.push(`\\noindent\\small رتّب: ${esc(q.orderItems.join(" / "))}`);
    }
    if (q.answerTable?.headers.length) {
      const cols = q.answerTable.headers.map(() => "p{0.22\\linewidth}").join("|");
      const header = q.answerTable.headers.map((h) => `\\textbf{${esc(h)}}`).join(" & ");
      const rows = q.answerTable.rows.map((row) => q.answerTable!.headers.map((_, j) => esc(row[j]?.trim() || "........................")).join(" & ") + " \\\\\\\\");
      parts.push(`\\begin{longtable}{|${cols}|}\\hline\n${header} \\\\\\\\ \\hline\n${rows.join("\n")}\\hline\\end{longtable}`);
    }
    if (q.type === "integration") parts.push("\\AnswerLinesBig");
    else if (q.type !== "mcq" && q.type !== "matching" && q.type !== "ordering" && !q.answerTable) parts.push("\\AnswerLines");
    return parts.filter(Boolean).join("\n");
  };

  const groups = groupQuestions();
  let counter = 0;
  const bodyParts: string[] = [];
  for (const g of groups) {
    const pts = g.questions.reduce((a, q) => a + q.points, 0);
    bodyParts.push(`\\FormalPartHeading{${esc(g.title)}}{${pts} ن}`);
    for (const q of g.questions) {
      counter += 1;
      bodyParts.push(renderQuestion(q, counter));
    }
  }

  // مفتاح التصحيح في صفحة مستقلة
  const answerKey = includeAnswerKey
    ? [
        "\\newpage",
        "\\section*{مفتاح التصحيح — للأستاذ فقط}",
        "\\noindent\\textit{نموذج الإجابة وسلم التنقيط وفق دليل 2018. لا يُوزَّع على التلاميذ.}\\par",
        ...assessment.questions.map((q, i) => {
          const lines = [`\\noindent\\textbf{${i + 1}. (${q.points}ن)} ${esc(q.answer ?? "—")}\\par`];
          if (q.type === "integration") {
            const cell = INTEGRATION_RUBRIC.map((r) => `${esc(r.name)} — ${esc(r.indicators)}`).join("؛ ");
            lines.push(`\\noindent\\small ${cell}\\par\\vspace{4pt}`);
          }
          return lines.join("\n");
        }),
      ].join("\n")
    : "";

  const approval = (assessment as { approval?: { status?: string; approvedAt?: string } }).approval;
  const approvalStamp = approval
    ? approval.status === "approved"
      ? `\\vspace{2pt}\\begin{center}\\fbox{\\parbox{0.5\\linewidth}{\\centering \\textbf{\\color[HTML]{047857}{✓ معتمد تربويًا}} \\\\ \\small بتوقيع الأستاذ${approval.approvedAt ? ` — ${new Date(approval.approvedAt).toLocaleDateString("ar-DZ")}` : ""}}}\\end{center}}`
      : `\\vspace{2pt}\\begin{center}\\fbox{\\parbox{0.6\\linewidth}{\\centering \\textbf{\\color[HTML]{B45309}{⚠ مسودة — بانتظار مراجعة الأستاذ}} \\\\ \\small لا تُوزَّع قبل الاعتماد}}\\end{center}`
    : "";

  const body = [
    `\\begin{center}{\\normalsize الجمهورية الجزائرية الديمقراطية الشعبية}\\\\{\\normalsize وزارة التربية الوطنية}\\end{center}`,
    `\\OfficialHeader{${esc(school)}}{${esc(level)}}{${esc(date)}}{${esc(title)}}{${assessment.durationMin} دقيقة}`,
    `\\noindent{\\small ${esc(directorate)}}\\par`,
    `\\AssessmentTitle{${esc(title)}}`,
    hasDemoGenerationMark(assessment)
      ? `\\begin{center}\\fbox{\\parbox{0.88\\linewidth}{\\centering \\textbf{${esc(DEMO_PAPER_NOTICE)}}}}\\end{center}`
      : "",
    "\\StudentInfoBlock",
    `\\InstructionPanel{${esc(assessment.instructions || "اقرأ التعليمات جيدًا، ونظّم إجابتك، واستعمل المصطلحات المناسبة.")}}`,
    ...bodyParts,
    answerKey,
    `\\AssessmentFooter{${assessment.totalPoints} نقطة}`,
    approvalStamp,
  ].filter(Boolean).join("\n");

  return `${OFFICIAL_PREAMBLE}\n${body}\n${FOOTER}`;
}

/* ============================================================
 * بطاقة التعلم النشط
 * ============================================================ */

export function activeCardToTex(card: ActiveCardContent): string {
  const rows: [string, string][] = [
    ["الاستراتيجية", card.strategy],
    ["الهدف", card.objective || "—"],
    ["الزمن", `${card.durationMin} دقيقة`],
    ["عدد المتعلمين", String(card.learnerCount)],
    ["التجميع", card.grouping || "—"],
    ["الأدوات", card.tools.join("، ") || "—"],
  ];
  const stepsTable =
    card.steps.length > 0
      ? `\\begin{longtable}{p{0.05\\linewidth}p{0.25\\linewidth}p{0.5\\linewidth}p{0.1\\linewidth}}\n\\textbf{\\#} & \\textbf{الخطوة} & \\textbf{الوصف} & \\textbf{الزمن} \\\\ \\toprule\n${card.steps
          .map((s, i) => `${i + 1} & ${esc(s.title)} & ${par(s.description)} & ${s.durationMin} د \\\\`)
          .join("\n")}\\end{longtable}`
      : "";

  const body = [
    officialHeader({ main: "بطاقة تعلّم نشط", sub: card.strategy }),
    `\\begin{longtable}{p{0.28\\linewidth}p{0.68\\linewidth}}\n${rows
      .map(([k, v]) => `{\\textbf{${esc(k)}}} & ${par(v)} \\\\ \\addlinespace[2pt]`)
      .join("\n")}\\end{longtable}`,
    card.teacherInstructions.length
      ? `\\sectiontitle{تعليمات الأستاذ}\n${itemize(card.teacherInstructions)}`
      : "",
    card.learnerInstructions.length
      ? `\\sectiontitle{تعليمات المتعلمين}\n${itemize(card.learnerInstructions)}`
      : "",
    stepsTable ? `\\sectiontitle{خطوات النشاط}\n${stepsTable}` : "",
    card.promptingQuestions.length
      ? `\\sectiontitle{أسئلة محفزة}\n${itemize(card.promptingQuestions)}`
      : "",
    card.outcomes.length ? `\\sectiontitle{نواتج التعلم}\n${itemize(card.outcomes)}` : "",
    card.assessment ? `\\sectiontitle{طريقة التقويم}\n${par(card.assessment)}` : "",
    "\\docfooter",
  ]
    .filter(Boolean)
    .join("\n");

  return `${PREAMBLE}\n${body}\n${FOOTER}`;
}

/* ============================================================
 * الأنشطة
 * ============================================================ */

export function activitiesToTex(content: ActivitiesContent): string {
  const body = [
    officialHeader({ main: "ورقة الأنشطة الصفية" }),
    ...content.items.flatMap((a, i) => [
      `\\vspace{6pt}\\noindent{\\color{brandlight}\\rule[-4pt]{\\linewidth}{22pt}}\\hspace{-\\linewidth}{\\textbf{النشاط ${i + 1}: ${esc(a.title)}}}\\vspace{4pt}`,
      `\\textcolor{inkgray}{\\small ${activityTypeLabels[a.type]} — ${a.durationMin} دقيقة — ${a.grouping || ""}}\\vspace{3pt}`,
      a.objective ? `{\\small\\textbf{الهدف:} ${par(a.objective)}}\\vspace{3pt}` : "",
      par(a.instructions || ""),
      a.answerKey ? `\\textcolor{inkgray}{\\small\\textbf{عناصر الإجابة:} ${par(a.answerKey)}}` : "",
    ]),
    "\\docfooter",
  ]
    .filter(Boolean)
    .join("\n");

  return `${PREAMBLE}\n${body}\n${FOOTER}`;
}

/* ============================================================
 * شبكة التقييم
 * ============================================================ */

export function rubricToTex(content: RubricContent): string {
  const rows = content.criteria.map(
    (c) =>
      `{\\textbf{${esc(c.name)}}} & ${par(c.levels.excellent || "—")} & ${par(c.levels.very_good || "—")} & ${par(c.levels.good || "—")} & ${par(c.levels.needs_improvement || "—")} \\\\`,
  );
  const body = [
    officialHeader({ main: "شبكة التقييم", sub: content.task || "" }),
    `\\begin{longtable}{p{0.16\\linewidth}p{0.2\\linewidth}p{0.2\\linewidth}p{0.2\\linewidth}p{0.16\\linewidth}}`,
    "\\rowcolor{brandlight}",
    "\\textbf{المعيار} & \\textbf{ممتاز} & \\textbf{جيد جدًا} & \\textbf{جيد} & \\textbf{يحتاج تحسينًا} \\\\ \\toprule",
    ...rows,
    "\\end{longtable}",
    content.competency ? `\\sectiontitle{الكفاءة}\n${par(content.competency)}` : "",
    "\\docfooter",
  ]
    .filter(Boolean)
    .join("\n");

  return `${PREAMBLE}\n${body}\n${FOOTER}`;
}
