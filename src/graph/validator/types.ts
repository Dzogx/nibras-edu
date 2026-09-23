/**
 * Validator Graph Types — Phase 5
 * كل Validator عقدة مستقلة — تحدد ما فشل وأي Node يجب إصلاحه
 */
export type ValidatorKind =
  | "BloomValidator"
  | "ScopeValidator"
  | "CoverageValidator"
  | "PedagogicalValidator"
  | "ProvenanceValidator"
  | "DuplicateValidator";

export interface ValidatorResult {
  validator: ValidatorKind;
  passed: boolean;
  score: number;
  issues: string[];
  affectedNodeIds: string[];
  durationMs: number;
}

export interface ValidatorGraphResult {
  passed: boolean;
  score: number;
  results: ValidatorResult[];
  failedValidators: ValidatorKind[];
  affectedNodeIds: string[];
  durationMs: number;
}

export interface RepairTarget {
  validator: ValidatorKind;
  nodeId: string;
  issue: string;
  strategy: "regenerate_item" | "adjust_points" | "fix_bloom" | "fix_scope" | "mark_needs_review";
}

export interface RepairResult {
  repairedNodeId: string;
  strategy: RepairTarget["strategy"];
  success: boolean;
  newContent?: unknown;
}
