import { describe, it, expect } from "vitest";
import {
  situationExtendedSchema,
  unitExtendedSchema,
  subjectExtendedSchema,
  yearExtendedSchema,
  curriculumMapExtendedSchema,
  bloomLevelSchema,
  bloomTaggedElementSchema,
  supportsSchema,
  instructionsSchema,
  problemSituationSchema,
  BLOOM_LEVELS,
} from "./curriculum";

// ─────────────────────────────────────────────
// 1. bloomLevelSchema
// ─────────────────────────────────────────────
describe("bloomLevelSchema", () => {
  it("يقبل المستويات الستة", () => {
    BLOOM_LEVELS.forEach((l) => {
      expect(() => bloomLevelSchema.parse(l)).not.toThrow();
    });
  });

  it("يرفض مستوى غير معروف", () => {
    expect(() => bloomLevelSchema.parse("memorize")).toThrow();
  });

  it("متوافق مع Bloom في assessment-rules.ts", () => {
    expect(BLOOM_LEVELS).toEqual([
      "remember",
      "understand",
      "apply",
      "analyze",
      "evaluate",
      "create",
    ]);
    expect(BLOOM_LEVELS.length).toBe(6);
  });
});

// ─────────────────────────────────────────────
// 2. bloomTaggedElementSchema
// ─────────────────────────────────────────────
describe("bloomTaggedElementSchema", () => {
  it("يقبل عنصرًا مع bloom صحيح", () => {
    const el = { element: "مراحل الاحتلال", bloom: "remember" };
    expect(() => bloomTaggedElementSchema.parse(el)).not.toThrow();
  });

  it("يرفض عنصرًا بدون bloom", () => {
    expect(() =>
      bloomTaggedElementSchema.parse({ element: "مراحل الاحتلال" })
    ).toThrow();
  });

  it("يرفض bloom غير صحيح", () => {
    expect(() =>
      bloomTaggedElementSchema.parse({ element: "شيء", bloom: "know" })
    ).toThrow();
  });

  it("يرفض element فارغًا", () => {
    expect(() =>
      bloomTaggedElementSchema.parse({ element: "", bloom: "remember" })
    ).toThrow();
  });
});

// ─────────────────────────────────────────────
// 3. supportsSchema
// ─────────────────────────────────────────────
describe("supportsSchema", () => {
  it("يقبل كائنًا فارغًا", () => {
    expect(() => supportsSchema.parse({})).not.toThrow();
  });

  it("يقبل نصوصًا فقط", () => {
    expect(() =>
      supportsSchema.parse({ texts: ["نص السياسة الاستعمارية"] })
    ).not.toThrow();
  });

  it("يقبل خرائط + جداول + صورًا", () => {
    expect(() =>
      supportsSchema.parse({
        maps: ["خرائط الاحتلال"],
        tables: ["جدول المقاومات"],
        images: ["صور المقاومات"],
      })
    ).not.toThrow();
  });

  it("يرفض قيمة غير مصفوفة", () => {
    expect(() => supportsSchema.parse({ texts: "نص" })).toThrow();
  });

  it("يرفض حقولًا غير معروفة (strict)", () => {
    expect(() =>
      supportsSchema.parse({ unknown_field: ["x"] })
    ).toThrow();
  });
});

// ─────────────────────────────────────────────
// 4. instructionsSchema
// ─────────────────────────────────────────────
describe("instructionsSchema", () => {
  it("يقبل كائنًا فارغًا", () => {
    expect(() => instructionsSchema.parse({})).not.toThrow();
  });

  it("يقبل تعليمات جزئية", () => {
    expect(() =>
      instructionsSchema.parse({ first: "تعليمية أولى" })
    ).not.toThrow();
  });

  it("يقبل التعليمات الخمس كاملة", () => {
    expect(() =>
      instructionsSchema.parse({
        first: "أولى",
        second: "ثانية",
        third: "ثالثة",
        fourth: "رابعة",
        fifth: "خامسة",
      })
    ).not.toThrow();
  });
});

// ─────────────────────────────────────────────
// 5. problemSituationSchema
// ─────────────────────────────────────────────
describe("problemSituationSchema", () => {
  it("يقبل global + partial", () => {
    expect(() =>
      problemSituationSchema.parse({
        global: "سياق عام",
        partial: "سياق خاص",
      })
    ).not.toThrow();
  });

  it("يرفض غياب global", () => {
    expect(() =>
      problemSituationSchema.parse({ partial: "فقط" })
    ).toThrow();
  });

  it("يرفض global فارغًا", () => {
    expect(() =>
      problemSituationSchema.parse({ global: "", partial: "شيء" })
    ).toThrow();
  });
});

// ─────────────────────────────────────────────
// 6. الوضعية القديمة (13 حقلًا) — backward compatibility
// ─────────────────────────────────────────────
const oldSituation = {
  situationNumber: 1,
  situationTitle: "دراسة الآثار",
  isIntegration: false,
  duration: "03 سا",
  competency: "يوظف الآثار...",
  compositeCompetency: "إبراز قيمة الموروث...",
  resources: ["الصور", "الخرائط"],
  learningElements: ["تعريف الآثار", "أنواع الآثار"],
  sources: ["الكتاب المدرسي ص10-21"],
  activity: "التمرن على خطوات...",
  relation: "المقطع الأول (الوثائق التاريخية)",
  sourceRef: "مذكرة رقم 01 — عبدالحميد",
  verifiedFrom: "مذكرة الأستاذ النموذجية",
};

describe("situationExtendedSchema — backward compatible", () => {
  it("يقبل الوضعية القديمة (13 حقلًا فقط)", () => {
    expect(() => situationExtendedSchema.parse(oldSituation)).not.toThrow();
  });

  it("يرفض وضعية ناقصة حقلًا إلزاميًا", () => {
    const { situationTitle: _situationTitle, ...incomplete } = oldSituation;
    expect(() => situationExtendedSchema.parse(incomplete)).toThrow();
  });

  it("يرفض situationNumber = 0", () => {
    expect(() =>
      situationExtendedSchema.parse({ ...oldSituation, situationNumber: 0 })
    ).toThrow();
  });

  it("يرفض situationNumber سالبًا", () => {
    expect(() =>
      situationExtendedSchema.parse({ ...oldSituation, situationNumber: -1 })
    ).toThrow();
  });

  it("يرفض situationTitle فارغًا", () => {
    expect(() =>
      situationExtendedSchema.parse({ ...oldSituation, situationTitle: "" })
    ).toThrow();
  });

  it("يرفض duration فارغًا", () => {
    expect(() =>
      situationExtendedSchema.parse({ ...oldSituation, duration: "" })
    ).toThrow();
  });

  it("يرفض resources ليست مصفوفة", () => {
    expect(() =>
      situationExtendedSchema.parse({ ...oldSituation, resources: "الصور" })
    ).toThrow();
  });

  it("يرفض حقولًا غير معروفة (strict)", () => {
    expect(() =>
      situationExtendedSchema.parse({
        ...oldSituation,
        unknown_new_field: "x",
      })
    ).toThrow();
  });
});

// ─────────────────────────────────────────────
// 7. الوضعية الموسعة — الحقول الجديدة
// ─────────────────────────────────────────────
describe("situationExtendedSchema — حقول جديدة", () => {
  it("يقبل problemSituation كاملة", () => {
    expect(() =>
      situationExtendedSchema.parse({
        ...oldSituation,
        problemSituation: {
          global: "لم يقف الشعب الجزائري مكتوف الأيدي...",
          partial: "بمناسبة عيد الاستقلال 5 جويلية...",
        },
      })
    ).not.toThrow();
  });

  it("يقبل supports بأنواعها", () => {
    expect(() =>
      situationExtendedSchema.parse({
        ...oldSituation,
        supports: {
          maps: ["خرائط الاحتلال"],
          tables: ["جدول المقاومات"],
          texts: ["نص السياسة الاستعمارية"],
          images: ["صور المقاومات"],
        },
      })
    ).not.toThrow();
  });

  it("يقبل instructions جزئية", () => {
    expect(() =>
      situationExtendedSchema.parse({
        ...oldSituation,
        instructions: {
          first: "اعتمادا على مكتسباتك القبلية...",
          second: "استنتج أهداف الحصار...",
        },
      })
    ).not.toThrow();
  });

  it("يقبل product", () => {
    expect(() =>
      situationExtendedSchema.parse({
        ...oldSituation,
        product: "تقديم عرض يوضح سير الاحتلال وأساليب المقاومة",
      })
    ).not.toThrow();
  });

  it("يقبل partialIntegration", () => {
    expect(() =>
      situationExtendedSchema.parse({
        ...oldSituation,
        partialIntegration: "حدد الإطار الزمني لتصنيف الاحتلال",
      })
    ).not.toThrow();
  });

  it("يقبل concepts كمصفوفة", () => {
    expect(() =>
      situationExtendedSchema.parse({
        ...oldSituation,
        concepts: ["الحصار البحري", "سطاوالي", "الأرض المحروقة"],
      })
    ).not.toThrow();
  });

  it("يقبل values كمصفوفة", () => {
    expect(() =>
      situationExtendedSchema.parse({
        ...oldSituation,
        values: ["الاعتزاز بالهوية", "قيمة التضحية"],
      })
    ).not.toThrow();
  });

  it("يقبل bloomTags", () => {
    expect(() =>
      situationExtendedSchema.parse({
        ...oldSituation,
        bloomTags: [
          { element: "مراحل الاحتلال", bloom: "remember" },
          { element: "تحليل السياسة", bloom: "analyze" },
        ],
      })
    ).not.toThrow();
  });

  it("يرفض bloomTags بقيمة bloom خاطئة", () => {
    expect(() =>
      situationExtendedSchema.parse({
        ...oldSituation,
        bloomTags: [{ element: "شيء", bloom: "know" }],
      })
    ).toThrow();
  });
});

// ─────────────────────────────────────────────
// 8. الوضعية الكاملة الموسعة — الحالة الحرجة 4AM
// ─────────────────────────────────────────────
describe("situationExtendedSchema — الوضعية الحرجة 4AM", () => {
  const integrationSituation = {
    ...oldSituation,
    situationNumber: 1,
    situationTitle: "الاحتلال الفرنسي ومقاومته",
    isIntegration: false,
    duration: "5 سا و30 د",
    problemSituation: {
      global: "لم يقف الشعب الجزائري مكتوف الأيدي منذ وصول الجيوش الفرنسية...",
      partial: "بمناسبة عيد الاستقلال 5 جويلية بثت إحدى القنوات...",
    },
    supports: {
      maps: ["خرائط الاحتلال ص33-34-37"],
      tables: ["جدول المقاومات الشعبية ص34"],
      texts: ["نص السياسة الاستعمارية ص37"],
      images: ["صور المقاومات ص34-37"],
    },
    instructions: {
      first: "اعتمادا على مكتسباتك القبلية والسندات...",
      second: "استنتج أهداف الحصار البحري...",
      third: "استنتج خصائص مرحلة الهجوم...",
      fourth: "استنتج خصائص مرحلة التوسع.",
    },
    product: "تقديم عرض يوضح سير الاحتلال وأساليب المقاومة",
    partialIntegration: "اعتمادا على سندات ص 38-39 حدد الإطار الزمني...",
    concepts: [
      "الحصار البحري",
      "معركة سطاوالي",
      "معاهدة دي ميشال",
      "معاهدة التافنة",
      "الأرض المحروقة",
      "الإبادة",
    ],
    values: [
      "الاعتزاز بالهوية الوطنية",
      "تثمين المقاومة الشعبية",
      "قيمة التضحية والفداء",
    ],
    bloomTags: [
      { element: "مراحل الاحتلال", bloom: "remember" },
      { element: "المقاومة المنظمة", bloom: "understand" },
      { element: "تحليل السياسة الاستعمارية", bloom: "analyze" },
      { element: "تقييم دور المقاومة", bloom: "evaluate" },
    ],
  };

  it("يقبل الوضعية الموسعة كاملة", () => {
    expect(() =>
      situationExtendedSchema.parse(integrationSituation)
    ).not.toThrow();
  });

  it("يحفظ جميع الحقول بعد parse", () => {
    const parsed = situationExtendedSchema.parse(integrationSituation);
    expect(parsed.problemSituation?.global).toBeTruthy();
    expect(parsed.instructions?.first).toBeTruthy();
    expect(parsed.concepts).toHaveLength(6);
    expect(parsed.values).toHaveLength(3);
    expect(parsed.bloomTags).toHaveLength(4);
  });
});

// ─────────────────────────────────────────────
// 9. الهرمية
// ─────────────────────────────────────────────
describe("الهرمية الكاملة", () => {
  const unit = {
    unitNumber: 2,
    unitTitle: "التاريخ الوطني",
    unitDuration: "15 ساعة",
    situations: [oldSituation],
  };

  it("unitExtendedSchema يقبل وحدة كاملة", () => {
    expect(() => unitExtendedSchema.parse(unit)).not.toThrow();
  });

  it("unitExtendedSchema يقبل unitDuration اختياريًا", () => {
    const { unitDuration: _unitDuration, ...rest } = unit;
    expect(() => unitExtendedSchema.parse(rest)).not.toThrow();
  });

  it("subjectExtendedSchema يقبل units", () => {
    expect(() =>
      subjectExtendedSchema.parse({ units: [unit] })
    ).not.toThrow();
  });

  it("yearExtendedSchema يقبل المواد الثلاث", () => {
    const year = {
      "التاريخ": { units: [unit] },
      "الجغرافيا": { units: [unit] },
      "التربية المدنية": { units: [unit] },
    };
    expect(() => yearExtendedSchema.parse(year)).not.toThrow();
  });

  it("yearExtendedSchema يرفض مادة مفقودة", () => {
    expect(() =>
      yearExtendedSchema.parse({
        "التاريخ": { units: [unit] },
        "الجغرافيا": { units: [unit] },
        // ناقصة المدنية
      })
    ).toThrow();
  });

  it("curriculumMapExtendedSchema يقبل 4 سنوات", () => {
    const year = {
      "التاريخ": { units: [unit] },
      "الجغرافيا": { units: [unit] },
      "التربية المدنية": { units: [unit] },
    };
    expect(() =>
      curriculumMapExtendedSchema.parse({
        "السنة الأولى متوسط": year,
        "السنة الثانية متوسط": year,
        "السنة الثالثة متوسط": year,
        "السنة الرابعة متوسط": year,
      })
    ).not.toThrow();
  });

  it("curriculumMapExtendedSchema يرفض سنة مفقودة", () => {
    const year = {
      "التاريخ": { units: [unit] },
      "الجغرافيا": { units: [unit] },
      "التربية المدنية": { units: [unit] },
    };
    expect(() =>
      curriculumMapExtendedSchema.parse({
        "السنة الأولى متوسط": year,
        "السنة الثانية متوسط": year,
        // ناقصة الثالثة
        "السنة الرابعة متوسط": year,
      })
    ).toThrow();
  });
});

// ─────────────────────────────────────────────
// 10. الاختبار الذهبي — 144 وضعية حقيقية
// ─────────────────────────────────────────────
import realCurriculum from "@/data/curriculum-map.json";

describe("التحقق على الخريطة الحقيقية (144 وضعية)", () => {
  it("curriculumMapExtendedSchema يقبل الخريطة الحقيقية كاملة", () => {
    expect(() =>
      curriculumMapExtendedSchema.parse(realCurriculum)
    ).not.toThrow();
  });

  it("كل الوضعيات الـ 144 تمر بـ situationExtendedSchema", () => {
    let count = 0;
    for (const yearName of Object.keys(realCurriculum)) {
      const year = (realCurriculum as any)[yearName];
      for (const subjectName of Object.keys(year)) {
        const subject = year[subjectName];
        for (const unit of subject.units) {
          for (const sit of unit.situations) {
            expect(() => situationExtendedSchema.parse(sit)).not.toThrow();
            count++;
          }
        }
      }
    }
    expect(count).toBe(144);
  });

  it("الحالة الحرجة 4AM التاريخ م2 و1 موجودة ومتحققة", () => {
    const y4 = (realCurriculum as any)["السنة الرابعة متوسط"]["التاريخ"].units;
    const m2 = y4.find((u: any) => u.unitNumber === 2);
    expect(m2).toBeDefined();
    expect(m2.unitTitle).toBe("التاريخ الوطني");
    const s1 = m2.situations.find((s: any) => s.situationNumber === 1);
    expect(s1).toBeDefined();
    expect(s1.situationTitle).toBe("الاحتلال الفرنسي ومقاومته");
    expect(s1.duration).toBe("5 سا و30 د");
    expect(() => situationExtendedSchema.parse(s1)).not.toThrow();
  });
});

/* ═══════════ PR-4: التعليمات بصيغتين (نص / كائن) ═══════════ */
import { instructionItemSchema } from "./curriculum";
import { getExtendedSituationByQuadruple } from "@/data/curriculum-map-lookup";

describe("instructionItemSchema — الصيغتان", () => {
  it("يقبل النص البسيط (صيغة PR-2)", () => {
    expect(instructionItemSchema.parse("استنتج أهداف الحصار البحري.")).toBe("استنتج أهداف الحصار البحري.");
  });

  it("يقبل الكائن الكامل (صيغة PR-4)", () => {
    const r = instructionItemSchema.parse({ text: "قدّم الوثيقة.", supports: "نص ص51", knowledge: "تقديم الوثيقة" });
    expect(r).toEqual({ text: "قدّم الوثيقة.", supports: "نص ص51", knowledge: "تقديم الوثيقة" });
  });

  it("يقبل الكائن بلا supports/knowledge (اختياريان)", () => {
    expect(instructionItemSchema.parse({ text: "حلّل الوثيقة." })).toEqual({ text: "حلّل الوثيقة." });
  });

  it("يرفض كائنًا بلا text", () => {
    expect(instructionItemSchema.safeParse({ supports: "سند" }).success).toBe(false);
    expect(instructionItemSchema.safeParse({ text: "" }).success).toBe(false);
  });

  it("يرفض حقلًا غير معروف داخل الكائن (strict)", () => {
    expect(instructionItemSchema.safeParse({ text: "ت", difficulty: "easy" }).success).toBe(false);
  });

  it("يرفض الأنواع الأخرى (عدد/كائن فارغ/مصفوفة)", () => {
    expect(instructionItemSchema.safeParse(123).success).toBe(false);
    expect(instructionItemSchema.safeParse({}).success).toBe(false);
    expect(instructionItemSchema.safeParse(["ت"]).success).toBe(false);
  });

  it("الوضعية 4AM|sub-hist|1|2 الحقيقية تعليماتها كائنات صالحة", () => {
    const sit = getExtendedSituationByQuadruple("4AM", "sub-hist", 1, 2);
    expect(sit).not.toBeNull();
    expect(typeof sit!.instructions!.first).toBe("object");
    const first = sit!.instructions!.first as { text: string; supports: string; knowledge: string };
    expect(first.text.length).toBeGreaterThan(10);
    expect(first.supports).toBe("نص رسالة بولينياك");
    expect(first.knowledge).toBe("تقديم الوثيقة التاريخية");
  });

  it("الوضعية الحرجة (PR-2) ما تزال نصوصًا بسيطة — توافق رجعي", () => {
    const sit = getExtendedSituationByQuadruple("4AM", "sub-hist", 2, 1);
    expect(typeof sit!.instructions!.first).toBe("string");
  });
});
