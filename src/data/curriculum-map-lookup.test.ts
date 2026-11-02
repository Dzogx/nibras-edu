/**
 * اختبارات طبقة البحث في الخريطة — heart of «لا includes() للانتماء».
 *
 * كل التوقعات مبنية على الخريطة الحقيقية (144 وضعية) لا على تثبيت مصنوع،
 * فأي انحراف في البيانات أو في المنطق يسقط هنا فورًا.
 */
import { describe, it, expect } from "vitest";
import {
  FIELD_MAPPING,
  getCurriculumSituationByQuadruple,
  getCurriculumSituationByTitles,
  getCurriculumSituationForMeta,
  getExtendedSituationByQuadruple,
  getExtendedSituationForMeta,
  getSiblingSituations,
  hasCurriculumSituation,
} from "./curriculum-map-lookup";
import { findPlainLearningRef } from "./curriculum-test-fixtures";

/* حالة متطورة → تُبحث وقت التشغيل (درس الاختبارات الهشّة) */
const PLAIN_REF = findPlainLearningRef();

const CRITICAL = { level: "4AM", subject: "sub-hist", unit: 2, sit: 1 };

describe("getCurriculumSituationByQuadruple — المفتاح الرباعي", () => {
  it("يعيد الوضعية الحرجة كاملة بكل حقولها الرسمية", () => {
    const r = getCurriculumSituationByQuadruple(CRITICAL.level, CRITICAL.subject, CRITICAL.unit, CRITICAL.sit);
    expect(r).not.toBeNull();
    expect(r!.situationTitle).toBe("الاحتلال الفرنسي ومقاومته");
    expect(r!.unitTitle).toBe("التاريخ الوطني");
    expect(r!.duration).toBe("5 سا و30 د");
    expect(r!.levelNameAr).toBe("السنة الرابعة متوسط");
    expect(r!.subjectNameAr).toBe("التاريخ");
    expect(r!.isIntegration).toBe(false);
    expect(r!.learningElements.length).toBeGreaterThan(0);
  });

  it("provenance = «النص الرسمي» لأن sourceRef حقيقي", () => {
    const r = getCurriculumSituationByQuadruple("4AM", "sub-hist", 2, 1);
    expect(r!.provenance).toBe("النص الرسمي");
    expect(r!.sourceRef).toBe("مذكرة رقم 01-06 — دحمان");
  });

  it("يقبل اسم المستوى العربي مكان الرمز", () => {
    const r = getCurriculumSituationByQuadruple("السنة الرابعة متوسط", "sub-hist", 2, 1);
    expect(r).not.toBeNull();
    expect(r!.situationTitle).toBe("الاحتلال الفرنسي ومقاومته");
  });

  it("يقبل اسم المادة العربي مكان الرمز", () => {
    const r = getCurriculumSituationByQuadruple("1AM", "التاريخ", 2, 1);
    expect(r).not.toBeNull();
    expect(r!.situationTitle).toBe("المجال الجغرافي للممالك الأمازيغية");
  });

  it("يعيد null لكل مفتاح غير موجود (بلا تخمين ولا تقريب)", () => {
    expect(getCurriculumSituationByQuadruple("4AM", "sub-hist", 9, 1)).toBeNull();
    expect(getCurriculumSituationByQuadruple("4AM", "sub-hist", 2, 9)).toBeNull();
    expect(getCurriculumSituationByQuadruple("9AM", "sub-hist", 2, 1)).toBeNull();
    expect(getCurriculumSituationByQuadruple("4AM", "sub-phi", 2, 1)).toBeNull();
  });

  it("لا يخلط بين المواد: مفتاح الجغرافيا لا يعيد وضعية التاريخ", () => {
    const hist = getCurriculumSituationByQuadruple("4AM", "sub-hist", 2, 1);
    const geo = getCurriculumSituationByQuadruple("4AM", "sub-geo", 2, 1);
    expect(hist).not.toBeNull();
    expect(geo).not.toBeNull();
    expect(geo!.situationTitle).not.toBe(hist!.situationTitle);
    expect(geo!.subjectNameAr).toBe("الجغرافيا");
  });
});

describe("getCurriculumSituationByTitles — العناوين", () => {
  it("مطابقة تامة تعيد الوضعية", () => {
    const r = getCurriculumSituationByTitles("السنة الرابعة متوسط", "التاريخ", "التاريخ الوطني", "الاحتلال الفرنسي ومقاومته");
    expect(r).not.toBeNull();
    expect(r!.unitNumber).toBe(2);
    expect(r!.situationNumber).toBe(1);
  });

  it("ينظّف تسمية المقطع المزخرفة (المقطع 2: … (10 سا))", () => {
    const r = getCurriculumSituationByTitles("السنة الرابعة متوسط", "التاريخ", "المقطع 2: التاريخ الوطني (10 سا)", "الاحتلال الفرنسي ومقاومته");
    expect(r).not.toBeNull();
    expect(r!.unitTitle).toBe("التاريخ الوطني");
  });

  it("عنوان جزئي أو مغاير → null (لا includes)", () => {
    expect(getCurriculumSituationByTitles("السنة الرابعة متوسط", "التاريخ", "التاريخ الوطني", "الاحتلال")).toBeNull();
    expect(getCurriculumSituationByTitles("السنة الرابعة متوسط", "التاريخ", "التاريخ الوطني", "الاحتلال الفرنسي ومقاومته الاستعمارية")).toBeNull();
    expect(getCurriculumSituationByTitles("السنة الرابعة متوسط", "التاريخ", "التاريخ العام", "الاحتلال الفرنسي ومقاومته")).toBeNull();
  });

  it("يتجاهل المسافات الزائدة في عنوان الوضعية", () => {
    const r = getCurriculumSituationByTitles("السنة الرابعة متوسط", "التاريخ", "التاريخ الوطني", "  الاحتلال الفرنسي ومقاومته  ");
    expect(r).not.toBeNull();
  });
});

describe("getCurriculumSituationForMeta + hasCurriculumSituation", () => {
  it("مع المقطع: مطابقة تامة", () => {
    const r = getCurriculumSituationForMeta({
      level: "السنة الرابعة متوسط", subject: "التاريخ", unit: "التاريخ الوطني",
      title: "الاحتلال الفرنسي ومقاومته",
    });
    expect(r).not.toBeNull();
    expect(r!.situationTitle).toBe("الاحتلال الفرنسي ومقاومته");
  });

  it("بلا مقطع: يبحث في كل مقاطع المادة بالمطابقة التامة", () => {
    const r = getCurriculumSituationForMeta({
      level: "4AM", subject: "sub-hist", title: "بؤر التوتر في العالم",
    });
    expect(r).not.toBeNull();
    expect(r!.unitTitle).toBe("التاريخ العام");
    expect(r!.unitNumber).toBe(3);
  });

  it("sequence أولى من title", () => {
    const r = getCurriculumSituationForMeta({
      level: "4AM", subject: "sub-hist", unit: "التاريخ الوطني",
      title: "عنوان غير رسمي", sequence: "الثورة التحريرية",
    });
    expect(r).not.toBeNull();
    expect(r!.situationTitle).toBe("الثورة التحريرية");
  });

  it("عنوان غير رسمي → null، وhasCurriculumSituation تعيد false", () => {
    const meta = { level: "4AM", subject: "sub-hist", unit: "التاريخ الوطني", title: "درس مخترع غير موجود" };
    expect(getCurriculumSituationForMeta(meta)).toBeNull();
    expect(hasCurriculumSituation(meta)).toBe(false);
  });

  it("hasCurriculumSituation تعيد true للوضعية الرسمية", () => {
    expect(hasCurriculumSituation({
      level: "4AM", subject: "sub-hist", unit: "التاريخ الوطني", title: "الاحتلال الفرنسي ومقاومته",
    })).toBe(true);
  });

  it("مادة/مستوى غير موجودين → null بلا استثناء", () => {
    expect(getCurriculumSituationForMeta({ level: "5AM", subject: "sub-hist", title: "الاحتلال الفرنسي ومقاومته" })).toBeNull();
    expect(getCurriculumSituationForMeta({ level: "4AM", subject: "الفلسفة", title: "الاحتلال الفرنسي ومقاومته" })).toBeNull();
  });
});

describe("الطبقة الموسعة (Knowledge Base)", () => {
  it("FIELD_MAPPING: 8 حقول، وvalues ↔ values_list هو الاختلاف الوحيد", () => {
    expect(Object.keys(FIELD_MAPPING)).toHaveLength(8);
    expect(FIELD_MAPPING.values).toBe("values_list");
    expect(FIELD_MAPPING.problemSituation).toBe("problem_situation");
    expect(FIELD_MAPPING.partialIntegration).toBe("partial_integration");
    expect(FIELD_MAPPING.bloomTags).toBe("bloom_tags");
    for (const [k, v] of Object.entries(FIELD_MAPPING))
      if (k !== "values" && k !== "problemSituation" && k !== "partialIntegration" && k !== "bloomTags")
        expect(v).toBe(k);
  });

  it("getExtendedSituationByQuadruple يعيد الحقول الموسّعة للمُثراة", () => {
    const r = getExtendedSituationByQuadruple("4AM", "sub-hist", 2, 1);
    expect(r).not.toBeNull();
    expect(r!.problemSituation?.global).toContain("14 جوان 1830");
    expect(r!.concepts).toHaveLength(10);
    expect(r!.values).toEqual(["الهوية الوطنية", "الذاكرة الوطنية"]); /* بعد قرار الأستاذ 1ج: قيم مشتقة من نص الكفاءة */
    expect(r!.bloomTags).toHaveLength(8);
    expect(typeof r!.instructions!.first).toBe("string"); /* صيغة PR-2 النصية */
  });

  it("ويعيد صيغة PR-4 الكائنية للدفعة الأولى", () => {
    const r = getExtendedSituationByQuadruple("4AM", "sub-hist", 1, 2);
    expect(r).not.toBeNull();
    const first = r!.instructions!.first as { text: string; supports: string; knowledge: string };
    expect(typeof first).toBe("object");
    expect(first.text).toContain("رسالة بولينياك");
    expect(first.knowledge).toBe("تقديم الوثيقة التاريخية");
  });

  it("الإدماج الكلي لا يحمل partialIntegration (قرار الأستاذ)", () => {
    const r = getExtendedSituationByQuadruple("4AM", "sub-hist", 1, 4);
    expect(r).not.toBeNull();
    expect(r!.isIntegration).toBe(true);
    expect(r!.partialIntegration).toBeUndefined();
    expect(r!.problemSituation).toBeTruthy();
  });

  it.skipIf(!PLAIN_REF)("الوضعية غير المُثراة تمرّ بلا حقول جديدة (توافق رجعي)", () => {
    const ref = PLAIN_REF!;
    const r = getExtendedSituationByQuadruple(ref.levelCode, ref.subjectCode, ref.unitNumber, ref.situationNumber);
    expect(r).not.toBeNull();
    expect(r!.situationTitle).toBe(ref.situationTitle);
    expect(r!.problemSituation).toBeUndefined();
    expect(r!.concepts).toBeUndefined();
    expect(r!.instructions).toBeUndefined();
    /* الحقول الرسمية الثلاثة عشر تبقى سليمة */
    expect(r!.duration.length).toBeGreaterThan(0);
    expect(r!.learningElements.length).toBeGreaterThan(0);
  });

  it("مفتاح غير موجود → null", () => {
    expect(getExtendedSituationByQuadruple("4AM", "sub-hist", 9, 1)).toBeNull();
    expect(getExtendedSituationByQuadruple("9AM", "sub-hist", 1, 1)).toBeNull();
  });

  it("getSiblingSituations: 4 وضعيات شقيقة في المقطع نفسه", () => {
    const sib = getSiblingSituations("4AM", "sub-hist", 1);
    expect(sib).toHaveLength(4);
    expect(sib.map((s) => s.situationNumber)).toEqual([1, 2, 3, 4]);
    expect(sib.every((s) => s.problemSituation != null)).toBe(true); /* الدفعة 1 كاملة */
  });

  it("الأخوات لا يتجاوزن المقطع (لا نقل بين المقاطع)", () => {
    const sib = getSiblingSituations("4AM", "sub-hist", 2);
    expect(sib).toHaveLength(4);
    expect(sib.map((s) => s.situationTitle)).toContain("الاحتلال الفرنسي ومقاومته");
    expect(sib.map((s) => s.situationTitle)).not.toContain("الوثيقة التاريخية");
  });

  it("مقطع غير موجود → مصفوفة فارغة لا استثناء", () => {
    expect(getSiblingSituations("4AM", "sub-hist", 9)).toEqual([]);
    expect(getSiblingSituations("9AM", "sub-hist", 1)).toEqual([]);
  });

  it("getExtendedSituationForMeta: مطابقة تامة بالعنوان", () => {
    const r = getExtendedSituationForMeta({
      level: "4AM", subject: "sub-hist", unit: "التاريخ الوطني", title: "الاحتلال الفرنسي ومقاومته",
    });
    expect(r).not.toBeNull();
    expect(r!.concepts).toContain("الحصار البحري");
  });

  it("ويعمل بالرمز أو بالاسم العربي للمستوى والمادة", () => {
    const byCode = getExtendedSituationForMeta({ level: "4AM", subject: "sub-hist", title: "الاحتلال الفرنسي ومقاومته" });
    const byName = getExtendedSituationForMeta({ level: "السنة الرابعة متوسط", subject: "التاريخ", title: "الاحتلال الفرنسي ومقاومته" });
    expect(byCode).not.toBeNull();
    expect(byName).not.toBeNull();
    expect(byCode!.situationTitle).toBe(byName!.situationTitle);
  });

  it("عنوان جزئي → null (لا مطابقة غامضة)", () => {
    expect(getExtendedSituationForMeta({ level: "4AM", subject: "sub-hist", title: "الاحتلال" })).toBeNull();
    expect(getExtendedSituationForMeta({ level: "4AM", subject: "sub-hist", title: "درس غير موجود" })).toBeNull();
  });

  it("sequence أولى من title", () => {
    const r = getExtendedSituationForMeta({
      level: "4AM", subject: "sub-hist", title: "أي شيء", sequence: "دراسة رسالة بولينياك",
    });
    expect(r).not.toBeNull();
    expect(r!.situationTitle).toBe("دراسة رسالة بولينياك");
  });
});

describe("getCurriculumSituationForMeta — الفروع الدفاعية", () => {
  it("بلا مقطع وعنوان غير موجود → null (لا بحث تقريبي)", () => {
    expect(
      getCurriculumSituationForMeta({ level: "4AM", subject: "sub-hist", title: "عنوان لا وجود له في البرنامج" }),
    ).toBeNull();
    expect(
      hasCurriculumSituation({ level: "4AM", subject: "sub-hist", title: "عنوان لا وجود له في البرنامج" }),
    ).toBe(false);
  });

  it("اسم المادة المجرّد («تاريخ») يُطبَّع إلى رمزه", () => {
    const r = getExtendedSituationForMeta({ level: "4AM", subject: "تاريخ", title: "الاحتلال الفرنسي ومقاومته" });
    expect(r).not.toBeNull();
    expect(r!.situationTitle).toBe("الاحتلال الفرنسي ومقاومته");
  });

  it("اسم المستوى المجرّد يُطبَّع كذلك", () => {
    const r = getExtendedSituationForMeta({ level: "السنة الرابعة متوسط", subject: "تاريخ", title: "الاحتلال الفرنسي ومقاومته" });
    expect(r).not.toBeNull();
    expect(r!.concepts).toContain("الحصار البحري");
  });

  it("عنوان مختصر يطابق الوضعية الرسمية في الجغرافيا والمدنية", () => {
    const geo = getExtendedSituationForMeta({
      level: "السنة الرابعة متوسط",
      subject: "الجغرافيا",
      title: "موقع الجزائر",
    });
    expect(geo?.situationTitle).toMatch(/موقع الجزائر/);
    const civ = getExtendedSituationForMeta({
      level: "السنة الرابعة متوسط",
      subject: "التربية المدنية",
      title: "الصلح والوساطة",
    });
    expect(civ?.situationTitle).toMatch(/الصلح والوساطة/);
    const poli = getExtendedSituationForMeta({
      level: "السنة الرابعة متوسط",
      subject: "التاريخ",
      title: "رسالة بولينياك",
    });
    expect(poli?.situationTitle).toMatch(/بولينياك/);
  });

  it("عنوان الأستاذ «نداء أول نوفمبر» يطابق دراسة المقتطف ص82", () => {
    const r = getExtendedSituationForMeta({
      level: "السنة الرابعة متوسط",
      subject: "التاريخ",
      unit: "التاريخ الوطني",
      title: "نداء أول نوفمبر واستنتاج دلالاته",
      sequence: "نداء أول نوفمبر واستنتاج دلالاته",
    });
    expect(r).not.toBeNull();
    expect(r!.situationTitle).toMatch(/بيان أول نوفمبر|نداء/);
    expect(JSON.stringify(r!.supports)).toMatch(/ص\s*82/);
  });

  it("مادة مجهولة تمامًا → null بلا استثناء", () => {
    expect(getExtendedSituationForMeta({ level: "4AM", subject: "الفلسفة", title: "الاحتلال الفرنسي ومقاومته" })).toBeNull();
    expect(getCurriculumSituationForMeta({ level: "4AM", subject: "الفلسفة", title: "الاحتلال الفرنسي ومقاومته" })).toBeNull();
  });
});
