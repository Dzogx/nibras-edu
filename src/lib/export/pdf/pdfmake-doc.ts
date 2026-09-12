/**
 * تصدير PDF عبر pdfmake — يعمل في Vercel serverless
 * عربي RTL + خط Cairo مضمّن base64
 */
import type { LessonPlanContent } from "@/schemas/lesson";
import { CAIRO_400_BASE64, CAIRO_700_BASE64 } from "./fonts";

/* pdfmake types */
interface TDoc {
  content: unknown[];
  defaultStyle: {
    font: string;
    fontSize: number;
    color: string;
    lineHeight: number;
  };
  pageMargins: [number, number, number, number];
  pageSize: string;
}

const BRAND = "#0d9488";
const INK = "#12302b";
const MUTED = "#5c6b7a";
const LIGHT_BG = "#e6f5f3";

/**
 * بناء مستند مذكرة درس بصيغة pdfmake
 * ملاحظة: pdfmake لا يدعم RTL كاملاً — نستعمل محاذاة يمين + نص عربي مباشر
 */
export function buildLessonPdfDoc(plan: LessonPlanContent): TDoc {
  const m = plan.meta;
  const content: unknown[] = [];

  // ── الترويسة ──
  content.push({
    text: `${m.subject} — ${m.level}`,
    style: "header",
    alignment: "center",
    margin: [0, 0, 0, 4],
  });
  content.push({
    text: `${m.unit} · ${m.title} · ${m.durationMin} دقيقة`,
    style: "sub",
    alignment: "center",
    margin: [0, 0, 0, 16],
  });

  // خط فاصل
  content.push({
    canvas: [{ type: "line", x1: 0, y1: 0, x2: 515, y2: 0, lineWidth: 2, lineColor: BRAND }],
    margin: [0, 0, 0, 14],
  });

  // ── المعلومات ──
  content.push({ text: "المعلومات العامة", style: "section" });
  content.push({
    table: {
      widths: ["18%", "82%"],
      body: [
        [
          { text: "الكفاءة", style: "label" },
          { text: plan.competency.target, style: "value" },
        ],
        [
          { text: "الهدف", style: "label" },
          { text: plan.objectives.cognitive[0]?.text ?? "—", style: "value" },
        ],
      ],
    },
    layout: {
      fillColor: (i: number) => (i === 0 ? LIGHT_BG : null),
    },
    margin: [0, 4, 0, 12],
  });

  // ── بطاقة الوضعية ──
  if (plan.dailyMemo?.entrySituation) {
    content.push({ text: "بطاقة الوضعية", style: "section" });
    content.push({
      text: plan.dailyMemo.entrySituation,
      style: "body",
      margin: [0, 4, 0, 12],
    });
  }

  // ── السير البيداغوجي ──
  content.push({ text: `السير البيداغوجي (${m.durationMin} د)`, style: "section" });
  plan.phases.forEach((p, i) => {
    content.push({
      columns: [
        {
          width: 24,
          text: `${i + 1}`,
          style: "phaseNum",
          alignment: "center",
        },
        {
          width: "*",
          stack: [
            {
              text: `${p.title}  (${p.durationMin} د)`,
              style: "phaseTitle",
            },
            {
              text: [p.teacherRole, p.learnerRole, p.activity].filter(Boolean).join(" — "),
              style: "phaseDesc",
            },
          ],
        },
      ],
      margin: [0, 3, 0, 6],
    });
  });

  // ── التقويم ──
  if (plan.assessment) {
    content.push({ text: "التقويم", style: "section" });
    content.push({
      text: String(plan.assessment),
      style: "body",
      margin: [0, 4, 0, 12],
    });
  }

  // ── تذييل ──
  content.push({
    text: "أُنشئ بواسطة منصة نبراس التعليمية — nibras-edu.vercel.app",
    style: "footer",
    alignment: "center",
    margin: [0, 24, 0, 0],
  });

  return {
    content,
    defaultStyle: {
      font: "Cairo",
      fontSize: 10,
      color: INK,
      lineHeight: 1.6,
    },
    pageMargins: [36, 40, 36, 50],
    pageSize: "A4",
  };
}

/** أنماط pdfmake — تُدمج في docDefinition */
export function getPdfStyles(): Record<string, unknown> {
  return {
    header: {
      fontSize: 14,
      bold: true,
      color: BRAND,
    },
    sub: {
      fontSize: 9,
      color: MUTED,
    },
    section: {
      fontSize: 12,
      bold: true,
      color: BRAND,
      margin: [0, 12, 0, 6],
    },
    label: {
      fontSize: 9,
      bold: true,
      color: BRAND,
      fillColor: LIGHT_BG,
    },
    value: {
      fontSize: 9,
      color: INK,
    },
    body: {
      fontSize: 10,
      color: INK,
      lineHeight: 1.8,
    },
    phaseNum: {
      fontSize: 9,
      bold: true,
      color: "#ffffff",
      background: BRAND,
    },
    phaseTitle: {
      fontSize: 10,
      bold: true,
      color: INK,
    },
    phaseDesc: {
      fontSize: 9,
      color: MUTED,
      lineHeight: 1.5,
    },
    footer: {
      fontSize: 7,
      color: "#9db0c4",
    },
  };
}

/** الخطوط المسجلة — base64 مضمّنة */
export function getPdfFonts(): Record<string, { normal?: string; bold?: string }> {
  return {
    Cairo: {
      normal: `data:font/truetype;base64,${CAIRO_400_BASE64}`,
      bold: `data:font/truetype;base64,${CAIRO_700_BASE64}`,
    },
  };
}
