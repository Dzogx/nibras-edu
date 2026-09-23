/**
 * Knowledge Graph — View فوق SITUATIONS + COMPETENCIES + CURRICULUM_CONTENT
 * لا جدول جديد — قراءة من البيانات المهيكلة الحالية
 * العقد: Subject → Grade → Unit → Sequence → (Lesson) → LearningObjective → Concept
 */
import { getSituations, getAvailableSegments } from "@/data/situations";
import { getComprehensive, getFinalCompetency } from "@/data/competencies";
import { CURRICULUM_CONTENT } from "@/data/curriculum-content";
import { createGraph, addNode, addEdge, type Graph, type GraphNode, type NodeId } from "../types";

export type KnowledgeGraphOptions = {
  level: string; // "السنة الأولى متوسط"
  subject: string; // "التاريخ"
  levelShort: "1AM" | "2AM" | "3AM" | "4AM";
  subjectId: "sub-hist" | "sub-geo" | "sub-civ";
};

export function levelShortFromLevel(level: string): KnowledgeGraphOptions["levelShort"] | "" {
  if (/الأولى|1/.test(level)) return "1AM";
  if (/الثانية|2/.test(level)) return "2AM";
  if (/الثالثة|3/.test(level)) return "3AM";
  if (/الرابعة|4/.test(level)) return "4AM";
  return "";
}
export function subjectIdFromSubject(subject: string): KnowledgeGraphOptions["subjectId"] {
  if (/جغراف/.test(subject)) return "sub-geo";
  if (/مدني/.test(subject)) return "sub-civ";
  return "sub-hist";
}

export function buildKnowledgeGraph(opts: KnowledgeGraphOptions): Graph {
  const graph = createGraph();
  const subjectNode: GraphNode = {
    id: `subject:${opts.subjectId}`,
    kind: "Subject",
    label: opts.subject,
    props: { levelShort: opts.levelShort },
  };
  addNode(graph, subjectNode);

  const gradeNode: GraphNode = {
    id: `grade:${opts.levelShort}`,
    kind: "Grade",
    label: opts.level,
    props: { levelShort: opts.levelShort },
  };
  addNode(graph, gradeNode);
  addEdge(graph, { from: subjectNode.id, to: gradeNode.id, relation: "CONTAINS" });
  addEdge(graph, { from: gradeNode.id, to: subjectNode.id, relation: "BELONGS_TO" });

  const segs = getAvailableSegments(opts.levelShort, opts.subjectId);
  for (const seg of segs) {
    const unitId: NodeId = `unit:${opts.levelShort}:${opts.subjectId}:${seg}`;
    const unitNode: GraphNode = {
      id: unitId,
      kind: "Unit",
      label: seg,
      props: {
        levelShort: opts.levelShort,
        subjectId: opts.subjectId,
        comprehensive: getComprehensive(opts.level, opts.subject),
        finalCompetency: getFinalCompetency(opts.level, opts.subject, seg),
      },
    };
    addNode(graph, unitNode);
    addEdge(graph, { from: gradeNode.id, to: unitId, relation: "CONTAINS" });
    addEdge(graph, { from: unitId, to: gradeNode.id, relation: "BELONGS_TO" });

    const sequences = getSituations(opts.levelShort, opts.subjectId, seg);
    for (const seq of sequences) {
      const isIntegration = Boolean(seq.integration);
      const seqId: NodeId = `seq:${opts.levelShort}:${opts.subjectId}:${seg}:${seq.title}`;
      const seqNode: GraphNode = {
        id: seqId,
        kind: isIntegration ? "Competency" : "Sequence",
        label: seq.title,
        props: { integration: isIntegration, segment: seg },
      };
      addNode(graph, seqNode);
      addEdge(graph, { from: unitId, to: seqId, relation: "CONTAINS" });
      addEdge(graph, { from: seqId, to: unitId, relation: "BELONGS_TO" });
      if (!isIntegration) {
        // وضعية تعليمية → تدرّس مفاهيم (Concept) من مذكرة مطابقة إن وُجدت
        const memo = CURRICULUM_CONTENT.find(
          (c) => c.level === opts.levelShort && (opts.subject.includes(c.subject) || c.subject.includes(opts.subject.replace("التربية ","").replace(/^ال/,""))) && c.fullText.includes(seq.title.slice(0,6))
        );
        if (memo) {
          const conceptId: NodeId = `concept:${seqId}:main`;
          const conceptNode: GraphNode = {
            id: conceptId,
            kind: "Concept",
            label: seq.title,
            props: { source: `مذكرة رقم ${memo.memoNum}`, competency: memo.competency.slice(0,120) },
          };
          addNode(graph, conceptNode);
          addEdge(graph, { from: seqId, to: conceptId, relation: "TEACHES" });
          addEdge(graph, { from: conceptId, to: seqId, relation: "SUPPORTED_BY" });
          // مصدر
          const srcId: NodeId = `source:curriculum:${memo.memoNum}`;
          if (!graph.nodes.has(srcId)) {
            addNode(graph, { id: srcId, kind: "Source", label: `مذكرة ${memo.memoNum}`, props: { level: opts.levelShort, subject: opts.subject } });
          }
          addEdge(graph, { from: conceptId, to: srcId, relation: "DERIVED_FROM", props: { page: memo.pages.flat().join(",") } });
        }
      }
      if (isIntegration) {
        // الإدماج الكلي يسبقه وضعياته
        for (const prev of sequences.filter(s => !s.integration)) {
          const prevId: NodeId = `seq:${opts.levelShort}:${opts.subjectId}:${seg}:${prev.title}`;
          addEdge(graph, { from: prevId, to: seqId, relation: "PRECEDES" });
          addEdge(graph, { from: seqId, to: prevId, relation: "FOLLOWS" });
        }
      }
    }
  }
  return graph;
}

export function getUnitConcepts(graph: Graph, unitId: NodeId): GraphNode[] {
  const seqs = graph.edges.filter(e => e.from === unitId && e.relation === "CONTAINS").map(e => graph.nodes.get(e.to)!).filter(Boolean);
  const concepts: GraphNode[] = [];
  for (const seq of seqs) {
    const cs = graph.edges.filter(e => e.from === seq.id && e.relation === "TEACHES").map(e => graph.nodes.get(e.to)!).filter(Boolean);
    concepts.push(...cs);
  }
  return concepts;
}

export function getProvenance(graph: Graph, conceptId: NodeId): GraphNode | undefined {
  const edge = graph.edges.find(e => e.from === conceptId && e.relation === "DERIVED_FROM");
  return edge ? graph.nodes.get(edge.to) : undefined;
}
