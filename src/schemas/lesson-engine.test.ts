import { describe, expect, it } from "vitest";
import { lessonPackageInputSchema, lessonMetaSchema } from "./lesson";

/* محرك المذكرة (قرار الأستاذ 2026-10-04): افتراضي ai، وقبول local، وشفافية في meta */

const meta = {
  country: "الجزائر",
  cycle: "طور المتوسط",
  level: "السنة الرابعة متوسط",
  subject: "التاريخ",
  unit: "التاريخ الوطني",
  title: "مؤتمر باندونغ",
  durationMin: 55,
};

describe("engine choice", () => {
  it("الافتراضي ai عند غياب الحقل", () => {
    const r = lessonPackageInputSchema.safeParse({ meta });
    expect(r.success).toBe(true);
    expect(r.data!.engine).toBe("ai");
  });
  it("local مقبول ويُحفظ، وما سواه مرفوض", () => {
    expect(lessonPackageInputSchema.safeParse({ meta, engine: "local" }).data?.engine).toBe("local");
    expect(lessonPackageInputSchema.safeParse({ meta, engine: "hybrid" }).success).toBe(false);
  });
  it("meta.engine اختياري للشفافية ولا يكسر التوافق الخلفي", () => {
    expect(lessonMetaSchema.safeParse({ ...meta, engine: "local" }).success).toBe(true);
    expect(lessonMetaSchema.safeParse(meta).success).toBe(true);
  });
});
