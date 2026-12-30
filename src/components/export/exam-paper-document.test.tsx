import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ExamPaperDocument } from "./exam-paper-document";
import JSZip from "jszip";
import mammoth from "mammoth";
import { assessmentToDocx, docxToBuffer } from "@/lib/export/docx";
import { assessmentContentSchema, assessmentPaperSettingsSchema } from "@/schemas/assessment";

const content = assessmentContentSchema.parse({
  kind: "exam",
  title: "التقويم التحصيلي الثاني في التاريخ والجغرافيا",
  instructions: "أجب عن كل الوضعيات، وانتبه إلى توزيع النقاط.",
  durationMin: 90,
  totalPoints: 20,
  examMeta: { level: "السنة الرابعة متوسط", subject: "التاريخ والجغرافيا" },
  questions: [
    { type: "short", text: "اذكر حدثًا من الثورة التحريرية.", answer: "مفتاح-سري-لا-يطبع", points: 3, subject: "التاريخ", part: 1 },
    { type: "short", text: "اشرح مصطلحًا تاريخيًا.", answer: "إجابة نموذجية خاصة بالأستاذ", points: 3, subject: "التاريخ", part: 1 },
    { type: "short", text: "صنّف العناصر في الجدول.", answer: "الجدول الصحيح", points: 3, subject: "التاريخ", part: 1, answerTable: { headers: ["العنصر", "الإجابة"], rows: [["الموقع", ""], ["الزمن", ""]] }, pageBreakBefore: true },
    { type: "integration", text: "أجب اعتمادًا على السند.", context: "سياق واقعي للاختبار المدرسي.", sources: [{ label: "السند 1", text: "نص السند", origin: "كتاب الأستاذ ص 10" }], instruction: "فسر في فقرة من خمسة أسطر.", answer: "إجابة نموذجية خاصة بالأستاذ", points: 4, subject: "التاريخ", part: 2, answerLines: 5 },
    { type: "matching", text: "صل بين العناصر.", answer: "المطابقة الصحيحة", points: 2, subject: "الجغرافيا", part: 1, pairs: [{ left: "الحق", right: "التزام" }, { left: "الواجب", right: "استحقاق" }] },
    { type: "short", text: "اكتب في الجدول.", answer: "الجدول الصحيح", points: 2, subject: "الجغرافيا", part: 1, answerTable: { headers: ["العنصر", "الإجابة"], rows: [["الموقع", ""]] } },
    { type: "integration", text: "اكتب فقرة اعتمادًا على السند.", context: "سياق جغرافي للاختبار المدرسي.", sources: [{ label: "السند 1", text: "معطى جغرافي", origin: "مرجع معلوم" }], instruction: "فسر في فقرة من أربعة أسطر.", answer: "مفتاح الجغرافيا", points: 3, subject: "الجغرافيا", part: 2, answerLines: 4 },
  ],
  paperSettings: { directorate: "مديرية التربية لولاية ورقلة", institution: "متوسطة الشهيد العربي بن مهدي", level: "السنة الرابعة متوسط", className: "4م1", subject: "التاريخ والجغرافيا", examDate: "04/03/2024", marginsMm: 12, fontSizePt: 12, pageNumbers: true },
  meta_info: {},
});
const settings = assessmentPaperSettingsSchema.parse(content.paperSettings);

describe("ExamPaperDocument — معاينة الورقة المدرسية", () => {
  it("يعرض بيانات الرأس والأجزاء والنقاط والسندات والجدول مع قواعد A4", () => {
    expect(content.questions.reduce((sum, q) => sum + q.points, 0)).toBe(content.totalPoints);
    const html = renderToStaticMarkup(ExamPaperDocument({ content, settings, teacher: { wilaya: "ورقلة", school: "متوسطة الشهيد العربي بن مهدي" } }));
    for (const text of ["مديرية التربية لولاية ورقلة", "متوسطة الشهيد العربي بن مهدي", "4م1", "التاريخ والجغرافيا", "04/03/2024", "الجزء الأول", "الجزء الثاني", "السند 1", "أ. استحقاق", "ب. التزام", "بالتوفيق والنجاح", "الموقع"]) {
      expect(html).toContain(text);
    }
    expect(html).toContain("@page");
    expect(html).toContain("size: A4 portrait");
    expect(html).toContain("page-break-before:always");
    expect(html).toContain("break-inside:avoid");
    expect(html).toContain("exam-geo-start");
  });

  it("لا يملأ جدول الإجابة في ورقة التلميذ ويُبقيه في المفتاح", () => {
    const withAnswers = {
      ...content,
      questions: content.questions.map((q) =>
        q.answerTable
          ? { ...q, text: "صنّف العناصر في الجدول.", answerTable: { headers: ["العنصر", "الإجابة"], rows: [["الموقع", "سر-التلميذ-لا"]] } }
          : q,
      ),
    };
    const student = renderToStaticMarkup(ExamPaperDocument({ content: withAnswers, settings }));
    expect(student).not.toContain("سر-التلميذ-لا");
    const teacher = renderToStaticMarkup(ExamPaperDocument({ content: withAnswers, settings, includeAnswerKey: true }));
    expect(teacher).toContain("سر-التلميذ-لا");
  });

  it("لا يطبع مفتاح الأستاذ افتراضيًا؛ يظهر فقط بطلب صريح", () => {
    const studentCopy = renderToStaticMarkup(ExamPaperDocument({ content, settings }));
    expect(studentCopy).not.toContain("مفتاح-سري-لا-يطبع");
    expect(studentCopy).not.toContain("إجابة نموذجية خاصة بالأستاذ");
    const teacherCopy = renderToStaticMarkup(ExamPaperDocument({ content, settings, includeAnswerKey: true }));
    expect(teacherCopy).toContain("مفتاح التصحيح — للأستاذ فقط");
    expect(teacherCopy).toContain("الملاءمة مع الوضعية");
    expect(teacherCopy).toContain("مفتاح-سري-لا-يطبع");
  });
});

describe("تصدير Word لورقة الاختبار", () => {
  it("ملف OOXML سليم، A4 وRTL، بلا مفتاح الإجابة افتراضيًا", async () => {
    const buffer = await docxToBuffer(assessmentToDocx(content));
    expect(buffer.subarray(0, 4).toString("hex")).toBe("504b0304");
    const opened = await mammoth.extractRawText({ buffer });
    expect(opened.value).toContain("التقويم التحصيلي الثاني في مادة: التاريخ والجغرافيا");
    expect(opened.value).toContain("اذكر حدثًا من الثورة التحريرية.");
    expect(opened.value).not.toContain("مفتاح-سري-لا-يطبع");
    const zip = await JSZip.loadAsync(buffer);
    const documentXml = await zip.file("word/document.xml")!.async("string");
    const footerXml = await zip.file("word/footer1.xml")!.async("string");
    expect(documentXml).toMatch(/w:w="11906"/);
    expect(documentXml).toMatch(/w:h="16838"/);
    expect(documentXml).toContain("مديرية التربية لولاية ورقلة");
    expect(documentXml).toContain("متوسطة الشهيد العربي بن مهدي");
    expect(documentXml).toContain("سياق واقعي للاختبار المدرسي.");
    expect(documentXml).not.toContain("مفتاح-سري-لا-يطبع");
    expect(documentXml).not.toContain("مفتاح التصحيح والإجابات النموذجية");
    expect(footerXml).toContain("PAGE");
    expect(footerXml).toContain("NUMPAGES");
    expect(documentXml).toContain("w:pageBreakBefore");
  });

  it("يضيف مفتاح الإجابة إلى نسخة الأستاذ عند الطلب الصريح فقط", async () => {
    const buffer = await docxToBuffer(assessmentToDocx(content, { includeAnswerKey: true }));
    const zip = await JSZip.loadAsync(buffer);
    const documentXml = await zip.file("word/document.xml")!.async("string");
    expect(documentXml).toContain("مفتاح التصحيح");
    expect(documentXml).toContain("مفتاح-سري-لا-يطبع");
  });
});

/* انحدار tgm127 — ورقة المستخدم الحقيقية (e3923609، 2026-11-25 13:03):
   ما ظهر في اللقطة «التقويم التحصيلي ........ في مادة» لأن العنوان اشتُقّ من
   اسم الوضعية (sequence) بدل المحفوظ الرسمي. */
describe("عنوان الترويسة لا يسقط إلى نقاط (انحدار 2026-11-25)", () => {
  it("ورقة بولينياك: يُطبع العنوان الرسمي المحفوظ بلا نقاط فارغة", () => {
    const real = assessmentContentSchema.parse({
      ...content,
      title: "التقويم التحصيلي الثاني في مادة: التاريخ والجغرافيا",
      examMeta: {
        level: "السنة الرابعة متوسط",
        subject: "التاريخ والجغرافيا",
        unit: "مقطع الوثيقة التاريخية",
        sequence: "دراسة نقدية لرسالة بولينياك 1830",
        semesterNumber: 2,
      },
      paperSettings: { ...content.paperSettings, examTitle: "التقويم التحصيلي الثاني في مادة: التاريخ والجغرافيا" },
    });
    const settings2 = assessmentPaperSettingsSchema.parse(real.paperSettings);
    const html = renderToStaticMarkup(ExamPaperDocument({ content: real, settings: settings2 }));
    expect(html).toContain("التقويم التحصيلي الثاني في مادة: التاريخ والجغرافيا");
    expect(html).not.toContain("التقويم التحصيلي ........");
  });

  it("اسم الوضعية وحده لا ينتج «........» حتى بلا عنوان محفوظ", () => {
    const noTitle = assessmentContentSchema.parse({
      ...content,
      title: "",
      examMeta: { level: "السنة الرابعة متوسط", subject: "التاريخ والجغرافيا", sequence: "رسالة بولينياك 1830", semesterNumber: 2 },
      paperSettings: { ...content.paperSettings, examTitle: "" },
    });
    const settings3 = assessmentPaperSettingsSchema.parse(noTitle.paperSettings);
    const html = renderToStaticMarkup(ExamPaperDocument({ content: noTitle, settings: settings3 }));
    expect(html).toContain("التقويم التحصيلي الثاني في مادة: التاريخ والجغرافيا");
    expect(html).not.toContain("التقويم التحصيلي ........");
  });
});

/* ============================================================
 * W2 — إفصاح Demo على سطح الورقة (معاينة/طباعة PDF وWord):
 * الورقة التجريبية تحمل تنبيهًا صريحًا داخل الورقة نفسها،
 * وورقتا ai/detector لا تحملانه.
 * ============================================================ */
describe("W2 — تنبيه الورقة التجريبية في المعاينة والتصدير", () => {
  const demoMetaW2 = {
    provider: "demo",
    model: "template-engine-v1",
    note: "هذا المحتوى مولَّد في الوضع التجريبي (محرك القوالب المحلي بدون مزود ذكاء اصطناعي) — راجعه وعدّله قبل الاستعمال الصفي.",
  };

  it("ورقة demo مختومة: تنبيه تجريبي صريح داخل المعاينة المطبوعة", () => {
    const demo = assessmentContentSchema.parse({ ...content, paperSource: "demo", meta_info: demoMetaW2 });
    const html = renderToStaticMarkup(ExamPaperDocument({ content: demo, settings }));
    expect(html).toContain("ورقة تجريبية");
  });

  it("ورقة demo قديمة بلا paperSource (meta_info فقط): التنبيه يظهر اشتقاقًا", () => {
    const legacy = assessmentContentSchema.parse({ ...content, meta_info: demoMetaW2 });
    const html = renderToStaticMarkup(ExamPaperDocument({ content: legacy, settings }));
    expect(html).toContain("ورقة تجريبية");
  });

  it("ورقة ai وورقة detector: لا تنبيه تجريبي كاذب", () => {
    const ai = assessmentContentSchema.parse({
      ...content, paperSource: "ai",
      provenance: { generator: "semester_exam", model: "mock-model-1" },
      meta_info: { provider: "mock-provider", model: "mock-model-1" },
    });
    expect(renderToStaticMarkup(ExamPaperDocument({ content: ai, settings }))).not.toContain("ورقة تجريبية");

    const det = assessmentContentSchema.parse({
      ...content, paperSource: "detector",
      provenance: { generator: "detector", model: "semester-paper-engine" },
      meta_info: {},
    });
    expect(renderToStaticMarkup(ExamPaperDocument({ content: det, settings }))).not.toContain("ورقة تجريبية");
  });

  it("تصدير Word: نص الورقة التجريبية يحمل التنبيه، وورقة ai لا تحمله", async () => {
    const demo = assessmentContentSchema.parse({ ...content, paperSource: "demo", meta_info: demoMetaW2 });
    const demoText = (await mammoth.extractRawText({ buffer: await docxToBuffer(assessmentToDocx(demo)) })).value;
    expect(demoText).toContain("ورقة تجريبية");

    const aiText = (await mammoth.extractRawText({ buffer: await docxToBuffer(assessmentToDocx(content)) })).value;
    expect(aiText).not.toContain("ورقة تجريبية");
  });
});
