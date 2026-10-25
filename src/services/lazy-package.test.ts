/**
 * اختبارات PR-lazy-generation — التوليد الكسول.
 *
 * الوحدة نقية (بلا IO) فالاختبارات تغطي المنطق كاملًا:
 * ما الذي يُؤجَّل، وكيف تُحترم اختيارات الأستاذ، وكيف يُفرَّغ المنتظر.
 */
import { describe, it, expect } from "vitest";
import {
  clearPending,
  computePendingResources,
  DEFERRED_STAGES,
  isOnDemandType,
  ON_DEMAND_TYPES,
  stageEnabled,
  type PackageResourceFlags,
} from "./lazy-package";
import { lessonPackageInputSchema } from "@/schemas/lesson";

const ALL_FLAGS: PackageResourceFlags = {
  lessonPlan: true,
  activeCard: true,
  mindMap: true,
  activities: true,
  formative: true,
  exam: true,
  rubric: true,
  summaryKeyTerms: true,
};
const NO_FLAGS: PackageResourceFlags = {
  lessonPlan: false,
  activeCard: false,
  mindMap: false,
  activities: false,
  formative: false,
  exam: false,
  rubric: false,
  summaryKeyTerms: false,
};

describe("computePendingResources — ما الذي يُؤجَّل", () => {
  it("1. lazy + كل الأعلام → الأنواع الخمسة المؤجَّلة", () => {
    expect(computePendingResources(ALL_FLAGS, true)).toEqual([
      "active_card",
      "activities",
      "assessment",
      "mind_map",
      "rubric",
    ]);
  });

  it("2. lazy=false → لا منتظر (السلوك السابق: الحزمة كاملة)", () => {
    expect(computePendingResources(ALL_FLAGS, false)).toEqual([]);
  });

  it("3. يحترم ما لم يطلبه الأستاذ — لا يُؤجَّل ما لم يُطلب", () => {
    const p = computePendingResources({ ...ALL_FLAGS, mindMap: false, rubric: false }, true);
    expect(p).not.toContain("mind_map");
    expect(p).not.toContain("rubric");
    expect(p).toEqual(["active_card", "activities", "assessment"]);
  });

  it("4. التقويم بنوعيه يُسجَّل مرة واحدة «assessment» لا مرتين", () => {
    const both = computePendingResources({ ...ALL_FLAGS, formative: true, exam: true }, true);
    expect(both.filter((t) => t === "assessment")).toHaveLength(1);
    const formativeOnly = computePendingResources({ ...ALL_FLAGS, exam: false }, true);
    expect(formativeOnly).toContain("assessment");
    const examOnly = computePendingResources({ ...ALL_FLAGS, formative: false }, true);
    expect(examOnly).toContain("assessment");
  });

  it("5. لا تقويم مطلقًا → لا «assessment» في المنتظر", () => {
    const p = computePendingResources({ ...ALL_FLAGS, formative: false, exam: false }, true);
    expect(p).not.toContain("assessment");
  });

  it("6. المذكرة والأهداف ليستا من المنتظر أبدًا (هما «فورًا»)", () => {
    const p = computePendingResources(ALL_FLAGS, true);
    expect(p).not.toContain("lesson_plan");
    expect(p).not.toContain("objectives");
    expect(p).not.toContain("summaryKeyTerms");
  });

  it("7. لا أعلام مطلقًا → لا منتظر", () => {
    expect(computePendingResources(NO_FLAGS, true)).toEqual([]);
  });

  it("8. كل منتظر هو من المراحل المؤجَّلة المعلَنة (لا تسريب)", () => {
    const p = computePendingResources(ALL_FLAGS, true);
    for (const t of p) expect(DEFERRED_STAGES as readonly string[]).toContain(t);
  });
});

describe("stageEnabled — قرار التنفيذ أو التأجيل", () => {
  it("9. lazy + مطلوب → مؤجَّل (false)", () => {
    expect(stageEnabled(true, true)).toBe(false);
  });

  it("10. غير lazy + مطلوب → يُنفَّذ (السلوك السابق محفوظ)", () => {
    expect(stageEnabled(false, true)).toBe(true);
  });

  it("11. غير مطلوب → لا يُنفَّذ مهما كان الوضع", () => {
    expect(stageEnabled(true, false)).toBe(false);
    expect(stageEnabled(false, false)).toBe(false);
  });
});

describe("clearPending — تفريغ المنتظر بعد التوليد", () => {
  it("12. يزيل النوع المولَّد ويُبقى الباقي", () => {
    const before = ["active_card", "activities", "assessment", "mind_map", "rubric"];
    expect(clearPending(before, "mind_map")).toEqual([
      "active_card",
      "activities",
      "assessment",
      "rubric",
    ]);
  });

  it("13. يقبل قائمة (تفريغ جماعي)", () => {
    expect(clearPending(["a", "b", "c"], ["a", "c"])).toEqual(["b"]);
  });

  it("14. القائمة الكاملة تُفرَّغ إلى [] (لا null غامض)", () => {
    expect(clearPending(["mind_map"], "mind_map")).toEqual([]);
  });

  it("15. null/undefined مدخلات آمنة → []", () => {
    expect(clearPending(null, "mind_map")).toEqual([]);
    expect(clearPending(undefined, "mind_map")).toEqual([]);
  });

  it("16. idempotent — إزالة نوع غير موجود لا تغيّر شيئًا", () => {
    const before = ["active_card", "rubric"];
    expect(clearPending(before, "mind_map")).toEqual(before);
  });

  it("17. دورة كاملة: تفريغ نوع بنوع ينتهي بقائمة فارغة", () => {
    let pending = computePendingResources(ALL_FLAGS, true);
    expect(pending).toHaveLength(5);
    for (const t of [...pending]) {
      pending = clearPending(pending, t) ?? [];
    }
    expect(pending).toEqual([]);
  });
});

describe("ON_DEMAND_TYPES — حارس المسار الجديد", () => {
  it("18. الأنواع الستة المسموحة، والمذكرة ليست منها", () => {
    expect(ON_DEMAND_TYPES).toHaveLength(6);
    for (const t of ["active_card", "activities", "assessment", "mind_map", "rubric", "learning_situation"])
      expect(isOnDemandType(t)).toBe(true);
    expect(isOnDemandType("lesson_plan")).toBe(false);
    expect(isOnDemandType("objectives")).toBe(false);
    expect(isOnDemandType("")).toBe(false);
    expect(isOnDemandType("../../etc")).toBe(false);
  });
});

describe("المخطط — علم lazy", () => {
  const baseMeta = {
    country: "الجزائر",
    cycle: "التعليم المتوسط",
    level: "السنة الرابعة متوسط",
    subject: "التاريخ",
    unit: "التاريخ الوطني",
    title: "الاحتلال الفرنسي ومقاومته",
    durationMin: 55,
  };

  it("19. الافتراضي true — الحزمة الجديدة كسولة ما لم يُطلب خلافه", () => {
    const p = lessonPackageInputSchema.parse({ meta: baseMeta });
    expect(p.lazy).toBe(true);
  });

  it("20. lazy=false صريح يُحترم (مسارات الدفعات والتقييم)", () => {
    const p = lessonPackageInputSchema.parse({ meta: baseMeta, lazy: false });
    expect(p.lazy).toBe(false);
  });

  it("21. قيمة غير منطقية تُرفض", () => {
    expect(
      lessonPackageInputSchema.safeParse({ meta: baseMeta, lazy: "نعم" }).success,
    ).toBe(false);
  });

  it("22. بقية المخطط لم يتأثر (توافق رجعي)", () => {
    const p = lessonPackageInputSchema.parse({ meta: baseMeta });
    expect(p.resources).toEqual({
      lessonPlan: true,
      activeCard: true,
      mindMap: true,
      activities: true,
      formative: true,
      exam: true,
      rubric: true,
      summaryKeyTerms: true,
    });
    expect(p.objectivesMode).toBe("auto");
  });
});
