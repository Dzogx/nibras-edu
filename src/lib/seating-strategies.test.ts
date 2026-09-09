import { describe, expect, it } from "vitest";
import { strategyDesks, type StrategyStudent } from "./seating-strategies";
import { isMixedDesk } from "./gender";

/* ============================================================
 * التوزيع التربوي — ثلاث استراتيجيات تحترم الفصل دائمًا
 * ============================================================ */

const students: StrategyStudent[] = [
  { id: "m1", name: "زروقي محمد", gender: "m", score: 17 },
  { id: "m2", name: "بن يوسف كريم", gender: "m", score: 8 },
  { id: "m3", name: "حمدي يوسف", gender: "m", score: 12 },
  { id: "f1", name: "بوعلام أمينة", gender: "f", score: 18 },
  { id: "f2", name: "حمدي سارة", gender: "f", score: 7 },
  { id: "f3", name: "سعدي خديجة", gender: "f", score: 13 },
];

const byId = new Map(students.map((s) => [s.id, s]));
const noMixed = (desks: ReturnType<typeof strategyDesks>) =>
  desks.every((d) =>
    isMixedDesk(d.a ? byId.get(d.a) : undefined, d.b ? byId.get(d.b) : undefined) === false,
  );

describe("الضمان المشترك: لا طاولة مختلطة في أي استراتيجية", () => {
  for (const strategy of ["ordered", "support_front", "peer_tutoring", "homogeneous"] as const) {
    it(`${strategy}: كل الطاولات من نفس الجنس`, () => {
      expect(noMixed(strategyDesks(strategy, students))).toBe(true);
    });
  }
});

describe("الدعم أمامًا", () => {
  it("الأضعف في الطاولات الأولى (محتاج الدعم كريم 8 وسارة 7 أمامًا)", () => {
    const desks = strategyDesks("support_front", students);
    expect(desks[0]).toMatchObject({ a: "m2", b: "m3" }); // أضعف ذكرين معًا أمامًا
    expect(desks[1]).toMatchObject({ a: "f2", b: "f3" }); // أضعف أنثيين معًا
    expect(desks[2]).toMatchObject({ a: "m1" }); // المتفوق أخيرًا
    expect(desks[3]).toMatchObject({ a: "f1" });
  });
});

describe("تعليم الأقران", () => {
  it("كل طاولة تجمع متفوقًا مع محتاج دعم من نفس الجنس", () => {
    const desks = strategyDesks("peer_tutoring", students);
    const pairs = desks.map((d) => [d.a, d.b]);
    /* ذكر قوي (17 أو 12) مع ضعيف (8) — وليس القويان معًا */
    expect(pairs).toContainEqual(["m1", "m2"]);
    expect(pairs).toContainEqual(["f1", "f2"]);
    /* المتبقي المتجانس طبيعيًا (m3 و f3 فرادى أو معًا حسب الترتيب) */
  });
});

describe("المتجانسون", () => {
  it("المتشابهون في المستوى معًا والأقوى أمامًا", () => {
    const desks = strategyDesks("homogeneous", students);
    expect(desks[0]).toMatchObject({ a: "m1", b: "m3" }); // 17 مع 12 — أقوى الذكور أمامًا
    expect(desks[1]).toMatchObject({ a: "m2" }); // 8 فردًا
    expect(desks[2]).toMatchObject({ a: "f1", b: "f3" }); // 18 مع 13
    expect(desks[3]).toMatchObject({ a: "f2" }); // 7 فردًا
  });
});
