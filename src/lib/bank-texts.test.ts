import { describe, expect, it } from "vitest";
import { pickBankTexts, bankTextsSection, type BankText } from "./bank-texts";

const docs: BankText[] = [
  {
    id: "1",
    title: "رسالة بولينياك 1830",
    level: "السنة الرابعة متوسط",
    subject: "التاريخ",
    text: "نص الرسالة…",
  },
  {
    id: "2",
    title: "مخطط توزيع السكان في الجزائر",
    level: "السنة الرابعة متوسط",
    subject: "الجغرافيا",
    text: "معطيات المخطط…",
  },
  {
    id: "3",
    title: "نص أوروبي من مستوى آخر",
    level: "السنة الأولى متوسط",
    subject: "التاريخ",
    text: "نص…",
  },
];

describe("انتقاء نصوص البنك", () => {
  it("يطابق بالمستوى والمادة والعنوان المتقاطع", () => {
    const picked = pickBankTexts(docs, {
      level: "السنة الرابعة متوسط",
      subject: "التاريخ",
      title: "دراسة نقدية لرسالة بولينياك",
    });
    expect(picked.map((d) => d.id)).toEqual(["1"]);
  });

  it("لا يرجع شيئًا لوضعية بلا نصوص ملائمة", () => {
    const picked = pickBankTexts(docs, {
      level: "السنة الثانية متوسط",
      subject: "التربية المدنية",
      title: "المؤسسات القضائية",
    });
    expect(picked).toEqual([]);
  });

  it("يقبل صيغة المستوى المختصرة (4AM)", () => {
    const picked = pickBankTexts(docs, {
      level: "4AM",
      subject: "التاريخ",
      title: "بولينياك",
    });
    expect(picked.map((d) => d.id)).toContain("1");
  });

  it("يحدّ العدد بطولين ويقصّ النص الطويل", () => {
    const many = Array.from({ length: 5 }, (_, i) => ({
      id: String(i),
      title: `وثيقة بولينياك رقم ${i}`,
      level: "4AM",
      subject: "التاريخ",
      text: "x".repeat(5000),
    }));
    const picked = pickBankTexts(many, { level: "4AM", subject: "التاريخ", title: "بولينياك" });
    expect(picked.length).toBeLessThanOrEqual(2);
    const section = bankTextsSection(picked);
    expect(section).toContain("نصوص سندات من بنكك");
    expect(section.length).toBeLessThan(7000);
  });
});
