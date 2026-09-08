import { describe, expect, it } from "vitest";
import { extractRoster } from "./parse-roster";

describe("استخراج قائمة التلاميذ من ملف الرقمنة", () => {
  it("صيغة العمودين: اللقب + الاسم (الأشهر)", () => {
    const rows = [
      ["الجمهورية الجزائرية — متوسطة الأمير عبد القادر"],
      ["قائمة تلاميذ القسم 4/1 — السنة الدراسية 2026/2027"],
      ["رقم التلميذ", "اللقب", "الاسم", "تاريخ الميلاد"],
      ["1", "بن عيسى", "محمد", "2012-03-15"],
      ["2", "قاسمي", "أمينة", "2012-07-01"],
      ["3", "بلحاج", "سمير", "2011-11-20"],
      ["المعدل العام", "", "", ""],
    ];
    const r = extractRoster(rows);
    expect(r.matched).toBe("split");
    expect(r.names).toEqual(["بن عيسى محمد", "قاسمي أمينة", "بلحاج سمير"]);
  });

  it("صيغة العمود الموحد: اللقب والاسم", () => {
    const rows = [
      ["رقم", "اللقب والاسم", "المعدل"],
      ["01", "بن عيسى محمد", "12.5"],
      ["02", "قاسمي أمينة", "15"],
    ];
    const r = extractRoster(rows);
    expect(r.matched).toBe("combined");
    expect(r.names).toEqual(["بن عيسى محمد", "قاسمي أمينة"]);
  });

  it("«الاسم واللقب» بالترتيب المعكوس", () => {
    const rows = [["الاسم واللقب"], ["مرابط ياسين"], ["زروقي فاطمة"]];
    const r = extractRoster(rows);
    expect(r.matched).toBe("combined");
    expect(r.names).toHaveLength(2);
  });

  it("عمود التلميذ بلا كلمة لقب", () => {
    const rows = [
      ["القسم: 3/2"],
      ["رقم", "التلميذ"],
      ["1", "شريفي عمر"],
      ["2", "حمداوي ليلى"],
    ];
    const r = extractRoster(rows);
    expect(r.matched).toBe("combined");
    expect(r.names).toEqual(["شريفي عمر", "حمداوي ليلى"]);
  });

  it("بلا عناوين: يسقط على العمود الأغنى بالأسماء", () => {
    const rows = [
      ["1", "بن عيسى محمد", ""],
      ["2", "قاسمي أمينة", ""],
      ["3", "بلحاج سمير", ""],
      ["4", "مرابط ياسين", ""],
    ];
    const r = extractRoster(rows);
    expect(r.matched).toBe("column");
    expect(r.names).toHaveLength(4);
  });

  it("يزيل المكرر ويتخطى الصفوف الفارغة والفوضوية", () => {
    const rows = [
      ["اللقب", "الاسم"],
      ["بن عيسى", "محمد"],
      ["", ""],
      ["بن عيسى", "محمد"],
      ["12", "34"],
    ];
    const r = extractRoster(rows);
    expect(r.names).toEqual(["بن عيسى محمد"]);
  });

  it("ملف لا أسماء فيه يرجع none", () => {
    const rows = [
      ["المادة", "القسم"],
      ["التاريخ", "4/1"],
    ];
    expect(extractRoster(rows).matched).toBe("none");
  });
});
