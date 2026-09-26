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
    const { map, report } = applyBatchToMap(
      realMap(),
      batch([entry(M1_S1), entry(M3_S1)]),
    );
    expect(report).toHaveLength(2);
    expect(report[0]!.quadruple).toBe("4AM|sub-hist|1|1");
    expect(report[1]!.quadruple).toBe("4AM|sub-hist|3|1");
    expect(report[0]!.enrichedFields).toHaveLength(Object.keys(validPatch()).length);
    expect(countEnriched(map)).toBe(3); // 1 سابقة + 2 جديدتان
  });

  it("لا يلمس الوضعيات الأخرى إطلاقًا", () => {
    const before = realMap();
    const { map } = applyBatchToMap(before, batch([entry(M1_S1)]));
    const b = JSON.stringify(before);
    const a = JSON.stringify(map);
    expect(a).not.toBe(b); // تغيّر ما
    expect(countEnriched(map)).toBe(2); // واحدة جديدة فقط
    // المقطع 3 لم يُلمس
    const m = map as never as Record<string, Record<string, { units: { unitNumber: number; situations: Record<string, unknown>[] }[] }>>;
    const u3 = m["السنة الرابعة متوسط"]!["التاريخ"]!.units.find((u) => u.unitNumber === 3)!;
    expect(u3.situations.every((s) => s.problemSituation == null)).toBe(true);
  });

  it("يعيد عدّادات دقيقة في التقرير", () => {
    const { report } = applyBatchToMap(realMap(), batch([entry(M1_S2)]));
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
    const first = applyBatchToMap(realMap(), batch([entry(M1_S1)]));
    const second = applyBatchToMap(first.map, batch([entry(M1_S1)]));
    expect(second.report[0]!.wasAlreadyEnriched).toBe(true);
    expect(countEnriched(second.map)).toBe(2);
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
    const original = realMap();
    const snapshot = JSON.stringify(original);
    const badEntry = entry({ ...M3_S1, situationTitle: "عنوان خاطئ" });

    expect(() =>
      applyBatchToMap(original, batch([entry(M1_S1), badEntry])),
    ).toThrow();

    // الأصل لم يُلمس
    expect(JSON.stringify(original)).toBe(snapshot);
    expect(countEnriched(original)).toBe(1);
  });

  it("فشل Zod في وضعية واحدة يُسقط الدفعة كلها", () => {
    const original = realMap();
    const invalidBloom = {
      ...validPatch(),
      bloomTags: [{ element: "عنصر", bloom: "not-a-bloom-level" }],
    };
    expect(() =>
      applyBatchToMap(original, batch([entry(M1_S1), entry(M3_S1, invalidBloom)])),
    ).toThrow();
    expect(countEnriched(original)).toBe(1);
  });
});
