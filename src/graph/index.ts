/**
 * Graph-Native Nibras — واجهة موحدة (Phase 1-2)
 * تصدير بدائيات + Knowledge + Teacher Coverage + Pedagogical + Task + Assessment Blueprint
 * لا كسر للواجهات الحالية — Adapter فقط
 */
export * from "./types";
export * as KnowledgeGraph from "./knowledge";
export * as TeacherCoverage from "./teacher/coverage";
export * as TeacherGraph from "./teacher";
export * as PedagogicalGraph from "./pedagogical";
export * as TaskGraph from "./task";
export * as AssessmentGraph from "./assessment/blueprint";

// واجهة صغيرة موحدة كما طُلب
export { buildKnowledgeGraph, getUnitConcepts, getProvenance, levelShortFromLevel, subjectIdFromSubject } from "./knowledge";
export { buildCoverageGraph, getTaughtSequences, getPlannedSequences, getCoverageByStatus, resolveScope } from "./teacher/coverage";
export { teacherContextToGraph, buildTeacherGraphFromContext } from "./teacher";
export { buildPedagogicalGraph, getQuestionTypesForSpec, validatePedagogicalInvariant } from "./pedagogical";
export { buildTaskGraph, getTaskNode, markTask, getNextTask, traceTask } from "./task";
export { buildBlueprint, blueprintToPromptConstraints, validateBlueprintInvariant } from "./assessment/blueprint";
export type { CoverageStatus } from "./teacher/coverage";
export type { AssessmentBlueprint } from "./assessment/blueprint";
