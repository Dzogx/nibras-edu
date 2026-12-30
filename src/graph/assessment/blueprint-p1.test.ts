import { describe, expect, it } from "vitest";
import { buildBlueprint, blueprintToPromptConstraints } from "./blueprint";
import { createGraph } from "../types";

/* ============================================================
 * P1-7 (تدقيق 28 نوفمبر 2026): الموجّه كان يقول للنموذج
 *  - إن نسب بلوم = 0.24+0.36+0.15+0.2+0.2 = 115%،
 *  - وإن المقطع واحد حتى لو طُلب مقطعان (فتتركّز الأسئلة في الأول).
 * ============================================================ */

function bp(over: Partial<Parameters<typeof buildBlueprint>[0]> = {}) {
  return buildBlueprint({
    level: "السنة الرابعة متوسط",
    subject: "التاريخ والجغرافيا",
    segment: "الوثائق التاريخية",
    semester: 1,
    coverageGraph: createGraph(),
    taughtTitles: ["مؤتمر الصومام"],
    officialTitles: ["مؤتمر الصومام"],
    usedOfficialFallback: false,
    ...over,
  });
}

describe("نسب بلوم في Blueprint", () => {
  it("مجموعها 100% للتحصيلي (لا 115%)", () => {
    const sum = Object.values(bp().bloomDistribution).reduce((a, b) => a + b, 0);
    expect(Math.round(sum * 100) / 100).toBe(1);
  });

  it("تحافظ على التقسيم الرسمي 60/40: دنيا (تذكّر+فهم+تطبيق) وعليا (تحليل+تركيب)", () => {
    const d = bp().bloomDistribution;
    expect(Math.round((d.remember! + d.understand! + d.apply!) * 100) / 100).toBe(0.6);
    expect(Math.round((d.analyze! + d.synthesize!) * 100) / 100).toBe(0.4);
  });

  it("الموجّه يعرض نسبًا مجموعها 100%", () => {
    const text = blueprintToPromptConstraints(bp());
    const nums = [...text.matchAll(/(?:remember|understand|apply|analyze|synthesize):([0-9.]+)/g)].map((m) => Number(m[1]));
    expect(nums).toHaveLength(5);
    expect(Math.round(nums.reduce((a, b) => a + b, 0) * 100) / 100).toBe(1);
  });
});

describe("Blueprint متعدد المقاطع", () => {
  it("يذكر كل مقطع مطلوب ويشترط تغطيته", () => {
    const text = blueprintToPromptConstraints(
      bp({ segments: [{ order: 1, name: "الوثائق التاريخية" }, { order: 2, name: "الاحتلال الفرنسي" }] }),
    );
    expect(text).toContain("الوثائق التاريخية");
    expect(text).toContain("الاحتلال الفرنسي");
    expect(text).toContain("كل مقطع");
  });

  it("مقطع واحد: الصياغة القديمة كما هي (لا تغيير في السلوك)", () => {
    const one = blueprintToPromptConstraints(bp());
    expect(one).toContain("- المقطع: الوثائق التاريخية — الفصل 1");
    expect(one).not.toContain("المقاطع المطلوبة");
    expect(blueprintToPromptConstraints(bp({ segments: [{ order: 1, name: "الوثائق التاريخية" }] }))).toBe(one);
  });
});
