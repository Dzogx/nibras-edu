import { describe, expect, it } from "vitest";
import { parseCsv } from "@/lib/curriculum/import";
import {
  detectUnitCandidates,
  fixLamArtifacts,
  normalizeArabicText,
} from "@/lib/curriculum/extract";

/* ============================================================
 * اختبارات خط استخراج المناهج
 * ============================================================ */

describe("إصلاح شوائب قلب اللام في PDF العربي", () => {
  it("يصحح الأنماط الشائعة", () => {
    expect(fixLamArtifacts("املنهاج الدراسي")).toContain("المنهاج");
    expect(fixLamArtifacts("االبتدائي")).toBe("الابتدائي");
    expect(fixLamArtifacts("اولحدة الثالثة")).toContain("الوحدة");
  });
  it("لا يفسد الكلمات السليمة الكثيرة", () => {
    // كلمات تبدأ بـ ا ثم حرف ثم ل — قليلة ويقبل التبدال في نسخة الكشف فقط
    expect(fixLamArtifacts("في المنهاج الرسمي")).toBe("في المنهاج الرسمي");
    expect(fixLamArtifacts("الوحدة الأولى")).toBe("الوحدة الأولى");
  });
  it("يحذف التطويل", () => {
    expect(fixLamArtifacts("الـمنهاج")).toBe("المنهاج");
  });
});

describe("تطبيع اتجاه الأسطر من PDF", () => {
  it("يترك الأسطر المنطقية كما هي", () => {
    const text = "الوحدة الأولى: علاقة الغذاء بالنشاط\nالمجال: وظائف الأعضاء";
    expect(normalizeArabicText(text)).toBe(text);
  });
  it("يعكس الأسطر المعكوسة بصريًا مع إصلاح الأرقام", () => {
    // "المستوى 2" معكوس بصريًا: "2 ىوتسملا"
    const reversed = "2 ىوتسملا";
    const fixed = normalizeArabicText(reversed);
    expect(fixed).toContain("المستوى");
    expect(fixed).toContain("2");
    expect(fixed.indexOf("المستوى")).toBeLessThan(fixed.indexOf("2") + 10);
  });
});

describe("كشف مرشحي الوحدات", () => {
  it("يلتقط النمط الصريح: الوحدة N: العنوان", () => {
    const text = `مقدمة الوثيقة
الوحدة الأولى: علاقة الغذاء بالنشاط لدى الإنسان
الوحدة الثانية: التنفس الخلوي
- نشاط تطبيقي
الوحدة 3: الإخراج عند الإنسان`;
    const candidates = detectUnitCandidates(text);
    const titles = candidates.filter((c) => c.checked).map((c) => c.title);
    expect(titles).toContain("علاقة الغذاء بالنشاط لدى الإنسان");
    expect(titles).toContain("التنفس الخلوي");
    expect(titles).toContain("الإخراج عند الإنسان");
  });

  it("يلتقط العنوان من السطر التالي (بنية الجداول)", () => {
    const text = `الوحدة 1
العائلة
الوحدة 2
المدرسة`;
    const candidates = detectUnitCandidates(text);
    const titles = candidates.filter((c) => c.checked).map((c) => c.title);
    expect(titles).toContain("العائلة");
    expect(titles).toContain("المدرسة");
  });

  it("يربط الوحدة بالمجال الجاري", () => {
    const text = `المجال: وظائف الأعضاء
الوحدة الأولى: التنفس`;
    const candidates = detectUnitCandidates(text);
    expect(candidates[0]?.domain).toBe("وظائف الأعضاء");
  });

  it("يرفض الضوضاء (الترتيبات المجردة والأنشطة)", () => {
    const text = `الوحدة 1
- نشاط فردي للتلميذ
6 تقويم ودعم الوحدة`;
    const candidates = detectUnitCandidates(text);
    expect(candidates.filter((c) => c.checked)).toHaveLength(0);
  });

  it("يقترح أسطر الفهرس دون تحديدها مسبقًا", () => {
    const text = `التوجيهات التربوية العامة ......... 12`;
    const candidates = detectUnitCandidates(text);
    expect(candidates[0]?.checked).toBe(false);
  });

  it("يلتقط وحدات بشوائب اللام بعد الإصلاح", () => {
    const text = `املنهاج الرسمي
الوحدة 1
املدرسة`;
    const candidates = detectUnitCandidates(text);
    expect(candidates.some((c) => c.title.includes("المدرسة"))).toBe(true);
  });
});

describe("محلل CSV (انحدار)", () => {
  it("يبقى صلبًا مع علامات الاقتباس والفواصل داخل النص", () => {
    const rows = parseCsv('الطور,المستوى,المادة,الوحدة\nالمتوسط,"السنة, الأولى",عربية,"الوحدة ""الأولى"""');
    expect(rows).toHaveLength(2);
    expect(rows[1]).toEqual(["المتوسط", "السنة, الأولى", "عربية", 'الوحدة "الأولى"']);
  });
});
