import { describe, it, expect } from "vitest";
import { createGraph, addNode, addEdge, getNode, getRelatedNodes, findPath } from "./types";
import { buildKnowledgeGraph } from "./knowledge";
import { buildCoverageGraph, getTaughtSequences, getPlannedSequences, resolveScope } from "./teacher/coverage";
import { buildPedagogicalGraph, validatePedagogicalInvariant } from "./pedagogical";
import { buildTaskGraph, markTask, traceTask } from "./task";
import type { LessonRecord } from "@/lib/data/types";

describe("Phase 1 — بدائيات Graph", () => {
  it("Graph primitives تعمل", () => {
    const g = createGraph();
    addNode(g, { id: "a", kind: "Subject", label: "التاريخ", props: {} });
    addNode(g, { id: "b", kind: "Grade", label: "1AM", props: {} });
    addEdge(g, { from: "a", to: "b", relation: "CONTAINS" });
    expect(getNode(g, "a")?.label).toBe("التاريخ");
    expect(getRelatedNodes(g, "a", "CONTAINS").map(n=>n.id)).toEqual(["b"]);
    expect(findPath(g, "a", "b")).toEqual(["a","b"]);
  });
});

describe("Phase 1 — Knowledge Graph فوق SITUATIONS", () => {
  it("يبني Subject→Grade→Unit→Sequence لكل مقطع", () => {
    const g = buildKnowledgeGraph({ level: "السنة الأولى متوسط", subject: "التاريخ", levelShort: "1AM", subjectId: "sub-hist" });
    expect(g.nodes.size).toBeGreaterThan(10);
    const units = Array.from(g.nodes.values()).filter(n=>n.kind==="Unit");
    expect(units.map(u=>u.label)).toEqual(["الوثائق التاريخية","التاريخ الوطني","التاريخ العام"]);
    const seqs = Array.from(g.nodes.values()).filter(n=>n.kind==="Sequence");
    expect(seqs.length).toBeGreaterThanOrEqual(9); // 3 مقاطع × 3 وضعيات
    const integration = Array.from(g.nodes.values()).filter(n=>n.kind==="Competency");
    expect(integration.length).toBe(3);
  });
  it("Concept مشتق من مذكرة بمصدر", () => {
    const g = buildKnowledgeGraph({ level: "السنة الأولى متوسط", subject: "التاريخ", levelShort: "1AM", subjectId: "sub-hist" });
    const concepts = Array.from(g.nodes.values()).filter(n=>n.kind==="Concept");
    expect(concepts.length).toBeGreaterThan(0);
    for (const c of concepts) {
      const prov = g.edges.find(e=>e.from===c.id && e.relation==="DERIVED_FROM");
      expect(prov).toBeDefined();
    }
  });
  it("الترتيب PRECEDES/FOLLOWS للإدماج", () => {
    const g = buildKnowledgeGraph({ level: "السنة الرابعة متوسط", subject: "التاريخ", levelShort: "4AM", subjectId: "sub-hist" });
    const integrationNodes = Array.from(g.nodes.values()).filter(n=>n.kind==="Competency" && n.label.startsWith("إدماج كلي"));
    expect(integrationNodes.length).toBe(3);
    const precedes = g.edges.filter(e=>e.relation==="PRECEDES");
    expect(precedes.length).toBeGreaterThan(0);
  });
});

describe("Phase 1 — Teaching Coverage يفصل المنهاج عن ما دُرّس", () => {
  function fakeLesson(over: Partial<LessonRecord> & { meta: LessonRecord["meta"] }): LessonRecord {
    return {
      id: `lesson-${Math.random().toString(36).slice(2,6)}`,
      userId: "u1",
      title: over.meta.title,
      objectives: null,
      strategy: null,
      status: over.status ?? "complete",
      isFavorite: false,
      tags: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      ...over,
    } as LessonRecord;
  }

  it("taught vs planned", () => {
    const lessons: LessonRecord[] = [
      fakeLesson({ meta: { country:"الجزائر", cycle:"المتوسط", domain:"", level:"السنة الأولى متوسط", subject:"التاريخ", unit:"الوثائق التاريخية", sequence:"دراسة الآثار", title:"دراسة الآثار", durationMin:60 }, status:"complete" }),
    ];
    const g = buildCoverageGraph(lessons, { level:"السنة الأولى متوسط", subject:"التاريخ", levelShort:"1AM", subjectId:"sub-hist" });
    const taught = getTaughtSequences(g);
    expect(taught.length).toBe(1);
    expect(taught[0]!.props).toHaveProperty("sequence", "دراسة الآثار");
    const planned = getPlannedSequences(g);
    expect(planned.length).toBeGreaterThan(5); // بقية الوضعيات مخططة
  });

  it("resolveScope: مقطع أو كل ما دُرّس", () => {
    const lessons: LessonRecord[] = [
      fakeLesson({ meta: { country:"الجزائر", cycle:"المتوسط", domain:"", level:"السنة الأولى متوسط", subject:"التاريخ", unit:"الوثائق التاريخية", sequence:"دراسة الآثار", title:"دراسة الآثار", durationMin:60 }, status:"complete" }),
      fakeLesson({ meta: { country:"الجزائر", cycle:"المتوسط", domain:"", level:"السنة الأولى متوسط", subject:"التاريخ", unit:"الوثائق التاريخية", sequence:"كرونولوجيا عصور ما قبل التاريخ", title:"كرونولوجيا عصور ما قبل التاريخ", durationMin:60 }, status:"complete" }),
    ];
    const g = buildCoverageGraph(lessons, { level:"السنة الأولى متوسط", subject:"التاريخ", levelShort:"1AM", subjectId:"sub-hist" });
    const segScope = resolveScope(g, { type:"segment", segment:"الوثائق التاريخية" });
    expect(segScope.length).toBeGreaterThanOrEqual(2);
    const allTaught = resolveScope(g, { type:"all_taught" });
    expect(allTaught.length).toBe(2);
  });

  it("لا يخلط مادة بأخرى", () => {
    const lessons: LessonRecord[] = [
      fakeLesson({ meta: { country:"الجزائر", cycle:"المتوسط", domain:"", level:"السنة الأولى متوسط", subject:"التاريخ", unit:"الوثائق التاريخية", sequence:"دراسة الآثار", title:"دراسة الآثار", durationMin:60 }, status:"complete" }),
    ];
    const gHist = buildCoverageGraph(lessons, { level:"السنة الأولى متوسط", subject:"التاريخ", levelShort:"1AM", subjectId:"sub-hist" });
    const gGeo = buildCoverageGraph([], { level:"السنة الأولى متوسط", subject:"الجغرافيا", levelShort:"1AM", subjectId:"sub-geo" });
    expect(getTaughtSequences(gHist).length).toBe(1);
    expect(getTaughtSequences(gGeo).length).toBe(0);
  });
});

describe("Phase 1 — Pedagogical Graph", () => {
  it("يبني Bloom و QuestionType لكل DocumentType", () => {
    const g = buildPedagogicalGraph("semester_exam");
    expect(g.nodes.get("spec:semester_exam")).toBeDefined();
    expect(g.nodes.get("bloom:synthesize")).toBeDefined();
    expect(g.nodes.get("qtype:integration")).toBeDefined();
    const edge = g.edges.find(e=>e.from==="qtype:integration" && e.to==="bloom:synthesize");
    expect(edge?.relation).toBe("REQUIRES");
  });
  it("الـ invariant يلتقط concept بلا مصدر", () => {
    const g = buildPedagogicalGraph("exam");
    // أضف concept بلا DERIVED_FROM عمدًا
    g.nodes.set("concept:orphan", { id:"concept:orphan", kind:"Concept", label:"مفهوم يتيم", props:{} });
    const inv = validatePedagogicalInvariant(g);
    expect(inv.passed).toBe(false);
    expect(inv.issues.some(i=>i.includes("يتيم"))).toBe(true);
  });
  it("DocumentTypes المختلفة لها قيود مختلفة", () => {
    const gExam = buildPedagogicalGraph("exam");
    const gSem = buildPedagogicalGraph("semester_exam");
    const examSpec = gExam.nodes.get("spec:exam")!.props as { constraints: string[] };
    const semSpec = gSem.nodes.get("spec:semester_exam")!.props as { constraints: string[] };
    expect(examSpec.constraints.join(" ")).toContain("لا وضعية إدماجية");
    expect(semSpec.constraints.join(" ")).toContain("الجزء الثاني");
  });
});

describe("Phase 1 — Task Graph قابل للتفرع", () => {
  it("يبني 10 مهام بالترتيب الصحيح", () => {
    const g = buildTaskGraph("Generation");
    const tasks = Array.from(g.nodes.values()).filter(n=>n.kind==="Task");
    expect(tasks.length).toBe(10);
    expect(g.edges.some(e=>e.from==="task:TeacherContext" && e.to==="task:PedagogicalSpec")).toBe(true);
  });
  it("يدعم Repair و Validators", () => {
    const g = buildTaskGraph("Generation", { withRepair:true });
    expect(g.nodes.get("task:Repair")).toBeDefined();
    expect(g.nodes.get("validator:BloomValidator")).toBeDefined();
    expect(g.nodes.get("validator:ScopeValidator")).toBeDefined();
  });
  it("markTask و trace", () => {
    const g = buildTaskGraph("Generation");
    markTask(g, "TeacherContext", "success");
    markTask(g, "Generation", "failed", { errorCode:"AI_VALIDATION_ERROR" });
    const trace = traceTask(g);
    expect(trace).toContain("TeacherContext: success");
    expect(trace).toContain("Generation: failed");
  });
});

describe("Phase 1 — تكامل Knowledge → Coverage → Pedagogical → Task", () => {
  it("سيناريو المعلم: اختر مقطعًا → Coverage → Blueprint (عبر Pedagogical) → Task", () => {
    // 1. Knowledge: ما في المنهاج؟
    const kGraph = buildKnowledgeGraph({ level:"السنة الأولى متوسط", subject:"التاريخ", levelShort:"1AM", subjectId:"sub-hist" });
    const unit = Array.from(kGraph.nodes.values()).find(n=>n.kind==="Unit" && n.label==="الوثائق التاريخية")!;
    expect(unit).toBeDefined();
    // 2. Coverage: ماذا درّس؟
    const lessons: LessonRecord[] = [
      { id:"l1", userId:"u1", title:"دراسة الآثار", meta:{ country:"الجزائر", cycle:"المتوسط", domain:"", level:"السنة الأولى متوسط", subject:"التاريخ", unit:"الوثائق التاريخية", sequence:"دراسة الآثار", title:"دراسة الآثار", durationMin:60 }, objectives:null, strategy:null, status:"complete", isFavorite:false, tags:[], createdAt:new Date().toISOString(), updatedAt:new Date().toISOString() } as LessonRecord,
    ];
    const cGraph = buildCoverageGraph(lessons, { level:"السنة الأولى متوسط", subject:"التاريخ", levelShort:"1AM", subjectId:"sub-hist" });
    const taught = getTaughtSequences(cGraph);
    expect(taught.length).toBe(1);
    // 3. Pedagogical: كيف نقوّم؟
    const pGraph = buildPedagogicalGraph("semester_exam");
    const qtypes = pGraph.edges.filter(e=>e.from.startsWith("lo:") ).length;
    expect(qtypes).toBeGreaterThan(0);
    // 4. Task: كيف ننفذ؟
    const tGraph = buildTaskGraph("Generation", { withRepair:true });
    expect(tGraph.nodes.get("task:Blueprint")).toBeDefined();
    expect(tGraph.nodes.get("task:Validation")).toBeDefined();
  });
});
