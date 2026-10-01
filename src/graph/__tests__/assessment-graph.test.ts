import { describe, it, expect } from "vitest";
import { buildCoverageGraph } from "../teacher/coverage";
import { buildBlueprint } from "../assessment/blueprint";
import { buildAssessmentGraph, getAssessmentItems, getItemsForConcept, validateAssessmentGraph } from "../assessment/graph";
import type { LessonRecord } from "@/lib/data/types";

function fakeLesson(seq: string, unit="الوثائق التاريخية"): LessonRecord {
  return {
    id: "l-"+seq, userId:"u1", title: seq,
    meta: { country:"الجزائر", cycle:"المتوسط", domain:"", level:"السنة الأولى متوسط", subject:"التاريخ", unit, sequence: seq, title: seq, durationMin:60 },
    objectives:null, strategy:null, status:"complete", isFavorite:false, tags:[], createdAt:new Date().toISOString(), updatedAt:new Date().toISOString()
  } as LessonRecord;
}

describe("Phase 4 — Assessment Graph", () => {
  it("يبني Scope → Blueprint → Items لكل ما دُرّس في المقطع", () => {
    const lessons = [fakeLesson("دراسة الآثار"), fakeLesson("كرونولوجيا عصور ما قبل التاريخ")];
    const cGraph = buildCoverageGraph(lessons, { level:"السنة الأولى متوسط", subject:"التاريخ", levelShort:"1AM", subjectId:"sub-hist" });
    const bp = buildBlueprint({
      level:"السنة الأولى متوسط", subject:"التاريخ", segment:"الوثائق التاريخية", semester:1,
      coverageGraph: cGraph,
      taughtTitles: ["دراسة الآثار","كرونولوجيا عصور ما قبل التاريخ"],
      officialTitles: ["دراسة الآثار","كرونولوجيا","الآثار عنوان الفترة"],
      usedOfficialFallback:false,
    });
    const aGraph = buildAssessmentGraph({
      scope: { type: "segment", segment:"الوثائق التاريخية", level:"السنة الأولى متوسط", subject:"التاريخ" },
      blueprint: bp,
      taughtTitles: ["دراسة الآثار","كرونولوجيا عصور ما قبل التاريخ"],
      knowledgeConcepts: ["دراسة الآثار","كرونولوجيا"],
    });
    expect(aGraph.nodes.has("scope:segment:" as string) || Array.from(aGraph.nodes.values()).some(n=>n.kind==="AssessmentScope")).toBe(true);
    const items = getAssessmentItems(aGraph);
    expect(items.length).toBe(bp.itemCount);
    expect(validateAssessmentGraph(aGraph).passed).toBe(true);
  });

  it("يدعم 'هذه الدروس فقط'", () => {
    const bp = buildBlueprint({
      level:"السنة الأولى متوسط", subject:"التاريخ", segment:"الوثائق التاريخية", semester:1,
      coverageGraph: buildCoverageGraph([], { level:"السنة الأولى متوسط", subject:"التاريخ", levelShort:"1AM", subjectId:"sub-hist" }),
      taughtTitles: ["دراسة الآثار"],
      officialTitles: ["دراسة الآثار"],
      usedOfficialFallback:false,
    });
    const aGraph = buildAssessmentGraph({
      scope: { type:"lessons", lessonIds:["l-دراسة الآثار"], lessonTitles:["دراسة الآثار"] },
      blueprint: bp,
      taughtTitles: ["دراسة الآثار"],
    });
    const items = getAssessmentItems(aGraph);
    expect(items.length).toBeGreaterThan(0);
    expect(items.every(i=> (i.props as {concept:string}).concept === "دراسة الآثار" || (i.props as {objective:string}).objective === "دراسة الآثار")).toBe(true);
  });

  it("يدعم 'هذه التعلمات فقط'", () => {
    const bp = buildBlueprint({
      level:"السنة الأولى متوسط", subject:"التاريخ", segment:"الوثائق التاريخية", semester:1,
      coverageGraph: buildCoverageGraph([], { level:"السنة الأولى متوسط", subject:"التاريخ", levelShort:"1AM", subjectId:"sub-hist" }),
      taughtTitles: ["دراسة الآثار"],
      officialTitles: ["دراسة الآثار"],
      usedOfficialFallback:true,
    });
    const aGraph = buildAssessmentGraph({
      scope: { type:"objectives", objectives:["دراسة الآثار"] },
      blueprint: bp,
      taughtTitles: ["دراسة الآثار"],
    });
    expect(getItemsForConcept(aGraph, "دراسة الآثار").length).toBeGreaterThan(0);
  });

  it("كل سؤال له Concept و Objective (invariant)", () => {
    const bp = buildBlueprint({
      level:"السنة الأولى متوسط", subject:"التاريخ", segment:"الوثائق التاريخية", semester:1,
      coverageGraph: buildCoverageGraph([], { level:"السنة الأولى متوسط", subject:"التاريخ", levelShort:"1AM", subjectId:"sub-hist" }),
      taughtTitles: ["دراسة الآثار"],
      officialTitles: ["دراسة الآثار"],
      usedOfficialFallback:true,
    });
    const aGraph = buildAssessmentGraph({
      scope: { type:"all_taught", level:"السنة الأولى متوسط", subject:"التاريخ", segment:"الوثائق التاريخية" },
      blueprint: bp,
      taughtTitles: ["دراسة الآثار"],
    });
    const v = validateAssessmentGraph(aGraph);
    expect(v.passed).toBe(true);
  });
});
