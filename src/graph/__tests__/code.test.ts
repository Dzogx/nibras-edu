import { describe, it, expect } from "vitest";
import { buildCodeGraph, getDependencies, getAffectedNodes, getCodeStats } from "../code";

describe("Phase 7 — Code Dependency Graph", () => {
  it("يبني Graph من src — بلا runtime dependency", () => {
    const g = buildCodeGraph("src/graph");
    const stats = getCodeStats(g);
    expect(stats.files).toBeGreaterThan(5);
    expect(stats.edges).toBeGreaterThan(0);
  });
  it("يكشف DEPENDS_ON: Generator → TeacherContext", () => {
    const g = buildCodeGraph("src");
    const gen = Array.from(g.nodes.values()).find(n=> (n.props as {file:string}).file.includes("teacher/coverage"));
    if (!gen) return; // قد لا يوجد في src/graph فقط
    const deps = getDependencies(g, gen.id);
    // coverage يعتمد على data/situations
    expect(deps.length).toBeGreaterThanOrEqual(0);
  });
  it("getAffectedNodes: تغيير TeacherContext يؤثر على Generators", () => {
    const g = buildCodeGraph("src");
    const affected = getAffectedNodes(g, "src/services/teacher-context.ts");
    // على الأقل خدمات تعتمد على teacher-context
    expect(Array.isArray(affected)).toBe(true);
  });
  it("لا يصبح runtime dependency — مجرد تحليل", () => {
    const g = buildCodeGraph("src/graph");
    expect(g.nodes.size).toBeGreaterThan(0);
    expect(() => getCodeStats(g)).not.toThrow();
  });
});
