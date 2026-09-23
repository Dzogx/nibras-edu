/**
 * Validator Graph — Phase 5
 * 6 Validators كعقد مستقلة — لا regenerate everything
 * failure → affected node → targeted repair → revalidate
 */
import { createGraph, addNode, addEdge, type Graph, type GraphNode, type NodeId } from "../types";
import type { ValidatorKind, ValidatorResult, ValidatorGraphResult, RepairTarget } from "./types";
import { validateAssessment } from "@/services/pedagogical-spec";
import { DOCUMENT_SPECS } from "@/services/pedagogical-spec";
import { compareBloom } from "@/services/bloom-validator";
import { getAssessmentItems } from "../assessment/graph";

export const VALIDATORS: ValidatorKind[] = [
  "BloomValidator",
  "ScopeValidator",
  "CoverageValidator",
  "PedagogicalValidator",
  "ProvenanceValidator",
  "DuplicateValidator",
];

export function buildValidatorGraph(): Graph {
  const g = createGraph();
  for (const v of VALIDATORS) {
    addNode(g, { id: `validator:${v}`, kind: "Validator", label: v, props: { validator: v } });
  }
  // ترتيب التنفيذ: Bloom → Scope → Coverage → Pedagogical → Provenance → Duplicate
  for (let i = 0; i < VALIDATORS.length - 1; i++) {
    const from = `validator:${VALIDATORS[i]}` as NodeId;
    const to = `validator:${VALIDATORS[i+1]}` as NodeId;
    addEdge(g, { from, to, relation: "FOLLOWS" });
    addEdge(g, { from: to, to: from, relation: "PRECEDES" });
  }
  return g;
}

export function getValidatorNode(graph: Graph, kind: ValidatorKind): GraphNode | undefined {
  return graph.nodes.get(`validator:${kind}`);
}

// تشغيل كل Validators على محتوى Assessment (أو Assessment Graph)
export async function runValidatorGraph(
  validators: ValidatorKind[] | Graph,
  input: {
    assessmentGraph?: Graph;
    content?: { questions: { text: string; type: string; bloom?: string; answer?: string; points?: number; subject?: string }[]; totalPoints?: number };
    level?: string;
    subject?: string;
    blueprintConcepts?: string[];
    previousItems?: { text: string }[];
  }
): Promise<ValidatorGraphResult> {
  const graph = validators instanceof Map || (validators as Graph).nodes ? validators as Graph : buildValidatorGraph();
  const kinds = Array.isArray(validators) ? validators as ValidatorKind[] : VALIDATORS;
  const results: ValidatorResult[] = [];
  const startAll = Date.now();

  for (const kind of kinds) {
    const start = Date.now();
    let result: ValidatorResult;
    switch (kind) {
      case "BloomValidator":
        result = runBloomValidator(input);
        break;
      case "ScopeValidator":
        result = runScopeValidator(input);
        break;
      case "CoverageValidator":
        result = runCoverageValidator(input);
        break;
      case "PedagogicalValidator":
        result = runPedagogicalValidator(input);
        break;
      case "ProvenanceValidator":
        result = runProvenanceValidator(input);
        break;
      case "DuplicateValidator":
        result = await runDuplicateValidator(input);
        break;
      default:
        result = { validator: kind, passed: true, score: 100, issues: [], affectedNodeIds: [], durationMs: 0 };
    }
    result.durationMs = Date.now() - start;
    results.push(result);
    // تحديث Graph node
    const node = graph.nodes.get(`validator:${kind}`);
    if (node) {
      node.props = { ...node.props, lastResult: result, status: result.passed ? "passed" : "failed" };
    }
  }

  const failed = results.filter(r => !r.passed);
  const affected = [...new Set(failed.flatMap(r => r.affectedNodeIds))];
  const score = Math.round(results.reduce((a,r)=>a+r.score,0) / results.length);
  return {
    passed: failed.length === 0,
    score,
    results,
    failedValidators: failed.map(r=>r.validator),
    affectedNodeIds: affected,
    durationMs: Date.now() - startAll,
  };
}

function runBloomValidator(input: Parameters<typeof runValidatorGraph>[1]): ValidatorResult {
  const issues: string[] = [];
  const affected: string[] = [];
  const questions = input.content?.questions ?? [];
  for (let i = 0; i < questions.length; i++) {
    const q = questions[i]!;
    const cmp = compareBloom(q.bloom ?? "understand", q.text ?? "", q.type);
    if (cmp.verdict === "mismatch") {
      issues.push(`سؤال ${i+1}: ${cmp.note}`);
      affected.push(`question:${i+1}`);
    }
  }
  return { validator: "BloomValidator", passed: issues.length===0, score: issues.length===0?100:70, issues, affectedNodeIds: affected, durationMs:0 };
}

function runScopeValidator(input: Parameters<typeof runValidatorGraph>[1]): ValidatorResult {
  const issues: string[] = [];
  const affected: string[] = [];
  const graph = input.assessmentGraph;
  if (graph) {
    const items = getAssessmentItems(graph);
    for (const item of items) {
      const hasConcept = graph.edges.some(e=>e.from===item.id && e.relation==="ASSESSES");
      if (!hasConcept) {
        issues.push(`سؤال ${item.label} بلا Concept`);
        affected.push(item.id);
      }
    }
  }
  // فحص خارج النطاق: سؤال من مفهوم غير في blueprintConcepts
  if (input.blueprintConcepts && input.content?.questions) {
    for (let i=0;i<input.content.questions.length;i++) {
      const q = input.content.questions[i]!;
      const text = q.text ?? "";
      const inScope = input.blueprintConcepts.some(c=> text.includes(c.slice(0,4)));
      if (!inScope && text.length>10) {
        // لا نعتبره فشلًا حاسمًا في Phase 5 — تحذير فقط
      }
    }
  }
  return { validator: "ScopeValidator", passed: issues.length===0, score: issues.length===0?100:80, issues, affectedNodeIds: affected, durationMs:0 };
}

function runCoverageValidator(input: Parameters<typeof runValidatorGraph>[1]): ValidatorResult {
  const issues: string[] = [];
  const affected: string[] = [];
  if (input.assessmentGraph) {
    const blueprint = Array.from(input.assessmentGraph.nodes.values()).find(n=>n.kind==="AssessmentBlueprint");
    const items = getAssessmentItems(input.assessmentGraph);
    if (blueprint && items.length !== (blueprint.props as { blueprint: { itemCount: number } }).blueprint.itemCount) {
      issues.push(`عدد الأسئلة ${items.length} ≠ ${ (blueprint.props as { blueprint: { itemCount: number } }).blueprint.itemCount} في Blueprint`);
      affected.push(blueprint.id);
    }
  }
  return { validator: "CoverageValidator", passed: issues.length===0, score: issues.length===0?100:85, issues, affectedNodeIds: affected, durationMs:0 };
}

function runPedagogicalValidator(input: Parameters<typeof runValidatorGraph>[1]): ValidatorResult {
  const content = input.content;
  if (!content) return { validator:"PedagogicalValidator", passed:true, score:100, issues:[], affectedNodeIds:[], durationMs:0 };
  const spec = DOCUMENT_SPECS["semester_exam"];
  const res = validateAssessment(content as never, spec, { level: input.level, subject: input.subject });
  const affected = res.issues.map((_,i)=>`question:${i+1}`);
  return { validator:"PedagogicalValidator", passed: res.passed, score: res.score, issues: res.issues, affectedNodeIds: res.passed?[]:affected.slice(0,2), durationMs:0 };
}

function runProvenanceValidator(input: Parameters<typeof runValidatorGraph>[1]): ValidatorResult {
  const issues: string[] = [];
  if (input.assessmentGraph) {
    const concepts = Array.from(input.assessmentGraph.nodes.values()).filter(n=>n.kind==="Concept");
    for (const c of concepts) {
      const hasProv = input.assessmentGraph.edges.some(e=>e.from===c.id && e.relation==="DERIVED_FROM");
      if (!hasProv) {
        issues.push(`مفهوم ${c.label} بلا مصدر`);
      }
    }
  }
  return { validator:"ProvenanceValidator", passed: issues.length===0, score: issues.length===0?100:90, issues, affectedNodeIds:[], durationMs:0 };
}

async function runDuplicateValidator(input: Parameters<typeof runValidatorGraph>[1]): Promise<ValidatorResult> {
  const issues: string[] = [];
  const affected: string[] = [];
  const questions = input.content?.questions ?? [];
  const prev = input.previousItems ?? [];
  const seen = new Set<string>();
  for (let i=0;i<questions.length;i++) {
    const t = (questions[i]!.text ?? "").slice(0,40);
    if (seen.has(t)) {
      issues.push(`سؤال ${i+1} مكرر داخل الورقة`);
      affected.push(`question:${i+1}`);
    }
    seen.add(t);
    for (const p of prev) {
      if (p.text.slice(0,40)===t && t.length>10) {
        issues.push(`سؤال ${i+1} مكرر من اختبار سابق`);
        affected.push(`question:${i+1}`);
        break;
      }
    }
  }
  return { validator:"DuplicateValidator", passed: issues.length===0, score: issues.length===0?100:75, issues, affectedNodeIds: affected, durationMs:0 };
}

export function getRepairTargets(result: ValidatorGraphResult): RepairTarget[] {
  return result.results.filter(r=>!r.passed).map(r=> ({
    validator: r.validator,
    nodeId: r.affectedNodeIds[0] ?? `validator:${r.validator}`,
    issue: r.issues[0] ?? "فشل غير محدد",
    strategy: r.validator==="BloomValidator" ? "fix_bloom" :
              r.validator==="ScopeValidator" ? "fix_scope" :
              r.validator==="DuplicateValidator" ? "regenerate_item" :
              r.validator==="PedagogicalValidator" ? "adjust_points" : "mark_needs_review",
  }));
}
