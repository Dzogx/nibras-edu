import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ExamPaperDocument } from "./exam-paper-document";
import { assessmentContentSchema, assessmentPaperSettingsSchema } from "@/schemas/assessment";
import { answersOnSameSheet, answerLineCount, needsWritingLines } from "@/data/assessment-rules";

/* ============================================================
 * tgm158 — «لسنوات الأولى والثانية تكون الإجابة على نفس الورقة»
 *
 * قرار الأستاذ: التلميذ في 1م و2م يكتب إجابته على ورقة الأسئلة نفسها.
 * العيب الذي كشفه القرار: `answerLines` كان يظهر في المحرّر («أسطر الإجابة»)
 * ويُطبع في DOCX، لكن مسار الورقة المطبوعة `ExamPaperDocument` **يُسقطه
 * كليًا** — فلا يجد التلميذ سطرًا واحدًا يكتب عليه.
 * ============================================================ */

const build = (level: string) =>
  assessmentContentSchema.parse({
    kind: "exam",
    title: "التقويم التحصيلي",
    durationMin: 90,
    totalPoints: 20,
    examMeta: { level, subject: "التاريخ والجغرافيا" },
    questions: [
      { type: "short", text: "اذكر حدثين.", answer: "مفتاح-سري", points: 4, subject: "التاريخ", part: 1 },
      { type: "integration", text: "حرّر فقرة.", instruction: "فسّر في فقرة.", answer: "مفتاح-سري", points: 4, subject: "التاريخ", part: 2 },
      {
        type: "matching",
        text: "صنّف في الجدول.",
        answer: "مفتاح-سري",
        points: 4,
        subject: "الجغرافيا",
        part: 1,
        pairs: [
          { left: "أ", right: "1" },
          { left: "ب", right: "2" },
          { left: "ج", right: "1" },
        ],
      },
    ],
    paperSettings: { level, subject: "التاريخ والجغرافيا", marginsMm: 12, fontSizePt: 12 },
    meta_info: {},
  });

const render = (level: string, includeAnswerKey = false) => {
  const content = build(level);
  return renderToStaticMarkup(
    ExamPaperDocument({ content, settings: assessmentPaperSettingsSchema.parse(content.paperSettings), includeAnswerKey }),
  );
};

const lineCount = (html: string) => (html.match(/exam-writing-line"/g) ?? []).length;

describe("أسطر الكتابة على ورقة الأسئلة (1م و2م)", () => {
  it("السنة الأولى متوسط: أسطر كتابة مطبوعة فعلًا", () => {
    const html = render("السنة الأولى متوسط");
    expect(html).toContain("exam-writing-lines");
    /* السؤال القصير 4ن ⇒ 4 أسطر، والإدماجي 4ن ⇒ 6 أسطر */
    expect(lineCount(html)).toBe(4 + 6);
  });

  it("السنة الثانية متوسط: القاعدة نفسها", () => {
    expect(lineCount(render("السنة الثانية متوسط"))).toBe(10);
  });

  it("السنة الثالثة والرابعة: بلا أسطر — الورقة كما هي", () => {
    expect(lineCount(render("السنة الثالثة متوسط"))).toBe(0);
    expect(lineCount(render("السنة الرابعة متوسط"))).toBe(0);
  });

  it("جدول التصنيف لا يُضاف تحته أسطر (له مساحته)", () => {
    const html = render("السنة الأولى متوسط");
    const tableAt = html.indexOf('class="exam-match-table"');
    expect(tableAt).toBeGreaterThan(-1);
    /* لا سطر كتابة بعد الجدول في آخر الورقة */
    expect(html.slice(tableAt)).not.toContain("exam-writing-line\"");
  });

  it("نسخة الأستاذ (المفتاح) تبقى بلا أسطر كتابة", () => {
    expect(lineCount(render("السنة الأولى متوسط", true))).toBe(0);
  });

  it("`answerLines` الصريح يتقدّم على قاعدة النقاط، ويُحترم حدّه", () => {
    expect(answerLineCount({ type: "short", points: 4, answerLines: 2 })).toBe(2);
    expect(answerLineCount({ type: "short", points: 4, answerLines: 0 })).toBe(0);
    expect(answerLineCount({ type: "short", points: 4, answerLines: 99 })).toBe(20);
  });

  it("قاعدة الأسطر مطابقة لما يطبعه DOCX حرفيًا", () => {
    expect(answerLineCount({ type: "integration", points: 3 })).toBe(5);
    expect(answerLineCount({ type: "short", points: 1 })).toBe(1);
    expect(answerLineCount({ type: "short", points: 7 })).toBe(5);
  });

  it("أي مستوى غير محدد لا يُعامل معاملة 1م/2م", () => {
    expect(answersOnSameSheet("")).toBe(false);
    expect(answersOnSameSheet(undefined)).toBe(false);
    expect(answersOnSameSheet("السنة الخامسة ابتدائي")).toBe(false);
    expect(answersOnSameSheet("4AM")).toBe(false);
    expect(answersOnSameSheet("السنة الأولى متوسط")).toBe(true);
  });

  it("الاختيار من متعدد والمطابقة والترتيب بلا أسطر", () => {
    expect(needsWritingLines({ type: "mcq" })).toBe(false);
    expect(needsWritingLines({ type: "matching" })).toBe(false);
    expect(needsWritingLines({ type: "ordering" })).toBe(false);
    expect(needsWritingLines({ type: "short", answerTable: { headers: ["أ"] } })).toBe(false);
    expect(needsWritingLines({ type: "short" })).toBe(true);
  });
});
