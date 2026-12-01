import { describe, expect, it } from "vitest";
import {
  allocateRubric,
  criteriaFor,
  scoringGridLines,
  withScoringGrid,
  SIMPLE_CRITERIA,
  REASONING_CRITERIA,
  INTEGRATION_CRITERIA,
  MATCHING_CRITERIA,
  perRowSplit,
  rewriteMatchingSplit,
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
  it("جدول التصنيف ⇒ معايير التصنيف (لا معايير التعليل)", () => {
    expect(criteriaFor({ type: "matching" })).toBe(MATCHING_CRITERIA);
    expect(MATCHING_CRITERIA.map((c) => c.name).join("|")).toContain("معيار التصنيف");
  });
  it("التعليل ⇒ معايير التعليل الثلاثة", () => {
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

/* ============================================================
 * سلم المطابقة بالعلامة الحقيقية (جولة 2026‑10‑17ب)
 *
 * العيب المقيس: 31 جدولًا في الحزمة كان سلمها «0.33 لكل مطابقة» ثابتةً،
 * وعلامة السؤال 2 أو 2.5 ⇒ مجموع السلم 0.99 أو 1.32. الأستاذ الذي يتبع
 * السلم المطبوع يمنح نصف العلامة. القاعدة الآن: قيمة الصفّ × الصفوف =
 * علامة السؤال، والصفّ الأخير يستوعب فارق التقريب.
 * ============================================================ */
describe("سلم المطابقة", () => {
  it("قيمة الصفّ × عدد الصفوف = العلامة لكل تركيبة ممكنة", () => {
    for (const points of [1, 1.5, 2, 2.5, 3, 4]) {
      for (const rows of [3, 4, 5]) {
        const line = perRowSplit(points, rows)!;
        const unit = Number(line.match(/([\d.]+) ن لكل مطابقة/)![1]);
        const rest = Number(line.match(/الصفّ الأخير ([\d.]+) ن/)?.[1] ?? unit);
        const sum = Math.round((unit * (rows - 1) + rest) * 100) / 100;
        expect(Math.abs(sum - points), `${points}/${rows}: ${line}`).toBeLessThanOrEqual(0.01);
      }
    }
  });

  it("لا سطر سلم لعلامة صفر أو صفوف صفر", () => {
    expect(perRowSplit(0, 3)).toBeNull();
    expect(perRowSplit(2, 0)).toBeNull();
  });

  it("إعادة الكتابة تحذف السطر القديم ولا تُكرّره", () => {
    const old = "التصنيف الصحيح:\n• «أ» ← «ب»\nتوزيع العلامة: 0.33 لكل مطابقة صحيحة.";
    const once = rewriteMatchingSplit(old, 2, 3);
    const twice = rewriteMatchingSplit(once, 2, 3);
    expect(twice).toBe(once);
    expect(twice).not.toContain("0.33");
    expect(twice.match(/لكل مطابقة/g)).toHaveLength(1);
    expect(twice).toContain("مجموعها 2 ن");
  });
});
