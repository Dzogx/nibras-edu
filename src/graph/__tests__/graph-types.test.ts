import { describe, it, expect } from "vitest";
import { createGraph, addNode, addEdge, getNode, getRelatedNodes, findPath } from "../types";

describe("Graph types — بدائيات", () => {
  it("إنشاء عقدة وحافة وعلاقة", () => {
    const g = createGraph();
    addNode(g, { id: "teacher:1", kind: "Teacher", label: "أستاذ", props: {} });
    addNode(g, { id: "subject:hist", kind: "Subject", label: "التاريخ", props: {} });
    addEdge(g, { from: "teacher:1", to: "subject:hist", relation: "TEACHES" });
    expect(getNode(g, "teacher:1")?.kind).toBe("Teacher");
    expect(getRelatedNodes(g, "teacher:1", "TEACHES").length).toBe(1);
    expect(findPath(g, "teacher:1", "subject:hist")).toEqual(["teacher:1","subject:hist"]);
  });
  it("العلاقات النوعية محفوظة", () => {
    const g = createGraph();
    addNode(g, { id: "a", kind: "Grade", label: "1AM", props: {} });
    addNode(g, { id: "b", kind: "Unit", label: "الوثائق", props: {} });
    addEdge(g, { from: "a", to: "b", relation: "CONTAINS" });
    addEdge(g, { from: "b", to: "a", relation: "BELONGS_TO" });
    expect(getRelatedNodes(g, "a", "CONTAINS")[0]?.label).toBe("الوثائق");
  });
});
