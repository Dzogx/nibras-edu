import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { CONCEPT_DEFINITIONS } from "@/data/concept-definitions";

/* ============================================================
 * حراسة جودة بنك التعريفات المقتبسة.
 * الخلل المؤرخ 2026-10-17: السكربت كان يقصّ كل تعريف عند 150 حرفًا بعد
 * المصطلح بلا فحص لحدّ جملة أو كلمة، فانتهت 130 من 133 تعريفًا في وسط
 * كلمة («…معاهده الت»، «…يحدد موقع ال»)، ودخلت جملٌ من تصنيف الكفاءات
 * ووصف الوثائق بأنها «تعريفات». هذه الاختبارات تمنع الرجوع.
 * ============================================================ */

const defs = Object.entries(CONCEPT_DEFINITIONS);
const text = (d: { definition: string }) => d.definition.trim();

describe("بنك التعريفات — لا قطع في وسط كلمة ولا جمل غريبة", () => {
  it("لا تعريف ينتهي بكلمة مقطوعة (حرف أو حرفان معلّقان)", () => {
    const broken = defs.filter(([, d]) => {
      const t = text(d);
      const last = t.split(" ").pop() ?? "";
      const closed = /[.؟!…؛:,]$/.test(t);
      return !closed && last.length <= 2;
    });
    expect(broken.map(([k]) => k)).toEqual([]);
  });

  it("لا محارف تالفة من استخراج PDF", () => {
    const corrupt = defs.filter(([, d]) => /[\u0C80-\u0D7F\u0E00-\u0E7F\uFFFD]/.test(text(d)));
    expect(corrupt.map(([k]) => k)).toEqual([]);
  });

  it("لا تعريف يبدأ بنقطة أو علامة ترقيم", () => {
    const bad = defs.filter(([, d]) => /^[.،؛:•\-–—]/.test(text(d)));
    expect(bad.map(([k]) => k)).toEqual([]);
  });

  it("لا تعريف أطول من 220 حرفًا (سقف القراءة)", () => {
    const long = defs.filter(([, d]) => text(d).length > 220);
    expect(long.map(([k]) => k)).toEqual([]);
  });

  it("أغلب التعريفات تنتهي نهاية سليمة (≥70%)", () => {
    const closed = defs.filter(([, d]) => /[.؟!…]$/.test(text(d))).length;
    expect(closed / defs.length).toBeGreaterThanOrEqual(0.7);
  });

  it("جمل تصنيف الكفاءات ليست تعريفات", () => {
    const junk = defs.filter(([, d]) =>
      /المفاهيم الاساسيه|الكفاءه الشامله|وثائق تشكيلية/.test(text(d)),
    );
    expect(junk.map(([k]) => k)).toEqual([]);
  });

  it("السكربت يبدأ من المصطلح — لا يقتطع ما قبله", () => {
    const src = readFileSync("scripts/build-concept-definitions.mts", "utf8");
    // الخلل القديم: from = i - 90 ثم القصّ عند i+150
    expect(src).not.toContain("i - 90");
    expect(src).toContain("from = i;");
    // حارس حدّ الكلمة موجود
    expect(src).toContain("lastIndexOf(\" \")");
  });
});
