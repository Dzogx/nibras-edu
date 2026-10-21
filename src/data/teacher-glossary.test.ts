import { describe, expect, it } from "vitest";
import { TEACHER_GLOSSARY, teacherGlossaryDefinition } from "./teacher-glossary";
import { OFFICIAL_GLOSSARY_4AM } from "./official-glossary-4am";

describe("قاموس مفاهيم الأستاذ — مطابقة تامة وتعريفات موجزة", () => {
  it("كل مفتاح له تعريف عربي غير فارغ ولا يحمل شارة التدوين", () => {
    expect(Object.keys(TEACHER_GLOSSARY).length).toBeGreaterThanOrEqual(21);
    for (const [term, definition] of Object.entries(TEACHER_GLOSSARY)) {
      expect(definition.trim(), term).not.toBe("");
      expect(definition, term).not.toContain("تُدوَّن أثناء الحصة");
    }
  });

  it("لا يطابق جزء الكلمة أو المرادف تلقائيًا", () => {
    expect(teacherGlossaryDefinition("المصدر")).toBeTruthy();
    expect(teacherGlossaryDefinition("مصدر")).toBeUndefined();
    expect(teacherGlossaryDefinition("تيار كوروشيو")).toBeUndefined();
  });

  it("يحفظ تصويب اسم التيار في تعريف المفتاح كما ورد في المذكرة", () => {
    expect(teacherGlossaryDefinition("تيار كوروشيفو")).toContain("كوروشيو (Kuroshio)");
    expect(teacherGlossaryDefinition("تيار أوياشيفو")).toContain("بارد");
  });

  it("يدرج شروح مصطلحات 4م من أوراق المقاطع", () => {
    expect(Object.keys(OFFICIAL_GLOSSARY_4AM).length).toBeGreaterThan(150);
    expect(teacherGlossaryDefinition("حادثة المروحة")).toContain("1827");
    expect(teacherGlossaryDefinition("الكثافة السكانية")).toContain("كلم");
    expect(teacherGlossaryDefinition("المحكمة الدستورية")).toContain("الدستور");
    expect(teacherGlossaryDefinition("مصطفى بن بولعيد")).toContain("الأوراس");
  });

  it("يفصل الرق التاريخي عن الرڨ الجغرافي", () => {
    expect(teacherGlossaryDefinition("الرق", "التاريخ")).toContain("إنسان");
    expect(teacherGlossaryDefinition("الرق", "التاريخ")).not.toContain("حصى");
    expect(teacherGlossaryDefinition("الرڨ", "الجغرافيا")).toContain("حصى");
    expect(teacherGlossaryDefinition("الرق", "الجغرافيا")).toContain("حصى");
    expect(teacherGlossaryDefinition("الرڨ", "الجغرافيا")).not.toContain("إنسان");
  });
});
