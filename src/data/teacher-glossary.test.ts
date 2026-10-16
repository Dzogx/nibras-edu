import { describe, expect, it } from "vitest";
import { TEACHER_GLOSSARY, teacherGlossaryDefinition } from "./teacher-glossary";

describe("قاموس مفاهيم الأستاذ — مطابقة تامة وتعريفات موجزة", () => {
  it("كل مفتاح له تعريف عربي غير فارغ ولا يحمل شارة التدوين", () => {
    expect(Object.keys(TEACHER_GLOSSARY).length).toBe(21);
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
});
