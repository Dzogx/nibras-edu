import { describe, expect, it } from "vitest";
import { buildRemediationPrompt } from "./remediation";
import type { LessonMeta } from "@/schemas/lesson";

const meta: LessonMeta = {
  country: "الجزائر",
  cycle: "التعليم المتوسط",
  level: "السنة الرابعة متوسط",
  subject: "التاريخ",
  unit: "الوثائق التاريخية",
  sequence: "دراسة نقدية لرسالة بولينياك",
  domain: "",
  title: "دراسة نقدية لرسالة بولينياك",
  durationMin: 55,
  learnerCount: 42,
};

const input = {
  meta,
  diagnosis: {
    count: 12,
    avgMaxPoints: 20,
    criteriaAvgs: [
      { key: "relevance", label: "الوجاهة (مطابقة الإجابة للمطلوب)", avg: 2.5, max: 5 },
      { key: "tools", label: "الاستعمال السليم لأدوات المادة", avg: 4, max: 5 },
      { key: "coherence", label: "الانسجام (التسلسل واللغة)", avg: 3.6, max: 5 },
      { key: "mastery", label: "الإتقان (الاكتمال والشكل)", avg: 3.4, max: 5 },
    ],
    weakest: "الوجاهة (مطابقة الإجابة للمطلوب)",
    weakCount: 4,
    notes: ["الخروج عن المطلوب في الوضعية الإدماجية"],
    assessmentTitle: "التقويم المرحلي",
  },
  keyTerms: [{ term: "الوثيقة الأولية", definition: "وثيقة معاصرة للحدث" }],
  competencyTarget: "التعامل مع الوثائق",
  questions: [{ text: "عرّف الوثيقة الأولية", answer: "وثيقة صدرت عن معاصر", points: 2 }],
};

describe("توجيه مذكرة المعالجة", () => {
  it("يضم التشخيص الحقيقي: الأعداد وأضعف معيار والمتعثرين", () => {
    const prompt = buildRemediationPrompt(input);
    expect(prompt.user).toContain("12");
    expect(prompt.user).toContain("4 من 12");
    expect(prompt.user).toContain("الوجاهة (مطابقة الإجابة للمطلوب)");
    expect(prompt.user).toContain("الأضعف");
    expect(prompt.user).toContain("«التقويم المرحلي»");
  });

  it("يضم مفاهيم الدرس وأسئلة التقييم وملاحظات المصحح", () => {
    const prompt = buildRemediationPrompt(input);
    expect(prompt.user).toContain("الوثيقة الأولية");
    expect(prompt.user).toContain("عرّف الوثيقة الأولية");
    expect(prompt.user).toContain("الخروج عن المطلوب");
  });

  it("قواعد المعالجة صارمة: لا أسماء ولغة مشجعة واستهداف الضعف", () => {
    const prompt = buildRemediationPrompt(input);
    expect(prompt.user).toContain("لا أسماء تلاميذ");
    expect(prompt.user).toContain("فرصة لا عقاب");
    expect(prompt.user).toContain("معالجة");
  });
});
