/**
 * PR-3b — اختبارات توصيل قاعدة المعرفة بالمذكرة المطبوعة.
 *
 * المطلوب في النطاق المتفق عليه:
 *   5 اختبارات وحدة (كل خانة تُملأ من KB) · 3 اختبارات fallback ·
 *   1 regression (المذكرة الحرجة تحتوي problemSituation.global حرفيًا) ·
 *   1 اختبار sourceTitle لا يخالف subject.
 * أُضيفت 6 اختبارات حراسة (بنية dailyMemo، السندات، Bloom، عدم الاختلاق).
 */
import { describe, it, expect } from "vitest";
import type { LessonPlanContent } from "@/schemas/lesson";
import { getExtendedSituationByQuadruple } from "@/data/curriculum-map-lookup";
import { findPlainLearningRef } from "@/data/curriculum-test-fixtures";
import {
  applyKnowledgeBaseToMemo,
  bloomDistributionNote,
  compactSupports,
  composeEntrySituation,
  isEnriched,
  kbConceptsOr,
  MAX_KEY_CONCEPTS,
  kbInstructionRows,
  normalizeInstruction,
  kbSourceTitle,
  resolveSourceTitle,
  subjectSafeSourceTitle,
  type KbMemoContext,
} from "./kb-memo";

/* ── الوضعيتان الحرجتان من الخريطة الحقيقية (لا تثبيت مصنوع) ─────────── */
const KB = getExtendedSituationByQuadruple("4AM", "sub-hist", 2, 1); // حقيقة ملتزمة (PR-2)
/* درس الاختبارات الهشّة: «وضعية غير مُثراة» حالة متطورة، لا لقطة.
   تُبحث وقت التشغيل، وإن أُثريت الخريطة كلها تُتخطى الاختبارات المعنية. */
const PLAIN_REF = findPlainLearningRef();
const PLAIN = PLAIN_REF ? PLAIN_REF.situation : null;

const ctxOf = (over: Partial<KbMemoContext> = {}): KbMemoContext => ({
  definitions: [{ term: "الحصار البحري", text: "منع السفن من الوصول إلى الموانئ" }],
  bankBlocks: [
    { instruction: "تعليمة البنك 1", source: "خرائط الاحتلال", content: "مضمون البنك 1" },
    { instruction: "تعليمة البنك 2", source: "جدول المقاومات", content: "مضمون البنك 2" },
  ],
  cluster: "مركب الكفاءة من البنك",
  subject: "التاريخ",
  bankSourceLabel: "مذكرة رقم 10 (تاريخ) + الوضعيات المرجعية",
  ...over,
});

function makePlan(): LessonPlanContent {
  return {
    dailyMemo: {
      competencyComponent: "مركب الكفاءة من البنك",
      product: "منتوج البنك القديم",
      entrySituation: "وضعية انطلاق البنك القديم",
      partialSituations: ["جزئية البنك 1"],
      instructions: [
        { text: "تعليمة البنك 1", sources: "خرائط الاحتلال", knowledge: "مضمون البنك 1", concepts: ["مفهوم مشوّه"], indicators: "" },
      ],
      integrationSituation: "إدماج البنك القديم",
    },
    keyTerms: [{ term: "المق اومة الشعبية", definition: "" }],
    competency: { target: "", finals: [], components: [], knowledgeResources: [], methodologicalResources: [] },
  } as unknown as LessonPlanContent;
}

describe("PR-3b (1/5) — كل خانة تُملأ من قاعدة المعرفة", () => {
  it("1. وضعية الانطلاق ← problemSituation (الأم ثم الجزئية)", () => {
    const plan = makePlan();
    const r = applyKnowledgeBaseToMemo(plan, KB, ctxOf());
    expect(r.applied).toContain("entrySituation");
    expect(plan.dailyMemo!.entrySituation).toContain("الوضعية المشكلة الأم:");
    expect(plan.dailyMemo!.entrySituation).toContain("الوضعية الجزئية:");
    /* الأم قبل الجزئية — ترتيب ثابت */
    const text = plan.dailyMemo!.entrySituation;
    expect(text.indexOf("الوضعية المشكلة الأم")).toBeLessThan(text.indexOf("الوضعية الجزئية"));
    expect(text).not.toContain("وضعية انطلاق البنك القديم");
  });

  it("2. المنتوج المتوقع ← product", () => {
    const plan = makePlan();
    const r = applyKnowledgeBaseToMemo(plan, KB, ctxOf());
    expect(r.applied).toContain("product");
    expect(plan.dailyMemo!.product).toBe(KB!.product);
    expect(plan.dailyMemo!.product).not.toBe("منتوج البنك القديم");
  });

  it("3. التعليمات ← instructions + supports", () => {
    const plan = makePlan();
    const r = applyKnowledgeBaseToMemo(plan, KB, ctxOf());
    expect(r.applied).toContain("instructions");
    const rows = plan.dailyMemo!.instructions;
    expect(rows).toHaveLength(4);
    expect(rows[0]!.text).toBe(KB!.instructions!.first);
    expect(rows[3]!.text).toBe(KB!.instructions!.fourth);
    expect(rows[0]!.sources).toContain("خرائط الاحتلال");
    expect(rows[0]!.concepts).toEqual(KB!.concepts!.slice(0, 3));
    expect(rows[0]!.indicators).toBe("مركب الكفاءة من البنك");
  });

  it("4. الإدماج الجزئي ← partialIntegration", () => {
    const plan = makePlan();
    const r = applyKnowledgeBaseToMemo(plan, KB, ctxOf());
    expect(r.applied).toContain("integrationSituation");
    expect(plan.dailyMemo!.integrationSituation).toBe(KB!.partialIntegration);
  });

  it("5. المصطلحات ← concepts نظيفة (إصلاح التشوّهات)", () => {
    const plan = makePlan();
    const r = applyKnowledgeBaseToMemo(plan, KB, ctxOf());
    expect(r.applied).toContain("keyTerms");
    const terms = plan.keyTerms.map((t) => t.term);
    expect(terms).toContain("الحصار البحري");
    expect(terms).not.toContain("المق اومة الشعبية"); /* التشوّه القديم زال */
    expect(terms.every((t) => t === t.trim() && !/\s{2,}/.test(t))).toBe(true);
    /* PR-8: التعريف من learningElements الرسمي فقط — هذه الوضعية لا سطر تعريف
       رسميًا لمفاهيمها فتطبع فارغة (بلا بنك OCR) */
    expect(plan.keyTerms.find((t) => t.term === "الحصار البحري")!.definition).toBe("");
    expect(plan.keyTerms.find((t) => t.term === "معاهدة التافنة")!.definition).toBe("");
    /* الموارد المعرفية للكفاءة من المفاهيم نفسها */
    expect(r.applied).toContain("competency.knowledgeResources");
    expect(plan.competency.knowledgeResources).toEqual(KB!.concepts!.slice(0, MAX_KEY_CONCEPTS));
  });

  it("5ب. PR-8: التعريف يشتق من سطر رسمي بادئته حرفية فقط — وإلا فارغ", () => {
    const synth = {
      ...KB!,
      concepts: ["الحصار البحري", "معاهدة التافنة"],
      learningElements: [
        "تعريف الحصار البحري: منع السفن من الوصول إلى الموانئ",
        "معاهدة التافنة: اتفاق بين الأمير عبد القادر وفرنسا",
        "المفاهيم: الحصار البحري، التافنة",
      ],
    } as typeof KB;
    const plan = makePlan();
    applyKnowledgeBaseToMemo(plan, synth, ctxOf());
    expect(plan.keyTerms.find((t) => t.term === "الحصار البحري")!.definition).toBe(
      "تعريف الحصار البحري: منع السفن من الوصول إلى الموانئ",
    );
    expect(plan.keyTerms.find((t) => t.term === "معاهدة التافنة")!.definition).toBe(
      "معاهدة التافنة: اتفاق بين الأمير عبد القادر وفرنسا",
    );
    /* مطابقة جزئية داخل سطر ليست تعريفًا: «المفاهيم: …» لا تُقتطع */
    expect(plan.keyTerms.every((t) => !t.definition.startsWith("المفاهيم:"))).toBe(true);
  });
});

describe("PR-3b (2/5) — fallback إلى البنك القديم", () => {
  it.skipIf(!PLAIN)("6. وضعية غير مُثراة → لا شيء يُطبَّق والبنك يبقى كما هو", () => {
    const plan = makePlan();
    const before = JSON.stringify(plan.dailyMemo);
    expect(isEnriched(PLAIN)).toBe(false);
    const r = applyKnowledgeBaseToMemo(plan, PLAIN, ctxOf());
    expect(r.applied).toEqual([]);
    expect(JSON.stringify(plan.dailyMemo)).toBe(before);
    expect(plan.keyTerms[0]!.term).toBe("المق اومة الشعبية");
  });

  it("7. kb=null → لا تطبيق إطلاقًا", () => {
    const plan = makePlan();
    const r = applyKnowledgeBaseToMemo(plan, null, ctxOf());
    expect(r.applied).toEqual([]);
    expect(plan.dailyMemo!.product).toBe("منتوج البنك القديم");
  });

  it("8. إثراء ناقص (بلا product ولا partialIntegration) → البنك يبقى فيهما", () => {
    const partial = {
      ...KB!,
      product: undefined,
      partialIntegration: undefined,
    } as NonNullable<typeof KB>;
    const plan = makePlan();
    const r = applyKnowledgeBaseToMemo(plan, partial, ctxOf());
    expect(r.applied).toContain("entrySituation");
    expect(r.fellBack).toEqual(expect.arrayContaining(["product", "integrationSituation"]));
    expect(plan.dailyMemo!.product).toBe("منتوج البنك القديم");
    expect(plan.dailyMemo!.integrationSituation).toBe("إدماج البنك القديم");
  });
});

describe("PR-3b (3/5) — regression: المذكرة الحرجة", () => {
  it("9. تحتوي problemSituation.global حرفيًا وبلا قص", () => {
    const plan = makePlan();
    applyKnowledgeBaseToMemo(plan, KB, ctxOf());
    const global = KB!.problemSituation!.global;
    expect(global.length).toBeGreaterThan(100);
    expect(plan.dailyMemo!.entrySituation).toContain(global); /* حرفيًا كاملًا */
    expect(plan.dailyMemo!.entrySituation).toContain(KB!.problemSituation!.partial);
    expect(plan.dailyMemo!.entrySituation).toContain("14 جوان 1830");
    expect(plan.dailyMemo!.entrySituation).toContain("5 جويلية 1962");
  });
});

describe("PR-3b (4/5) — sourceTitle لا يخالف مادة المفتاح الرباعي", () => {
  it("10. تسمية بنك «جغرافيا» لدرس تاريخ → تُرفض ولا تظهر في provenance", () => {
    const ctx = ctxOf({ bankSourceLabel: "مذكرة رقم 14 (جغرافيا) + الوضعيات المرجعية" });
    const r = resolveSourceTitle(null, ctx);
    expect(r.labelContradictsSubject).toBe(true);
    expect(r.sourceTitle).not.toContain("جغرافيا");
    expect(r.sourceTitle).toBe(""); /* لا ندّعي مصدرًا لا نملكه */
    expect(subjectSafeSourceTitle("مذكرة رقم 14 (جغرافيا)", "التاريخ")).toBe("");
    expect(subjectSafeSourceTitle("مذكرة رقم 10 (تاريخ)", "التاريخ")).toBe("مذكرة رقم 10 (تاريخ)");
  });

  it("11. وضعية مُثراة → sourceTitle من sourceRef الرسمي (المفتاح الرباعي)", () => {
    const r = resolveSourceTitle(KB, ctxOf());
    expect(r.sourceTitleFromKb).toBe(KB!.sourceRef);
    expect(r.sourceTitle).toBe(KB!.sourceRef);
    expect(r.labelContradictsSubject).toBe(false);
    expect(kbSourceTitle(KB)).toBe("مذكرة رقم 01-06 — دحمان");
  });

  it.skipIf(!PLAIN)("12. غير مُثراة وتسمية سليمة → تُعتمد تسمية البنك", () => {
    const r = resolveSourceTitle(PLAIN, ctxOf({ subject: "الجغرافيا", bankSourceLabel: "مذكرة رقم 3 (جغرافيا)" }));
    expect(r.sourceTitleFromKb).toBe("");
    expect(r.sourceTitle).toBe("مذكرة رقم 3 (جغرافيا)");
  });
});

describe("PR-3b (5/5) — حراسات البنية وعدم الاختلاق", () => {
  it("13. بنية dailyMemo لم تتغير: نفس الحقول الستة ونفس الترتيب (P9)", () => {
    const plan = makePlan();
    const before = Object.keys(plan.dailyMemo!);
    applyKnowledgeBaseToMemo(plan, KB, ctxOf());
    expect(Object.keys(plan.dailyMemo!)).toEqual(before);
    expect(before).toEqual([
      "competencyComponent",
      "product",
      "entrySituation",
      "partialSituations",
      "instructions",
      "integrationSituation",
    ]);
  });

  it("14. السندات: فريدة، مرتبة، بحدّ أقصى 4، وبلا اختصار", () => {
    const s = compactSupports(KB!.supports);
    expect(s.split(" · ")).toHaveLength(4);
    expect(s).toMatch(/^خرائط الاحتلال ص33/); /* الخرائط أولًا */
    expect(compactSupports({ maps: ["خ", "خ", "خ"] })).toBe("خ"); /* فريدة */
    expect(compactSupports(undefined)).toBe("");
  });

  it("15. knowledge لا تُختلق: تُؤخذ من البنك فقط عند تطابق العدد يقينًا", () => {
    /* البنك 4 كتل = عدد التعليمات → محاذاة مقبولة */
    const aligned = kbInstructionRows(KB!, ctxOf({
      bankBlocks: [1, 2, 3, 4].map((i) => ({ instruction: `ب${i}`, source: `س${i}`, content: `م${i}` })),
    }));
    expect(aligned.map((r) => r.knowledge)).toEqual(["م1", "م2", "م3", "م4"]);
    /* البنك كتلتان ≠ 4 تعليمات → لا قرينة مختلَقة */
    const notAligned = kbInstructionRows(KB!, ctxOf());
    expect(notAligned.every((r) => r.knowledge === "")).toBe(true);
    expect(notAligned).toHaveLength(4);
  });

  it("16. توزيع Bloom المرجعي حتمي وقابل للقراءة", () => {
    const note = bloomDistributionNote(KB!.bloomTags);
    expect(note).toContain("3 تذكر");
    expect(note).toContain("3 فهم");
    expect(note).toContain("1 تحليل");
    expect(note).toContain("1 تقييم");
    expect(bloomDistributionNote(undefined)).toBe("");
    const plan = makePlan();
    const r = applyKnowledgeBaseToMemo(plan, KB, ctxOf());
    expect(r.bloomNote).toBe(note);
  });

  it("17. تركيب وضعية الانطلاق يتحمل غياب أحد الشقين", () => {
    expect(composeEntrySituation({ global: "أم", partial: "" })).toBe("الوضعية المشكلة الأم: أم");
    expect(composeEntrySituation({ global: "", partial: "جزئية" })).toBe("الوضعية الجزئية: جزئية");
    expect(composeEntrySituation(undefined)).toBe("");
  });

  it("18. kbConceptsOr: KB أولًا والبنك fallback", () => {
    expect(kbConceptsOr(KB, ["بنك"])).toEqual(KB!.concepts);
    expect(kbConceptsOr(PLAIN, ["بنك"])).toEqual(["بنك"]);
    expect(kbConceptsOr(null, ["بنك"])).toEqual(["بنك"]);
  });
});

/* ═══════════ PR-4: التعليمات ككائنات {text, supports, knowledge} ═══════════ */

const KB_M1_S1 = getExtendedSituationByQuadruple("4AM", "sub-hist", 1, 1);

describe("PR-4 — التعليمات بالصيغة الكائنية", () => {
  it("19. normalizeInstruction يقبل النص والكائن ويرفض الفارغ", () => {
    expect(normalizeInstruction("نص بسيط")).toEqual({ text: "نص بسيط", supports: "", knowledge: "" });
    expect(normalizeInstruction({ text: "ت", supports: "س", knowledge: "م" })).toEqual({ text: "ت", supports: "س", knowledge: "م" });
    expect(normalizeInstruction({ text: "ت" })).toEqual({ text: "ت", supports: "", knowledge: "" });
    expect(normalizeInstruction("")).toBeNull();
    expect(normalizeInstruction(undefined)).toBeNull();
    expect(normalizeInstruction({ text: "", supports: "س" })).toBeNull();
  });

  it("20. سند كل تعليمة ومضمونها يُستعملان بدل السندات العامة (لا «—» بعد اليوم)", () => {
    const kb = {
      ...KB!,
      supports: { maps: ["خريطة عامة ص99"] },
      instructions: {
        first: { text: "تعليمة أولى", supports: "سند الأولى ص10", knowledge: "مضمون الأولى" },
        second: { text: "تعليمة ثانية", supports: "سند الثانية ص11", knowledge: "مضمون الثانية" },
      },
    } as NonNullable<typeof KB>;
    const rows = kbInstructionRows(kb, ctxOf());
    expect(rows).toHaveLength(2);
    expect(rows[0]!.sources).toBe("سند الأولى ص10");
    expect(rows[0]!.knowledge).toBe("مضمون الأولى");
    expect(rows[1]!.sources).toBe("سند الثانية ص11");
    expect(rows[1]!.knowledge).toBe("مضمون الثانية");
  });

  it("21. تعليمة بلا سند خاص → تسقط إلى السندات العامة للوضعية", () => {
    const kb = {
      ...KB!,
      supports: { maps: ["خريطة ص33"] },
      instructions: { first: { text: "تعليمة", knowledge: "مضمون" } },
    } as NonNullable<typeof KB>;
    expect(kbInstructionRows(kb, ctxOf())[0]!.sources).toBe("خريطة ص33");
  });

  it("22. الصيغتان تختلطان في الدفعة نفسها (توافق رجعي)", () => {
    const kb = {
      ...KB!,
      instructions: {
        first: "تعليمة نصية قديمة",
        second: { text: "تعليمة كائنية", supports: "سند", knowledge: "مضمون" },
      },
    } as NonNullable<typeof KB>;
    /* البنك كتلتان = عدد التعليمات → محاذاة يقينية، فـ fallback مشروع */
    const rows = kbInstructionRows(kb, ctxOf());
    expect(rows).toHaveLength(2);
    expect(rows[0]!.text).toBe("تعليمة نصية قديمة");
    expect(rows[0]!.knowledge).toBe("مضمون البنك 1");
    expect(rows[1]!.knowledge).toBe("مضمون"); /* الخاص بال تعليمة أولى */

    /* عدم تطابق العدد → لا قرينة ولا اختلاق */
    const rows2 = kbInstructionRows(kb, ctxOf({ bankBlocks: [{ instruction: "ب", source: "س", content: "م" }] }));
    expect(rows2[0]!.knowledge).toBe("");
  });

  it("23. بيانات PR-4 الحقيقية: 4AM|sub-hist|1|1 تعليماتها كائنات كاملة", () => {
    expect(KB_M1_S1).not.toBeNull();
    /* قبل تطبيق الدفعة تكون غير مُثراة؛ بعدها يجب أن تحمل الصيغة الكائنية */
    if (!isEnriched(KB_M1_S1)) return;
    const rows = kbInstructionRows(KB_M1_S1!, ctxOf());
    expect(rows).toHaveLength(4);
    expect(rows.every((r) => r.knowledge.length > 0)).toBe(true);
    expect(rows.every((r) => r.sources.length > 0)).toBe(true);
    expect(rows[0]!.knowledge).toBe("تعريف الوثيقة التاريخية");
  });
});

/* ═══════════ الفروع الدفاعية — تغطية الأسطر المتبقية بسلوك حقيقي ═══════════ */
describe("kb-memo — الفروع الدفاعية", () => {
  it("24. يُنشئ dailyMemo إن كان مفقودًا (بترتيب المخطط لا ترتيب المحرك)", () => {
    const plan = makePlan();
    delete (plan as { dailyMemo?: unknown }).dailyMemo;
    const r = applyKnowledgeBaseToMemo(plan, KB, ctxOf());
    expect(plan.dailyMemo).toBeTruthy();
    expect(Object.keys(plan.dailyMemo!)).toEqual([
      "competencyComponent",
      "product",
      "entrySituation",
      "partialSituations",
      "instructions",
      "integrationSituation",
    ]);
    expect(r.applied).toContain("entrySituation");
    expect(plan.dailyMemo!.product).toBe(KB!.product);
  });

  it("25. PR-8: جزئية KB حقيقية تكتم تسريب partialSituations، وبلا جزئية تُملأ من التعليمات", () => {
    /* أ) KB بجزئية والخانة مملوءة من البنك: تُصفَّر (الجزئية مطبوعة في entrySituation) */
    const filled = makePlan(); /* فيها ["جزئية البنك 1"] */
    const r2 = applyKnowledgeBaseToMemo(filled, KB, ctxOf());
    expect(r2.applied).toContain("partialSituations:cleared");
    expect(filled.dailyMemo!.partialSituations).toEqual([]);

    /* ب) KB بجزئية والخانة فارغة أصلًا: تبقى فارغة — بلا نسخ نصوص التعليمات */
    const empty = makePlan();
    empty.dailyMemo!.partialSituations = [];
    const r1 = applyKnowledgeBaseToMemo(empty, KB, ctxOf());
    expect(r1.applied).not.toContain("partialSituations");
    expect(empty.dailyMemo!.partialSituations).toEqual([]);

    /* ج) KB بلا جزئية: السلوك السابق (ملء من التعليمات إن فارغة) محفوظ */
    const noPartial = {
      ...KB!,
      problemSituation: { global: KB!.problemSituation!.global },
    } as typeof KB;
    const legacy = makePlan();
    legacy.dailyMemo!.partialSituations = [];
    const r3 = applyKnowledgeBaseToMemo(legacy, noPartial, ctxOf());
    expect(r3.applied).toContain("partialSituations");
    expect(legacy.dailyMemo!.partialSituations).toHaveLength(4);
  });
});

/* ═══════════ قرار الأستاذ: سقف المفاهيم 6 → 8 ═══════════ */
describe("MAX_KEY_CONCEPTS — السقف المرفوع إلى 8", () => {
  it("26. السقف 8، ووضعية بـ12 مفهومًا تعرض 8 لا 6", () => {
    expect(MAX_KEY_CONCEPTS).toBe(8);
    const many = {
      ...KB!,
      concepts: Array.from({ length: 12 }, (_, i) => `مفهوم ${i + 1}`),
    } as NonNullable<typeof KB>;
    const plan = makePlan();
    const r = applyKnowledgeBaseToMemo(plan, many, ctxOf());
    expect(plan.keyTerms).toHaveLength(8);
    expect(plan.keyTerms[7]!.term).toBe("مفهوم 8");
    expect(plan.competency.knowledgeResources).toHaveLength(8);
    expect(r.applied).toContain("keyTerms");
  });

  it("27. ما دون السقف يمرّ كاملًا (لا حشو)", () => {
    const few = { ...KB!, concepts: ["أ", "ب", "ج"] } as NonNullable<typeof KB>;
    const plan = makePlan();
    applyKnowledgeBaseToMemo(plan, few, ctxOf());
    expect(plan.keyTerms.map((t) => t.term)).toEqual(["أ", "ب", "ج"]);
  });

  it("28. الوضعية الحقيقية ذات الـ12 مفهومًا صارت تعرض 8", () => {
    const geo = getExtendedSituationByQuadruple("4AM", "sub-geo", 1, 2);
    if (!geo || !isEnriched(geo)) return; /* تُتخطى إن لم تُثْرَ بعد */
    expect(geo.concepts!.length).toBe(12);
    const plan = makePlan();
    applyKnowledgeBaseToMemo(plan, geo, ctxOf());
    expect(plan.keyTerms).toHaveLength(MAX_KEY_CONCEPTS);
    expect(plan.keyTerms.map((t) => t.term)).toEqual(geo.concepts!.slice(0, 8));
  });
});
