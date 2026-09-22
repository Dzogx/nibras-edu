import { describe, it, expect } from "vitest";
import { fieldsForStudent, markingStatus, classProgress, liveContinuous } from "./mobile-marking";
import type { MarkColumn, StudentRow } from "@/schemas/gradebook";

/* ============================================================
 * اختبارات منطق التنقيط الهاتفي — نقية وحتمية
 * ============================================================ */

const columns: MarkColumn[] = [
  { id: "c-disc", kind: "discipline", label: "الانضباط" },
  { id: "c-tools", kind: "tools", label: "الأدوات" },
  { id: "c-part", kind: "participation", label: "المشاركة" },
  { id: "c-hw", kind: "homework", label: "الواجبات" },
  { id: "c-d1", kind: "devoir", label: "الفرض 1" },
  { id: "c-d2", kind: "devoir", label: "الفرض 2" },
  { id: "c-assess", kind: "assessment", label: "الاختبار" },
];

const student = (marks: Record<string, number>, id = "s1"): StudentRow =>
  ({ id, name: "أمين بلقاسم", marks, note: "" }) as StudentRow;

describe("fieldsForStudent", () => {
  it("يعرض المعايير الأربعة ثم الفروض ثم الاختبار — رأسياً بلا أعمدة أفقية", () => {
    const f = fieldsForStudent(student({}), columns);
    expect(f.map((x) => x.kind)).toEqual([
      "discipline", "tools", "participation", "homework", "devoir", "devoir", "assessment",
    ]);
  });

  it("القيم الحالية تُقرأ من أعمدة المحتوى الفعلية", () => {
    const f = fieldsForStudent(student({ "c-disc": 4, "c-d1": 15 }), columns);
    expect(f.find((x) => x.kind === "discipline")?.current).toBe(4);
    expect(f.find((x) => x.columnId === "c-d1")?.current).toBe(15);
    expect(f.find((x) => x.columnId === "c-d2")?.current).toBeNull();
  });

  it("بلا أعمدة في المحتوى: يولّد معرفات إنشاء جديدة (لا ينهار)", () => {
    const f = fieldsForStudent(student({}), []);
    expect(f.length).toBe(5);
    expect(f.find((x) => x.kind === "discipline")?.columnId).toBe("new-discipline");
    expect(f.find((x) => x.kind === "assessment")?.columnId).toBe("new-assessment");
  });

  it("أزرار سريعة للمعايير من 5 فقط — الفروض والاختبار إدخال حر", () => {
    const f = fieldsForStudent(student({}), columns);
    expect(f.filter((x) => x.quickChips).every((x) => x.max === 5)).toBe(true);
    expect(f.filter((x) => !x.quickChips).every((x) => x.max === 20)).toBe(true);
  });
});

describe("markingStatus", () => {
  it("لا علامات = لم يُنقّط", () => {
    expect(markingStatus(student({}), columns).label).toBe("لم يُنقّط");
  });

  it("بعض الحقول = جزئي", () => {
    expect(markingStatus(student({ "c-disc": 5 }), columns).label).toBe("جزئي");
  });

  it("المعايير + الفروض + الاختبار = مكتمل", () => {
    const full: Record<string, number> = {
      "c-disc": 5, "c-tools": 5, "c-part": 5, "c-hw": 5, "c-d1": 18, "c-d2": 16, "c-assess": 17,
    };
    expect(markingStatus(student(full), columns).label).toBe("مكتمل");
  });
});

describe("classProgress", () => {
  it("يصنف القسم: منجز/جزئي/لم يُنقّط", () => {
    const full: Record<string, number> = {
      "c-disc": 5, "c-tools": 5, "c-part": 5, "c-hw": 5, "c-d1": 18, "c-d2": 16, "c-assess": 17,
    };
    const students = [student(full, "a"), student({ "c-disc": 3 }, "b"), student({}, "c")];
    expect(classProgress(students, columns)).toEqual({ done: 1, partial: 1, untouched: 1, total: 3 });
  });
});

describe("liveContinuous", () => {
  it("مجموع المجموعتين بحد أقصى 10 لكل مجموعة", () => {
    expect(liveContinuous(student({ "c-disc": 5, "c-tools": 5, "c-part": 5, "c-hw": 5 }), columns)).toBe(20);
    expect(liveContinuous(student({ "c-disc": 5, "c-tools": 5 }), columns)).toBe(10);
    expect(liveContinuous(student({}), columns)).toBeNull();
  });
});
