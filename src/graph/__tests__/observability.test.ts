import { describe, it, expect } from "vitest";
import { createTrace, logStep, finalizeTrace, traceToString } from "../observability";
import { buildKnowledgeGraph } from "../knowledge";
import { buildCoverageGraph } from "../teacher/coverage";
import { buildBlueprint } from "../assessment/blueprint";
import type { LessonRecord } from "@/lib/data/types";

function fakeLesson(seq:string): LessonRecord {
  return {
    id: "l-"+seq, userId:"u1", title: seq,
    meta: { country:"الجزائر", cycle:"المتوسط", domain:"", level:"السنة الأولى متوسط", subject:"التاريخ", unit:"الوثائق التاريخية", sequence: seq, title: seq, durationMin:60 },
    objectives:null, strategy:null, status:"complete", isFavorite:false, tags:[], createdAt:new Date().toISOString(), updatedAt:new Date().toISOString()
  } as LessonRecord;
}

describe("Phase 6 — Observability Trace", () => {
  it("ينشئ trace كامل: Task→Node→Input→Output→Validation", () => {
    const kGraph = buildKnowledgeGraph({ level:"السنة الأولى متوسط", subject:"التاريخ", levelShort:"1AM", subjectId:"sub-hist" });
    const cGraph = buildCoverageGraph([fakeLesson("دراسة الآثار")], { level:"السنة الأولى متوسط", subject:"التاريخ", levelShort:"1AM", subjectId:"sub-hist" });
    const bp = buildBlueprint({
      level:"السنة الأولى متوسط", subject:"التاريخ", segment:"الوثائق التاريخية", semester:1,
      coverageGraph: cGraph, taughtTitles:["دراسة الآثار"], officialTitles:["دراسة الآثار"], usedOfficialFallback:false,
    });
    const trace = createTrace({ scope:{type:"segment", segment:"الوثائق التاريخية"}, graph: kGraph, blueprint: bp });
    logStep(trace, { task:"TeacherContext", nodeId:"teacher:u1", input:{level:"1AM"}, output:{teacherName:"أستاذ"}, decision:"success", durationMs:5 });
    logStep(trace, { task:"Validation", validation: { passed:true, score:95, results:[], failedValidators:[], affectedNodeIds:[], durationMs:10 } as unknown as { passed:boolean; score:number; results:[]; failedValidators:[]; affectedNodeIds:[]; durationMs:number }, decision:"passed" });
    finalizeTrace(trace, "success");
    const str = traceToString(trace);
    expect(str).toContain("TeacherContext");
    expect(str).toContain("success");
    expect(trace.steps.length).toBe(2);
    expect(trace.graphStats.nodes).toBeGreaterThan(0);
  });
  it("traceToString يختصر Scope و GraphStats", () => {
    const g = buildKnowledgeGraph({ level:"السنة الأولى متوسط", subject:"التاريخ", levelShort:"1AM", subjectId:"sub-hist" });
    const trace = createTrace({ scope:{type:"all_taught"}, graph: g });
    logStep(trace, { task:"Generation", decision:"success" });
    finalizeTrace(trace, "success");
    expect(traceToString(trace)).toContain("Graph:");
  });
});
