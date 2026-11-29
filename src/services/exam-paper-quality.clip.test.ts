import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { clip } from "./exam-paper-quality";

/* ============================================================
 * رسائل التدقيق نفسها لا تُشوَّه.
 *
 * الصورة المرصودة: «الت التربية المدنية». مصدرها أن clip() كانت تقصّ
 * النص عند حدّ الحرف:
 *   clip("التقويم التحصيلي في مادة: التربية المدنية", 30)
 *   → "التقويم التحصيلي في مادة: الت…"
 * فيظهر «الت» كأنه اسم مادة مبتور، ويظنّ قارئ الرسالة أن العيب في الورقة.
 *
 * اختبار أول مرّ على الكود المعطوب والعامل معًا فلم يحرس شيئًا؛
 * ثم قُرئ clip مباشرة وشُغّل على كل سقف من 10 إلى 120.
 * ============================================================ */

const TITLE = "التقويم التحصيلي في مادة: التربية المدنية — السنة الأولى من التعليم المتوسط";

/**
 * الفحص الصحيح: هل آخر كلمة في المقتطَع بادئةُ كلمةٍ أطول في النص الأصلي؟
 * «الت» قبل «التربية» = جزء كلمة. «في» قبل «في» = كلمة تامة.
 */
function endsMidWord(out: string, original: string): boolean {
  if (!out.endsWith("…")) return false;
  const inner = out.slice(0, -1).trimEnd();
  const last = inner.split(" ").pop() ?? "";
  if (!last) return false;
  /* حدّ الكلمة العربية: حروف فقط. «مادة» قبل «مادة:» ليست بترًا،
     لأن النقطتين ليستا من الكلمة. */
  const pattern = new RegExp(
    `${last.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[\\u0621-\\u064A]{1,}`,
    "g",
  );
  for (const m of original.matchAll(pattern)) {
    if (m[0].length > last.length) return true;
  }
  return false;
}

describe("clip — لا كلمة مبتورة في أي رسالة تدقيق", () => {
  it("الحالة المرصودة: max=30 لا تُنتج «…مادة: الت…»", () => {
    const out = clip(TITLE, 30);
    expect(out).not.toBe("التقويم التحصيلي في مادة: الت…");
    expect(endsMidWord(out, TITLE)).toBe(false);
  });

  it("لا قطع في وسط كلمة عند أي سقف من 10 إلى 120", () => {
    const bad: string[] = [];
    for (let max = 10; max <= 120; max++) {
      const out = clip(TITLE, max);
      if (endsMidWord(out, TITLE)) bad.push(`max=${max}: «${out}»`);
    }
    expect(bad).toEqual([]);
  });

  it("النص الأقصر من السقف يبقى كما هو", () => {
    expect(clip("التقويم الأول", 160)).toBe("التقويم الأول");
  });

  it("لا ينتهي بعلامة ترقيم معلّقة قبل القطع", () => {
    for (let max = 10; max <= 120; max++) {
      const out = clip(TITLE, max);
      if (!out.endsWith("…")) continue;
      expect(out.slice(0, -1), `max=${max}`).not.toMatch(/[،؛:\-–—]\s*$/);
    }
  });

  it("العيب القديم لا يعود: لا قصّ حرفي في المصدر", () => {
    const src = readFileSync("src/services/exam-paper-quality.ts", "utf8");
    expect(src).not.toMatch(/t\.length > max \? `\$\{t\.slice\(0, max - 1\)\}…`/);
    expect(src).toContain('lastIndexOf(" ")');
  });
});
