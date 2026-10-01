import { describe, it, expect } from "vitest";
import { buildCoverageGraph } from "../teacher/coverage";
import { buildBlueprint, blueprintToPromptConstraints, validateBlueprintInvariant } from "../assessment/blueprint";
import type { LessonRecord } from "@/lib/data/types";

function fakeLesson(seq: string, unit = "الوثائق التاريخية"): LessonRecord {
  return {
    id: "l-"+seq, userId:"u1", title: seq,
    meta: { country:"الجزائر", cycle:"المتوسط", domain:"", level:"السنة الأولى متوسط", subject:"التاريخ", unit, sequence: seq, title: seq, durationMin:60 },
    objectives:null, strategy:null, status:"complete", isFavorite:false, tags:[], createdAt:new Date().toISOString(), updatedAt:new Date().toISOString()
  } as LessonRecord;
}

describe("Phase 2 — Assessment Blueprint يقرره Graph لا LLM", () => {
  it("يبني Blueprint مما دُرس فعلاً", () => {
    const lessons = [fakeLesson("دراسة الآثار"), fakeLesson("كرونولوجيا عصور ما قبل التاريخ")];
    const cGraph = buildCoverageGraph(lessons, { level:"السنة الأولى متوسط", subject:"التاريخ", levelShort:"1AM", subjectId:"sub-hist" });
    const bp = buildBlueprint({
      level:"السنة الأولى متوسط", subject:"التاريخ", segment:"الوثائق التاريخية", semester:1,
      coverageGraph: cGraph,
      taughtTitles: ["دراسة الآثار","كرونولوجيا عصور ما قبل التاريخ"],
      officialTitles: ["دراسة الآثار","كرونولوجيا","الآثار عنوان الفترة"],
      usedOfficialFallback:false,
    });
    expect(bp.coverage.source).toBe("taught");
    expect(bp.coverage.taught.length).toBe(2);
    expect(bp.totalPoints).toBe(20);
    expect(bp.isCombined).toBe(true);
    expect(bp.concepts.length).toBeGreaterThan(0);
    const inv = validateBlueprintInvariant(bp);
    expect(inv.passed).toBe(true);
    const prompt = blueprintToPromptConstraints(bp);
    expect(prompt).toContain("الوثائق التاريخية");
    expect(prompt).toContain("20 نقطة");
  });

  it("Fallback الرسمي يبني Blueprint مختلف", () => {
    const cGraph = buildCoverageGraph([], { level:"السنة الأولى متوسط", subject:"التاريخ", levelShort:"1AM", subjectId:"sub-hist" });
    const bp = buildBlueprint({
      level:"السنة الأولى متوسط", subject:"التاريخ", segment:"الوثائق التاريخية", semester:1,
      coverageGraph: cGraph,
      taughtTitles: [],
      officialTitles: ["دراسة الآثار","كرونولوجيا","الآثار عنوان الفترة"],
      usedOfficialFallback:true,
    });
    expect(bp.coverage.source).toBe("official_fallback");
    expect(bp.coverage.taught.length).toBe(0);
    expect(bp.concepts).toEqual(["دراسة الآثار","كرونولوجيا","الآثار عنوان الفترة"]);
  });

  it("4AM له توزيع 13+7 في Blueprint", () => {
    const cGraph = buildCoverageGraph([fakeLesson("الثورة التحريرية", "التاريخ الوطني")], { level:"السنة الرابعة متوسط", subject:"التاريخ", levelShort:"4AM", subjectId:"sub-hist" });
    const bp = buildBlueprint({
      level:"السنة الرابعة متوسط", subject:"التاريخ", segment:"التاريخ الوطني", semester:2,
      coverageGraph: cGraph,
      taughtTitles: ["الثورة التحريرية"],
      officialTitles: ["الاحتلال الفرنسي","الثورة التحريرية","مراحل الثورة"],
      usedOfficialFallback:false,
    });
    expect(bp.totalPoints).toBe(20);
    expect(bp.durationMin).toBe(90);
    expect(bp.isCombined).toBe(true);
  });
});
