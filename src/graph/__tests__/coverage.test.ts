import { describe, it, expect } from "vitest";
import { buildCoverageGraph, getTaughtSequences, resolveScope } from "../teacher/coverage";
import type { LessonRecord } from "@/lib/data/types";

function fakeLesson(seq: string, status: LessonRecord["status"]="complete"): LessonRecord {
  return {
    id: "l-"+seq, userId:"u1", title: seq,
    meta: { country:"الجزائر", cycle:"المتوسط", domain:"", level:"السنة الأولى متوسط", subject:"التاريخ", unit:"الوثائق التاريخية", sequence: seq, title: seq, durationMin:60 },
    objectives:null, strategy:null, status, isFavorite:false, tags:[], createdAt:new Date().toISOString(), updatedAt:new Date().toISOString()
  } as LessonRecord;
}

describe("Teaching Coverage — taught vs planned", () => {
  it("يميز ما دُرس عن ما هو مخطط", () => {
    const g = buildCoverageGraph([fakeLesson("دراسة الآثار")], { level:"السنة الأولى متوسط", subject:"التاريخ", levelShort:"1AM", subjectId:"sub-hist" });
    expect(getTaughtSequences(g).length).toBe(1);
    expect(getTaughtSequences(g)[0]?.props).toHaveProperty("sequence", "دراسة الآثار");
  });
  it("resolveScope يعمل للمقطع", () => {
    const g = buildCoverageGraph([fakeLesson("دراسة الآثار"), fakeLesson("كرونولوجيا عصور ما قبل التاريخ")], { level:"السنة الأولى متوسط", subject:"التاريخ", levelShort:"1AM", subjectId:"sub-hist" });
    const seg = resolveScope(g, { type:"segment", segment:"الوثائق التاريخية" });
    expect(seg.length).toBeGreaterThanOrEqual(2);
  });
});
