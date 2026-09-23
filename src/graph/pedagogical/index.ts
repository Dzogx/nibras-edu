/**
 * Pedagogical Graph — View فوق DOCUMENT_SPECS + Bloom + QuestionTypes
 * LearningObjective → ASSESSED_BY → QuestionType → REQUIRES → BloomLevel → CONSTRAINED_BY → PedagogicalSpec
 */
import { DOCUMENT_SPECS, type DocumentType } from "@/services/pedagogical-spec";
import { createGraph, addNode, addEdge, type Graph, type GraphNode } from "../types";

const BLOOM_LEVELS = ["remember","understand","apply","analyze","synthesize","evaluate"] as const;
const QUESTION_TYPES = ["mcq","true_false","matching","ordering","fill_blank","short","analytical","integration"] as const;

export function buildPedagogicalGraph(documentType: DocumentType): Graph {
  const spec = DOCUMENT_SPECS[documentType];
  if (!spec) throw new Error(`نوع وثيقة غير معروف: ${documentType}`);
  const graph = createGraph();

  const specNode: GraphNode = {
    id: `spec:${documentType}`,
    kind: "Competency",
    label: spec.label,
    props: { type: documentType, description: spec.description, pointsTotal: spec.pointsTotal, constraints: spec.constraints, validationRules: spec.validationRules },
  };
  addNode(graph, specNode);

  // Bloom Levels
  for (const lvl of BLOOM_LEVELS) {
    const id = `bloom:${lvl}`;
    if (!graph.nodes.has(id)) addNode(graph, { id, kind: "Skill", label: lvl, props: { bloom: lvl } });
    addEdge(graph, { from: id, to: specNode.id, relation: "CONSTRAINED_BY", props: { target: spec.bloomTarget } });
  }

  // Question Types
  for (const qt of QUESTION_TYPES) {
    const id = `qtype:${qt}`;
    if (!graph.nodes.has(id)) addNode(graph, { id, kind: "AssessmentItem", label: qt, props: { questionType: qt } });
    // كل نوع يتطلب مستوى بلوم (تقريب)
    const bloomForType: Record<string, string> = {
      mcq: "remember", true_false: "remember", fill_blank: "remember",
      matching: "understand", ordering: "understand", short: "understand",
      analytical: "analyze", integration: "synthesize",
    };
    const bloom = bloomForType[qt] ?? "understand";
    addEdge(graph, { from: id, to: `bloom:${bloom}`, relation: "REQUIRES" });
    addEdge(graph, { from: id, to: specNode.id, relation: "ASSESSED_BY", props: { spec: documentType } });
  }

  // LearningObjective عام (يمثل أي هدف في المقطع)
  const loId = `lo:${documentType}:generic`;
  addNode(graph, { id: loId, kind: "LearningObjective", label: `هدف ${spec.label}`, props: { spec: documentType } });
  for (const qt of QUESTION_TYPES) {
    addEdge(graph, { from: loId, to: `qtype:${qt}`, relation: "ASSESSED_BY" });
  }

  return graph;
}

export function getConstraintsForBloom(graph: Graph, bloom: string): GraphNode | undefined {
  return graph.nodes.get(`bloom:${bloom}`);
}

export function getQuestionTypesForSpec(graph: Graph, documentType: DocumentType): GraphNode[] {
  return Array.from(graph.nodes.values()).filter(n => n.kind === "AssessmentItem" && graph.edges.some(e => e.from === n.id && e.to === `spec:${documentType}` && e.relation === "ASSESSED_BY"));
}

export function validatePedagogicalInvariant(graph: Graph): { passed: boolean; issues: string[] } {
  const issues: string[] = [];
  // لا AssessmentItem بدون LearningObjective
  const qtypes = Array.from(graph.nodes.values()).filter(n => n.kind === "AssessmentItem");
  for (const qt of qtypes) {
    const hasLO = graph.edges.some(e => e.to === qt.id && e.relation === "ASSESSED_BY" && graph.nodes.get(e.from)?.kind === "LearningObjective");
    if (!hasLO) issues.push(`نوع السؤال ${qt.label} بلا LearningObjective`);
  }
  // لا KnowledgeItem بدون provenance (إن وُجدت)
  const concepts = Array.from(graph.nodes.values()).filter(n => n.kind === "Concept");
  for (const c of concepts) {
    const hasProv = graph.edges.some(e => e.from === c.id && e.relation === "DERIVED_FROM");
    if (!hasProv) issues.push(`مفهوم ${c.label} بلا مصدر (DERIVED_FROM)`);
  }
  return { passed: issues.length === 0, issues };
}
