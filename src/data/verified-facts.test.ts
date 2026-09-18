import { describe, expect, it } from "vitest";
import { VERIFIED_FACTS, verifiedFactsPromptSection, checkFacts } from "./verified-facts";
import { buildLessonPlanPrompt } from "@/prompts/lesson-plan";
import { objectivesDemo, competencyDemo } from "@/lib/ai/demo-engine";
import { topStrategyForMeta } from "@/lib/strategies/recommend";
import type { LessonMeta } from "@/schemas/lesson";

/* ============================================================
 * بنك الحقائق الموثقة — صمام الأمان ضد أخطاء الذكاء الاصطناعي
 * ============================================================ */

describe("بنك الحقائق الموثقة", () => {
  it("يضم أكثر من 30 حقيقة موثقة", () => {
    expect(VERIFIED_FACTS.length).toBeGreaterThanOrEqual(30);
  });

  it("قسم الموجّه يشمل الحقائق ويرفض الأخطاء الشائعة", () => {
    const section = verifiedFactsPromptSection("التاريخ");
    expect(section).toContain("بيان أول نوفمبر 1954");
    expect(section).toContain("**1954**");
    expect(section).toContain("ليس: 1919"); /* الخطأ الشائع يُذكر صراحة للرفض */
    expect(section).toContain("ممنوع منعًا باتًا اختراع أي تاريخ");
  });

  it("الفاحص يلتقط الخطأ الفادح (1919 بدل 1954)", () => {
    const badText = "صدر بيان أول نوفمبر في عام 1919 داعيًا إلى الثورة";
    const errors = checkFacts(badText);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0]!.expected).toBe("1954");
    expect(errors[0]!.found).toBe("1919");
  });

  it("الفاحص لا يشعر على النص الصحيح", () => {
    const goodText = "صدر بيان أول نوفمبر في عام 1954 داعيًا إلى الثورة التحريرية";
    expect(checkFacts(goodText)).toHaveLength(0);
  });
});

describe("حقن الحقائق في الموجّهات", () => {
  const meta: LessonMeta = {
    country: "الجزائر",
    cycle: "التعليم المتوسط",
    level: "السنة الرابعة متوسط",
    subject: "التاريخ",
    unit: "التاريخ الوطني",
    sequence: "الثورة التحريرية",
    domain: "",
    title: "الثورة التحريرية",
    situationType: "learning",
    situationKind: "cognitive",
    durationMin: 55,
    learnerCount: 32,
  };

  it("موجّه المذكرة يشمل الحقائق الموثقة", async () => {
    const objectives = objectivesDemo(meta);
    const competency = competencyDemo(meta);
    const strategy = topStrategyForMeta({ subject: meta.subject, level: meta.level, title: meta.title, unit: meta.unit, situationKind: "cognitive" }).strategy;
    const spec = await buildLessonPlanPrompt({ meta, objectives, competency, strategy });
    expect(spec.user).toContain("حقائق موثقة");
    expect(spec.user).toContain("**1954**");
    expect(spec.user).toContain("ليس: 1919");
  });
});
