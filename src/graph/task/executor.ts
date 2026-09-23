/**
 * Task Graph Executor — Phase 3
 * ينفذ pipeline كـ Graph مع تفرع عند فشل Validator
 * لا يعيد تشغيل كامل العملية — يصلح العقدة المتأثرة فقط
 */
import { TASK_ORDER, VALIDATOR_KINDS, type TaskKind, type TaskNodeProps } from "./types";
import { createGraph, addNode, addEdge, type Graph, type GraphNode, type NodeId, type Relation } from "../types";

function buildTaskGraphLocal(withRepair?: boolean): Graph {
  const graph = createGraph();
  let prevId: NodeId | null = null;
  for (const kind of TASK_ORDER) {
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
    if (kind === "Validation" && withRepair) {
      const repairId: NodeId = `task:Repair`;
      addNode(graph, {
        id: repairId,
        kind: "Task",
        label: "Repair",
        props: { task: "Repair", status: "pending" } as unknown as Record<string, unknown>,
      });
      addEdge(graph, { from: id, to: repairId, relation: "REPAIRS" as Relation });
      addEdge(graph, { from: repairId, to: id, relation: "DEPENDS_ON" });
      for (const v of VALIDATOR_KINDS) {
        const vid: NodeId = `validator:${v}`;
        addNode(graph, { id: vid, kind: "Validator", label: v, props: { validator: v } });
        addEdge(graph, { from: id, to: vid, relation: "CONTAINS" as Relation });
        addEdge(graph, { from: vid, to: id, relation: "VALIDATED_BY" as Relation });
      }
    }
  }
  return graph;
}

function getTaskNodeLocal(graph: Graph, kind: TaskKind): GraphNode | undefined {
  return graph.nodes.get(`task:${kind}`);
}
function markTaskLocal(graph: Graph, kind: TaskKind, status: TaskNodeProps["status"], patch?: Partial<TaskNodeProps>): void {
  const n = graph.nodes.get(`task:${kind}`);
  if (!n) return;
  n.props = { ...(n.props as unknown as TaskNodeProps), status, ...patch } as unknown as Record<string, unknown>;
}

export type TaskHandler = (task: TaskKind, graph: Graph) => Promise<{
  status: "success" | "failed" | "skipped";
  output?: unknown;
  errorCode?: string;
  affectedNodeId?: string;
}>;

export interface ExecutionTrace {
  task: TaskKind;
  status: "success" | "failed" | "skipped";
  errorCode?: string;
  durationMs: number;
}

export interface ExecutionResult {
  graph: Graph;
  traces: ExecutionTrace[];
  finalState: "success" | "failed" | "needs_review";
  repairedCount: number;
}

export async function executeTaskGraph(
  handlers: Partial<Record<TaskKind, TaskHandler>>,
  opts?: { withRepair?: boolean; graph?: Graph }
): Promise<ExecutionResult> {
  const graph = opts?.graph ?? buildTaskGraphLocal(opts?.withRepair);
  const order: TaskKind[] = [...TASK_ORDER];

  const traces: ExecutionTrace[] = [];
  let repairedCount = 0;

  for (const kind of order) {
    const node = getTaskNodeLocal(graph, kind);
    if (!node) continue;

    if (kind === "HumanReview" || kind === "Approval" || kind === "Export") {
      markTaskLocal(graph, kind, "skipped");
      traces.push({ task: kind, status: "skipped", durationMs: 0 });
      continue;
    }

    const handler = handlers[kind];
    if (!handler) {
      markTaskLocal(graph, kind, "skipped");
      traces.push({ task: kind, status: "skipped", durationMs: 0 });
      continue;
    }

    const start = Date.now();
    markTaskLocal(graph, kind, "running");
    try {
      const res = await handler(kind, graph);
      markTaskLocal(graph, kind, res.status, { output: res.output, errorCode: res.errorCode, affectedNodeId: res.affectedNodeId });
      traces.push({ task: kind, status: res.status, errorCode: res.errorCode, durationMs: Date.now() - start });

      if (kind === "Validation" && res.status === "failed" && opts?.withRepair) {
        const repairHandler = handlers["Repair" as TaskKind];
        if (repairHandler && res.affectedNodeId) {
          repairedCount += 1;
          markTaskLocal(graph, "Repair" as TaskKind, "running");
          const rStart = Date.now();
          const rRes = await repairHandler("Repair" as TaskKind, graph);
          markTaskLocal(graph, "Repair" as TaskKind, rRes.status);
          traces.push({ task: "Repair" as TaskKind, status: rRes.status, durationMs: Date.now() - rStart });
          if (rRes.status === "success") {
            markTaskLocal(graph, kind, "success");
            const last = traces[traces.length - 2];
            if (last) last.status = "success";
          }
        } else if (repairHandler) {
          repairedCount += 1;
          const rStart = Date.now();
          const rRes = await repairHandler("Repair" as TaskKind, graph);
          traces.push({ task: "Repair" as TaskKind, status: rRes.status, durationMs: Date.now() - rStart });
        }
      }

      if (res.status === "failed" && kind !== "Validation") {
        break;
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      markTaskLocal(graph, kind, "failed", { errorCode: msg.slice(0, 80) });
      traces.push({ task: kind, status: "failed", errorCode: msg.slice(0, 80), durationMs: Date.now() - start });
      break;
    }
  }

  const validationNode = getTaskNodeLocal(graph, "Validation");
  const validationStatus = (validationNode?.props as unknown as { status: string })?.status;
  const finalState = validationStatus === "success" ? "success" : validationStatus === "failed" ? "failed" : "needs_review";

  return { graph, traces, finalState, repairedCount };
}

export function traceExecution(result: ExecutionResult): string {
  return result.traces.map(t => `${t.task}:${t.status}${t.errorCode ? `(${t.errorCode})` : ""}`).join(" → ") + ` | final:${result.finalState} repaired:${result.repairedCount}`;
}
