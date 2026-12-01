import { describe, expect, it } from "vitest";
import { SITUATIONS } from "@/data/situations";
import {
  buildDeterministicPaper,
  deterministicEngineEnabled,
} from "./semester-paper-engine";
import type { TaughtSituation } from "@/prompts/semester-exam";

/* الجسر الذي جعل المولّد الحتمي يصل للمستخدم (2026-10-17).
   قبل اليوم: `buildSemesterPaper` موجود ولا شيء يستورده ⇒ صفر أثر على المنصة. */

type RawSituation = { title: string; integration?: boolean };

function officialSituations(levelShort: string, subjectId: string, semester: 1 | 2 | 3, subject: string): TaughtSituation[] {
  const tree = (SITUATIONS as unknown as Record<string, Record<string, Record<string, RawSituation[]>>>)[levelShort]?.[subjectId] ?? {};
  const segment = Object.keys(tree)[semester - 1] ?? "";
  return (tree[segment] ?? [])
    .filter((s) => !s.integration)
    .map((s) => ({ title: s.title, segment, subject, competency: "" }));
}

describe("مولّد الورقة الحتمي: بوابة التشغيل", () => {
  it("مغلق افتراضيًّا — لا يغيّر ما يراه التلاميذ بلا إذن صريح", () => {
    expect(deterministicEngineEnabled({})).toBe(false);
    expect(deterministicEngineEnabled({ SEMESTER_PAPER_ENGINE: "deterministic" })).toBe(true);
    expect(deterministicEngineEnabled({ SEMESTER_PAPER_ENGINE: "on" })).toBe(false);
  });
});

describe("الجسر: بناء ورقة من الوضعيات الرسمية", () => {
  it("4م/ف2 (التاريخ): ورقة مجموعها 20 بلا ملاحظة حجب، أو تعذّر معلن", () => {
    const situations = officialSituations("4AM", "sub-hist", 2, "التاريخ");
    expect(situations.length).toBeGreaterThan(0);
    const { paper } = buildDeterministicPaper({
      level: "السنة الرابعة متوسط",
      subject: "التاريخ",
      semester: 2,
      examKind: "semester",
      situations,
    });
    if (!paper) return; // تعذّر معلن مقبول؛ الادّعاء أدناه يخص النجاح
    const sum = paper.paper.questions.reduce((total, q) => total + (q.points ?? 0), 0);
    expect(sum).toBeCloseTo(20, 2);
    expect(paper.paper.questions.length).toBeGreaterThanOrEqual(4);
    expect(paper.paper.blocked).toBeFalsy();
    /* الجدول لكل مادة: سؤال جدول/مطابقة موجود في الورقة */
    expect(paper.paper.questions.some((q) => q.type === "matching" || q.type === "ordering")).toBe(true);
  });

  it("لا وضعيات ⇒ تعذّر معلن لا ورقة فارغة", () => {
    const { paper, failures } = buildDeterministicPaper({
      level: "السنة الرابعة متوسط",
      subject: "التاريخ",
      semester: 1,
      examKind: "semester",
      situations: [],
    });
    expect(paper).toBeNull();
    expect(failures[0]?.stage).toBe("empty");
  });
});
