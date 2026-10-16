import { describe, expect, it } from "vitest";
import { buildBlueprint, blueprintToPromptConstraints, validateBlueprintInvariant } from "./blueprint";
import { createGraph } from "../types";

describe("Blueprint التقويم التحصيلي", () => {
  function build(level: string, subject: string) {
    return buildBlueprint({
      level,
      subject,
      segment: "المقطع الأول",
      semester: 1,
      coverageGraph: createGraph(),
      taughtTitles: ["موضوع مدروس"],
      officialTitles: ["موضوع رسمي"],
      usedOfficialFallback: false,
    });
  }

  it("عدد الأسئلة في Blueprint يطابق اختيار عدد الوضعيات الدنيا بالقواعد", () => {
    expect(build("السنة الأولى متوسط", "التاريخ").itemCount).toBe(8);
    expect(build("السنة الثالثة متوسط", "الجغرافيا").itemCount).toBe(8);
    expect(build("السنة الرابعة متوسط", "التاريخ").itemCount).toBe(7);
    expect(build("السنة الثانية متوسط", "التربية المدنية").itemCount).toBe(5);
  });

  it("يفصل Blueprint مصدر المذكرات عن الاستكمال الرسمي في الورقة المشتركة", () => {
    const mixed = buildBlueprint({
      level: "السنة الرابعة متوسط",
      subject: "التاريخ",
      segment: "المقطع الأول",
      semester: 1,
      coverageGraph: createGraph(),
      taughtTitles: ["وثيقة مدروسة"],
      officialSupplementTitles: ["الوضعية الجغرافية الرسمية"],
      officialTitles: ["الوضعية التاريخية الرسمية", "الوضعية الجغرافية الرسمية"],
      usedOfficialFallback: false,
    });
    expect(mixed.coverage.source).toBe("mixed");
    expect(mixed.coverage.taught).toEqual(["وثيقة مدروسة"]);
    expect(mixed.coverage.supplemented).toEqual(["الوضعية الجغرافية الرسمية"]);
    expect(validateBlueprintInvariant(mixed).passed).toBe(true);
    expect(blueprintToPromptConstraints(mixed)).toContain("1 من المذكرات + 1 رسمية");
  });
});
