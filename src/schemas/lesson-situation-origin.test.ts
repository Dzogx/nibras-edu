import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { lessonMetaSchema, lessonPlanContentSchema } from "./lesson";

/* ============================================================
 * حارس انسجام وسم مصدر الوضعية (situationOrigin)
 * ------------------------------------------------------------
 * ما حدث فعلًا (قِيس في الإنتاج 2026-10-12 بـ scripts/doc-parse-audit.ts):
 * generation.ts يكتب "memo-fallback" سقوطًا كريمًا، ومخطط المحتوى يقبله،
 * لكن lessonMetaSchema كان يرفضه — وcontent.meta يُحلَّل به. النتيجة:
 * 58 من 183 مذكرة مخزونة لا تُطبع (500 في المذكرة اليومية، ZodError في
 * وثائق القسم الثلاث). هذا الاختبار يربط الكود الذي يكتب بالمخطط الذي يقرأ:
 * أي قيمة جديدة تُكتب ولا يقبلها المخطط = اختبار أحمر قبل النشر.
 * ============================================================ */

/** كل قيمة حرفية يسندها محرك التوليد إلى situationOrigin */
function writtenValues(): string[] {
  const src = readFileSync(resolve(__dirname, "../services/generation.ts"), "utf8");
  const out = new Set<string>();
  for (const m of src.matchAll(/situationOrigin\s*=\s*"([a-z-]+)"/g)) if (m[1]) out.add(m[1]);
  /* القيم المرجعية في محتوى المذكرة النموذجية تُكتب أيضًا */
  const sample = readFileSync(resolve(__dirname, "../lib/sample-lesson.ts"), "utf8");
  for (const m of sample.matchAll(/situationOrigin:\s*"([a-z-]+)"/g)) if (m[1]) out.add(m[1]);
  return [...out];
}

const baseMeta = {
  country: "الجزائر",
  cycle: "التعليم المتوسط",
  level: "السنة الرابعة متوسط",
  subject: "التاريخ",
  unit: "المقطع 1: التاريخ الوطني",
  title: "مراحل الثورة التحريرية",
  durationMin: 60,
};

describe("انسجام وسم مصدر الوضعية بين الكود والمخطط", () => {
  const values = writtenValues();

  it("يقرأ القيم المكتوبة فعلًا في الكود (لا اختبار فارغ)", () => {
    expect(values.length).toBeGreaterThanOrEqual(3);
    expect(values).toContain("creative");
    expect(values).toContain("memo");
    expect(values).toContain("memo-fallback");
  });

  it.each(["creative", "memo", "memo-fallback"] as const)(
    "lessonMetaSchema يقبل meta.situationOrigin = %s",
    (value) => {
      expect(lessonMetaSchema.safeParse({ ...baseMeta, situationOrigin: value }).success).toBe(true);
    },
  );

  it("كل قيمة يكتبها المحرك يقبلها مخطط المعلومات ومخطط المحتوى معًا", () => {
    for (const v of values) {
      const meta = lessonMetaSchema.safeParse({ ...baseMeta, situationOrigin: v });
      expect(meta.success, `lessonMetaSchema رفض "${v}"`).toBe(true);
      const plan = lessonPlanContentSchema.safeParse({
        meta: { ...baseMeta, situationOrigin: v },
        competency: { target: "كفاءة المادة", finals: ["مركب نهائي"], components: ["مركب مكوّن"] },
        objectives: { cognitive: [{ text: "هدف معرفي واحد" }], skill: [{ text: "هدف مهاري واحد" }], affective: [{ text: "هدف قيمي واحد" }] },
        phases: [{ title: "مرحلة الانطلاق", durationMin: 10 }],
        situationOrigin: v,
      });
      expect(plan.success, `lessonPlanContentSchema رفض "${v}": ${JSON.stringify(plan.success ? "" : plan.error.issues.slice(0, 1))}`).toBe(true);
    }
  });

  it("المخططان يتفقان على نفس مجموعة القيم (لا انحراف صامت)", () => {
    const metaValues = (lessonMetaSchema.shape.situationOrigin.unwrap() as { options: string[] }).options;
    const planValues = (lessonPlanContentSchema.shape.situationOrigin.unwrap() as { options: string[] }).options;
    expect([...metaValues].sort()).toEqual([...planValues].sort());
  });

  it("مذكرة مخزونة بالوسم memo-fallback تُحلَّل كاملة (حالة الإنتاج التي انكسرت)", () => {
    const stored = {
      meta: { ...baseMeta, situationOrigin: "memo-fallback" },
      competency: { target: "كفاءة المادة", finals: ["مركب نهائي"], components: ["مركب مكوّن"] },
      objectives: { cognitive: [{ text: "هدف معرفي واحد" }], skill: [{ text: "هدف مهاري واحد" }], affective: [{ text: "هدف قيمي واحد" }] },
      phases: [{ title: "مرحلة الانطلاق", durationMin: 10 }],
      dailyMemo: { entrySituation: "وضعية ميدانية مشكلة من سياق المذكرة" },
    };
    const res = lessonPlanContentSchema.safeParse(stored);
    expect(res.success).toBe(true);
  });
});
