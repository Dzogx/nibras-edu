/**
 * Task Graph Types — تمثيل pipeline الحالي كـ Graph
 * لا تغيير في طريقة تشغيل generators — فقط تمثيل
 */
import type { NodeId } from "../types";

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

export const TASK_ORDER: TaskKind[] = [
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

export const VALIDATOR_KINDS = [
  "BloomValidator",
  "ScopeValidator",
  "CoverageValidator",
  "PedagogicalValidator",
  "ProvenanceValidator",
  "DuplicateValidator",
] as const;
