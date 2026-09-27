/**
 * اختبارات apply-patch-batch — أداة دفعات PR-4.
 *
 * ⚠️ كل الاختبارات تعمل على نسخة من الخريطة الحقيقية في الذاكرة،
 *    ولا تكتب أي ملف على القرص.
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  applyBatchToMap,
  ENRICHABLE_FIELDS,
  type BatchFile,
  type BatchPatchEntry,
} from "./apply-patch-batch";

const MAP_PATH = resolve(process.cwd(), "src/data/curriculum-map.json");
const realMap = (): unknown => JSON.parse(readFileSync(MAP_PATH, "utf-8"));

/* ── عناوين حقيقية من الخريطة (لا تخمين) ─────────────────────────────── */
const M1_S1 = {
  level: "4AM",
  subject: "sub-hist",
  unitNumber: 1,
  unitTitle: "الوثائق التاريخية",
  situationNumber: 1,
  situationTitle: "الوثيقة التاريخية",
};
const M1_S2 = {
  ...M1_S1,
  situationNumber: 2,
  situationTitle: "دراسة رسالة بولينياك",
};
const M3_S1 = {
  level: "4AM",
  subject: "sub-hist",
  unitNumber: 3,
  unitTitle: "التاريخ العام",
  situationNumber: 1,
  situationTitle: "بؤر التوتر في العالم",
};

const validPatch = (): Record<string, unknown> => ({
  problemSituation: {
    global: "وضعية أم تجريبية للاختبار.",
    partial: "وضعية جزئية تجريبية للاختبار.",
  },
  supports: { texts: ["نص ص12"], maps: ["خريطة ص13"] },
  instructions: { first: "تعليمة أولى.", second: "تعليمة ثانية." },
  product: "منتوج متوقع تجريبي.",
  concepts: ["مفهوم أ", "مفهوم ب"],
  values: ["قيمة أ"],
  bloomTags: [
    { element: "عنصر 1", bloom: "remember" },
    { element: "عنصر 2", bloom: "analyze" },
  ],
});

const entry = (
  meta: Record<string, unknown>,
  patch: Record<string, unknown> = validPatch(),
): BatchPatchEntry => ({ _meta: meta as never, patch });

const batch = (
  patches: BatchPatchEntry[],
  extra: Partial<BatchFile["_batch"]> = {},
): BatchFile => ({ _batch: { name: "test", ...extra }, patches });

/* ── أدوات جعل الاختبارات مستقلة عن حالة الخريطة المتغيرة ─────────────
 * الخرائط الحقيقية تتغيّر مع كل دفعة إثراء، فأي توقع رقمي ثابت سينكسر.
 * الحل: fixture مُجرَّد من الإثراء + أساس يُحسب ديناميكيًا. */
const ENRICH_FIELDS = [
  "problemSituation","supports","instructions","product",
  "partialIntegration","concepts","values","bloomTags",
] as const;

type DeepMap = Record<string, Record<string, { units: { unitNumber: number; situations: Record<string, unknown>[] }[] }>>;

function findSituation(
  map: unknown,
  meta: { level: string; subject: string; unitNumber: number; situationNumber: number },
): Record<string, unknown> | null {
  const LVL: Record<string,string> = { "1AM":"السنة الأولى متوسط","2AM":"السنة الثانية متوسط","3AM":"السنة الثالثة متوسط","4AM":"السنة الرابعة متوسط" };
  const SUB: Record<string,string> = { "sub-hist":"التاريخ","sub-geo":"الجغرافيا","sub-civ":"التربية المدنية" };
  const m = map as DeepMap;
  const year = m[LVL[meta.level] ?? meta.level];
  if (!year) return null;
  for (const subKey of Object.keys(year)) {
    if (SUB[meta.subject] && subKey !== SUB[meta.subject]) continue;
    const unit = year[subKey]!.units.find((u) => u.unitNumber === meta.unitNumber);
    const sit = unit?.situations.find((s) => s.situationNumber === meta.situationNumber);
    if (sit) return sit;
  }
  return null;
}

function isEnrichedAt(
  map: unknown,
  meta: { level: string; subject: string; unitNumber: number; situationNumber: number },
): boolean {
  const s = findSituation(map, meta);
  return !!s && s.problemSituation != null;
}

/** خريطة حقيقية مُجرَّدة من إثراء الوضعيات المستعملة في الاختبارات */
function strippedFixture(): unknown {
  const m = JSON.parse(JSON.stringify(realMap())) as DeepMap;
  for (const t of [M1_S1, M1_S2, M3_S1]) {
    const s = findSituation(m, t);
    if (s) for (const f of ENRICH_FIELDS) delete s[f];
  }
  return m;
}

function countEnriched(map: unknown): number {
  const m = map as Record<string, Record<string, { units: { situations: Record<string, unknown>[] }[] }>>;
  let n = 0;
  for (const lvl of Object.keys(m))
    for (const sub of Object.keys(m[lvl]!))
      for (const u of m[lvl]![sub]!.units)
        for (const s of u.situations) if (s.problemSituation != null) n++;
  return n;
}

describe("apply-patch-batch — التطبيق الصحيح", () => {
  it("يطبّق دفعة من وضعيتين ويعيد تقريرًا بحجمها", () => {
    const fixture = strippedFixture();
    const base = countEnriched(fixture);
    const { map, report } = applyBatchToMap(
      fixture,
      batch([entry(M1_S1), entry(M3_S1)]),
    );
    expect(report).toHaveLength(2);
    expect(report[0]!.quadruple).toBe("4AM|sub-hist|1|1");
    expect(report[1]!.quadruple).toBe("4AM|sub-hist|3|1");
    expect(report[0]!.enrichedFields).toHaveLength(Object.keys(validPatch()).length);
    expect(countEnriched(map)).toBe(base + 2); // الأساس + الجديدتان
  });

  it("لا يلمس الوضعيات الأخرى إطلاقًا", () => {
    const before = strippedFixture();
    const base = countEnriched(before);
    const { map } = applyBatchToMap(before, batch([entry(M1_S1)]));
    const b = JSON.stringify(before);
    const a = JSON.stringify(map);
    expect(a).not.toBe(b); // تغيّر ما
    expect(countEnriched(map)).toBe(base + 1); // واحدة جديدة فقط
    /* القاعدة لا اللقطة: المستهدف وحده يُثرى، وغير المستهدف يبقى كما كان.
       (توقّع «المقطع 3 كله غير مُثرى» كان هشًّا: انكسر حين أثرتْه الدفعة 2) */
    expect(isEnrichedAt(map, M1_S1)).toBe(true);
    expect(isEnrichedAt(map, M1_S2)).toBe(false);
    expect(isEnrichedAt(map, M3_S1)).toBe(false);
  });

  it("يعيد عدّادات دقيقة في التقرير", () => {
    const { report } = applyBatchToMap(strippedFixture(), batch([entry(M1_S2)]));
    expect(report[0]!.counts).toEqual({
      concepts: 2,
      values: 1,
      bloomTags: 2,
      supports: 2,
    });
    expect(report[0]!.situationTitle).toBe("دراسة رسالة بولينياك");
    expect(report[0]!.unitTitle).toBe("الوثائق التاريخية");
    expect(report[0]!.wasAlreadyEnriched).toBe(false);
  });

  it("إعادة تطبيق نفس الدفعة idempotent وتُعلَّم كتحديث", () => {
    const fixture = strippedFixture();
    const base = countEnriched(fixture);
    const first = applyBatchToMap(fixture, batch([entry(M1_S1)]));
    const second = applyBatchToMap(first.map, batch([entry(M1_S1)]));
    expect(second.report[0]!.wasAlreadyEnriched).toBe(true);
    expect(countEnriched(second.map)).toBe(base + 1);
    expect(JSON.stringify(second.map)).toBe(JSON.stringify(first.map));
  });
});

describe("apply-patch-batch — الحرّاس المنهجية", () => {
  it("يرفض عدم تطابق عنوان الوضعية مع المفتاح الرباعي", () => {
    const wrong = { ...M1_S1, situationTitle: "الاحتلال الفرنسي ومقاومته" };
    expect(() => applyBatchToMap(realMap(), batch([entry(wrong)]))).toThrow(
      "لا يطابق المفتاح الرباعي",
    );
  });

  it("يرفض عنوان مقطع خاطئًا حتى لو كان رقمه صحيحًا", () => {
    const wrong = { ...M1_S1, unitTitle: "التاريخ الوطني" };
    expect(() => applyBatchToMap(realMap(), batch([entry(wrong)]))).toThrow(
      "عنوان المقطع لا يطابق",
    );
  });

  it("يرفض مفتاحًا رباعيًا مكررًا داخل الدفعة", () => {
    expect(() =>
      applyBatchToMap(realMap(), batch([entry(M1_S1), entry(M1_S1)])),
    ).toThrow("مكرر");
  });

  it("يرفض عدم تطابق expectedCount", () => {
    expect(() =>
      applyBatchToMap(realMap(), batch([entry(M1_S1)], { expectedCount: 4 })),
    ).toThrow("expectedCount");
  });

  it("يرفض دفعة فارغة", () => {
    expect(() => applyBatchToMap(realMap(), batch([]))).toThrow("فارغة");
  });

  it("يرفض مستوى أو مادة غير موجودة", () => {
    expect(() =>
      applyBatchToMap(realMap(), batch([entry({ ...M1_S1, level: "9AM" })])),
    ).toThrow("غير موجود");
    expect(() =>
      applyBatchToMap(realMap(), batch([entry({ ...M1_S1, subject: "sub-phi" })])),
    ).toThrow("غير موجودة");
  });

  it("يرفض وضعية أو مقطعًا غير موجود", () => {
    expect(() =>
      applyBatchToMap(realMap(), batch([entry({ ...M1_S1, situationNumber: 9 })])),
    ).toThrow("غير موجودة");
    expect(() =>
      applyBatchToMap(realMap(), batch([entry({ ...M1_S1, unitNumber: 7 })])),
    ).toThrow("غير موجود");
  });
});

describe("apply-patch-batch — حماية البرنامج الرسمي", () => {
  it("يرفض تعديل حقل رسمي بلا إقرار", () => {
    const p = { ...validPatch(), learningElements: ["نص بديل"] };
    expect(() =>
      applyBatchToMap(realMap(), batch([entry(M1_S1, p)])),
    ).toThrow("بلا إقرار");
  });

  it("يرفض تعديل حقل رسمي بإقرار لكن بلا تبرير موثّق", () => {
    const p = { ...validPatch(), learningElements: ["نص بديل"] };
    const meta = { ...M1_S1, allowOfficialFieldEdit: ["learningElements"] };
    expect(() => applyBatchToMap(realMap(), batch([entry(meta, p)]))).toThrow(
      "justification",
    );
  });

  it("يرفض إقرارًا لا يغطي الحقل المعدَّل", () => {
    const p = { ...validPatch(), competency: "كفاءة بديلة" };
    const meta = {
      ...M1_S1,
      allowOfficialFieldEdit: ["learningElements"],
      justification: "تصحيح موثّق من المذكرة الرسمية",
    };
    expect(() => applyBatchToMap(realMap(), batch([entry(meta, p)]))).toThrow(
      "بلا إقرار",
    );
  });

  it("يقبل التعديل الرسمي المُقرَّ والمبرَّر ويوثّقه في التقرير", () => {
    const p = { ...validPatch(), learningElements: ["عنصر مُصحَّح"] };
    const meta = {
      ...M1_S1,
      allowOfficialFieldEdit: ["learningElements"],
      justification: "تصحيح تاريخي موثّق من المذكرة التربوية رقم 01",
    };
    const { map, report } = applyBatchToMap(realMap(), batch([entry(meta, p)]));
    expect(report[0]!.officialFieldsEdited).toEqual(["learningElements"]);
    const m = map as never as Record<string, Record<string, { units: { unitNumber: number; situations: Record<string, unknown>[] }[] }>>;
    const s = m["السنة الرابعة متوسط"]!["التاريخ"]!.units
      .find((u) => u.unitNumber === 1)!
      .situations.find((x) => x.situationNumber === 1)!;
    expect(s.learningElements).toEqual(["عنصر مُصحَّح"]);
  });

  it("يرفض حقلًا غير معروف في الـ schema", () => {
    const p = { ...validPatch(), teacherNote: "ملاحظة" };
    expect(() => applyBatchToMap(realMap(), batch([entry(M1_S1, p)]))).toThrow(
      "غير معروفة",
    );
  });

  it("يرفض patch فارغًا", () => {
    expect(() => applyBatchToMap(realMap(), batch([entry(M1_S1, {})]))).toThrow(
      "فارغ",
    );
  });

  it("يقبل كل حقول الإثراء الثمانية", () => {
    expect(ENRICHABLE_FIELDS).toHaveLength(8);
    const p: Record<string, unknown> = {
      ...validPatch(),
      partialIntegration: "إدماج جزئي تجريبي.",
    };
    const { report } = applyBatchToMap(realMap(), batch([entry(M1_S1, p)]));
    expect(report[0]!.enrichedFields).toHaveLength(8);
  });
});

describe("apply-patch-batch — الذرّية (all-or-nothing)", () => {
  it("إن فشل patch واحد فلا يُطبَّق أي شيء ولا يتغيّر الأصل", () => {
    const original = strippedFixture();
    const base = countEnriched(original);
    const snapshot = JSON.stringify(original);
    const badEntry = entry({ ...M3_S1, situationTitle: "عنوان خاطئ" });

    expect(() =>
      applyBatchToMap(original, batch([entry(M1_S1), badEntry])),
    ).toThrow();

    // الأصل لم يُلمس
    expect(JSON.stringify(original)).toBe(snapshot);
    expect(countEnriched(original)).toBe(base);
  });

  it("فشل Zod في وضعية واحدة يُسقط الدفعة كلها", () => {
    const original = strippedFixture();
    const base = countEnriched(original);
    const invalidBloom = {
      ...validPatch(),
      bloomTags: [{ element: "عنصر", bloom: "not-a-bloom-level" }],
    };
    expect(() =>
      applyBatchToMap(original, batch([entry(M1_S1), entry(M3_S1, invalidBloom)])),
    ).toThrow();
    expect(countEnriched(original)).toBe(base);
  });
});

/* ═══════════ صيغة الأستاذ: { batch, level, subject, unitNumber, items[] } ═══════════ */
import { normalizeBatchFile, loadBatch } from "./apply-patch-batch";

describe("apply-patch-batch — صيغة items (PR-4)", () => {
  const raw = {
    batch: "4AM-history-m1",
    level: "4AM",
    subject: "التاريخ",
    unitNumber: 1,
    unitTitle: "الوثائق التاريخية",
    items: [
      { situationNumber: 1, situationTitle: "الوثيقة التاريخية", patch: { product: "منتوج" } },
      { situationNumber: 2, situationTitle: "دراسة رسالة بولينياك", patch: { product: "منتوج 2" } },
    ],
  };

  it("يُطبِّع items إلى patches ويرث المستوى/المادة/المقطع من الرأس", () => {
    const b = normalizeBatchFile(raw);
    expect(b.patches).toHaveLength(2);
    expect(b._batch?.name).toBe("4AM-history-m1");
    expect(b._batch?.expectedCount).toBe(2);
    expect(b.patches[0]!._meta).toMatchObject({
      level: "4AM", subject: "التاريخ", unitNumber: 1,
      unitTitle: "الوثائق التاريخية", situationNumber: 1,
      situationTitle: "الوثيقة التاريخية",
    });
  });

  it("يقبل قيمة item خاصة تتجاوز رأس الدفعة", () => {
    const b = normalizeBatchFile({
      ...raw,
      items: [{ level: "1AM", subject: "sub-geo", unitNumber: 1, situationNumber: 1, situationTitle: "المعالم والإحداثيات الجغرافية", patch: { product: "م" } }],
    });
    expect(b.patches[0]!._meta.level).toBe("1AM");
    expect(b.patches[0]!._meta.subject).toBe("sub-geo");
  });

  it("يرفض ملفًا بلا items ولا patches", () => {
    expect(() => normalizeBatchFile({ batch: "x" } as never)).toThrow("لا `items` ولا `patches`");
  });

  it("صيغة patches القديمة ما تزال تعمل (توافق رجعي)", () => {
    const b = normalizeBatchFile({ patches: raw.items.map((i) => ({ _meta: { level: "4AM", subject: "التاريخ", unitNumber: 1, situationNumber: i.situationNumber, situationTitle: i.situationTitle }, patch: i.patch })) } as never);
    expect(b.patches).toHaveLength(2);
  });
});

describe("apply-patch-batch — الدفعة الحقيقية 4AM-batch-1", () => {
  const batch = loadBatch("4AM-batch-1");

  it("تحمل 4 وضعيات من المقطع 1", () => {
    expect(batch.patches).toHaveLength(4);
    expect(batch._batch?.expectedCount).toBe(4);
    expect(batch.patches.map((p) => p._meta.situationNumber)).toEqual([1, 2, 3, 4]);
  });

  it("تنطبق على الخريطة الحقيقية بلا رفض (العناوين مطابقة للمرجع)", () => {
    const before = realMap();
    const base = countEnriched(before);
    const newlyCount = batch.patches.filter(
      (p) => !isEnrichedAt(before, p._meta),
    ).length;
    const { map, report } = applyBatchToMap(before, batch);
    expect(report).toHaveLength(4);
    /* الوضعيات 1-3 تحمل 8 حقول، والرابعة 7 بعد قرار حذف partialIntegration */
    expect(report.slice(0, 3).every((r) => r.enrichedFields.length === 8)).toBe(true);
    expect(report[3]!.enrichedFields).toHaveLength(7);
    expect(report[3]!.enrichedFields).not.toContain("partialIntegration");
    expect(report[0]!.situationTitle).toBe("الوثيقة التاريخية");
    expect(report[3]!.situationTitle).toBe("إدماج كلي: تحليل رسالة الأمير خالد");
    expect(countEnriched(map)).toBe(base + newlyCount);
    expect(countEnriched(map)).toBeGreaterThanOrEqual(5); /* 4AM م1 كاملة + الحرجة */
  });

  it("كل تعليمة فيها سند ومضمون (لا «—» في الجدول المطبوع)", () => {
    const { map } = applyBatchToMap(realMap(), batch);
    const m = map as never as Record<string, Record<string, { units: { unitNumber: number; situations: Record<string, never>[] }[] }>>;
    const sits = m["السنة الرابعة متوسط"]!["التاريخ"]!.units.find((u) => u.unitNumber === 1)!.situations;
    for (const s of sits) {
      const ins = (s as never as { instructions: Record<string, { text: string; supports: string; knowledge: string }> }).instructions;
      for (const k of ["first", "second", "third", "fourth"]) {
        expect(ins[k]!.text.length).toBeGreaterThan(10);
        expect(ins[k]!.supports.length).toBeGreaterThan(2);
        expect(ins[k]!.knowledge.length).toBeGreaterThan(2);
      }
    }
  });

  it("العنوان المرسل الأصلي للوضعية 4 كان سيُرفض (الحارس يعمل)", () => {
    const tampered = JSON.parse(JSON.stringify(batch)) as typeof batch;
    tampered.patches[3]!._meta.situationTitle = "إدماج كلي: تحليل رسالة الأمير خالد إلى الرئيس ولسون";
    expect(() => applyBatchToMap(realMap(), tampered)).toThrow("لا يطابق المفتاح الرباعي");
  });
});

/* ═══════════ الحذف الصريح _remove (تصحيح منهجي مُقرَّر) ═══════════ */
import { auditRemovals } from "./apply-patch-batch";

describe("apply-patch-batch — _remove", () => {
  const S4 = {
    level: "4AM", subject: "sub-hist", unitNumber: 1,
    situationTitle: "إدماج كلي: تحليل رسالة الأمير خالد", situationNumber: 4,
  };
  const enrichedFixture = () => {
    const { map } = applyBatchToMap(strippedFixture(), batch([
      entry({ ...M1_S1 }, { ...validPatch(), partialIntegration: "إدماج جزئي" }),
    ]));
    return map;
  };

  it("يحذف حقل إثراء صراحةً ويبقي الباقي", () => {
    const { map, report } = applyBatchToMap(enrichedFixture(), {
      patches: [{ _meta: M1_S1 as never, patch: {}, _remove: ["partialIntegration"] }],
    });
    expect(report[0]!.removedFields).toEqual(["partialIntegration"]);
    const m = map as never as Record<string, Record<string, { units: { unitNumber: number; situations: Record<string, unknown>[] }[] }>>;
    const s = m["السنة الرابعة متوسط"]!["التاريخ"]!.units.find((u) => u.unitNumber === 1)!.situations.find((x) => x.situationNumber === 1)!;
    expect("partialIntegration" in s).toBe(false);
    expect(s.problemSituation).toBeTruthy(); /* الباقي سليم */
  });

  it("يرفض حذف حقل رسمي رفضًا قاطعًا", () => {
    expect(() => auditRemovals({ _meta: M1_S1 as never, patch: {}, _remove: ["learningElements"] })).toThrow("لا يجوز أن يمسّ حقولًا رسمية");
    expect(() => applyBatchToMap(strippedFixture(), { patches: [{ _meta: M1_S1 as never, patch: {}, _remove: ["competency"] }] })).toThrow("لا يجوز أن يمسّ");
  });

  it("يرفض حذف حقل غير معروف", () => {
    expect(() => auditRemovals({ _meta: M1_S1 as never, patch: {}, _remove: ["teacherNote"] })).toThrow("غير معروفة");
  });

  it("patch فارغ مقبول مع _remove، ومرفوض بدونه", () => {
    expect(() => applyBatchToMap(strippedFixture(), { patches: [{ _meta: M1_S1 as never, patch: {} }] })).toThrow("لا شيء ليُثري ولا _remove");
    expect(() => applyBatchToMap(enrichedFixture(), { patches: [{ _meta: M1_S1 as never, patch: {}, _remove: ["product"] }] })).not.toThrow();
  });

  it("idempotent: الحذف مرتين لا يفشل ولا يغيّر", () => {
    const once = applyBatchToMap(enrichedFixture(), { patches: [{ _meta: M1_S1 as never, patch: {}, _remove: ["partialIntegration"] }] });
    const twice = applyBatchToMap(once.map, { patches: [{ _meta: M1_S1 as never, patch: {}, _remove: ["partialIntegration"] }] });
    expect(JSON.stringify(twice.map)).toBe(JSON.stringify(once.map));
  });

  it("الدفعة الحقيقية fix-s4 تُطبَّق على الخريطة الحية", () => {
    const b = loadBatch("4AM-batch-1-fix-s4");
    expect(b.patches).toHaveLength(1);
    expect(b.patches[0]!._remove).toEqual(["partialIntegration"]);
    const { report } = applyBatchToMap(realMap(), b);
    expect(report[0]!.quadruple).toBe("4AM|sub-hist|1|4");
    expect(report[0]!.removedFields).toEqual(["partialIntegration"]);
    void S4;
  });
});

describe("apply-patch-batch — الدفعة الحقيقية 4AM-batch-2 (المقطع 3)", () => {
  const batch2 = loadBatch("4AM-batch-2");

  it("4 وضعيات من «التاريخ العام» والمفاتيح موحّدة بالرمز", () => {
    expect(batch2.patches).toHaveLength(4);
    expect(batch2._batch?.expectedCount).toBe(4);
    const { report } = applyBatchToMap(realMap(), batch2);
    expect(report.map((r) => r.quadruple)).toEqual([
      "4AM|sub-hist|3|1", "4AM|sub-hist|3|2", "4AM|sub-hist|3|3", "4AM|sub-hist|3|4",
    ]);
    expect(report.every((r) => r.unitTitle === "التاريخ العام")).toBe(true);
  });

  it("الثلاث الأولى 8 حقول، والرابعة (إدماج كلي) 7 بلا partialIntegration", () => {
    const { report } = applyBatchToMap(realMap(), batch2);
    expect(report.slice(0, 3).every((r) => r.enrichedFields.length === 8)).toBe(true);
    expect(report[3]!.enrichedFields).toHaveLength(7);
    expect(report[3]!.enrichedFields).not.toContain("partialIntegration");
  });

  it("كل تعليماتها كائنات تحمل سندًا ومضمونًا (لا «—» في الجدول)", () => {
    const { map } = applyBatchToMap(realMap(), batch2);
    for (const t of [M3_S1, { ...M3_S1, situationNumber: 2, situationTitle: "أبعاد الصراع في القضية الفلسطينية" }]) {
      const s = findSituation(map, t) as never as {
        instructions: Record<string, { text: string; supports: string; knowledge: string }>;
      };
      for (const k of Object.keys(s.instructions)) {
        expect(s.instructions[k]!.text.length).toBeGreaterThan(10);
        expect(s.instructions[k]!.supports.length).toBeGreaterThan(2);
        expect(s.instructions[k]!.knowledge.length).toBeGreaterThan(2);
      }
    }
  });

  it("idempotent: إعادة التطبيق لا تغيّر بايتًا", () => {
    const once = applyBatchToMap(realMap(), batch2);
    const twice = applyBatchToMap(once.map, batch2);
    expect(JSON.stringify(twice.map)).toBe(JSON.stringify(once.map));
    expect(twice.report.every((r) => r.wasAlreadyEnriched)).toBe(true);
  });
});
