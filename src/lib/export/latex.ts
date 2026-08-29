import type { LessonPlanContent } from "@/schemas/lesson";
import type { ActiveCardContent } from "@/schemas/active-learning";
import type { ActivitiesContent } from "@/schemas/activities";
import type { AssessmentContent } from "@/schemas/assessment";
import type { RubricContent } from "@/schemas/rubric";
import { bloomLevelLabels } from "@/schemas/common";
import { activityTypeLabels } from "@/schemas/activities";
import { questionTypeLabels } from "@/schemas/assessment";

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
\\usepackage{polyglossia}
\\setmainlanguage{arabic}
\\setotherlanguage{english}
\\setmainfont{Amiri}
\\newfontfamily\\arabicfont{Amiri}
\\usepackage{booktabs,longtable,array,xcolor,colortbl}
\\usepackage{fancyhdr}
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
 * الاختبار / التقويم (مع السندات)
 * ============================================================ */

export function assessmentToTex(assessment: AssessmentContent): string {
  const docBox = (doc: string) =>
    `\\noindent\\fcolorbox{brand}{brandlight}{\\parbox{0.96\\linewidth}{\\small\\textbf{السند / الوثيقة:}\\par\\vspace{2pt}${par(doc)}}}\\vspace{4pt}`;

  const questions = assessment.questions.map((q, i) => {
    const parts = [
      `\\noindent{\\textbf{السؤال ${i + 1}:} \\textcolor{inkgray}{\\small(${questionTypeLabels[q.type]} — ${q.points} ن)}}\\vspace{2pt}`,
      q.document ? docBox(q.document) : "",
      par(q.text),
      q.type === "mcq" && q.options.length
        ? itemize(q.options.map((o, j) => `${["أ", "ب", "ج", "د", "هـ"][j] ?? j + 1}) ${o.text}`))
        : "",
      q.type === "matching" && q.pairs.length
          ? `\\begin{longtable}{p{0.42\\linewidth}p{0.42\\linewidth}}\n${q.pairs
              .map((p) => `${esc(p.left)} & ${esc(p.right)} \\\\`)
              .join("\n")}\\end{longtable}`
          : "",
      q.type === "ordering" && q.orderItems.length
        ? `العناصر: ${esc(q.orderItems.join(" / "))}`
        : "",
      "",
    ];
    return parts.filter(Boolean).join("\n");
  });

  const hasKey = assessment.questions.some((q) => q.answer);

  const body = [
    officialHeader({
      main: assessment.title || "اختبار",
      sub: `المدة: ${assessment.durationMin} دقيقة — مجموع النقاط: ${assessment.totalPoints}`,
    }),
    assessment.instructions
      ? `\\noindent\\fcolorbox{inkgray}{brandlight}{\\parbox{0.96\\linewidth}{${par(assessment.instructions)}}}\\vspace{6pt}`
      : "",
    ...questions,
    ...(hasKey
      ? [
          "\\newpage",
          "\\sectiontitle{مفتاح التصحيح — لا يُوزَّع مع الورقة}",
          ...assessment.questions.map(
            (q, i) => `\\noindent{\\textbf{${i + 1}.}} ${par(q.answer || "—")}\\vspace{4pt}`,
          ),
        ]
      : []),
    "\\docfooter",
  ]
    .filter(Boolean)
    .join("\n");

  return `${PREAMBLE}\n${body}\n${FOOTER}`;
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
