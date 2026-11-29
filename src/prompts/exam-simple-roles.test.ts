/**
 * حرّاس المسار الثاني للمولّد (2026-10-17).
 *
 * الحادثة: أُصلح `semester-exam.ts` وحده، فخرجت الورقة 31095332 من
 * `resources.ts` (المسار الفعلي لصفحة التوليد الفردي) بالبنية القديمة حرفيًا:
 * تاريخ 4+3+2 · جغرافيا 3+1 · صفر جدول · صفر دور قيمي — وأُعلنت متحقَّقة 100.
 *
 * هذه الاختبارات تمنع تكرار ذلك: تفحص أن **كل مسار** يحمل الأدوار نفسها.
 */
import { describe, expect, it } from "vitest";
import { rolesFor, simpleRolePoints, rolesPromptBlock } from "./exam-simple-roles";
import { buildAssessmentPrompt } from "./resources";

const META = {
  country: "الجزائر",
  cycle: "متوسط",
  level: "السنة الرابعة متوسط",
  subject: "التاريخ والجغرافيا",
  unit: "الوثائق التاريخية",
  sequence: "رسالة بولينياك",
  domain: "التاريخ",
  title: "رسالة بولينياك",
  durationMin: 90,
  learnerCount: 32,
} as never;

describe("الأدوار — مصدر واحد للمسارين", () => {
  it("تاريخ 4م: 4 + 4(جدول) + 1(قيمي) = 9 — والقيمي وحده عليا", () => {
    const roles = rolesFor("السنة الرابعة متوسط", "التاريخ");
    expect(roles.map((r) => r.points)).toEqual([4, 4, 1]);
    expect(simpleRolePoints("السنة الرابعة متوسط", "التاريخ")).toBe(9);
    expect(roles.filter((r) => r.type === "matching")).toHaveLength(1);
    const values = roles.filter((r) => r.kind === "values");
    expect(values).toHaveLength(1);
    expect(values[0]!.bloom).toBe("evaluate");
    expect(values[0]!.points).toBe(1);
  });

  it("جغرافيا 4م: 3 + 1(جدول) = 4 — وضعيتان لا ثلاث", () => {
    expect(rolesFor("السنة الرابعة متوسط", "الجغرافيا").map((r) => r.points)).toEqual([3, 1]);
    expect(simpleRolePoints("السنة الرابعة متوسط", "الجغرافيا")).toBe(4);
  });

  it("نسبة 60/40 محسوبة من الأدوار + الإدماج = 12/8 بالضبط", () => {
    const LOWER = ["remember", "understand", "apply"];
    const HIGHER = ["analyze", "evaluate", "synthesize"];
    const level = "السنة الرابعة متوسط";
    const qs = [
      ...rolesFor(level, "التاريخ").map((r) => ({ bloom: r.bloom, points: r.points })),
      ...rolesFor(level, "الجغرافيا").map((r) => ({ bloom: r.bloom, points: r.points })),
      { bloom: "synthesize", points: 4 },
      { bloom: "evaluate", points: 3 },
    ];
    const lower = qs.filter((q) => LOWER.includes(q.bloom)).reduce((n, q) => n + q.points, 0);
    const higher = qs.filter((q) => HIGHER.includes(q.bloom)).reduce((n, q) => n + q.points, 0);
    expect({ lower, higher }).toEqual({ lower: 12, higher: 8 });
  });

  it("1–3م: لا دور قيمي — الإدماجان يستهلكان 8ن عليا كاملة", () => {
    for (const level of ["السنة الأولى متوسط", "السنة الثانية متوسط", "السنة الثالثة متوسط"]) {
      for (const subject of ["التاريخ", "الجغرافيا"]) {
        expect(rolesFor(level, subject).some((r) => r.kind === "values"), `${level}/${subject}`).toBe(false);
      }
    }
  });

  it("كل مادة وكل مستوى: جدول تصنيف واحد على الأقل في الجزء الأول", () => {
    for (const level of ["السنة الأولى متوسط", "السنة الثانية متوسط", "السنة الثالثة متوسط", "السنة الرابعة متوسط"]) {
      for (const subject of ["التاريخ", "الجغرافيا", "التربية المدنية"]) {
        const roles = rolesFor(level, subject);
        expect(roles.filter((r) => r.type === "matching").length, `${level}/${subject}`).toBeGreaterThanOrEqual(1);
      }
    }
  });
});

describe("المسار الثاني (buildAssessmentPrompt) يحمل الأدوار نفسها", () => {
  it("الموجّه يذكر الجدول والدور القيمي والنقاط 4+4+1 صريحة", async () => {
    const spec = await buildAssessmentPrompt({
      meta: META,
      options: { kind: "exam", questionCount: 7, totalPoints: 20, durationMin: 90, difficulty: "medium", bloom: "understand", types: [] } as never,
    });
    expect(spec.user).toContain("الأدوار التعليمية");
    expect(spec.user).toContain('type: "matching"');
    expect(spec.user).toContain("جدول تصنيف حقيقي");
    expect(spec.user).toContain("موقف لا شرح");
    /* النقاط تظهر كما هي في المواصفة */
    expect(spec.user).toMatch(/معرفي[^\n]*4 نقاط/);
    expect(spec.user).toMatch(/قيمي[^\n]*1 نقاط/);
    /* والقاعدة الصارمة ضد الجدول الفارغ حاضرة */
    expect(spec.user).toContain("pairs");
  });

  it("المسار الأول والثاني يخرجان من نفس الوحدة — لا نسختين", async () => {
    const spec = await buildAssessmentPrompt({
      meta: META,
      options: { kind: "exam", questionCount: 7, totalPoints: 20, durationMin: 90, difficulty: "medium", bloom: "understand", types: [] } as never,
    });
    const shared = rolesPromptBlock("السنة الرابعة متوسط", ["التاريخ", "الجغرافيا"]);
    /* كل بند من بنية الأدوار المشتركة موجود حرفيًا في موجّه المسار الثاني */
    for (const line of shared.split("\n").filter((l) => l.trim().length > 25)) {
      expect(spec.user, `سطر مفقود: ${line.slice(0, 40)}`).toContain(line.trim());
    }
  });
});
