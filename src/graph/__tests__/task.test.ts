import { describe, it, expect } from "vitest";
import { buildTaskGraph, markTask, traceTask } from "../task";
import { buildPedagogicalGraph } from "../pedagogical";

describe("Task Graph + Pedagogical", () => {
  it("Task Graph يمثل pipeline كـ Graph", () => {
    const g = buildTaskGraph("Generation", { withRepair:true });
    expect(g.nodes.get("task:TeacherContext")).toBeDefined();
    expect(g.nodes.get("task:Validation")).toBeDefined();
    expect(g.nodes.get("validator:BloomValidator")).toBeDefined();
  });
  it("Pedagogical Graph يمثل DOCUMENT_SPECS", () => {
    const g = buildPedagogicalGraph("semester_exam");
    expect(g.nodes.get("spec:semester_exam")).toBeDefined();
    expect(g.edges.some(e=>e.from==="qtype:integration" && e.relation==="REQUIRES")).toBe(true);
  });
  it("trace يعمل", () => {
    const g = buildTaskGraph("Generation");
    markTask(g, "TeacherContext", "success");
    expect(traceTask(g)).toContain("TeacherContext: success");
  });
});
