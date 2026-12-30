import { knowledgeToPlainText } from "@/lib/knowledge-format";
import {
  AlignmentType,
  BorderStyle,
  PageBorderDisplay,
  PageBorderOffsetFrom,
  PageBorderZOrder,
  Document,
  Footer,
  PageNumber,
  HeadingLevel,
  Packer,
  PageOrientation,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import type { LessonPlanContent } from "@/schemas/lesson";
import type { ActiveCardContent } from "@/schemas/active-learning";
import type { MindMapContent } from "@/schemas/mind-map";
import type { ActivitiesContent } from "@/schemas/activities";
import type { AssessmentContent } from "@/schemas/assessment";
import type { RubricContent } from "@/schemas/rubric";
import { bloomLevelLabels, difficultyLabels } from "@/schemas/common";
import { activityTypeLabels } from "@/schemas/activities";
import { assessmentKindLabels, assessmentPaperSettingsSchema, questionTypeLabels } from "@/schemas/assessment";
import { officialExamDisplayTitle, INTEGRATION_RUBRIC } from "@/data/assessment-rules";
/* W2: إفصاح الورقة التجريبية داخل ملف Word نفسه مشتق من المحتوى المخزّن */
import { hasDemoGenerationMark, DEMO_PAPER_NOTICE } from "@/lib/document-lifecycle";

/* ============================================================
 * تصدير DOCX — عربي RTL بالكامل، جاهز للطباعة A4
 * ============================================================ */

const BRAND = "0a5c3f"
const AMBER = "B45309";

function rtlText(text: string, opts: { bold?: boolean; size?: number; color?: string; font?: string } = {}) {
  return new TextRun({
    text,
    rightToLeft: true,
    bold: opts.bold,
    size: opts.size ?? 24, // نصف نقطة => 12pt
    color: opts.color,
    font: opts.font ?? "Traditional Arabic",
  });
}

function rtl(text: string, opts: { bold?: boolean; size?: number; color?: string; font?: string; align?: (typeof AlignmentType)[keyof typeof AlignmentType]; spacing?: number; keepNext?: boolean; keepLines?: boolean; pageBreakBefore?: boolean } = {}) {
  return new Paragraph({
    bidirectional: true,
    alignment: opts.align ?? AlignmentType.START,
    spacing: { after: opts.spacing ?? 120 },
    keepNext: opts.keepNext,
    keepLines: opts.keepLines,
    pageBreakBefore: opts.pageBreakBefore,
    children: [rtlText(text, opts)],
  });
}

function heading(text: string) {
  return new Paragraph({
    bidirectional: true,
    alignment: AlignmentType.START,
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 240, after: 120 },
    children: [rtlText(text, { bold: true, size: 30, color: BRAND })],
  });
}

function bullet(text: string) {
  return new Paragraph({
    bidirectional: true,
    alignment: AlignmentType.START,
    bullet: { level: 0 },
    spacing: { after: 60 },
    children: [rtlText(text)],
  });
}

/**
 * عرض المحتوى بالتويب (twips) — A4 (11906) ناقص الهوامش (720×2).
 * نستعمل DXA الثابتة بدل النسب المئوية النصية («15%») لأن قارئات
 * الوورد على الهاتف وWPS تسقطها فتنهار الأعمدة ويتكدس النص.
 */
const CONTENT_WIDTH_DXA = 10466;

function cell(text: string, opts: { bold?: boolean; width?: number; header?: boolean; fontSizePt?: number; fontFamily?: string } = {}) {
  const pct = opts.width ?? 0;
  const dxa = pct > 0 ? Math.round((pct / 100) * CONTENT_WIDTH_DXA) : undefined;
  return new TableCell({
    width: dxa ? { size: dxa, type: WidthType.DXA } : undefined,
    margins: {
      marginUnitType: WidthType.DXA,
      top: 70,
      bottom: 70,
      left: 110,
      right: 110,
    },
    shading: opts.header
      ? { type: ShadingType.CLEAR, fill: "e6f5f3", color: "auto" }
      : undefined,
    children: [
      new Paragraph({
        bidirectional: true,
        alignment: AlignmentType.START,
        spacing: { after: 0 },
        children: [rtlText(text, { bold: opts.bold ?? opts.header, size: (opts.fontSizePt ?? 11) * 2, font: opts.fontFamily })],
      }),
    ],
  });
}

function table(rows: string[][], widths?: number[], fontSizePt = 11, borderSize = 4, fontFamily = "Traditional Arabic") {
  // شبكة أعمدة صريحة بالتويب — احتياط لمن يتجاهل عروض الخلايا
  const columnWidths = widths?.length
    ? widths.map((w) => Math.round((w / 100) * CONTENT_WIDTH_DXA))
    : undefined;
  return new Table({
    visuallyRightToLeft: true,
    width: { size: CONTENT_WIDTH_DXA, type: WidthType.DXA },
    columnWidths,
    borders: (() => {
      const border = { style: BorderStyle.SINGLE, size: borderSize, color: "111111" };
      return { top: border, bottom: border, left: border, right: border, insideHorizontal: border, insideVertical: border };
    })(),
    rows: rows.map(
      (row, i) =>
        new TableRow({
          children: row.map((text, j) =>
            cell(text, { header: i === 0, width: widths?.[j], fontSizePt, fontFamily }),
          ),
        }),
    ),
  });
}

const pageProps = {
  page: {
    margin: { top: 720, bottom: 720, left: 720, right: 720 },
  },
};

function footerNote(): Paragraph {
  return new Paragraph({
    bidirectional: true,
    alignment: AlignmentType.CENTER,
    border: { top: { style: BorderStyle.SINGLE, size: 4, color: BRAND } },
    spacing: { before: 360 },
    children: [
      rtlText("أُنشئ بواسطة منصة نبراس التعليمية (Nibras Edu)", { size: 18, color: "6b7280" }),
    ],
  });
}

/** سطر الحالة التربوية في Word: مسودة تحذيرية أو ختم اعتماد */
function approvalParagraph(content: unknown): Paragraph {
  const approval = (content as { approval?: { status?: string; approvedAt?: string } })?.approval;
  if (!approval) return new Paragraph({ text: "" });
  if (approval.status === "approved") {
    const date = approval.approvedAt
      ? new Date(approval.approvedAt).toLocaleDateString("ar-DZ")
      : "";
    return new Paragraph({
      bidirectional: true,
      alignment: AlignmentType.CENTER,
      spacing: { before: 240 },
      children: [
        rtlText(`✓ معتمد تربويًا — بتوقيع الأستاذ${date ? ` (${date})` : ""}`, {
          bold: true,
          size: 22,
          color: "047857",
        }),
      ],
    });
  }
  return new Paragraph({
    bidirectional: true,
    alignment: AlignmentType.CENTER,
    spacing: { before: 240 },
    children: [
      rtlText("⚠ مسودة — بانتظار مراجعة الأستاذ واعتماده (لا تُوزَّع قبل الاعتماد)", {
        bold: true,
        size: 22,
        color: "B45309",
      }),
    ],
  });
}

/** سطر التوقيع والتأشير — وثيقة إدارية */
function signatureTable(): Table {
  return table(
    [
      ["توقيع الأستاذ(ة)", "تأشير المفتش(ة)"],
      ["\n\n", "\n\n"],
    ],
    [50, 50],
  );
}

/** وسم تصدير المسودة — يتصدر الوثيقة ويختمها (بوابة P2.1-D) */
function draftExportBanner(): Paragraph {
  return new Paragraph({
    bidirectional: true,
    alignment: AlignmentType.CENTER,
    spacing: { after: 240 },
    shading: { type: ShadingType.CLEAR, fill: "FEF3C7" },
    children: [
      rtlText(
        "⚠ تصدير مسودة تحتاج مراجعة — ليست وثيقة نهائية ولا تُعتمد صفيًّا حتى مراجعة الأستاذ",
        { bold: true, size: 26, color: "B45309" },
      ),
    ],
  });
}

export interface DocxExportOptions {
  /** تصدير مسودة (بوابة P2.1): يوسم الوثيقة بلا لبس */
  draftExport?: boolean;
  /** إرفاق مفتاح الإجابة بعد ورقة التلميذ — افتراضيًا لا */
  includeAnswerKey?: boolean;
  /** إعدادات خاصة بورقة الاختبار */
  pageSizeA4?: boolean;
  pageMarginsMm?: number;
  pageNumbers?: boolean;
  /** الوثيقة الرسمية لا تحمل تذييل علامة المنصة */
  includeBrandFooter?: boolean;
}

function document(children: (Paragraph | Table)[], approvalContent?: unknown, opts?: DocxExportOptions) {
  const finalChildren = opts?.draftExport
    ? [draftExportBanner(), ...children, draftExportBanner()]
    : children;
  const margin = opts?.pageMarginsMm ? Math.round(opts.pageMarginsMm * 56.6929) : 720;
  const page = {
    ...(opts?.pageSizeA4 ? { size: { width: 11906, height: 16838 } } : {}),
    margin: { top: margin, bottom: margin, left: margin, right: margin },
  };
  const footer = opts?.pageNumbers
    ? new Footer({
        children: [new Paragraph({
          bidirectional: false,
          alignment: AlignmentType.CENTER,
          children: [new TextRun({ children: [PageNumber.CURRENT] }), new TextRun({ text: " / ", font: "Arial", size: 18 }), new TextRun({ children: [PageNumber.TOTAL_PAGES] })],
        })],
      })
    : undefined;
  return new Document({
    /**
     * الافتراضات العامة RTL — طبقة حماية للقارئات التي تتجاهل <w:bidi/>
     * المباشر على الفقرات (Word الهاتف، WPS، Google Docs): docDefaults
     * في styles.xml يجعل اتجاه الكتابة يمينًا-لليسار حتى لو سقط التنسيق
     * المباشر، فلا تنقلب الأسطر.
     */
    styles: {
      default: {
        document: {
          run: { rightToLeft: true, font: "Arial" },
        },
      },
    },
    sections: [
      {
        properties: { ...pageProps, page },
        footers: footer ? { default: footer } : undefined,
        children: [
          ...finalChildren,
          approvalParagraph(approvalContent),
          ...(opts?.includeBrandFooter === false ? [] : [footerNote()]),
        ],
      },
    ],
  });
}

/* ---------- مذكرة الدرس ---------- */

/** جسم مذكرة الدرس — قابل للتركيب داخل وثائق أكبر (ملف التفتيش) */
export function lessonPlanBody(plan: LessonPlanContent): (Paragraph | Table)[] {
  const m = plan.meta;
  const children: (Paragraph | Table)[] = [
    rtl("الجمهورية الجزائرية — وزارة التربية الوطنية", { align: AlignmentType.CENTER, bold: true, size: 22 }),
    rtl(m.cycle, { align: AlignmentType.CENTER, size: 22 }),
    rtl(m.subject, { align: AlignmentType.CENTER, size: 22 }),
    new Paragraph({
      bidirectional: true,
      alignment: AlignmentType.CENTER,
      spacing: { before: 120, after: 240 },
      children: [rtlText(`مذكرة درس: ${m.title}`, { bold: true, size: 36, color: BRAND })],
    }),
    heading("المعلومات العامة"),
    table(
      [
        ["المستوى", m.level, "الوحدة", m.unit || "—"],
        ["المقطع التعلمي", m.sequence || "—", "المجال", m.domain || "—"],
        ["المدة", `${m.durationMin} دقيقة`, "عدد المتعلمين", String(m.learnerCount ?? "—")],
      ],
      [15, 35, 15, 35],
    ),
    heading("الكفاءة المستهدفة"),
    rtl(plan.competency.target || "—"),
    ...(plan.competency.finals.length > 0
      ? [rtl("الكفاءة الشاملة للمادة:", { bold: true }), ...plan.competency.finals.map(bullet)]
      : []),
    heading("مركبات الكفاءة"),
    ...plan.competency.components.map(bullet),
    heading("الأهداف التعليمية"),
    ...plan.objectives.cognitive.map((o) => bullet(`معرفي (${bloomLevelLabels[o.bloom]}): ${o.text}`)),
    ...plan.objectives.skill.map((o) => bullet(`مهاري (${bloomLevelLabels[o.bloom]}): ${o.text}`)),
    ...plan.objectives.affective.map((o) => bullet(`وجداني (${bloomLevelLabels[o.bloom]}): ${o.text}`)),
    heading("المكتسبات القبلية"),
    ...plan.prerequisites.map(bullet),
    heading("الوسائل التعليمية"),
    ...plan.materials.map(bullet),
    heading("طرائق التدريس"),
    ...plan.teachingMethods.map(bullet),
    ...(plan.strategyProfile && plan.strategyProfile.name
      ? [
          heading(`استراتيجية التعلم النشط: ${plan.strategyProfile.name}`),
          ...(plan.strategyProfile.rationale ? [rtl(plan.strategyProfile.rationale)] : []),
          ...(plan.strategyProfile.grouping
            ? [rtl(`التنظيم الصفي: ${plan.strategyProfile.grouping}`)]
            : []),
          rtl("دور الأستاذ:", { bold: true }),
          ...plan.strategyProfile.teacherRole.map(bullet),
          rtl("دور المتعلم:", { bold: true }),
          ...plan.strategyProfile.learnerRole.map(bullet),
          ...(plan.strategyProfile.implementationSteps.length > 0
            ? [
                rtl("خطوات التنفيذ:", { bold: true }),
                ...plan.strategyProfile.implementationSteps.map((s, i) =>
                  bullet(`${i + 1}. ${s.title}${s.description ? ` — ${s.description}` : ""}`),
                ),
              ]
            : []),
          ...(plan.strategyProfile.techniques.length > 0
            ? [rtl(`تقنيات مرافقة: ${plan.strategyProfile.techniques.join("، ")}`)]
            : []),
        ]
      : []),
    ...(plan.competencyGlobal ? [heading("الكفاءة الشاملة (للمقطع)"), rtl(plan.competencyGlobal)] : []),
    ...(plan.competencyFinal ? [heading("الكفاءة الختامية (للوضعية)"), rtl(plan.competencyFinal)] : []),
    ...(plan.segmentLaunchSituation ? [heading("الوضعية المشكلة الانطلاقية (للمقطع ككل — تُحل تدريجيًا)"), rtl(plan.segmentLaunchSituation)] : []),
    ...(plan.methodologyTable?.steps?.length ? [heading(plan.methodologyTable.title || "الجدول المنهجي المرجعي"), ...plan.methodologyTable.steps.map((st) => bullet(st))] : []),
        ...(plan.dailyMemo && (plan.dailyMemo.entrySituation || plan.dailyMemo.instructions.length > 0)
      ? [
          heading("المذكرة اليومية الرسمية"),
          ...(plan.dailyMemo.competencyComponent
            ? [
                table(
                  [
                    ["مركب الكفاءة", plan.dailyMemo.competencyComponent],
                    ["المنتوج المتوقع", plan.dailyMemo.product || "—"],
                  ],
                  [25, 75],
                ),
              ]
            : []),
          ...(plan.dailyMemo.entrySituation
            ? [
                rtl("الوضعية المشكلة الجزئية (لهذا الدرس):", { bold: true, color: BRAND }),
                rtl(plan.dailyMemo.entrySituation),
              ]
            : []),
          ...(plan.dailyMemo.instructions.length > 0
            ? [
                rtl("مرحلة بناء التعلمات — جدول التعليمات:", { bold: true }),
                table(
                  [
                    [
                      "السندات والتعليمات",
                      "المضامين المعرفية",
                      "المفاهيم الأساسية",
                      "مؤشرات الكفاءة",
                    ],
                    ...plan.dailyMemo.instructions.map((inst) => [
                      `${inst.text || "—"}${inst.sources ? `\n📄 ${inst.sources}` : ""}`,
                      knowledgeToPlainText(inst.knowledge) || "—",
                      (inst.concepts ?? []).join("، ") || "—",
                      inst.indicators || "—",
                    ]),
                  ],
                  [34, 26, 18, 22],
                ),
              ]
            : []),
          ...(plan.dailyMemo.partialSituations?.length
            ? [
                rtl("الوضعيات المشكلة الجزئية:", { bold: true }),
                ...plan.dailyMemo.partialSituations.map((s) => bullet(s)),
              ]
            : []),
          ...(plan.dailyMemo.integrationSituation
            ? [
                rtl("وضعية الإدماج الجزئي:", { bold: true }),
                rtl(plan.dailyMemo.integrationSituation),
              ]
            : []),
        ]
      : []),
    signatureTable(),
    ...(plan.bankResources && plan.bankResources.length > 0
      ? [
          heading("سندات حقيقية مقترحة — بنك الزملاء"),
          ...plan.bankResources.map((r) => bullet(`${r.title} — ${r.description} (${r.url})`)),
        ]
      : []),
    heading("سير الحصة"),
  ];

  for (const phase of plan.phases) {
    children.push(
      rtl(`المرحلة: ${phase.title} — الزمن: ${phase.durationMin} دقيقة`, { bold: true, color: BRAND }),
    );
    children.push(
      table(
        [
          ["دور الأستاذ", phase.teacherRole || "—"],
          ["دور المتعلم", phase.learnerRole || "—"],
          ["النشاط", phase.activity || "—"],
          ["الوسائل", phase.tools.join("، ") || "—"],
          ["التقويم", phase.assessment || "—"],
        ],
        [22, 78],
      ),
    );
  }

  children.push(heading("التقويم"), rtl(plan.assessment || "—"));

  if (plan.keyTerms.length > 0) {
    children.push(heading("الكلمات والمفاهيم الأساسية"));
    children.push(
      table(
        [["المفهوم", "التعريف"], ...plan.keyTerms.map((t) => [t.term, t.definition])],
        [30, 70],
      ),
    );
  }
  if (plan.summary) {
    children.push(heading("ملخص الدرس"), rtl(plan.summary));
  if (plan.writtenProduct?.length) {
    children.push(heading("المنتوج الكتابي — الدرس الكامل للكراس"));
    for (const sec of plan.writtenProduct) {
      children.push(rtl(sec.title, { bold: true }), ...sec.body.split("\n").map((ln) => rtl(ln)));
    }
  }
  }
  /* معيار المفتش 2026-10-04: أقسام المذكرة النموذجية المتكاملة */
  if (plan.summaryDiagram) children.push(heading("خطاطة التركيب"), rtl(plan.summaryDiagram));
  if (plan.evaluation?.formative?.length || plan.evaluation?.summative?.length)
    children.push(
      heading("التقويم: مرحلي وختامي"),
      ...(plan.evaluation?.formative ?? []).map((q) => bullet(`مرحلي: ${q}`)),
      ...(plan.evaluation?.summative ?? []).map((q) => bullet(`ختامي: ${q}`)),
    );
  if (plan.homework) children.push(heading("النشاط المنزلي"), rtl(plan.homework));
  if (plan.transversalCompetency) children.push(heading("الكفاءة العرضية (القيم والمواقف)"), rtl(plan.transversalCompetency));
  if (plan.bemFocus) children.push(heading("تركيز شهادة التعليم المتوسط"), rtl(plan.bemFocus));
  if (false) {
  }
  return children;
}

/* ---------- مذكرة الدرس (وثيقة مستقلة) ---------- */

export function lessonPlanToDocx(plan: LessonPlanContent, opts?: DocxExportOptions): Document {
  return document(lessonPlanBody(plan), plan, opts);
}

/* ---------- بطاقة التعلم النشط ---------- */

export function activeCardToDocx(card: ActiveCardContent, opts?: DocxExportOptions): Document {
  const children: (Paragraph | Table)[] = [
    new Paragraph({
      bidirectional: true,
      alignment: AlignmentType.CENTER,
      spacing: { after: 240 },
      children: [rtlText("بطاقة تعلّم نشط", { bold: true, size: 36, color: BRAND })],
    }),
    table(
      [
        ["الاستراتيجية", card.strategy],
        ["الهدف", card.objective || "—"],
        ["الزمن", `${card.durationMin} دقيقة`],
        ["عدد المتعلمين", String(card.learnerCount)],
        ["تشكيل المجموعات", card.grouping || "—"],
        ["الأدوات", card.tools.join("، ") || "—"],
      ],
      [25, 75],
    ),
    heading("تعليمات الأستاذ"),
    ...card.teacherInstructions.map(bullet),
    heading("تعليمات المتعلمين"),
    ...card.learnerInstructions.map(bullet),
    heading("خطوات النشاط"),
    table(
      [
        ["الخطوة", "الوصف", "الزمن"],
        ...card.steps.map((s) => [s.title, s.description, `${s.durationMin} د`]),
      ],
      [25, 60, 15],
    ),
    heading("أسئلة محفزة"),
    ...card.promptingQuestions.map(bullet),
    heading("نواتج التعلم"),
    ...card.outcomes.map(bullet),
    heading("طريقة التقويم"),
    rtl(card.assessment || "—"),
  ];
  return document(children, card, opts);
}

/* ---------- الخريطة الذهنية (نص هرمي) ---------- */

export function mindMapToDocx(map: MindMapContent, opts?: DocxExportOptions): Document {
  const children: (Paragraph | Table)[] = [
    new Paragraph({
      bidirectional: true,
      alignment: AlignmentType.CENTER,
      spacing: { after: 240 },
      children: [rtlText(map.title || "خريطة ذهنية", { bold: true, size: 36, color: BRAND })],
    }),
    rtl(map.root, { bold: true, size: 30 }),
  ];
  for (const branch of map.branches) {
    children.push(rtl(`◆ ${branch.title}`, { bold: true, color: BRAND, spacing: 80 }));
    for (const child of branch.children) {
      children.push(rtl(`• ${child}`, { spacing: 40 }));
    }
  }
  return document(children, map, opts);
}

/* ---------- الأنشطة ---------- */

export function activitiesToDocx(content: ActivitiesContent, opts?: DocxExportOptions): Document {
  const children: (Paragraph | Table)[] = [
    new Paragraph({
      bidirectional: true,
      alignment: AlignmentType.CENTER,
      spacing: { after: 240 },
      children: [rtlText("ورقة الأنشطة الصفية", { bold: true, size: 36, color: BRAND })],
    }),
  ];
  for (const [i, activity] of content.items.entries()) {
    children.push(
      rtl(`النشاط ${i + 1}: ${activity.title}`, { bold: true, color: BRAND, size: 28 }),
    );
    children.push(
      table(
        [
          ["النوع", activityTypeLabels[activity.type]],
          ["الهدف", activity.objective || "—"],
          ["الصعوبة", difficultyLabels[activity.difficulty]],
          ["الزمن", `${activity.durationMin} دقيقة`],
          ["التجميع", activity.grouping || "—"],
          ["الوسائل", activity.materials.join("، ") || "—"],
        ],
        [25, 75],
      ),
    );
    children.push(rtl("التعليمات:", { bold: true }), rtl(activity.instructions || "—"));
    if (activity.answerKey) {
      children.push(rtl("عناصر الإجابة:", { bold: true }), rtl(activity.answerKey));
    }
  }
  return document(children, opts);
}

/* ---------- التقويم / الاختبار ---------- */

export function assessmentToDocx(content: AssessmentContent, opts?: DocxExportOptions): Document {
  if (content.kind !== "exam") {
    const basic: (Paragraph | Table)[] = [
      rtl(content.title || assessmentKindLabels[content.kind], { align: AlignmentType.CENTER, bold: true, size: 32, color: BRAND }),
      rtl(`المدة: ${content.durationMin} دقيقة — مجموع النقاط: ${content.totalPoints}`, { align: AlignmentType.CENTER, size: 22 }),
      ...(hasDemoGenerationMark(content) ? [rtl(DEMO_PAPER_NOTICE, { bold: true, size: 22, color: AMBER })] : []),
      rtl(content.instructions || "", { size: 22 }),
    ];
    for (const [i, q] of content.questions.entries()) {
      basic.push(rtl(`السؤال ${i + 1}: (${questionTypeLabels[q.type]} — ${q.points} نقطة)`, { bold: true, color: BRAND }));
      if (q.document) basic.push(rtl(`السند / الوثيقة: ${q.document}`, { size: 20 }));
      basic.push(rtl(q.text));
      if (q.type === "mcq") q.options.forEach((o, j) => basic.push(rtl(`${["أ", "ب", "ج", "د", "هـ"][j] ?? j + 1}) ${o.text}`)));
      if (q.type === "matching" && q.pairs.length) basic.push(table([["العنصر", "المقابل"], ...q.pairs.map((p) => [p.left, p.right])]));
      if (q.type === "ordering" && q.orderItems.length) basic.push(rtl(`العناصر: ${q.orderItems.join(" / ")}`));
    }
    /* الحفاظ على السلوك السابق للتقويم التكويني؛ مفتاح الامتحان فقط صار اختياريًا صراحةً. */
    if (opts?.includeAnswerKey !== false) {
      basic.push(new Paragraph({ pageBreakBefore: true, children: [rtlText("مفتاح الإجابات النموذجية", { bold: true, size: 30, color: BRAND })] }));
      content.questions.forEach((q, i) => basic.push(rtl(`السؤال ${i + 1}: ${q.answer || "—"}`)));
    }
    return document(basic, content, opts);
  }

  const settings = assessmentPaperSettingsSchema.parse(content.paperSettings ?? {});
  const meta = (content as AssessmentContent & { examMeta?: { level?: string; subject?: string; unit?: string } }).examMeta;
  const directorate = settings.directorate || "مديرية التربية: ................................";
  const institution = settings.institution || "المؤسسة: ................................";
  const level = settings.level || meta?.level || "................................";
  const subject = settings.subject || meta?.subject || "................................";
  const title = officialExamDisplayTitle(
    subject,
    settings.examTitle || content.title,
    settings.examTitle || content.title || "التقويم التحصيلي",
  );
  const children: (Paragraph | Table)[] = [
    rtl(directorate, { align: AlignmentType.CENTER, bold: true, size: settings.fontSizePt * 2, color: BRAND, font: settings.fontFamily }),
    rtl(institution, { align: AlignmentType.CENTER, bold: true, size: settings.fontSizePt * 2, font: settings.fontFamily }),
    new Paragraph({
      bidirectional: true,
      alignment: AlignmentType.CENTER,
      spacing: { before: 100, after: 100 },
      children: [rtlText(title, { bold: true, size: (settings.fontSizePt + 5) * 2, color: BRAND, font: settings.fontFamily })],
    }),
    table([
      ["المستوى", level, "المادة", subject],
      ["القسم", settings.className || "................", "التاريخ", settings.examDate || "................"],
      ["المدة", `${content.durationMin} دقيقة`, "العلامة", `${content.totalPoints} نقطة`],
    ], [18, 32, 18, 32], Math.max(9, settings.fontSizePt - 1), Math.round(settings.tableBorderPt * 8), settings.fontFamily),
    rtl("الاسم واللقب: ......................................................     القسم: ...................", { size: settings.fontSizePt * 2, font: settings.fontFamily }),
  ];
  if (content.sourceNote) children.push(rtl(`مصدر الوضعيات: ${content.sourceNote}`, { size: Math.max(18, (settings.fontSizePt - 2) * 2), font: settings.fontFamily }));
  if (hasDemoGenerationMark(content)) children.push(rtl(DEMO_PAPER_NOTICE, { bold: true, size: settings.fontSizePt * 2, color: AMBER, font: settings.fontFamily }));
  if (content.instructions?.trim()) children.push(rtl(`تعليمات عامة: ${content.instructions}`, { size: settings.fontSizePt * 2, font: settings.fontFamily }));

  let lastGroup = "";
  let pointsSoFar = 0;
  const groupNumbers = new Map<string, number>();
  content.questions.forEach((q) => {
    pointsSoFar += q.points;
    if (q.pageBreakBefore) children.push(new Paragraph({ pageBreakBefore: true, text: "" }));
    const part = q.part ?? (q.type === "integration" ? 2 : 1);
    const groupKey = `${q.subject ?? ""}:${part}`;
    const localQuestionNumber = (groupNumbers.get(groupKey) ?? 0) + 1;
    groupNumbers.set(groupKey, localQuestionNumber);
    if (groupKey !== lastGroup) {
      const partText = part === 1 ? "الجزء الأول: الوضعيات البسيطة" : "الجزء الثاني: الوضعية الإدماجية";
      const subjectText = q.subject ? ` — ${q.subject}` : "";
      const groupPoints = content.questions
        .filter((item) => (item.subject ?? "") === (q.subject ?? "") && (item.part ?? (item.type === "integration" ? 2 : 1)) === part)
        .reduce((sum, item) => sum + item.points, 0);
      children.push(rtl(`${partText}${subjectText} — ${groupPoints} ن`, { bold: true, size: (settings.fontSizePt + 2) * 2, color: BRAND, keepNext: true, font: settings.fontFamily }));
      lastGroup = groupKey;
    }
    const questionChildren: (Paragraph | Table)[] = [
      rtl(`الوضعية ${localQuestionNumber} (${q.points} نقاط)`, { bold: true, size: settings.fontSizePt * 2, color: BRAND, keepNext: true, keepLines: true, font: settings.fontFamily }),
    ];
    if (q.context) questionChildren.push(rtl(`السياق: ${q.context}`, { size: settings.fontSizePt * 2, keepLines: true, keepNext: true, font: settings.fontFamily }));
    if (q.document) questionChildren.push(rtl(`السند: ${q.document}`, { size: settings.fontSizePt * 2, keepLines: true, keepNext: true, font: settings.fontFamily }));
    for (const src of q.sources ?? []) {
      questionChildren.push(rtl(`${src.label}: ${src.text}${src.origin ? ` (${src.origin})` : ""}`, { size: settings.fontSizePt * 2, keepLines: true, keepNext: true, font: settings.fontFamily }));
    }
    questionChildren.push(rtl(q.text, { size: settings.fontSizePt * 2, keepLines: true, keepNext: Boolean(q.instruction), font: settings.fontFamily }));
    if (q.instruction) questionChildren.push(rtl(`التعليمة: ${q.instruction}`, { bold: true, size: settings.fontSizePt * 2, keepLines: true, keepNext: true, font: settings.fontFamily }));
    if (q.type === "mcq") {
      q.options.forEach((opt, j) => questionChildren.push(rtl(`${["أ", "ب", "ج", "د", "هـ"][j] ?? String(j + 1)}) ${opt.text}`, { size: settings.fontSizePt * 2, keepLines: true, font: settings.fontFamily })));
    }
    if (q.type === "matching" && q.pairs.length) {
      const right = q.pairs.map((p) => p.right).reverse();
      questionChildren.push(table([["العناصر", "المقابلات (اكتب الرقم المناسب)"], ...q.pairs.map((p, j) => [`${j + 1}. ${p.left}`, right[j] ?? "........................"])], [50, 50], Math.max(9, settings.fontSizePt - 1), Math.round(settings.tableBorderPt * 8), settings.fontFamily));
    }
    if (q.type === "ordering" && q.orderItems.length) questionChildren.push(rtl(`رتّب: ${q.orderItems.join(" / ")}`, { keepLines: true, font: settings.fontFamily }));
    if (q.answerTable?.headers.length) {
      questionChildren.push(table([
        q.answerTable.headers,
        ...q.answerTable.rows.map((row) => q.answerTable!.headers.map((_, j) => row[j]?.trim() || "........................")),
      ], undefined, Math.max(9, settings.fontSizePt - 1), Math.round(settings.tableBorderPt * 8), settings.fontFamily));
    }
    if (q.type !== "mcq" && q.type !== "matching" && q.type !== "ordering" && !q.answerTable) {
      const lines = q.answerLines ?? (q.type === "integration" ? Math.max(4, Math.min(10, Math.ceil(q.points * 1.5))) : Math.max(1, Math.min(5, Math.ceil(q.points))));
      for (let line = 0; line < lines; line++) {
        questionChildren.push(new Paragraph({
          bidirectional: true,
          alignment: AlignmentType.START,
          spacing: { after: 110 },
          border: { bottom: { style: BorderStyle.DOTTED, size: 4, color: "888888" } },
          children: [new TextRun({ text: " ", rightToLeft: true, font: settings.fontFamily })],
        }));
      }
    }
    const questionTextLength = [q.text, q.context, q.instruction, q.document, ...(q.sources ?? []).map((source) => source.text)].filter(Boolean).join(" ").length;
    const keepQuestionTogether = settings.keepQuestionsTogether && questionTextLength < 1800 && (q.answerLines ?? 10) <= 14;
    if (keepQuestionTogether) {
      const border = { style: BorderStyle.SINGLE, size: Math.round(settings.tableBorderPt * 8), color: "111111" };
      children.push(new Table({
        width: { size: CONTENT_WIDTH_DXA, type: WidthType.DXA },
        columnWidths: [CONTENT_WIDTH_DXA],
        borders: { top: border, bottom: border, left: border, right: border },
        rows: [new TableRow({
          cantSplit: true,
          children: [new TableCell({
            width: { size: CONTENT_WIDTH_DXA, type: WidthType.DXA },
            margins: { top: 100, bottom: 100, left: 130, right: 130 },
            children: questionChildren,
          })],
        })],
      }));
    } else {
      children.push(...questionChildren);
    }
  });
  children.push(rtl(`مجموع النقاط: ${pointsSoFar} / ${content.totalPoints}`, { bold: true, size: settings.fontSizePt * 2, font: settings.fontFamily }));
  if (settings.footerText.trim()) children.push(rtl(settings.footerText, { align: AlignmentType.CENTER, size: Math.max(16, (settings.fontSizePt - 2) * 2), font: settings.fontFamily }));

  if (opts?.includeAnswerKey) {
    children.push(new Paragraph({
      bidirectional: true,
      pageBreakBefore: true,
      children: [rtlText("مفتاح التصحيح — للأستاذ فقط", { bold: true, size: (settings.fontSizePt + 4) * 2, color: BRAND, font: settings.fontFamily })],
      alignment: AlignmentType.START,
    }));
    children.push(rtl("عناصر الإجابة وشبكة الإدماج الأربع وفق دليل 2018. لا تُوزَّع على التلاميذ.", { size: Math.max(16, (settings.fontSizePt - 1) * 2), font: settings.fontFamily }));
    const answerNumbers = new Map<string, number>();
    for (const q of content.questions) {
      const part = q.part ?? (q.type === "integration" ? 2 : 1);
      const groupKey = `${q.subject ?? ""}:${part}`;
      const number = (answerNumbers.get(groupKey) ?? 0) + 1;
      answerNumbers.set(groupKey, number);
      children.push(rtl(`${q.subject ? `${q.subject} — ` : ""}الوضعية ${number} (${q.points}ن): ${q.answer || "غير متوفر في المرجع"}`, { size: settings.fontSizePt * 2, font: settings.fontFamily }));
      if (q.type === "integration") {
        for (const row of INTEGRATION_RUBRIC) {
          children.push(rtl(`• ${row.name}: ${row.indicators}`, { size: Math.max(16, (settings.fontSizePt - 1) * 2), font: settings.fontFamily }));
        }
      }
    }
  }

  return document(children, content, {
    ...opts,
    pageSizeA4: true,
    pageMarginsMm: settings.marginsMm,
    pageNumbers: settings.pageNumbers,
    includeBrandFooter: false,
  });
}

/* ---------- شبكة التقييم ---------- */

export function rubricToDocx(content: RubricContent, opts?: DocxExportOptions): Document {
  const children: (Paragraph | Table)[] = [
    new Paragraph({
      bidirectional: true,
      alignment: AlignmentType.CENTER,
      spacing: { after: 120 },
      children: [rtlText("شبكة التقييم", { bold: true, size: 36, color: BRAND })],
    }),
    table(
      [
        ["المهمة", content.task || "—"],
        ["المستوى", content.level || "—"],
        ["الكفاءة", content.competency || "—"],
      ],
      [25, 75],
    ),
    heading("المعايير ومستويات الأداء"),
    table([
      ["المعيار", "ممتاز", "جيد جدًا", "جيد", "يحتاج تحسينًا"],
      ...content.criteria.map((c) => [
        c.name,
        c.levels.excellent,
        c.levels.very_good,
        c.levels.good,
        c.levels.needs_improvement,
      ]),
    ]),
  ];
  return document(children, content, opts);
}

/* ---------- التحويل إلى ملف ---------- */

export async function docxToBuffer(doc: Document): Promise<Buffer> {
  return Packer.toBuffer(doc);
}

void PageOrientation;

/* ============================================================
 * ملف التفتيش — مذكرة التحضير السنوية في وثيقة رسمية واحدة
 * غلاف + فهرس الوضعيات + المذكرات كاملة + سجل التقويم + التأشير
 * ============================================================ */

export interface InspectionLessonEntry {
  plan: LessonPlanContent;
  approval: "approved" | "draft";
  preparedAt?: string;
  /** مضمّنة بطلب مسودة صريح (بوابة دورة الحياة): يُختم جسمها بوسم المسودة */
  draftExport?: boolean;
}

export interface InspectionAssessmentEntry {
  title: string;
  kindLabel: string;
  date?: string;
  /** مضمّنة بطلب مسودة صريح رغم حجبها نهائياً (بوابة دورة الحياة):
      يظهر عنوانها ونوعها فقط — تاريخها لا يُعرَض (حد أدنى للبيانات الوصفية) */
  draftExport?: boolean;
}

export interface InspectionFileInput {
  schoolName: string;
  teacherName: string;
  /** الموسم الدراسي مثل 2026/2027 */
  seasonYear: string;
  level: string;
  subject: string;
  lessons: InspectionLessonEntry[];
  assessmentLog: InspectionAssessmentEntry[];
  /** وثائق (مذكرات وعناصر سجل تقويم) استبعدتها بوابة دورة الحياة من الملف النهائي — تُوثّق على الغلاف بالعنوان والكود دون محتواها */
  excludedLessons?: { title: string; code: string }[];
}

function pageBreak(): Paragraph {
  return new Paragraph({ text: "", pageBreakBefore: true });
}

/** حساب الموسم الدراسي الجاري (سبتمبر ← ديسمبر = سنة/سنة+1) */
export function currentSchoolYear(now = new Date()): string {
  const year = now.getFullYear();
  const start = now.getMonth() >= 8 ? year : year - 1; // سبتمبر = الشهر 8 (0-indexed)
  return `${start}/${start + 1}`;
}

/** زخرفة فاصلة — خط تطويل ونجمة ثمانية: لمسة مغاربية هادئة بلا صخب */
function ornament(size = 22): Paragraph {
  return new Paragraph({
    bidirectional: true,
    alignment: AlignmentType.CENTER,
    spacing: { before: 140, after: 140 },
    children: [rtlText("ـــــــــــــــ ✦ ـــــــــــــــ", { size, color: BRAND })],
  });
}

/** لوحة البيانات الرسمية — عمود تسمية مظلل وعمود قيمة، بحدود فيروزية رفيعة */
function infoPanel(rows: [string, string][]): Table {
  const border = { style: BorderStyle.SINGLE, size: 4, color: BRAND };
  // عروض DXA ثابتة (68٪ من عرض المحتوى) — نفس منطق table()
  const panelWidth = Math.round(CONTENT_WIDTH_DXA * 0.68);
  const labelWidth = Math.round(panelWidth * 0.36);
  const valueWidth = panelWidth - labelWidth;
  return new Table({
    visuallyRightToLeft: true,
    alignment: AlignmentType.CENTER,
    width: { size: panelWidth, type: WidthType.DXA },
    columnWidths: [labelWidth, valueWidth],
    rows: rows.map(
      ([label, value]) =>
        new TableRow({
          children: [
            new TableCell({
              width: { size: labelWidth, type: WidthType.DXA },
              shading: { type: ShadingType.CLEAR, fill: "e6f5f3", color: "auto" },
              borders: { top: border, bottom: border, start: border, end: border },
              margins: { top: 90, bottom: 90, left: 120, right: 120 },
              children: [
                new Paragraph({
                  bidirectional: true,
                  alignment: AlignmentType.CENTER,
                  children: [rtlText(label, { bold: true, size: 24, color: "134e4a" })],
                }),
              ],
            }),
            new TableCell({
              width: { size: valueWidth, type: WidthType.DXA },
              borders: { top: border, bottom: border, start: border, end: border },
              margins: { top: 90, bottom: 90, left: 120, right: 120 },
              children: [
                new Paragraph({
                  bidirectional: true,
                  alignment: AlignmentType.CENTER,
                  children: [rtlText(value || "……………………", { bold: true, size: 26 })],
                }),
              ],
            }),
          ],
        }),
    ),
  });
}

export function inspectionFileToDocx(input: InspectionFileInput): Document {
  const children: (Paragraph | Table)[] = [];

  /* ── الغلاف الرسمي ── */
  const frameBorder = { style: BorderStyle.DOUBLE, size: 6, color: BRAND };
  children.push(
    ornament(22),
    rtl("الجمهورية الجزائرية الديمقراطية الشعبية", {
      align: AlignmentType.CENTER, bold: true, size: 27,
    }),
    rtl("وزارة التربية الوطنية", { align: AlignmentType.CENTER, size: 24 }),
    rtl(`متوسطة: ${input.schoolName || "……………………"}`, {
      align: AlignmentType.CENTER, bold: true, size: 24,
    }),
    new Paragraph({ text: "", spacing: { before: 1500 } }),
    /* صندوق العنوان — ظل فيروزي فاتح وإطار مزدوج */
    new Paragraph({
      bidirectional: true,
      alignment: AlignmentType.CENTER,
      shading: { type: ShadingType.CLEAR, fill: "f0fdfa", color: "auto" },
      border: {
        top: { style: BorderStyle.DOUBLE, size: 6, color: BRAND },
        bottom: { style: BorderStyle.DOUBLE, size: 6, color: BRAND },
        left: { style: BorderStyle.SINGLE, size: 4, color: BRAND },
        right: { style: BorderStyle.SINGLE, size: 4, color: BRAND },
      },
      spacing: { before: 120, after: 120 },
      children: [rtlText("مذكرة التحضير السنوية", { bold: true, size: 58, color: "0f766e" })],
    }),
    new Paragraph({
      bidirectional: true,
      alignment: AlignmentType.CENTER,
      spacing: { before: 160, after: 60 },
      children: [rtlText("وثيقة التفتيش التربوي — الاجتماعيات", { bold: true, size: 30, color: AMBER })],
    }),
    ornament(22),
    /* لوحة البيانات الرسمية */
    infoPanel([
      ["المادة", input.subject],
      ["المستوى", input.level],
      ["الموسم الدراسي", input.seasonYear],
      ["الأستاذ(ة)", input.teacherName],
    ]),
    new Paragraph({ text: "", spacing: { before: 1500 } }),
    rtl(
      `تتضمن هذه الوثيقة ${input.lessons.length} مذكرة تحضير بترتيب المخطط السنوي الرسمي، مع فهرس الوضعيات وسجل التقويم.`,
      { align: AlignmentType.CENTER, size: 22, color: "57534e" },
    ),
    ...(input.excludedLessons && input.excludedLessons.length > 0
      ? [
          rtl(`تنبيه: استُبعدت ${input.excludedLessons.length} وثيقة محجوبة نهائياً من هذا الملف (بوابة دورة الحياة):`, {
            align: AlignmentType.CENTER, bold: true, size: 20, color: AMBER,
          }),
          ...input.excludedLessons.map((e) =>
            rtl(`• ${e.title} (${e.code})`, { align: AlignmentType.CENTER, size: 20, color: "57534e" }),
          ),
        ]
      : []),
    rtl("أُعدّت بواسطة منصة نبراس التعليمية — راجعها واعتمدها قبل التقديم", {
      align: AlignmentType.CENTER, size: 20, color: "6b7280",
    }),
    ornament(18),
    pageBreak(),
  );

  /* ── الفهرس ── */
  children.push(
    ornament(20),
    heading("فهرس الوضعيات التعليمية"),
    table(
      [
        ["الرقم", "المقطع", "الوضعية", "الحالة", "تاريخ الإعداد"],
        ...input.lessons.map((entry, i) => [
          String(i + 1).padStart(2, "0"),
          entry.plan.meta.unit || "—",
          entry.plan.meta.title,
          entry.approval === "approved" ? "معتمدة" : "مسودة",
          entry.preparedAt ? new Date(entry.preparedAt).toLocaleDateString("ar-DZ") : "—",
        ]),
      ],
      [8, 24, 34, 14, 20],
    ),
    rtl(
      input.lessons.some((e) => e.approval !== "approved")
        ? "ملاحظة: الوثائق الموسومة «مسودة» بانتظار اعتمادك — اعتمدها من صفحة الدرس قبل التفتيش."
        : "كل المذكرات معتمدة تربويًا ✓",
      { size: 20, color: input.lessons.some((e) => e.approval !== "approved") ? AMBER : "047857" },
    ),
  );

  /* ── المذكرات كاملة ── */
  input.lessons.forEach((entry, i) => {
    /* مذكرة مضمّنة بطلب مسودة صريح: تُختم بوسم المسودة أعلى جسمها وأسفله،
       كما في المنافذ الفردية (document(opts.draftExport)) */
    const body = entry.draftExport
      ? [draftExportBanner(), ...lessonPlanBody(entry.plan), draftExportBanner()]
      : lessonPlanBody(entry.plan);
    children.push(
      pageBreak(),
      rtl(`الوثيقة ${String(i + 1).padStart(2, "0")} — ${entry.plan.meta.unit || ""}`, {
        size: 20, color: BRAND, bold: true,
      }),
      ...body,
    );
  });

  /* ── سجل التقويم ── */
  children.push(pageBreak(), ornament(20), heading("سجل التقويم والمعالجة"));
  if (input.assessmentLog.length > 0) {
    children.push(
      table(
        [
          ["الوثيقة", "النوع", "التاريخ"],
          ...input.assessmentLog.map((a) => [
            a.title,
            a.kindLabel,
            /* عنصر محجوب مُضمَّن بطلب مسودة: العنوان والنوع يكفيان لتحديده
               ومراجعته — تاريخه بيان وصفي غير لازم فلا يُعرَض */
            a.draftExport ? "مسودة" : a.date ? new Date(a.date).toLocaleDateString("ar-DZ") : "—",
          ]),
        ],
        [56, 20, 24],
      ),
    );
  } else {
    children.push(
      rtl("لم تُسجَّل وثائق تقويم لهذه المادة بعد — تولّد التقويمات من صفحات الدروس أو من الاحتياطي التربوي.", {
        size: 22, color: "57534e",
      }),
    );
  }
  children.push(
    new Paragraph({ text: "", spacing: { before: 800 } }),
    signatureTable(),
    footerNote(),
  );

  /* إطار مزدوج يلف كل صفحات الملف — طابع السجل الرسمي المؤلَّف */
  return new Document({
    /* نفس طبقة حماية RTL العامة — انظر document() */
    styles: {
      default: {
        document: {
          run: { rightToLeft: true, font: "Arial" },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            margin: { top: 1100, bottom: 1100, left: 1000, right: 1000 },
            borders: {
              pageBorders: {
                display: PageBorderDisplay.ALL_PAGES,
                offsetFrom: PageBorderOffsetFrom.PAGE,
                zOrder: PageBorderZOrder.FRONT,
              },
              pageBorderTop: frameBorder,
              pageBorderRight: frameBorder,
              pageBorderBottom: frameBorder,
              pageBorderLeft: frameBorder,
            },
          },
        },
        children,
      },
    ],
  });
}
