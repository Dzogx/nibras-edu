/**
 * Assessment Graph — Phase 4
 * لا يجعل التقويم Generator مستقلًا — يجعله نتيجة Graph traversal
 * Scope → Lessons → Objectives → Concepts → KnowledgeItems → Blueprint → Items
 * يدعم: "كل ما دُرّس في المقطع" أو "هذه الدروس فقط" أو "هذه التعلمات فقط"
 */
import { createGraph, addNode, addEdge, type Graph, type GraphNode, type NodeId } from "../types";
import type { AssessmentBlueprint } from "./blueprint";

export type AssessmentScope =
  | { type: "segment"; segment: string; level: string; subject: string }
  | { type: "lessons"; lessonIds: string[]; lessonTitles: string[] }
  | { type: "objectives"; objectives: string[] }
  | { type: "all_taught"; level: string; subject: string; segment?: string };

export interface AssessmentItemNodeProps {
  questionId: string;
  type: string;
  points: number;
  bloom: string;
  objective?: string;
  concept?: string;
}

export function buildAssessmentGraph(opts: {
  scope: AssessmentScope;
  blueprint: AssessmentBlueprint;
  taughtTitles: string[];
  knowledgeConcepts?: string[];
}): Graph {
  const g = createGraph();

  // Scope node
  const scopeId: NodeId = `scope:${opts.scope.type}:${Date.now()}`;
  const scopeLabel = opts.scope.type === "segment" ? `مقطع ${opts.scope.segment}` :
                     opts.scope.type === "lessons" ? `${opts.scope.lessonTitles.length} دروس` :
                     opts.scope.type === "objectives" ? `${opts.scope.objectives.length} أهداف` :
                     `كل ما دُرّس ${opts.scope.segment ? `في ${opts.scope.segment}` : ""}`;
  addNode(g, { id: scopeId, kind: "AssessmentScope", label: scopeLabel, props: { scope: opts.scope } });

  // Blueprint node
  const bpId: NodeId = `blueprint:${opts.blueprint.segment}:${opts.blueprint.semester}`;
  addNode(g, {
    id: bpId,
    kind: "AssessmentBlueprint",
    label: `Blueprint — ${opts.blueprint.segment} — ${opts.blueprint.totalPoints}ن`,
    props: { blueprint: opts.blueprint },
  });
  addEdge(g, { from: scopeId, to: bpId, relation: "CONTAINS" });
  addEdge(g, { from: bpId, to: scopeId, relation: "BELONGS_TO" });

  // Lessons / Objectives → Concepts (من taughtTitles)
  const objectives = opts.scope.type === "objectives" ? opts.scope.objectives : opts.taughtTitles;
  const concepts = opts.knowledgeConcepts ?? opts.taughtTitles;

  for (const title of objectives) {
    const loId: NodeId = `objective:${title.slice(0,20)}`;
    if (!g.nodes.has(loId)) {
      addNode(g, { id: loId, kind: "LearningObjective", label: title, props: { title } });
      addEdge(g, { from: scopeId, to: loId, relation: "CONTAINS" });
      addEdge(g, { from: bpId, to: loId, relation: "CONTAINS" });
    }
  }
  for (const c of concepts) {
    const cid: NodeId = `concept:${c.slice(0,20)}`;
    if (!g.nodes.has(cid)) {
      addNode(g, { id: cid, kind: "Concept", label: c, props: { concept: c } });
    }
    // كل مفهوم يرتبط بهدف (أول هدف)
    const firstLo = objectives[0];
    if (firstLo) {
      const loId = `objective:${firstLo.slice(0,20)}`;
      addEdge(g, { from: loId, to: cid, relation: "RELATES_TO" });
      addEdge(g, { from: cid, to: loId, relation: "SUPPORTED_BY" });
    }
  }

  // Items (أسئلة) — من Blueprint
  for (let i = 0; i < opts.blueprint.itemCount; i++) {
    const qtype = opts.blueprint.questionTypes[i % opts.blueprint.questionTypes.length] ?? "short";
    const concept = concepts[i % concepts.length] ?? concepts[0] ?? "عام";
    const objective = objectives[i % objectives.length] ?? objectives[0] ?? "عام";
    const qId: NodeId = `question:${i+1}:${qtype}`;
    addNode(g, {
      id: qId,
      kind: "AssessmentItem",
      label: `سؤال ${i+1} — ${qtype}`,
      props: { questionId: qId, type: qtype, points: Math.round((opts.blueprint.totalPoints / opts.blueprint.itemCount)*2)/2, bloom: "understand", objective, concept } as unknown as Record<string, unknown>,
    });
    addEdge(g, { from: bpId, to: qId, relation: "CONTAINS" });
    addEdge(g, { from: qId, to: bpId, relation: "BELONGS_TO" });
    // Item → Concept / Objective
    const cid = `concept:${concept.slice(0,20)}`;
    const loId = `objective:${objective.slice(0,20)}`;
    if (g.nodes.has(cid)) {
      addEdge(g, { from: qId, to: cid, relation: "ASSESSES" });
      addEdge(g, { from: cid, to: qId, relation: "SUPPORTED_BY" });
    }
    if (g.nodes.has(loId)) {
      addEdge(g, { from: qId, to: loId, relation: "ASSESSES" });
    }
  }

  return g;
}

export function getAssessmentItems(graph: Graph): GraphNode[] {
  return Array.from(graph.nodes.values()).filter(n => n.kind === "AssessmentItem");
}

export function getItemsForConcept(graph: Graph, concept: string): GraphNode[] {
  const cid = `concept:${concept.slice(0,20)}`;
  return graph.edges.filter(e => e.to === cid && e.relation === "ASSESSES").map(e => graph.nodes.get(e.from)!).filter(Boolean);
}

export function getItemsForObjective(graph: Graph, objective: string): GraphNode[] {
  const oid = `objective:${objective.slice(0,20)}`;
  return graph.edges.filter(e => e.to === oid && e.relation === "ASSESSES").map(e => graph.nodes.get(e.from)!).filter(Boolean);
}

export function validateAssessmentGraph(graph: Graph): { passed: boolean; issues: string[] } {
  const issues: string[] = [];
  const items = getAssessmentItems(graph);
  if (items.length === 0) issues.push("Assessment Graph بلا أسئلة");
  for (const item of items) {
    const hasConcept = graph.edges.some(e => e.from === item.id && e.relation === "ASSESSES" && graph.nodes.get(e.to)?.kind === "Concept");
    if (!hasConcept) issues.push(`سؤال ${item.label} بلا Concept`);
    const hasObjective = graph.edges.some(e => e.from === item.id && e.relation === "ASSESSES" && graph.nodes.get(e.to)?.kind === "LearningObjective");
    if (!hasObjective) issues.push(`سؤال ${item.label} بلا LearningObjective`);
  }
  const blueprint = Array.from(graph.nodes.values()).find(n => n.kind === "AssessmentBlueprint");
  if (!blueprint) issues.push("بلا Blueprint");
  const scope = Array.from(graph.nodes.values()).find(n => n.kind === "AssessmentScope");
  if (!scope) issues.push("بلا Scope");
  return { passed: issues.length === 0, issues };
}
