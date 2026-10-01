import { describe, it, expect } from "vitest";
import { buildValidatorGraph, runValidatorGraph, getRepairTargets } from "../validator";
import { buildCoverageGraph } from "../teacher/coverage";
import { buildBlueprint } from "../assessment/blueprint";
import { buildAssessmentGraph } from "../assessment/graph";
import type { LessonRecord } from "@/lib/data/types";

function fakeLesson(seq:string): LessonRecord {
  return {
    id: "l-"+seq, userId:"u1", title: seq,
    meta: { country:"الجزائر", cycle:"المتوسط", domain:"", level:"السنة الأولى متوسط", subject:"التاريخ", unit:"الوثائق التاريخية", sequence: seq, title: seq, durationMin:60 },
    objectives:null, strategy:null, status:"complete", isFavorite:false, tags:[], createdAt:new Date().toISOString(), updatedAt:new Date().toISOString()
  } as LessonRecord;
}

describe("Phase 5 — Validator Graph", () => {
  it("يبني 6 عقد Validator", () => {
    const g = buildValidatorGraph();
    expect(g.nodes.size).toBe(6);
    expect(g.nodes.has("validator:BloomValidator")).toBe(true);
    expect(g.nodes.has("validator:DuplicateValidator")).toBe(true);
  });

  it("يحدد فشل Bloom ويحدد العقدة المتأثرة", async () => {
    const res = await runValidatorGraph(["BloomValidator"], {
      content: {
        questions: [
          { text: "اذكر تاريخ الثورة", type: "short", bloom: "synthesize", answer: "1954", points: 5 },
        ]
      }
    });
    expect(res.failedValidators).toContain("BloomValidator");
    expect(res.affectedNodeIds.length).toBeGreaterThan(0);
    const targets = getRepairTargets(res);
    expect(targets[0]?.strategy).toBe("fix_bloom");
  });

  it("يحدد نجاح Coverage عندما يطابق Blueprint", async () => {
    const lessons = [fakeLesson("دراسة الآثار"), fakeLesson("كرونولوجيا")];
    const cGraph = buildCoverageGraph(lessons, { level:"السنة الأولى متوسط", subject:"التاريخ", levelShort:"1AM", subjectId:"sub-hist" });
    const bp = buildBlueprint({
      level:"السنة الأولى متوسط", subject:"التاريخ", segment:"الوثائق التاريخية", semester:1,
      coverageGraph: cGraph,
      taughtTitles: ["دراسة الآثار","كرونولوجيا"],
      officialTitles: ["دراسة الآثار","كرونولوجيا","الآثار عنوان الفترة"],
      usedOfficialFallback:false,
    });
    const aGraph = buildAssessmentGraph({
      scope: { type:"segment", segment:"الوثائق التاريخية", level:"السنة الأولى متوسط", subject:"التاريخ" },
      blueprint: bp,
      taughtTitles: ["دراسة الآثار","كرونولوجيا"],
    });
    const res = await runValidatorGraph(["CoverageValidator","PedagogicalValidator"], {
      assessmentGraph: aGraph,
      content: { questions: aGraph.nodes ? [] : [] } // dummy
    });
    // Coverage should pass because itemCount matches
    expect(res.results.find(r=>r.validator==="CoverageValidator")?.passed).toBe(true);
  });

  it("يكشف التكرار", async () => {
    const res = await runValidatorGraph(["DuplicateValidator"], {
      content: {
        questions: [
          { text: "ما هي دراسة الآثار؟", type:"short", answer:"...", points:5 },
          { text: "ما هي دراسة الآثار؟", type:"short", answer:"...", points:5 },
        ]
      },
      previousItems: [{ text: "ما هي دراسة الآثار؟" }]
    });
    expect(res.failedValidators).toContain("DuplicateValidator");
    expect(getRepairTargets(res)[0]?.strategy).toBe("regenerate_item");
  });

  it("runValidatorGraph على Graph كامل — يحدد affectedNodes", async () => {
    const res = await runValidatorGraph(buildValidatorGraph(), {
      content: {
        questions: [
          { text: "اذكر", type:"short", bloom:"synthesize", answer:"", points:5 }, // بلا جواب + bloom mismatch
        ]
      },
      level: "السنة الأولى متوسط",
      subject: "التاريخ",
    });
    expect(res.affectedNodeIds.length).toBeGreaterThan(0);
    expect(res.score).toBeLessThan(100);
  });
});
