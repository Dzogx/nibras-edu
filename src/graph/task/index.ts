/**
 * Execution / Task Graph — تحويل pipeline الحالي إلى Graph قابل للتفرع
 * TeacherContext ↓ PedagogicalSpec ↓ Scope Resolution ↓ Graph Retrieval ↓ Blueprint ↓ Generation ↓ Validation ↓ Repair ↓ Human Review ↓ Approval ↓ Export
 * كل خطوة Node — الفشل لا يعيد كل العملية
 */
import { createGraph, addNode, addEdge, type Graph, type GraphNode, type NodeId, type Relation } from "../types";

export type TaskKind =
  | "TeacherContext"
  | "PedagogicalSpec"
  | "ScopeResolution"
  | "GraphRetrieval"
  | "Blueprint"
  | "Generation"
  | "Validation"
  | "Repair"
  | "HumanReview"
  | "Approval"
  | "Export";

export interface TaskNodeProps {
  task: TaskKind;
  status: "pending" | "running" | "success" | "failed" | "skipped";
  input?: unknown;
  output?: unknown;
  errorCode?: string;
  affectedNodeId?: NodeId;
}

export function buildTaskGraph(task: TaskKind, opts?: { withRepair?: boolean }): Graph {
  const graph = createGraph();
  const order: TaskKind[] = [
    "TeacherContext",
    "PedagogicalSpec",
    "ScopeResolution",
    "GraphRetrieval",
    "Blueprint",
    "Generation",
    "Validation",
    "HumanReview",
    "Approval",
    "Export",
  ];
  let prevId: NodeId | null = null;
  for (const kind of order) {
    const id: NodeId = `task:${kind}`;
    const node: GraphNode = {
      id,
      kind: "Task",
      label: kind,
      props: { task: kind, status: "pending" } as unknown as Record<string, unknown>,
    };
    addNode(graph, node);
    if (prevId) {
      addEdge(graph, { from: prevId, to: id, relation: "DEPENDS_ON" });
      addEdge(graph, { from: id, to: prevId, relation: "FOLLOWS" });
    }
    prevId = id;

    if (kind === "Validation" && opts?.withRepair) {
      const repairId: NodeId = `task:Repair`;
      addNode(graph, {
        id: repairId,
        kind: "Task",
        label: "Repair",
        props: { task: "Repair", status: "pending" } as unknown as Record<string, unknown>,
      });
      addEdge(graph, { from: id, to: repairId, relation: "REPAIRS" as Relation });
      addEdge(graph, { from: repairId, to: id, relation: "DEPENDS_ON" });
      // Validators كعقد فرعية
      const validators = ["BloomValidator","ScopeValidator","CoverageValidator","PedagogicalValidator","ProvenanceValidator","DuplicateValidator"] as const;
      for (const v of validators) {
        const vid: NodeId = `validator:${v}`;
        addNode(graph, { id: vid, kind: "Validator", label: v, props: { validator: v } });
        addEdge(graph, { from: id, to: vid, relation: "CONTAINS" as Relation });
        addEdge(graph, { from: vid, to: id, relation: "VALIDATED_BY" as Relation });
      }
    }
  }
  return graph;
}

export function getTaskNode(graph: Graph, kind: TaskKind): GraphNode | undefined {
  return graph.nodes.get(`task:${kind}`);
}

export function markTask(graph: Graph, kind: TaskKind, status: TaskNodeProps["status"], patch?: Partial<TaskNodeProps>): void {
  const n = graph.nodes.get(`task:${kind}`);
  if (!n) return;
  n.props = { ...(n.props as unknown as TaskNodeProps), status, ...patch } as unknown as Record<string, unknown>;
}

export function getNextTask(graph: Graph, after: TaskKind): GraphNode | undefined {
  const cur = graph.nodes.get(`task:${after}`);
  if (!cur) return undefined;
  const edge = graph.edges.find(e => e.from === cur.id && e.relation === "DEPENDS_ON");
  return edge ? graph.nodes.get(edge.to) : undefined;
}

export function traceTask(graph: Graph): string {
  const lines: string[] = [];
  for (const [, node] of graph.nodes) {
    if (node.kind !== "Task") continue;
    const p = node.props as unknown as TaskNodeProps;
    lines.push(`${p.task}: ${p.status}${p.errorCode ? ` (${p.errorCode})` : ""}`);
  }
  return lines.join(" → ");
}
