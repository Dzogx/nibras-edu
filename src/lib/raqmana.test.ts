import { describe, expect, it } from "vitest";
import { cleanRaqmanaName, parseRaqmanaPages } from "./raqmana";

describe("تنظيف أسماء ملف الرقمنة", () => {
  it("يدمج المقاطع المكسورة قبل الياء", () => {
    expect(cleanRaqmanaName("خو يلدات")).toBe("خويلدات");
    expect(cleanRaqmanaName("عبد الرح يم")).toBe("عبد الرحيم");
    expect(cleanRaqmanaName("سع يد")).toBe("سعيد");
    expect(cleanRaqmanaName("خد يجة")).toBe("خديجة");
    expect(cleanRaqmanaName("ال ياس")).toBe("الياس");
  });

  it("لا يدمج الأسماء الحقيقية المتعددة", () => {
    expect(cleanRaqmanaName("محمد ياسين")).toBe("محمد ياسين");
    expect(cleanRaqmanaName("احمد عبد الحق")).toBe("احمد عبد الحق");
  });

  it("إصلاحات الخط: يي والء والديين", () => {
    // شديية: يي→ي تعطي شدية (حالة حدّية نادرة يقبلها الأستاذ بالتعديل اليدوي)
    expect(cleanRaqmanaName("شديية")).toBe("شدية");
    expect(cleanRaqmanaName("زكريياء")).toBe("زكرياء");
    expect(cleanRaqmanaName("عالء الديين")).toBe("علاء الدين");
    expect(cleanRaqmanaName("احالم")).toBe("آمال");
  });
});

describe("تحليل صفحات ملف الرقمنة", () => {
  const rosterPage1 = `
  الجمهوريية الجزائريية
  رقم التعر يف
  اللقب
  االسم تارييخ الم يالد
110133001042010
 بن الطرفة
بشرى2013-09-10
100133001017770بوعزة
 عبد القادر اوييس2013-04-20
100133001033570
يخمقان عبد الرح يم2012-06-11
110133001050590رب يع
مرام2013-09-22
`;
  const rosterPage2 = `
  رقم التعر يف
110133001019590
يشهب
خد يجة2013-05-06
110133001050090غزال
صفاء2013-10-16
`;
  const marksCivics = `
التقدييرات
  18
  10
  11
ثان ية متوسط1
  :
  الرتب ية المد
  مادة
  / الفرض20
  / اإلختبار20
`;
  const marksHistGeo = `
التقدييرات
  ثان ية متوسط1
  :
  التارييخ والجغ
  مادة
`;
  const marks3am = `
وثيقة حجز النقاط الخاصة بـ الفصل الثالث
ثالثة متوسط
الفوج الرتبويي4
  :
  الرتب ية المدن ي
  مادة
التقدييرات
`;

  it("يفصل الأقسام ويدمج المادتين لنفس الفوج", () => {
    const r = parseRaqmanaPages([
      rosterPage1,
      rosterPage2,
      marksCivics,
      marksCivics,
      rosterPage1,
      rosterPage2,
      marksHistGeo,
      marksHistGeo,
    ]);
    expect(r.sections).toHaveLength(1);
    expect(r.sections[0]!.level).toBe("2AM");
    expect(r.sections[0]!.fouj).toBe(1);
    expect(r.sections[0]!.className).toBe("2/1");
    // 6 طلاب بلا تكرار (القائمة تكررت للمادتين)
    expect(r.sections[0]!.students).toHaveLength(6);
    expect(r.sections[0]!.students).toContain("بن الطرفة بشرى");
    expect(r.sections[0]!.students).toContain("يخمقان عبد الرحيم");
    expect(r.sections[0]!.students).toContain("ربيع مرام");
    expect(r.sections[0]!.students).toContain("يشهب خديجة");
  });

  it("يميز مستوى ثالثًا ويرقّم الفصل", () => {
    const r = parseRaqmanaPages([rosterPage1, marks3am]);
    expect(r.sections[0]!.level).toBe("3AM");
    expect(r.sections[0]!.className).toBe("3/4");
    expect(r.semester).toBe(3);
  });
});
