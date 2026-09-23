import { describe, it, expect } from "vitest";
import { teacherContextToGraph } from "../teacher";
import type { TeacherContext } from "@/services/teacher-context";

describe("Teacher Graph — Adapter فوق TeacherContext", () => {
  it("يحول TeacherContext إلى Graph مع الحفاظ على provenance", () => {
    const ctx: TeacherContext = {
      userId: "u1", teacherName: "أستاذ", school: "متوسطة", wilaya: "الجزائر",
      level: "السنة الأولى متوسط", levelShort: "1AM", subject: "التاريخ", subjectKey: "history",
      segment: "الوثائق التاريخية", lessonTitle: "دراسة الآثار",
      competency: "يوظف الآثار", comprehensiveCompetency: "شاملة",
      officialSituations: ["دراسة الآثار"], isOfficialLesson: true,
      lessonsCreated: 5, resourcesCreated: 10, lastCorrections: 2, weakestCriterion: "",
      memoAvailable: true, memoSource: "مذكرة 10", keyConcepts: ["الآثار"], verifiedDates: [],
      provenance: { sourceTitle: "مذكرة 10", sourceFile: "", sourceLocation: "الوثائق", matchingStatus: "confirmed", confidence: 0.95, generatedAt: new Date().toISOString() }
    } as TeacherContext;
    const g = teacherContextToGraph(ctx);
    expect(g.nodes.get("teacher:u1")?.kind).toBe("Teacher");
    expect(g.edges.some(e=>e.from==="teacher:u1" && e.relation==="TEACHES")).toBe(true);
    const lesson = g.nodes.get("lesson:1AM:history:الوثائق التاريخية:دراسة الآثار");
    expect(lesson).toBeDefined();
    const prov = g.edges.find(e=>e.from===lesson!.id && e.relation==="DERIVED_FROM");
    expect(prov?.props).toHaveProperty("matchingStatus", "confirmed");
  });
});
