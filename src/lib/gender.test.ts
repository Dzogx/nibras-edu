import { describe, expect, it } from "vitest";
import { arrangeByGender, detectGender, isMixedDesk, teacherTitle } from "./gender";

/* ============================================================
 * محرك الجنس — كشف الأسماء الجزائرية وتوزيع يحترم الفصل
 * ============================================================ */

describe("كشف جنس الاسم", () => {
  it("يستخرج الاسم الشخصي من آخر الكلمات (ترتيب لقب ثم اسم)", () => {
    expect(detectGender("بن يوسف كريم")).toBe("m");
    expect(detectGender("حمدي سارة")).toBe("f");
    expect(detectGender("بوعلام أمينة")).toBe("f");
    expect(detectGender("زروقي محمد الأمين")).toBe("m");
  });

  it("يميز الاستثناءات التي تخدع اللواحق", () => {
    expect(detectGender("قاسم حمزة")).toBe("m");
    expect(detectGender("بن لادن أسامة")).toBe("m");
    expect(detectGender("بوزيد مصطفى")).toBe("m");
    expect(detectGender("شريف يحيى")).toBe("m");
    expect(detectGender("عمر ليلى")).toBe("f");
    expect(detectGender("خالد هدى")).toBe("f");
  });

  it("اللواحق القوية تعمل", () => {
    expect(detectGender("سعدي خديجة")).toBe("f");
    expect(detectGender("مبروك نادية")).toBe("f");
  });

  it("الأسماء الملتبسة تبقى غير معروفة (لا تخمين)", () => {
    expect(detectGender("نور")).toBeUndefined();
    expect(detectGender("سلام")).toBeUndefined();
  });

  it("ألقاب النِّسْبة المنتهية بياء ذكور — خطأ «أستاذة الهاشمي» لن يتكرر", () => {
    expect(detectGender("الهاشمي")).toBe("m");
    expect(detectGender("الهاشمي بلقاسم")).toBe("m");
    expect(detectGender("الهادي")).toBe("m");
    expect(detectGender("سعيدي السعدي")).toBe("m");
    expect(detectGender("العابدي عبد الرحمن")).toBe("m");
    expect(teacherTitle("الهاشمي")).toBe("أستاذ الهاشمي");
    expect(teacherTitle("الهاشمي بن عيسى")).toBe("أستاذ الهاشمي");
  });

  it("أسماء التأنيث المكتوبة بالياء تبقى أنثى", () => {
    expect(detectGender("بن علي سلمي")).toBe("f");
    expect(detectGender("ليلي")).toBe("f");
    expect(detectGender("مني")).toBe("f");
    expect(teacherTitle("حمدي سارة")).toBe("أستاذة حمدي");
  });

  it("الياء الخام لا تُعد تأنيثًا — المجهول يبقى مجهولًا (والتحية تذكر افتراضيًا)", () => {
    expect(detectGender("فرحاني")).toBeUndefined();
    expect(teacherTitle("فرحاني")).toBe("أستاذ فرحاني");
    expect(teacherTitle(null)).toBe("أستاذ/ة");
  });

  it("التفضيل الصريح (من الهوية المهنية) يغلب الكشف التلقائي", () => {
    expect(teacherTitle("حمدي سارة", "m")).toBe("أستاذ حمدي");
    expect(teacherTitle("الهاشمي", "f")).toBe("أستاذة الهاشمي");
    expect(teacherTitle(null, "f")).toBe("أستاذة");
    expect(teacherTitle(null, "m")).toBe("أستاذ");
  });
});

describe("توزيع الطاولات يحترم الفصل", () => {
  const students = [
    { id: "m1", name: "زروقي محمد" },
    { id: "m2", name: "بن يوسف كريم" },
    { id: "f1", name: "حمدي سارة" },
    { id: "f2", name: "بوعلام أمينة" },
    { id: "f3", name: "سعدي خديجة" },
    { id: "u1", name: "نور" },
  ];

  it("لا طاولة تجمع ذكرًا بأنثى أبدًا", () => {
    const desks = arrangeByGender(students);
    const byId = new Map(students.map((s) => [s.id, s]));
    for (const d of desks) {
      expect(isMixedDesk(d.a ? byId.get(d.a) : undefined, d.b ? byId.get(d.b) : undefined)).toBe(false);
    }
    expect(desks).toHaveLength(4);
    expect(desks[0]).toEqual({ a: "m1", b: "m2" });
    expect(desks[1]).toEqual({ a: "f1", b: "f2" });
    expect(desks[2]).toEqual({ a: "f3" });
    expect(desks[3]).toEqual({ a: "u1" });
  });

  it("الجنس المحدد يدويًا يغلب الكشف التلقائي", () => {
    const desks = arrangeByGender([
      { id: "x", name: "بن يوسف كريم", gender: "f" },
      { id: "y", name: "حمدي سارة", gender: "f" },
    ]);
    expect(desks[0]).toEqual({ a: "x", b: "y" });
  });

  it("التحذير من الطاولة المختلطة", () => {
    expect(isMixedDesk({ id: "a", name: "كريم" }, { id: "b", name: "سارة" })).toBe(true);
    expect(isMixedDesk({ id: "a", name: "كريم" }, { id: "b", name: "محمد" })).toBe(false);
    expect(isMixedDesk({ id: "a", name: "نور" }, { id: "b", name: "سارة" })).toBe(false);
  });
});
