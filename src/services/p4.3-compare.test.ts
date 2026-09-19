import { describe, expect, it } from "vitest";

/* ============================================================
 * P4.3 — اختبارات سلوكية (2): مقارنة التحسن + حل لوحة الأثر
 * F. المقارنة (مشتركون، سلم /20، المعايير /5، المحتاجون للدعم)
 * G. لا تلاميذ مشتركين
 * H. بيانات تالفة
 * I. أسماء منسّقة (قاعدة الدفتر)
 * + عتبة الحكم التقني المعلنة
 * J/K. ربط تقويمات التحقق بختم السلسلة (لا تقويم عام كتقويم تحقق)
 * ============================================================ */

import {
  compareImprovement,
  resolveImpactComparisons,
  latestCorrectionRecords,
  normalizeStudentName,
  IMPROVEMENT_THRESHOLD,
  type RemediationSnapshot,
} from "@/services/class-diagnosis";

function cr(overrides: Record<string, unknown> = {}): Record<string, any> {
  return {
    id: `c-${Math.random().toString(36).slice(2, 8)}`,
    assessmentId: "before-1",
    assessmentTitle: "الفرض الكتابي 1",
    studentName: "أحمد",
    maxPoints: 20,
    result: {
      relevanceScore: 2,
      toolsScore: 2,
      coherenceScore: 2,
      masteryScore: 2,
      relevanceNote: "",
      toolsNote: "",
      coherenceNote: "",
      masteryNote: "",
      totalScore: 8,
      feedback: "",
      strengths: [],
      improvements: [],
      teacherPrivateNote: "",
    },
    createdAt: "2026-09-10T09:00:00.000Z",
    ...overrides,
  };
}

describe("P4.3-F — مقارنة التحسن (حتمية)", () => {
  it("F1. سيناريو القبول: قبل 7/20 ← بعد 13.3/20 = +6.3 والمتعثرون 3 ← 1", () => {
    const before = [
      cr({ studentName: "أمين", result: { ...cr().result, relevanceScore: 1, toolsScore: 3, coherenceScore: 3, masteryScore: 1, totalScore: 8 } }),
      cr({ studentName: "سارة", result: { ...cr().result, relevanceScore: 1, toolsScore: 3, coherenceScore: 3, masteryScore: 2, totalScore: 9 } }),
      cr({ studentName: "ياسين", result: { ...cr().result, relevanceScore: 1, toolsScore: 1, coherenceScore: 1, masteryScore: 1, totalScore: 4 } }),
    ];
    const after = [
      cr({ studentName: "أمين", assessmentId: "after-1", assessmentTitle: "تقويم التحقق", maxPoints: 10, createdAt: "2026-09-20T09:00:00.000Z", result: { ...cr().result, relevanceScore: 3, toolsScore: 2, coherenceScore: 2, masteryScore: 1, totalScore: 8 } }),
      cr({ studentName: "سارة", assessmentId: "after-1", assessmentTitle: "تقويم التحقق", maxPoints: 10, createdAt: "2026-09-20T09:01:00.000Z", result: { ...cr().result, relevanceScore: 3, toolsScore: 2, coherenceScore: 2, masteryScore: 0.5, totalScore: 7.5 } }),
      cr({ studentName: "ياسين", assessmentId: "after-1", assessmentTitle: "تقويم التحقق", maxPoints: 10, createdAt: "2026-09-20T09:02:00.000Z", result: { ...cr().result, relevanceScore: 2, toolsScore: 1, coherenceScore: 1, masteryScore: 0.5, totalScore: 4.5 } }),
    ];
    const cmp = compareImprovement([...before, ...after], "before-1", "after-1")!;
    expect(cmp.status).toBe("ok");
    expect(cmp.commonStudents).toBe(3);
    /* قبل: (8+9+4)/3 = 7 — بعد على /20: (16+15+9)/3 = 13.3 */
    expect(cmp.before!.avg20).toBe(7);
    expect(cmp.after!.avg20).toBe(13.3);
    expect(cmp.delta!.avg20).toBe(6.3);
    /* المحتاجون للدعم: قبل 3 (0.4، 0.45، 0.2) ← بعد 1 (ياسين 9/20 = 0.45) */
    expect(cmp.before!.weakCount).toBe(3);
    expect(cmp.after!.weakCount).toBe(1);
    expect(cmp.delta!.weakCount).toBe(2);
    expect(cmp.verdict).toBe("improved");
    /* لكل تلميذ: ياسين الأكبر تراجعًا ليس أولًا — الترتيب بالفرق تصاعديًا */
    expect(cmp.perStudent.map((s) => s.name)).toEqual(["سارة", "أمين", "ياسين"].sort((a, b) => {
      const d: Record<string, number> = { سارة: 6, أمين: 8, ياسين: 5 };
      return d[a]! - d[b]!;
    }));
  });

  it("F2. المعايير على سلم /5 مع دلتا لكل معيار وأضعف معيار لكل جهة", () => {
    const before = [
      cr({ studentName: "أ", result: { ...cr().result, relevanceScore: 1, toolsScore: 4, coherenceScore: 4, masteryScore: 4, totalScore: 13 } }),
    ];
    const after = [
      cr({ studentName: "أ", assessmentId: "after-1", maxPoints: 10, createdAt: "2026-09-20T09:00:00.000Z", result: { ...cr().result, relevanceScore: 4, toolsScore: 2, coherenceScore: 2, masteryScore: 2, totalScore: 10 } }),
    ];
    const cmp = compareImprovement([...before, ...after], "before-1", "after-1")!;
    /* قبل: الوجاهة 1/5 (الأضعف) — بعد: الوجاهة 8/5 محدودة بـ5 (تحسنت) */
    expect(cmp.before!.weakest.key).toBe("relevanceScore");
    expect(cmp.before!.criteriaAvgs[0]!.avg5).toBe(1);
    /* after: relevance 4 من سقف 2.5 (/10 ÷ 4) = 8 → محدودة عند 5 */
    expect(cmp.after!.criteriaAvgs[0]!.avg5).toBe(5);
    const relDelta = cmp.delta!.criteria.find((c) => c.key === "relevanceScore")!;
    expect(relDelta.delta5).toBe(4);
  });

  it("F3. عتبة الحكم التقني: +1 = تحسن، +0.9 = استقرار، −1 = تراجع", () => {
    expect(IMPROVEMENT_THRESHOLD).toBe(1);
    const data = [
      cr({ studentName: "أ", result: { ...cr().result, totalScore: 9.1 } }),
      cr({ studentName: "أ", assessmentId: "after-1", maxPoints: 10, createdAt: "2026-09-20T09:00:00.000Z", result: { ...cr().result, totalScore: 5.05 } }),
    ];
    const exact = compareImprovement(data, "before-1", "after-1")!;
    expect(exact.delta!.avg20).toBe(1);
    expect(exact.verdict).toBe("improved");

    const slightlyUnder = [
      cr({ studentName: "أ", result: { ...cr().result, totalScore: 9.05 } }),
      cr({ studentName: "أ", assessmentId: "after-1", maxPoints: 10, createdAt: "2026-09-20T09:00:00.000Z", result: { ...cr().result, totalScore: 5 } }),
    ];
    const under = compareImprovement(slightlyUnder, "before-1", "after-1")!;
    expect(under.verdict).toBe("stable");

    const worse = [
      cr({ studentName: "أ", result: { ...cr().result, totalScore: 15 } }),
      cr({ studentName: "أ", assessmentId: "after-1", maxPoints: 10, createdAt: "2026-09-20T09:00:00.000Z", result: { ...cr().result, totalScore: 5 } }),
    ];
    const regressed = compareImprovement(worse, "before-1", "after-1")!;
    expect(regressed.delta!.avg20).toBe(-5);
    expect(regressed.verdict).toBe("regressed");
  });

  it("F4. آخر تصحيح داخل كل تقويم هو المعتمد في المقارنة", () => {
    const data = [
      cr({ studentName: "أ", createdAt: "2026-09-10T09:00:00.000Z", result: { ...cr().result, totalScore: 4 } }),
      cr({ studentName: "أ", createdAt: "2026-09-11T09:00:00.000Z", result: { ...cr().result, totalScore: 12 } }),
      cr({ studentName: "أ", assessmentId: "after-1", maxPoints: 10, createdAt: "2026-09-20T09:00:00.000Z", result: { ...cr().result, totalScore: 8 } }),
    ];
    const cmp = compareImprovement(data, "before-1", "after-1")!;
    expect(cmp.before!.avg20).toBe(12); /* ليس 4 */
    expect(cmp.after!.avg20).toBe(16);
  });

  it("F5. غير المشتركين مستبعدون من الطرفين معًا", () => {
    const data = [
      cr({ studentName: "أ", result: { ...cr().result, totalScore: 10 } }),
      cr({ studentName: "زائر", createdAt: "2026-09-11T09:00:00.000Z", result: { ...cr().result, totalScore: 2 } }),
      cr({ studentName: "أ", assessmentId: "after-1", maxPoints: 10, createdAt: "2026-09-20T09:00:00.000Z", result: { ...cr().result, totalScore: 9 } }),
      cr({ studentName: "غائب", assessmentId: "after-1", maxPoints: 10, createdAt: "2026-09-20T09:01:00.000Z", result: { ...cr().result, totalScore: 1 } }),
    ];
    const cmp = compareImprovement(data, "before-1", "after-1")!;
    expect(cmp.commonStudents).toBe(1);
    expect(cmp.before!.avg20).toBe(10);
    expect(cmp.after!.avg20).toBe(18);
  });
});

describe("P4.3-G/H/I — حراس المقارنة", () => {
  it("G. لا تلاميذ مشتركين ← no_common_students (لا مقارنة مضللة)", () => {
    const data = [
      cr({ studentName: "أ" }),
      cr({ studentName: "ب", assessmentId: "after-1", maxPoints: 10, createdAt: "2026-09-20T09:00:00.000Z" }),
    ];
    const cmp = compareImprovement(data, "before-1", "after-1")!;
    expect(cmp.status).toBe("no_common_students");
    expect(cmp.delta).toBeNull();
    expect(cmp.verdict).toBeNull();
  });

  it("H1. بيانات كلها تالفة ← no_valid_data", () => {
    expect(compareImprovement([null, { id: "x" }, 42], "b", "a")!.status).toBe("no_valid_data");
    expect(compareImprovement([], "b", "a")!.status).toBe("no_valid_data");
  });

  it("H2. سجلات تالفة مختلطة ← تستبعد ولا تكسر المقارنة", () => {
    const data = [
      null,
      cr({ studentName: "أ", result: { ...cr().result, totalScore: 10 } }),
      cr({ studentName: "أ", assessmentId: "after-1", maxPoints: 10, createdAt: "2026-09-20T09:00:00.000Z", result: { ...cr().result, totalScore: 9 } }),
      "سجل تالف",
    ];
    const cmp = compareImprovement(data, "before-1", "after-1")!;
    expect(cmp.status).toBe("ok");
    expect(cmp.commonStudents).toBe(1);
  });

  it("H3. تقويم غير موجود: no_before أو no_after — والتقويم نفسه: same_assessment", () => {
    const data = [cr()];
    expect(compareImprovement(data, "مفقود", "before-1")!.status).toBe("no_before");
    expect(compareImprovement(data, "before-1", "مفقود")!.status).toBe("no_after");
    expect(compareImprovement(data, "before-1", "before-1")!.status).toBe("same_assessment");
  });

  it("I. الأسماء المنسّقة (قاعدة الدفتر): المسافات المزدوجة والفراغات لا تخلق تلميذين", () => {
    expect(normalizeStudentName("  أحمد   بن يوسف ")).toBe("أحمد بن يوسف");
    const data = [
      cr({ studentName: "أحمد بن يوسف", result: { ...cr().result, totalScore: 10 } }),
      cr({ studentName: "أحمد   بن يوسف", assessmentId: "after-1", maxPoints: 10, createdAt: "2026-09-20T09:00:00.000Z", result: { ...cr().result, totalScore: 9 } }),
    ];
    const cmp = compareImprovement(data, "before-1", "after-1")!;
    expect(cmp.status).toBe("ok");
    expect(cmp.commonStudents).toBe(1);
    expect(cmp.perStudent[0]!.name).toBe("أحمد بن يوسف");
  });
});

/* ═══ حل لوحة الأثر: ختم السلسلة هو الدليل الوحيد ═══ */

const snapshot: RemediationSnapshot = {
  assessmentId: "before-1",
  assessmentTitle: "الفرض الكتابي 1",
  weakest: { key: "relevanceScore", label: "الوجاهة (فهم التعليمة)", avg: 2, max: 5 },
  weakCount: 2,
  studentsCount: 3,
  criteriaAvgs: [],
  generatedAt: "2026-09-18T09:00:00.000Z",
};

describe("P4.3-J/K — resolveImpactComparisons (ختم السلسلة صحيح فقط)", () => {
  const corrections = [
    cr({ studentName: "أ", result: { ...cr().result, totalScore: 10 } }),
    cr({ studentName: "أ", assessmentId: "after-1", assessmentTitle: "تقويم التحقق", maxPoints: 10, createdAt: "2026-09-21T09:00:00.000Z", result: { ...cr().result, totalScore: 9 } }),
  ];

  it("J1. تقويم تحقق مرتبط بختم صحيح ← مقارنة كاملة من اللقطة والأوراق", () => {
    const entries = resolveImpactComparisons({
      corrections,
      remediations: [{ id: "rem-1", title: "مذكرة معالجة: الاختبار", remediationMeta: snapshot }],
      assessments: [
        {
          id: "after-1",
          title: "تقويم التحقق",
          chain: { sourceType: "lesson_plan", sourceId: "rem-1", target: "reassessment" },
        },
      ],
    });
    expect(entries).toHaveLength(1);
    const e = entries[0]!;
    expect(e.beforeAssessmentId).toBe("before-1");
    expect(e.afterAssessmentId).toBe("after-1");
    expect(e.reassessments).toHaveLength(1);
    expect(e.comparison!.status).toBe("ok");
    expect(e.comparison!.delta!.avg20).toBe(8);
  });

  it("J2. تقويم عام (بلا ختم) لا يُعد تقويم تحقق — ولو كان formative", () => {
    const entries = resolveImpactComparisons({
      corrections,
      remediations: [{ id: "rem-1", title: "مذكرة معالجة", remediationMeta: snapshot }],
      assessments: [
        { id: "after-1", title: "تقويم عادي", chain: null },
        { id: "other", title: "ختم لمعالجة أخرى", chain: { sourceType: "lesson_plan", sourceId: "rem-آخر", target: "reassessment" } },
      ],
    });
    expect(entries[0]!.reassessments).toHaveLength(0);
    expect(entries[0]!.afterAssessmentId).toBeNull();
    expect(entries[0]!.comparison).toBeNull();
  });

  it("K. تعدد تقويمات التحقق: الأحدث المصحَّح هو المعتمد (حتمي) والبقية تُعرض", () => {
    const withTwo = [
      ...corrections,
      cr({ studentName: "أ", assessmentId: "after-2", assessmentTitle: "تحقق ثانٍ", maxPoints: 10, createdAt: "2026-09-25T09:00:00.000Z", result: { ...cr().result, totalScore: 9.5 } }),
    ];
    const entries = resolveImpactComparisons({
      corrections: withTwo,
      remediations: [{ id: "rem-1", title: "مذكرة معالجة", remediationMeta: snapshot }],
      assessments: [
        { id: "after-1", title: "تحقق أول", chain: { sourceType: "lesson_plan", sourceId: "rem-1", target: "reassessment" } },
        { id: "after-2", title: "تحقق ثانٍ", chain: { sourceType: "lesson_plan", sourceId: "rem-1", target: "reassessment" } },
        { id: "after-0", title: "تحقق بلا أوراق", chain: { sourceType: "lesson_plan", sourceId: "rem-1", target: "reassessment" } },
      ],
    });
    const e = entries[0]!;
    expect(e.reassessments).toHaveLength(3);
    expect(e.afterAssessmentId).toBe("after-2");
    expect(e.comparison!.after!.assessmentId).toBe("after-2");
    expect(e.comparison!.after!.avg20).toBe(19);
  });

  it("K2. مذكرة معالجة أقدم من P4.3 (بلا لقطة): تُعرض بلا مقارنة — لا اختراع", () => {
    const entries = resolveImpactComparisons({
      corrections,
      remediations: [{ id: "rem-old", title: "مذكرة قديمة", remediationMeta: null }],
      assessments: [
        { id: "after-1", title: "تحقق", chain: { sourceType: "lesson_plan", sourceId: "rem-old", target: "reassessment" } },
      ],
    });
    expect(entries[0]!.snapshot).toBeNull();
    expect(entries[0]!.beforeAssessmentId).toBeNull();
    expect(entries[0]!.comparison).toBeNull();
    expect(entries[0]!.reassessments).toHaveLength(1);
  });

  it("K3. تكرار المعالجات: كل مذكرة تجمع تقويمات التحقق الخاصة بها فقط", () => {
    const entries = resolveImpactComparisons({
      corrections,
      remediations: [
        { id: "rem-1", title: "معالجة 1", remediationMeta: snapshot },
        { id: "rem-2", title: "معالجة 2", remediationMeta: { ...snapshot, assessmentId: "before-1" } },
      ],
      assessments: [
        { id: "after-1", title: "تحقق 1", chain: { sourceType: "lesson_plan", sourceId: "rem-1", target: "reassessment" } },
        { id: "after-2", title: "تحقق 2", chain: { sourceType: "lesson_plan", sourceId: "rem-2", target: "reassessment" } },
      ],
    });
    expect(entries[0]!.reassessments.map((r) => r.id)).toEqual(["after-1"]);
    expect(entries[1]!.reassessments.map((r) => r.id)).toEqual(["after-2"]);
  });
});

describe("P4.3 — latestCorrectionRecords (قاعدة آخر تصحيح الخام)", () => {
  it("يعيد سجلًا واحدًا لكل تلميذ×تقويم (الأحدث)", () => {
    const data = [
      cr({ studentName: "أ", createdAt: "2026-09-10T09:00:00.000Z", result: { ...cr().result, totalScore: 4 } }),
      cr({ studentName: "أ", createdAt: "2026-09-11T09:00:00.000Z", result: { ...cr().result, totalScore: 12 } }),
      cr({ studentName: "ب", createdAt: "2026-09-10T09:00:00.000Z", result: { ...cr().result, totalScore: 6 } }),
      cr({ studentName: "أ", assessmentId: "after-1", maxPoints: 10, createdAt: "2026-09-20T09:00:00.000Z", result: { ...cr().result, totalScore: 8 } }),
    ];
    const latest = latestCorrectionRecords(data);
    expect(latest).toHaveLength(3);
    const amin = latest.find((c) => c.studentName === "أ" && c.assessmentId === "before-1")!;
    expect(amin.result.totalScore).toBe(12);
  });
});
