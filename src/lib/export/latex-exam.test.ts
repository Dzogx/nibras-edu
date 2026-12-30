import { describe, expect, it } from "vitest";
import { assessmentToTex } from "./latex";
import { assessmentContentSchema } from "@/schemas/assessment";

const content = assessmentContentSchema.parse({
  kind: "exam",
  title: "اختبار الفصل الأول في التربية المدنية",
  instructions: "أجب عن كل الوضعيات.",
  durationMin: 60,
  totalPoints: 20,
  examMeta: { level: "السنة الرابعة متوسط", subject: "التربية المدنية" },
  questions: [
    { type: "short", text: "عرّف المواطنة.", answer: "مفتاح-سري-لا-يطبع", points: 6, subject: "التربية المدنية", part: 1 },
    {
      type: "integration",
      text: "حرر فقرة.",
      context: "انتخب التلاميذ مندوبهم.",
      sources: [{ label: "السند 1", text: "المشاركة فعل مواطنة.", origin: "كتاب التربية المدنية س 4 م" }],
      instruction: "حرر فقرة من ستة أسطر.",
      answer: "مفتاح-سري-لا-يطبع",
      points: 14,
      subject: "التربية المدنية",
      part: 2,
    },
  ],
  paperSettings: {
    directorate: "مديرية التربية لولاية الوادي",
    institution: "متوسطة الشهيد حمامة",
    level: "السنة الرابعة متوسط",
    subject: "التربية المدنية",
    examTitle: "اختبار الفصل الأول في التربية المدنية",
    examDate: "17/10/2026",
  },
  meta_info: {},
});

describe("تصدير LaTeX لورقة الاختبار", () => {
  it("وثيقة XeLaTeX عربية A4 بترويسة رسمية وسندات، بلا مفتاح في نسخة التلميذ", () => {
    const tex = assessmentToTex(content);
    expect(tex).toContain("\\documentclass[12pt,a4paper]{article}");
    expect(tex).toContain("polyglossia");
    expect(tex).toContain("setmainlanguage{arabic}");
    expect(tex).toContain("الجمهورية الجزائرية الديمقراطية الشعبية");
    expect(tex).toContain("وزارة التربية الوطنية");
    expect(tex).toContain("مديرية التربية لولاية الوادي");
    expect(tex).toContain("متوسطة الشهيد حمامة");
    expect(tex).toContain("في مادة:");
    expect(tex).toContain("التربية المدنية");
    expect(tex).not.toContain("مقطع");
    expect(tex).toContain("السند 1");
    expect(tex).toContain("المشاركة فعل مواطنة");
    expect(tex).toContain("كتاب التربية المدنية س 4 م");
    expect(tex).toContain("التعليمة");
    expect(tex).not.toContain("مفتاح-سري-لا-يطبع");
    expect(tex).not.toContain("نموذج الإجابة");
  });

  it("نسخة الأستاذ تضيف المفتاح بطلب صريح فقط", () => {
    const tex = assessmentToTex(content, { includeAnswerKey: true });
    expect(tex).toContain("مفتاح-سري-لا-يطبع");
    expect(tex).toContain("نموذج الإجابة");
  });
});

/* W2 — تصدير LaTeX لورقة تجريبية يحمل تنبيه الإفصاح داخل الملف نفسه */
describe("W2 — تنبيه Demo في تصدير LaTeX", () => {
  const demoMeta = {
    provider: "demo",
    model: "template-engine-v1",
    note: "هذا المحتوى مولَّد في الوضع التجريبي (محرك القوالب المحلي بدون مزود ذكاء اصطناعي) — راجعه وعدّله قبل الاستعمال الصفي.",
  };

  it("ورقة demo (مختومة أو قديمة بـmeta): التنبيه ظاهر في .tex", () => {
    const stamped = assessmentContentSchema.parse({ ...content, paperSource: "demo", meta_info: demoMeta });
    expect(assessmentToTex(stamped)).toContain("ورقة تجريبية");

    const legacy = assessmentContentSchema.parse({ ...content, meta_info: demoMeta });
    expect(assessmentToTex(legacy)).toContain("ورقة تجريبية");
  });

  it("ورقة ai: لا تنبيه تجريبي في .tex", () => {
    const ai = assessmentContentSchema.parse({
      ...content, paperSource: "ai",
      provenance: { generator: "semester_exam", model: "mock-model-1" },
      meta_info: { provider: "mock-provider", model: "mock-model-1" },
    });
    expect(assessmentToTex(ai)).not.toContain("ورقة تجريبية");
  });
});
