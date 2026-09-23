/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Teaching Coverage Graph — View فوق lessons (لا جدول جديد)
 * يفصل Curriculum (SITUATIONS) عن Coverage (ما دُرّس فعلاً)
 * الحالات: taught | planned | skipped | partially_taught | verified
 */
import { getSituations, getAvailableSegments } from "@/data/situations";
import type { LessonRecord } from "@/lib/data/types";
import { createGraph, addNode, addEdge, type Graph, type GraphNode, type NodeId } from "../types";

export type CoverageStatus = "taught" | "planned" | "skipped" | "partially_taught" | "verified";

export interface CoverageNodeProps {
  level: string;
  subject: string;
  levelShort: string;
  subjectId: string;
  segment: string;
  sequence: string;
  status: CoverageStatus;
  lessonId?: string;
  taughtAt?: string;
  classId?: string; // للقسم
}

export function buildCoverageGraph(
  lessons: LessonRecord[],
  opts: { level: string; subject: string; levelShort: string; subjectId: string; classId?: string },
): Graph {
  const graph = createGraph();
  const teacherId: NodeId = `teacher:current`;
  addNode(graph, { id: teacherId, kind: "Teacher", label: "الأستاذ الحالي", props: {} });

  const segments = getAvailableSegments(opts.levelShort as any, opts.subjectId as any);

  for (const seg of segments) {
    const unitId: NodeId = `unit:${opts.levelShort}:${opts.subjectId}:${seg}`;
    addNode(graph, { id: unitId, kind: "Unit", label: seg, props: { segment: seg } });
    addEdge(graph, { from: teacherId, to: unitId, relation: "TAUGHT", props: { via: "coverage" } });

    const sits = getSituations(opts.levelShort as any, opts.subjectId as any, seg);
    for (const s of sits) {
      if (s.integration) continue;
      const seqId: NodeId = `seq:${opts.levelShort}:${opts.subjectId}:${seg}:${s.title}`;
      addNode(graph, { id: seqId, kind: "Sequence", label: s.title, props: { segment: seg } });
      addEdge(graph, { from: unitId, to: seqId, relation: "CONTAINS" });

      const lesson = lessons.find(
        (l) => l.meta.level === opts.level && l.meta.subject === opts.subject && (l.meta.sequence === s.title || l.meta.title === s.title)
      );
      const status: CoverageStatus = lesson
        ? lesson.status === "complete" ? "taught" : "partially_taught"
        : "planned"; // افتراضي: مخطط له إن لم يُدرّس

      const covId: NodeId = `coverage:${seqId}`;
      const covNode: GraphNode = {
        id: covId,
        kind: "Coverage",
        label: `${s.title} — ${status}`,
        props: {
          level: opts.level,
          subject: opts.subject,
          levelShort: opts.levelShort,
          subjectId: opts.subjectId,
          segment: seg,
          sequence: s.title,
          status,
          lessonId: lesson?.id,
          taughtAt: lesson?.updatedAt,
          classId: opts.classId,
        } as unknown as Record<string, unknown>,
      };
      addNode(graph, covNode);
      addEdge(graph, { from: teacherId, to: covId, relation: status === "taught" ? "TAUGHT" : status === "planned" ? "PLANNED" : "TAUGHT", props: { status } });
      addEdge(graph, { from: covId, to: seqId, relation: "BELONGS_TO" });
      addEdge(graph, { from: seqId, to: covId, relation: "CONTAINS" });
      if (lesson) {
        addEdge(graph, { from: covId, to: `lesson:${lesson.id}`, relation: "SUPPORTED_BY", props: { lessonId: lesson.id } });
        if (!graph.nodes.has(`lesson:${lesson.id}`)) {
          addNode(graph, { id: `lesson:${lesson.id}`, kind: "Lesson", label: lesson.title, props: { lessonId: lesson.id, status: lesson.status } });
        }
      }
    }
  }
  return graph;
}

export function getTaughtSequences(graph: Graph): GraphNode[] {
  return Array.from(graph.nodes.values()).filter((n) => n.kind === "Coverage" && (n.props as unknown as CoverageNodeProps).status === "taught");
}

export function getPlannedSequences(graph: Graph): GraphNode[] {
  return Array.from(graph.nodes.values()).filter((n) => n.kind === "Coverage" && (n.props as unknown as CoverageNodeProps).status === "planned");
}

export function getCoverageByStatus(graph: Graph, status: CoverageStatus): GraphNode[] {
  return Array.from(graph.nodes.values()).filter((n) => n.kind === "Coverage" && (n.props as unknown as CoverageNodeProps).status === status);
}

export function resolveScope(
  graph: Graph,
  scope: { type: "segment"; segment: string } | { type: "sequences"; sequences: string[] } | { type: "all_taught" },
): GraphNode[] {
  if (scope.type === "all_taught") return getTaughtSequences(graph);
  if (scope.type === "segment") {
    return Array.from(graph.nodes.values()).filter(
      (n) => n.kind === "Coverage" && (n.props as unknown as CoverageNodeProps).segment === scope.segment
    );
  }
  return Array.from(graph.nodes.values()).filter(
    (n) => n.kind === "Coverage" && scope.sequences.includes((n.props as unknown as CoverageNodeProps).sequence)
  );
}
