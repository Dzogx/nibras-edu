/**
 * Graph Observability — Phase 6
 * كل عملية مهمة تنتج trace: Task → Node → Input → Output → Validation → Decision → Final State
 * للتدقيق و QA التربوي
 */
import type { Graph } from "../types";
import type { ValidatorGraphResult } from "../validator/types";
import type { AssessmentBlueprint } from "../assessment/blueprint";

export interface TraceStep {
  task: string;
  nodeId?: string;
  input?: unknown;
  output?: unknown;
  validation?: ValidatorGraphResult;
  decision?: string;
  durationMs?: number;
  timestamp: string;
}

export interface ExecutionTrace {
  id: string;
  assessmentId?: string;
  scope: unknown;
  graphStats: {
    nodes: number;
    edges: number;
    objectives: number;
    concepts: number;
  };
  blueprint?: AssessmentBlueprint;
  steps: TraceStep[];
  finalState: "success" | "failed" | "needs_review";
  createdAt: string;
}

export function createTrace(opts: {
  assessmentId?: string;
  scope: unknown;
  graph: Graph;
  blueprint?: AssessmentBlueprint;
}): ExecutionTrace {
  const objectives = Array.from(opts.graph.nodes.values()).filter(n => n.kind === "LearningObjective").length;
  const concepts = Array.from(opts.graph.nodes.values()).filter(n => n.kind === "Concept").length;
  return {
    id: `trace:${Date.now()}:${Math.random().toString(36).slice(2,6)}`,
    assessmentId: opts.assessmentId,
    scope: opts.scope,
    graphStats: {
      nodes: opts.graph.nodes.size,
      edges: opts.graph.edges.length,
      objectives,
      concepts,
    },
    blueprint: opts.blueprint,
    steps: [],
    finalState: "needs_review",
    createdAt: new Date().toISOString(),
  };
}

export function logStep(trace: ExecutionTrace, step: Omit<TraceStep, "timestamp">): void {
  trace.steps.push({ ...step, timestamp: new Date().toISOString() });
}

export function finalizeTrace(trace: ExecutionTrace, finalState: ExecutionTrace["finalState"]): ExecutionTrace {
  trace.finalState = finalState;
  return trace;
}

export function traceToString(trace: ExecutionTrace): string {
  const lines = [
    `Trace ${trace.id} — ${trace.finalState} — ${trace.createdAt}`,
    `Scope: ${JSON.stringify(trace.scope).slice(0, 80)}`,
    `Graph: ${trace.graphStats.nodes} nodes, ${trace.graphStats.edges} edges, ${trace.graphStats.objectives} objectives, ${trace.graphStats.concepts} concepts`,
    `Blueprint: ${trace.blueprint ? `${trace.blueprint.segment} — ${trace.blueprint.totalPoints}ن — ${trace.blueprint.coverage.source}` : "—"}`,
    `Steps:`,
    ...trace.steps.map(s => `  ${s.task}${s.nodeId ? `(${s.nodeId})` : ""}: ${s.decision || s.validation?.passed ? "passed" : "failed"} ${s.durationMs ? `${s.durationMs}ms` : ""}`),
  ];
  return lines.join("\n");
}

export function traceToGraph(trace: ExecutionTrace): { nodes: number; edges: number; steps: number } {
  return { nodes: trace.graphStats.nodes, edges: trace.graphStats.edges, steps: trace.steps.length };
}
