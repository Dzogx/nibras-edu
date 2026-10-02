import { describe, expect, it } from "vitest";
import { buildCreativeSituationPrompt, creativeSituationSchema } from "./creative-situation";
import type { LessonMeta } from "@/schemas/lesson";
import type { SituationExtended } from "@/schemas/curriculum";

const meta = {
  country: "الجزائر", cycle: "التعليم المتوسط", level: "السنة الأولى متوسط",
  subject: "التربية المدنية", unit: "3", sequence: "", title: "سلطات الدولة الجزائرية",
  domain: "", durationMin: 120,
} as LessonMeta;

const kb = {
  situationNumber: 2, situationTitle: "سلطات الدولة الجزائرية", isIntegration: false,
  duration: "02 سا", competency: "يكشف عن تكامل السلطات", compositeCompetency: "خ",
  resources: [], learningElements: [], sources: [], activity: "", relation: "",
  sourceRef: "", verifiedFrom: "",
  concepts: ["السلطة التنفيذية", "البرلمان"],
  instructions: { first: { text: "ت", supports: "س", knowledge: "رئيس الجمهورية ينتخبه الشعب لمدة 5 سنوات" } },
  problemSituation: { global: "في جلسة حوار تلفزيونية حول التعديل الدستوري لعام 2016 قال أحد المتدخلين...", partial: "يعتقد بعض زملائك أن استقلالية السلطات تعني القطيعة..." },
} as unknown as SituationExtended;

describe("الوضعيات الإبداعية (قرار الأستاذ 2026-10-02)", () => {
  it("المطالبة توسم المذكرة للاستئناس وتحظر النسخ", () => {
    const p = buildCreativeSituationPrompt(meta, kb);
    expect(p.user).toContain("للاستئناس فقط — ممنوع نسخه");
    expect(p.system).toContain("لا تنسخ المثال المرجعي");
    expect(p.system).toContain("لا تخترع أرقامًا");
    expect(p.user).toContain("2016"); /* الأرقام المسموحة من المضامين فقط */
  });
  it("المخطط يرفض وضعيات قصيرة", () => {
    expect(creativeSituationSchema.safeParse({ global: "قصير", partial: "ق" }).success).toBe(false);
    expect(creativeSituationSchema.safeParse({ global: "وضعية انطلاقية كاملة بسياق حياتي جزائري ينتهي بسؤال", partial: "وضعية جزئية ممهدة تكفي لبناء أول مرحلة تعلمية" }).success).toBe(true);
  });
});
