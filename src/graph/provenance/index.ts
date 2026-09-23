/**
 * Provenance Graph — Phase 6
 * كل معلومة قابلة للتتبع إلى مصدرها — لا LLM مصدر حقيقة وحيد
 * Concept → DERIVED_FROM → Curriculum Document → page → section → curriculumVersion
 * يحافظ على matchingStatus الحالي كجزء من الحافة
 */
import { createGraph, addNode, addEdge, type Graph, type GraphNode, type NodeId } from "../types";
import type { Provenance } from "@/services/teacher-context";

export interface ProvenanceNodeProps {
  sourceTitle: string;
  sourceFile?: string;
  sourceLocation?: string;
  curriculumVersion?: string;
  matchingStatus: Provenance["matchingStatus"];
  confidence: number;
  generatedAt: string;
  generator?: string;
  model?: string;
}

export function buildProvenanceGraph(provenance: Provenance, conceptId?: NodeId): Graph {
  const g = createGraph();

  const conceptNodeId: NodeId = conceptId ?? `concept:provenance:${Date.now()}`;
  if (!g.nodes.has(conceptNodeId)) {
    addNode(g, { id: conceptNodeId, kind: "Concept", label: provenance.sourceTitle || "مفهوم", props: { concept: conceptNodeId } });
  }

  const sourceId: NodeId = `source:${provenance.sourceTitle.slice(0, 30)}:${provenance.sourceFile || "curriculum"}`;
  addNode(g, {
    id: sourceId,
    kind: "Source",
    label: provenance.sourceTitle,
    props: {
      sourceTitle: provenance.sourceTitle,
      sourceFile: provenance.sourceFile,
      sourceLocation: provenance.sourceLocation,
      curriculumVersion: (provenance as { curriculumVersion?: string }).curriculumVersion ?? "2022",
      matchingStatus: provenance.matchingStatus,
      confidence: provenance.confidence,
      generatedAt: provenance.generatedAt,
      generator: provenance.generator,
      model: provenance.model,
    } as unknown as Record<string, unknown>,
  });

  addEdge(g, {
    from: conceptNodeId,
    to: sourceId,
    relation: "DERIVED_FROM",
    props: { matchingStatus: provenance.matchingStatus, confidence: provenance.confidence },
    weight: provenance.confidence,
  });
  addEdge(g, { from: sourceId, to: conceptNodeId, relation: "SUPPORTED_BY" });

  // تفصيل المصدر إلى صفحات/مقاطع إن وُجدت
  if (provenance.sourceLocation) {
    const locId: NodeId = `location:${provenance.sourceLocation.slice(0, 20)}`;
    addNode(g, { id: locId, kind: "Document", label: provenance.sourceLocation, props: { location: provenance.sourceLocation } });
    addEdge(g, { from: sourceId, to: locId, relation: "CONTAINS" });
  }

  return g;
}

export function getProvenanceChain(graph: Graph, conceptId: NodeId): GraphNode[] {
  const chain: GraphNode[] = [];
  let current: NodeId | undefined = conceptId;
  const visited = new Set<NodeId>();
  while (current && !visited.has(current)) {
    visited.add(current);
    const node = graph.nodes.get(current);
    if (node) chain.push(node);
    const edge = graph.edges.find(e => e.from === current && e.relation === "DERIVED_FROM");
    current = edge?.to;
  }
  return chain;
}

export function validateProvenanceGraph(graph: Graph): { passed: boolean; issues: string[] } {
  const issues: string[] = [];
  const concepts = Array.from(graph.nodes.values()).filter(n => n.kind === "Concept");
  for (const c of concepts) {
    const hasProv = graph.edges.some(e => e.from === c.id && e.relation === "DERIVED_FROM");
    if (!hasProv) issues.push(`مفهوم ${c.label} بلا مصدر (DERIVED_FROM)`);
    const provEdge = graph.edges.find(e => e.from === c.id && e.relation === "DERIVED_FROM");
    if (provEdge) {
      const src = graph.nodes.get(provEdge.to);
      const status = (src?.props as unknown as ProvenanceNodeProps)?.matchingStatus;
      if (status === "unmatched") issues.push(`مفهوم ${c.label} مصدره غير مؤكد (unmatched)`);
      const conf = (src?.props as unknown as ProvenanceNodeProps)?.confidence ?? 0;
      if (conf < 0.5) issues.push(`مفهوم ${c.label} ثقة منخفضة (${conf})`);
    }
  }
  return { passed: issues.length === 0, issues };
}

export function provenanceToString(provenance: Provenance): string {
  return `${provenance.sourceTitle} — ${provenance.sourceLocation || ""} — ${provenance.matchingStatus} (${Math.round(provenance.confidence*100)}%) — ${provenance.generator}/${provenance.model}`;
}
