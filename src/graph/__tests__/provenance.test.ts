import { describe, it, expect } from "vitest";
import { buildProvenanceGraph, getProvenanceChain, validateProvenanceGraph } from "../provenance";
import type { Provenance } from "@/services/teacher-context";

describe("Phase 6 — Provenance Graph", () => {
  it("يبني DERIVED_FROM مع matchingStatus", () => {
    const prov: Provenance = {
      sourceTitle: "مذكرة 10", sourceFile: "curriculum.pdf", sourceLocation: "الوثائق ص 10", matchingStatus: "confirmed", confidence: 0.95, generatedAt: new Date().toISOString(), generator: "knowledge", model: "test"
    };
    const g = buildProvenanceGraph(prov, "concept:test");
    expect(g.edges.some(e=>e.relation==="DERIVED_FROM" && e.props?.matchingStatus==="confirmed")).toBe(true);
    const chain = getProvenanceChain(g, "concept:test");
    expect(chain.length).toBe(2);
  });
  it("يكشف ثقة منخفضة و unmatched", () => {
    const prov: Provenance = {
      sourceTitle: "مفهوم يتيم", sourceFile: "", sourceLocation: "", matchingStatus: "unmatched", confidence: 0.3, generatedAt: new Date().toISOString()
    };
    const g = buildProvenanceGraph(prov, "concept:orphan");
    const v = validateProvenanceGraph(g);
    expect(v.passed).toBe(false);
    expect(v.issues.some(i=>i.includes("غير مؤكد") || i.includes("مصدر"))).toBe(true);
  });
  it("SUPPORTED_BY موجود", () => {
    const prov: Provenance = {
      sourceTitle: "مذكرة", sourceFile: "", sourceLocation: "", matchingStatus: "confirmed", confidence: 0.9, generatedAt: new Date().toISOString()
    };
    const g = buildProvenanceGraph(prov);
    expect(g.edges.some(e=>e.relation==="SUPPORTED_BY")).toBe(true);
  });
});
