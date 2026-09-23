/**
 * Teacher Graph Adapter — View فوق buildTeacherContext
 * TeacherContext يبقى مصدر الحقيقة — TeacherGraph هو Adapter
 * لا تغيير في buildTeacherContext ولا فقدان لـ provenance
 */
import { buildTeacherContext, type TeacherContext } from "@/services/teacher-context";
import { createGraph, addNode, addEdge, type Graph, type GraphNode, type NodeId } from "../types";

export type { TeacherContext };

export function teacherContextToGraph(ctx: TeacherContext): Graph {
  const g = createGraph();

  const teacherId: NodeId = `teacher:${ctx.userId || "current"}`;
  addNode(g, {
    id: teacherId,
    kind: "Teacher",
    label: ctx.teacherName || "الأستاذ",
    props: {
      userId: ctx.userId,
      teacherName: ctx.teacherName,
      school: ctx.school,
      wilaya: ctx.wilaya,
      matchingStatus: ctx.provenance?.matchingStatus,
      confidence: ctx.provenance?.confidence,
    },
  });

  const subjectId: NodeId = `subject:${ctx.subjectKey || "subject"}`;
  addNode(g, {
    id: subjectId,
    kind: "Subject",
    label: ctx.subject,
    props: { subjectKey: ctx.subjectKey },
  });
  addEdge(g, { from: teacherId, to: subjectId, relation: "TEACHES" });

  const gradeId: NodeId = `grade:${ctx.levelShort || ctx.level}`;
  addNode(g, {
    id: gradeId,
    kind: "Grade",
    label: ctx.level,
    props: { levelShort: ctx.levelShort },
  });
  addEdge(g, { from: subjectId, to: gradeId, relation: "FOR_GRADE" });
  addEdge(g, { from: gradeId, to: subjectId, relation: "BELONGS_TO" });

  if (ctx.segment) {
    const segId: NodeId = `segment:${ctx.levelShort}:${ctx.subjectKey}:${ctx.segment}`;
    addNode(g, {
      id: segId,
      kind: "Unit",
      label: ctx.segment,
      props: { segment: ctx.segment, competency: ctx.competency, comprehensiveCompetency: ctx.comprehensiveCompetency },
    });
    addEdge(g, { from: gradeId, to: segId, relation: "CONTAINS" });
    addEdge(g, { from: segId, to: gradeId, relation: "BELONGS_TO" });

    if (ctx.lessonTitle) {
      const lessonId: NodeId = `lesson:${ctx.levelShort}:${ctx.subjectKey}:${ctx.segment}:${ctx.lessonTitle}`;
      addNode(g, {
        id: lessonId,
        kind: "Lesson",
        label: ctx.lessonTitle,
        props: {
          lessonTitle: ctx.lessonTitle,
          isOfficialLesson: ctx.isOfficialLesson,
          keyConcepts: ctx.keyConcepts,
          verifiedDates: ctx.verifiedDates,
          memoAvailable: ctx.memoAvailable,
          memoSource: ctx.memoSource,
        },
      });
      addEdge(g, { from: segId, to: lessonId, relation: "CONTAINS" });
      addEdge(g, { from: teacherId, to: lessonId, relation: "TAUGHT", props: { via: "context" } });

      // provenance كـ عقدة Source
      if (ctx.provenance?.sourceTitle) {
        const srcId: NodeId = `source:${ctx.provenance.sourceTitle.slice(0, 20)}`;
        if (!g.nodes.has(srcId)) {
          addNode(g, {
            id: srcId,
            kind: "Source",
            label: ctx.provenance.sourceTitle,
            props: { ...ctx.provenance },
          });
        }
        addEdge(g, { from: lessonId, to: srcId, relation: "DERIVED_FROM", props: { matchingStatus: ctx.provenance.matchingStatus, confidence: ctx.provenance.confidence } });
        addEdge(g, { from: srcId, to: lessonId, relation: "SUPPORTED_BY" });
      }

      // مفاهيم
      for (const c of ctx.keyConcepts.slice(0, 4)) {
        const cid: NodeId = `concept:${lessonId}:${c.slice(0, 10)}`;
        addNode(g, { id: cid, kind: "Concept", label: c, props: { fromLesson: ctx.lessonTitle } });
        addEdge(g, { from: lessonId, to: cid, relation: "HAS_OBJECTIVE" });
        addEdge(g, { from: cid, to: lessonId, relation: "SUPPORTED_BY" });
      }
    }
  }

  // كفاءات
  if (ctx.competency) {
    const compId: NodeId = `competency:${ctx.levelShort}:${ctx.subjectKey}:${ctx.segment || "generic"}`;
    addNode(g, { id: compId, kind: "Competency", label: ctx.competency.slice(0, 40), props: { full: ctx.competency } });
    addEdge(g, { from: `segment:${ctx.levelShort}:${ctx.subjectKey}:${ctx.segment}`, to: compId, relation: "HAS_OBJECTIVE" });
  }

  return g;
}

export async function buildTeacherGraphFromContext(
  userId: string,
  input: { level: string; subject: string; lessonTitle?: string; segment?: string },
): Promise<{ ctx: TeacherContext; graph: ReturnType<typeof teacherContextToGraph> }> {
  const ctx = await buildTeacherContext(userId, input);
  const graph = teacherContextToGraph(ctx);
  return { ctx, graph };
}

export function getTeacherNode(graph: Graph): GraphNode | undefined {
  return Array.from(graph.nodes.values()).find((n) => n.kind === "Teacher");
}
