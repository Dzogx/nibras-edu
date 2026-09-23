/**
 * Graph-Native Nibras — واجهة موحدة (Phase 1)
 * تصدير بدائيات + Knowledge + Teacher Coverage + Pedagogical + Task
 * لا كسر للواجهات الحالية — Adapter فقط
 */
export * from "./types";
export * as KnowledgeGraph from "./knowledge";
export * as TeacherCoverage from "./teacher/coverage";
export * as PedagogicalGraph from "./pedagogical";
export * as TaskGraph from "./task";

// واجهة صغيرة موحدة كما طُلب
export { buildKnowledgeGraph, getUnitConcepts, getProvenance, levelShortFromLevel, subjectIdFromSubject } from "./knowledge";
export { buildCoverageGraph, getTaughtSequences, getPlannedSequences, getCoverageByStatus, resolveScope } from "./teacher/coverage";
export { buildPedagogicalGraph, getQuestionTypesForSpec, validatePedagogicalInvariant } from "./pedagogical";
export { buildTaskGraph, getTaskNode, markTask, getNextTask, traceTask } from "./task";
export type { CoverageStatus } from "./teacher/coverage";
