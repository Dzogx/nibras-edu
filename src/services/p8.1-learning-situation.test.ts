import { describe, expect, it } from "vitest";

/* ============================================================
 * P8.1 — اختبارات سلوكية: تحسين الوضعيات التعليمية التعلمية
 * 1. العنوان = عنوان الدرس الرسمي (لا عنوانًا مخترعًا من السياق)
 * 2. عناصر المنتوج المقترح (productElements) في المخطط والموجّه
 * 3. الربط بالجدول الأسبوعي (timetableContext)
 * 4. توافق خلفي: الوضعيات القديمة بلا الحقول الجديدة تصلح
 * ============================================================ */

import { learningSituationContentSchema } from "@/schemas/learning-situation";
import { buildLearningSituationPrompt } from "@/prompts/resources";

const ANCHOR = {
  level: "السنة الرابعة متوسط",
  subject: "التاريخ",
  unit: "التاريخ الوطني",
  lessonTitle: "الثورة التحريرية 1954",
};

describe("P8.1 — المخطط: توافق خلفي + حقول جديدة", () => {
  it("وضعية قديمة (بلا productElements/timetableContext) تُقبل وتستكمل", () => {
    const old = learningSituationContentSchema.safeParse({
      docType: "learning_situation",
      title: "الثورة التحريرية 1954",
      context: "سياق واقعي طويل بما يكفي لاجتياز الحد الأدنى المطلوب في المخطط",
      problem: "المشكلة الدافعة للتعلم",
      instruction: "حدد أسباب اندلاع الثورة التحريرية من الوثيقة",
      expectedOutput: "جدول معطيات",
      objectives: [],
      competency: "",
      durationMin: 30,
      successCriteria: [],
      meta_info: {},
    });
    expect(old.success).toBe(true);
    expect(old.success && old.data.productElements).toEqual([]);
    expect(old.success && old.data.timetableContext).toBeUndefined();
  });

  it("وضعية جديدة بالحقول كاملة تُقبل", () => {
    const enriched = learningSituationContentSchema.safeParse({
      docType: "learning_situation",
      title: "الثورة التحريرية 1954",
      context: "في ذكرى اندلاع الثورة التحريرية بثت القناة الأرضية شريطا وثائقيا حولها",
      problem: "المشكلة الدافعة للتعلم حول ظروف الثورة",
      instruction: "علل الظروف التي أحاطت باندلاع الثورة",
      expectedOutput: "خلاصة تركيبية تلخص ظروف الثورة ومنجزاتها",
      productElements: ["جدول معطيات", "فقرة تحليلية", "خريطة مبسطة"],
      timetableContext: { section: "4/1", day: "الأحد", timeSlot: "08:00-09:00" },
      objectives: [],
      competency: "",
      durationMin: 30,
      successCriteria: [],
      meta_info: {},
    });
    expect(enriched.success).toBe(true);
    expect(enriched.success && enriched.data.productElements).toHaveLength(3);
    expect(enriched.success && enriched.data.timetableContext?.section).toBe("4/1");
  });
});

describe("P8.1 — الموجّه: العنوان من الدرس + المنتوج + الجدول", () => {
  it("يطلب العنوان = عنوان الدرس الرسمي ويمنع الاختراع من السياق", () => {
    const p = buildLearningSituationPrompt({ anchor: ANCHOR });
    expect(p.user).toContain("**العنوان = عنوان الدرس الرسمي «الثورة التحريرية 1954»**");
    expect(p.user).toContain('"title": "«الثورة التحريرية 1954»"');
    expect(p.user).not.toContain("عنوان الوضعية (من واقع المتعلم)");
  });

  it("يطلب عناصر المنتوج المقترح (2-4 عناصر قابلة للتقويم)", () => {
    const p = buildLearningSituationPrompt({ anchor: ANCHOR });
    expect(p.user).toContain("productElements");
    expect(p.user).toContain("عناصر المنتوج المقترح");
    expect(p.user).toContain("2 إلى 4 عناصر");
  });

  it("مع سياق الجدول: يمرر القسم/اليوم/الحصة ويطلب الصياغة بضمير القسم", () => {
    const p = buildLearningSituationPrompt({
      anchor: ANCHOR,
      timetableContext: { section: "4/1", day: "الأحد", timeSlot: "08:00-09:00" },
    });
    expect(p.user).toContain("القسم: 4/1");
    expect(p.user).toContain("اليوم: الأحد");
    expect(p.user).toContain("الحصة: 08:00-09:00");
    expect(p.user).toContain("ضمير المتعلمين في هذا القسم");
  });

  it("بلا جدول: لا قسم ولا يوم — الوضعية تُولَّد بلا قيد", () => {
    const p = buildLearningSituationPrompt({ anchor: ANCHOR, timetableContext: null });
    expect(p.user).not.toContain("القسم:");
    expect(p.user).not.toContain("اليوم:");
  });
});
