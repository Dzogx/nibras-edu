import { describe, expect, it } from "vitest";
import {
  allocateRubric,
  criteriaFor,
  scoringGridLines,
  withScoringGrid,
  SIMPLE_CRITERIA,
  REASONING_CRITERIA,
  INTEGRATION_CRITERIA,
} from "./exam-rubric";

/* ============================================================
 * شبكة التصحيح الرقمية (tgm155)
 *
 * العيب الذي وُلدت الوحدة لأجله: أوراق الاختبار تُطبع بمفتاح إجابة بلا
 * سلم رقمي، فتظهر في ورقة المراجعة «5 سؤالًا بلا سلم تنقيط» ولا شيء
 * يُفعل. القيود المقيسة هنا:
 *   1) مجموع التوزيع = علامة السؤال بالضبط (وإلا صار VE-05 عيبًا حتميًا).
 *   2) لا معيار تحت 0.5 ن (أدنى وحدة في الشبكة الرسمية).
 *   3) الصيغة تُقرأ بـ`rubricPoints` في المدقّق: رقم ثم «ن».
 *   4) السلم المكتوب مسبقًا لا يُستبدل ولا يُضاعف.
 * ============================================================ */

const RATION = [2, 1, 1];

describe("توزيع العلامة", () => {
  it("المجموع = علامة السؤال لكل علامة ممكنة (0.5 إلى 20)", () => {
    for (let p = 0.5; p <= 20; p += 0.5) {
      const alloc = allocateRubric(p, RATION);
      const sum = alloc.reduce((a, b) => a + b, 0);
      expect(Math.abs(sum - p), `علامة ${p}: ${alloc.join("+")} = ${sum}`).toBeLessThan(1e-9);
    }
  });

  it("لا معيار ينزل تحت نصف نقطة", () => {
    for (const p of [0.5, 1, 1.5, 2, 3]) {
      for (const w of [[1], [1, 1], [2, 1, 1], [1, 1, 1, 1]]) {
        for (const v of allocateRubric(p, w)) expect(v).toBeGreaterThanOrEqual(0.5);
      }
    }
  });

  it("أوزان الشبكة الرسمية: الملاءمة والاستعمال أثقل من الانسجام والإتقان", () => {
    expect(INTEGRATION_CRITERIA).toHaveLength(4);
    expect(INTEGRATION_CRITERIA[0]!.weight).toBeGreaterThan(INTEGRATION_CRITERIA[2]!.weight);
    expect(INTEGRATION_CRITERIA.map((c) => c.name).join("|")).toContain("الملاءمة");
  });
});

describe("اختيار المعايير", () => {
  it("الوضعية الإدماجية ⇒ معايير الشبكة الأربعة", () => {
    expect(criteriaFor({ type: "integration" })).toBe(INTEGRATION_CRITERIA);
    expect(criteriaFor({ part: 2, type: "short" })).toBe(INTEGRATION_CRITERIA);
  });
  it("التصنيف والتعليل ⇒ معايير التعليل الثلاثة", () => {
    expect(criteriaFor({ type: "matching" })).toBe(REASONING_CRITERIA);
    expect(criteriaFor({ type: "short", instruction: "علّل اختيارك" })).toBe(REASONING_CRITERIA);
    expect(criteriaFor({ type: "short", instruction: "خذ موقفًا معلَّلًا" })).toBe(REASONING_CRITERIA);
  });
  it("التعريف والاسترجاع ⇒ معياران فقط", () => {
    expect(criteriaFor({ type: "short", instruction: "عرّف المصطلحين" })).toBe(SIMPLE_CRITERIA);
  });
});

describe("الصيغة المطبوعة", () => {
  it("كل سطر يحمل رقمًا قبل «ن» — يقرأه rubricPoints", () => {
    const q = { type: "short", points: 3, instruction: "عرّف المصطلحين" };
    const lines = scoringGridLines(q);
    expect(lines).toHaveLength(2);
    for (const l of lines) expect(l).toMatch(/\d+(?:[.,]\d+)?\s*ن/);
  });

  it("لا يُضاف سلم إن كتبه المزوّد بنفسه", () => {
    const written = "الملاءمة (2ن) + الانسجام (1ن)";
    expect(withScoringGrid(written, { points: 3 })).toBe(written);
  });

  it("يُضاف السلم بعد الجواب الأصلي بلا حذفه", () => {
    const out = withScoringGrid("موقف معلَّل بموردين.", { type: "short", points: 3, instruction: "خذ موقفًا" });
    expect(out).toContain("موقف معلَّل بموردين.");
    expect(out).toContain("توزيع العلامة");
    const nums = [...out.matchAll(/(\d+(?:[.,]\d+)?)\s*ن(?![\u0621-\u064A])/g)].map((m) => Number(m[1]));
    expect(nums.reduce((a, b) => a + b, 0)).toBe(3);
  });

  it("يُصرَّح بأن التوزيع افتراضي (لا يُنسب إلى مضمون السؤال)", () => {
    const out = withScoringGrid("", { points: 2 });
    expect(out).toContain("افتراضي");
  });
});
