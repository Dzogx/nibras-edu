/**
 * Graph-Native Primitives — المرحلة 1
 * بدائيات Graph كـ architectural pattern فوق PostgreSQL الموجود
 * لا تغيير في الجداول — Graph هنا View منطقي فوق البيانات الحالية
 */

export type NodeId = string;

export type KnowledgeRelation =
  | "CONTAINS"
  | "BELONGS_TO"
  | "TEACHES"
  | "FOR_GRADE"
  | "HAS_OBJECTIVE"
  | "REQUIRES"
  | "RELATES_TO"
  | "ASSESSES"
  | "SUPPORTS"
  | "DERIVED_FROM"
  | "SUPPORTED_BY"
  | "PRECEDES"
  | "FOLLOWS";

export type TaskRelation =
  | "CONSUMES"
  | "PRODUCES"
  | "DEPENDS_ON"
  | "VALIDATED_BY"
  | "REPAIRS"
  | "TRIGGERS"
  | "HAS_STATE";

export type Relation = KnowledgeRelation | TaskRelation | "SELECTED" | "TAUGHT" | "PLANNED" | "SKIPPED" | "CONTAINS_ITEM" | "ASSESSED_BY" | "CONSTRAINED_BY" | "HAS_STATE";

export type NodeKind =
  | "Subject"
  | "subject"
  | "Grade"
  | "grade"
  | "Unit"
  | "segment"
  | "Sequence"
  | "lesson"
  | "Lesson"
  | "LearningObjective"
  | "objective"
  | "Competency"
  | "competency"
  | "Concept"
  | "concept"
  | "KnowledgeItem"
  | "knowledge_item"
  | "Skill"
  | "Resource"
  | "resource"
  | "Document"
  | "Source"
  | "source"
  | "AssessmentItem"
  | "assessment"
  | "question"
  | "AssessmentScope"
  | "AssessmentBlueprint"
  | "Teacher"
  | "teacher"
  | "Class"
  | "Coverage"
  | "Task"
  | "Validator"
  | "validator"
  | "Provenance"
  | "Generator"
  | "generator"
  | "lifecycle_state"
  | "constraint";

export interface GraphNode {
  id: NodeId;
  kind: NodeKind;
  label: string;
  props: Record<string, unknown>;
}

export interface GraphEdge {
  id: string;
  from: NodeId;
  to: NodeId;
  relation: Relation;
  props?: Record<string, unknown>;
  weight?: number;
}

export interface Graph {
  nodes: Map<NodeId, GraphNode>;
  edges: GraphEdge[];
}

export function createGraph(): Graph {
  return { nodes: new Map(), edges: [] };
}

export function addNode(graph: Graph, node: GraphNode): GraphNode {
  graph.nodes.set(node.id, node);
  return node;
}

export function addEdge(graph: Graph, edge: Omit<GraphEdge, "id"> & { id?: string }): GraphEdge {
  const e: GraphEdge = {
    id: edge.id ?? `${edge.from}-${edge.relation}-${edge.to}-${graph.edges.length}`,
    ...edge,
  };
  graph.edges.push(e);
  return e;
}

export function getNode(graph: Graph, id: NodeId): GraphNode | undefined {
  return graph.nodes.get(id);
}

export function getRelatedNodes(
  graph: Graph,
  id: NodeId,
  relation?: Relation,
  direction: "out" | "in" | "both" = "out",
): GraphNode[] {
  const out: GraphNode[] = [];
  for (const e of graph.edges) {
    const matchOut = direction !== "in" && e.from === id && (!relation || e.relation === relation);
    const matchIn = direction !== "out" && e.to === id && (!relation || e.relation === relation);
    if (matchOut) {
      const n = graph.nodes.get(e.to);
      if (n) out.push(n);
    } else if (matchIn) {
      const n = graph.nodes.get(e.from);
      if (n) out.push(n);
    }
  }
  return out;
}

export function findPath(
  graph: Graph,
  from: NodeId,
  to: NodeId,
  allowedRelations?: Relation[],
): NodeId[] | null {
  // BFS بسيط — كافٍ للمرحلة 1
  const queue: NodeId[][] = [[from]];
  const visited = new Set<NodeId>([from]);
  while (queue.length > 0) {
    const path = queue.shift()!;
    const last = path[path.length - 1]!;
    if (last === to) return path;
    const neighbors = getRelatedNodes(graph, last, undefined, "out")
      .filter((n) => {
        if (!allowedRelations) return true;
        const edge = graph.edges.find((e) => e.from === last && e.to === n.id);
        return edge ? allowedRelations.includes(edge.relation) : false;
      })
      .map((n) => n.id);
    for (const nb of neighbors) {
      if (!visited.has(nb)) {
        visited.add(nb);
        queue.push([...path, nb]);
      }
    }
  }
  return null;
}
