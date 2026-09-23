/**
 * Assessment Blueprint — Phase 2
 * الـ LLM لا يقرر الـ Blueprint — Graph + PedagogicalSpec + TeacherContext هي التي تحدده
 * Blueprint يحدد قيود التوليد قبل أي استدعاء AI
 */
import type { Graph } from "../types";
import { getPlannedSequences } from "../teacher/coverage";
import { DOCUMENT_SPECS, type DocumentType } from "@/services/pedagogical-spec";
import { getAssessmentRule, getCombinedExamStructure } from "@/data/assessment-rules";

export interface AssessmentBlueprint {
  level: string;
  subject: string;
  segment: string;
  semester: 1 | 2 | 3;
  totalPoints: number;
  itemCount: number;
  learningObjectives: string[];
  concepts: string[];
  bloomDistribution: Record<string, number>;
  questionTypes: string[];
  difficulty: "easy" | "medium" | "hard";
  coverage: {
    taught: string[];
    planned: string[];
    skipped: string[];
    source: "taught" | "official_fallback";
  };
  exclusions: string[];
  isCombined: boolean;
  durationMin: number;
  rule: ReturnType<typeof getAssessmentRule>;
}

export function buildBlueprint(opts: {
  level: string;
  subject: string;
  segment: string;
  semester: 1 | 2 | 3;
  coverageGraph: Graph;
  taughtTitles: string[];
  officialTitles: string[];
  usedOfficialFallback: boolean;
  documentType?: DocumentType;
}): AssessmentBlueprint {
  const isCombined = /تاريخ|جغراف/.test(opts.subject) && !/مدني/.test(opts.subject);
  const combined = getCombinedExamStructure(opts.level, opts.subject);
  const rule = getAssessmentRule(opts.level, opts.subject);
  const spec = DOCUMENT_SPECS[opts.documentType ?? "semester_exam"];
  const bloomTarget = spec?.bloomTarget ?? { lower: 0.6, higher: 0.4 };

  // توزيع بلووم من المواصفة
  const bloomDistribution: Record<string, number> = {
    remember: Math.round(bloomTarget.lower * 0.4 * 100) / 100,
    understand: Math.round(bloomTarget.lower * 0.6 * 100) / 100,
    apply: 0.15,
    analyze: Math.round(bloomTarget.higher * 0.5 * 100) / 100,
    synthesize: Math.round(bloomTarget.higher * 0.5 * 100) / 100,
  };

  // أنواع الأسئلة من المواصفة + القواعد الوطنية
  const questionTypes = isCombined
    ? ["short","true_false","analytical","integration"] // وضعيات بسيطة + إدماجية
    : ["short","true_false","matching","analytical","integration"];

  const taught = opts.usedOfficialFallback ? [] : opts.taughtTitles;
  const planned = getPlannedSequences(opts.coverageGraph).map(n=> (n.props as { sequence: string }).sequence).slice(0,3);
  const coverage = {
    taught,
    planned,
    skipped: [] as string[],
    source: (opts.usedOfficialFallback ? "official_fallback" : "taught") as "taught" | "official_fallback",
  };

  // المفاهيم من Coverage Graph
  const concepts = taught.length > 0 ? taught.slice(0, 5) : opts.officialTitles.slice(0, 5);

  return {
    level: opts.level,
    subject: opts.subject,
    segment: opts.segment,
    semester: opts.semester,
    totalPoints: combined.totalPoints,
    itemCount: isCombined ? 7 : 5, // تاريخ+جغرافيا: 7 أسئلة، مدنية: 5
    learningObjectives: taught.length > 0 ? taught : opts.officialTitles,
    concepts,
    bloomDistribution,
    questionTypes,
    difficulty: "medium",
    coverage,
    exclusions: [],
    isCombined,
    durationMin: combined.durationMin,
    rule,
  };
}

export function blueprintToPromptConstraints(bp: AssessmentBlueprint): string {
  return `
## Blueprint — قيود Graph (الـ LLM لا يقررها — ينفذها فقط)
- المقطع: ${bp.segment} — الفصل ${bp.semester}
- المصدر: ${bp.coverage.source === "taught" ? `مما دُرّس فعلاً (${bp.coverage.taught.length} وضعية)` : `رسمي fallback (${bp.concepts.length} وضعية رسمية)`}
- المفاهيم المغطاة: ${bp.concepts.join("، ")}
- التوزيع: ${bp.totalPoints} نقطة، ${bp.itemCount} أسئلة، الأنواع: ${bp.questionTypes.join("، ")}
- بلوم: ${Object.entries(bp.bloomDistribution).map(([k,v])=>`${k}:${v}`).join(" | ")}
- المدة: ${bp.durationMin} دقيقة — التوزيع الرسمي ${bp.isCombined ? (bp.level.includes("الرابعة") ? "13+7" : "10+10") : "20 مستقل"}
`.trim();
}

export function validateBlueprintInvariant(bp: AssessmentBlueprint): { passed: boolean; issues: string[] } {
  const issues: string[] = [];
  if (bp.totalPoints !== 20) issues.push(`مجموع النقاط ${bp.totalPoints} ≠ 20`);
  if (bp.concepts.length === 0) issues.push("Blueprint بلا مفاهيم");
  if (bp.learningObjectives.length === 0) issues.push("Blueprint بلا أهداف");
  if (bp.coverage.source === "taught" && bp.coverage.taught.length === 0) issues.push("مصدر taught بلا وضعيات");
  return { passed: issues.length===0, issues };
}
