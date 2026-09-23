import { describe, it, expect } from "vitest";
import { buildKnowledgeGraph } from "../knowledge";

describe("Knowledge Graph — Adapter فوق SITUATIONS", () => {
  it("يبني Subject→Grade→Unit→Sequence ولا يخترع", () => {
    const g = buildKnowledgeGraph({ level: "السنة الأولى متوسط", subject: "التاريخ", levelShort: "1AM", subjectId: "sub-hist" });
    const units = Array.from(g.nodes.values()).filter(n=>n.kind==="Unit");
    expect(units.length).toBe(3);
    const seqs = Array.from(g.nodes.values()).filter(n=>n.kind==="Sequence");
    expect(seqs.length).toBe(9);
    // كل Sequence لها BELONGS_TO لـ Unit
    for (const s of seqs) {
      const hasParent = g.edges.some(e=>e.from===s.id && e.relation==="BELONGS_TO");
      expect(hasParent).toBe(true);
    }
  });
  it("Concept له DERIVED_FROM فقط إن وُجدت مذكرة", () => {
    const g = buildKnowledgeGraph({ level: "السنة الأولى متوسط", subject: "التاريخ", levelShort: "1AM", subjectId: "sub-hist" });
    const concepts = Array.from(g.nodes.values()).filter(n=>n.kind==="Concept");
    for (const c of concepts) {
      const prov = g.edges.find(e=>e.from===c.id && e.relation==="DERIVED_FROM");
      expect(prov).toBeDefined();
    }
  });
});
