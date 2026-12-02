/**
 * Assessment Blueprint — Phase 2
 * الـ LLM لا يقرر الـ Blueprint — Graph + PedagogicalSpec + TeacherContext هي التي تحدده
 * Blueprint يحدد قيود التوليد قبل أي استدعاء AI
 */
import type { Graph } from "../types";
import { getPlannedSequences } from "../teacher/coverage";
import { DOCUMENT_SPECS, type DocumentType } from "@/services/pedagogical-spec";
import { getAssessmentRule, getCombinedExamStructure, levelShort } from "@/data/assessment-rules";

export interface AssessmentBlueprint {
  level: string;
  subject: string;
  segment: string;
  /** P1-7: المقاطع المطلوبة صراحةً حين تتعدد (ترتيب 1..3 + اسم)؛ فارغة/مفردة = السلوك القديم */
  segments?: { order: number; name: string }[];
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
    supplemented: string[];
    custom: string[];
    planned: string[];
    skipped: string[];
    source: "taught" | "official_fallback" | "mixed" | "custom";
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
  segments?: { order: number; name: string }[];
  semester: 1 | 2 | 3;
  coverageGraph: Graph;
  taughtTitles: string[];
  officialTitles: string[];
  officialSupplementTitles?: string[];
  customTitles?: string[];
  usedCustomConcepts?: boolean;
  usedOfficialFallback: boolean;
  documentType?: DocumentType;
}): AssessmentBlueprint {
  const isCombined = /تاريخ|جغراف/.test(opts.subject) && !/مدني/.test(opts.subject);
  const combined = getCombinedExamStructure(opts.level, opts.subject);
  const rule = getAssessmentRule(opts.level, opts.subject);
  const spec = DOCUMENT_SPECS[opts.documentType ?? "semester_exam"];
  const bloomTarget = spec?.bloomTarget ?? { lower: 0.6, higher: 0.4 };

  // توزيع بلووم من المواصفة. P1-7: «التطبيق» من المستويات الدنيا لا إضافة فوقها
  // (كان 0.24+0.36+0.15+0.2+0.2 = 115%)؛ والباقي يُحسب بالطرح فيبقى المجموع lower+higher بالضبط.
  const round2 = (n: number) => Math.round(n * 100) / 100;
  const remember = round2(bloomTarget.lower * 0.35);
  const understand = round2(bloomTarget.lower * 0.4);
  const analyze = round2(bloomTarget.higher * 0.5);
  const bloomDistribution: Record<string, number> = {
    remember,
    understand,
    apply: round2(bloomTarget.lower - remember - understand),
    analyze,
    synthesize: round2(bloomTarget.higher - analyze),
  };

  // أنواع الأسئلة من المواصفة + القواعد الوطنية
  const questionTypes = isCombined
    ? ["short","true_false","analytical","integration"] // وضعيات بسيطة + إدماجية
    : ["short","true_false","matching","analytical","integration"];

  const taught = opts.usedOfficialFallback ? [] : opts.taughtTitles;
  const supplemented = opts.usedOfficialFallback ? [] : (opts.officialSupplementTitles ?? []);
  const custom = opts.customTitles ?? [];
  const planned = getPlannedSequences(opts.coverageGraph).map(n=> (n.props as { sequence: string }).sequence).slice(0,3);
  const source: AssessmentBlueprint["coverage"]["source"] = opts.usedOfficialFallback
    ? "official_fallback"
    : opts.usedCustomConcepts
      ? "custom"
      : supplemented.length > 0
        ? "mixed"
        : "taught";
  const coverage = { taught, supplemented, custom, planned, skipped: [] as string[], source };

  // المفاهيم من المذكرات أولًا، ثم ما استُكمل رسميًا؛ لا نخلط مصدريهما.
  const concepts = opts.usedOfficialFallback
    ? opts.officialTitles.slice(0, 5)
    : [...taught, ...supplemented, ...custom].slice(0, 5);

  return {
    level: opts.level,
    subject: opts.subject,
    segment: opts.segment,
    segments: opts.segments && opts.segments.length > 1 ? opts.segments : undefined,
    semester: opts.semester,
    totalPoints: combined.totalPoints,
    itemCount: isCombined
      ? combined.subjects.reduce(
          (count, item) => count + (levelShort(opts.level) === "4AM" ? item.rule.blueprint.part1MinQuestions : Math.min(3, item.rule.blueprint.part1MaxQuestions)) + 1,
          0,
        )
      : 5, // 1-3AM مشترك: 8؛ 4AM مشترك: 7؛ مدنية: 4 بسيط + إدماج واحد
    learningObjectives: opts.usedOfficialFallback ? opts.officialTitles : [...taught, ...supplemented, ...custom],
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
${bp.segments && bp.segments.length > 1
    ? `- المقاطع المطلوبة: ${bp.segments.map((s) => `${s.order}) ${s.name}`).join(" + ")} — يجب أن تغطي الورقة كل مقطع منها بسؤال واحد على الأقل مبنيّ على إحدى وضعياته، ولا تُركّز على مقطع واحد`
    : `- المقطع: ${bp.segment} — الفصل ${bp.semester}`}
- المصدر: ${bp.coverage.source === "taught" ? `مذكرات الأستاذ (${bp.coverage.taught.length} وضعية)` : bp.coverage.source === "official_fallback" ? `الوضعيات الرسمية للمقطع (${bp.concepts.length} وضعية)` : bp.coverage.source === "mixed" ? `مختلط: ${bp.coverage.taught.length} من المذكرات + ${bp.coverage.supplemented.length} رسمية` : `مفاهيم خصصها الأستاذ (${bp.coverage.custom.length})`}
- الوضعيات الرسمية المكملة: ${bp.coverage.supplemented.join("، ") || "لا يوجد"}
- مفاهيم الأستاذ المخصصة: ${bp.coverage.custom.join("، ") || "لا يوجد"}
- المفاهيم المغطاة: ${bp.concepts.join("، ")}
- التوزيع: ${bp.totalPoints} نقطة، ${bp.itemCount} أسئلة، الأنواع: ${bp.questionTypes.join("، ")}
- بلوم (دليل بناء الاختبارات 2018): البسيط أغلبه تذكّر/فهم/تطبيق؛ الإدماج تركيب. النسب: ${Object.entries(bp.bloomDistribution).map(([k,v])=>`${k}:${v}`).join(" | ")}
- المدة: ${bp.durationMin} دقيقة — التوزيع الرسمي ${bp.isCombined ? (bp.level.includes("الرابعة") ? "13+7" : "10+10") : "20 مستقل"}
- الكفاءة والأهداف: ابنِ الأسئلة من موارد المخطط ومضامين المذكرة المحقونة في الحزمة، لا من عنوان الوضعية وحده.
`.trim();
}

export function validateBlueprintInvariant(bp: AssessmentBlueprint): { passed: boolean; issues: string[] } {
  const issues: string[] = [];
  if (bp.totalPoints !== 20) issues.push(`مجموع النقاط ${bp.totalPoints} ≠ 20`);
  if (bp.concepts.length === 0) issues.push("Blueprint بلا مفاهيم");
  if (bp.learningObjectives.length === 0) issues.push("Blueprint بلا أهداف");
  if (bp.coverage.source === "taught" && bp.coverage.taught.length === 0) issues.push("مصدر taught بلا وضعيات");
  if (bp.coverage.source === "mixed" && (bp.coverage.taught.length === 0 || bp.coverage.supplemented.length === 0)) issues.push("مصدر mixed يحتاج وضعيات مدروسة ومكملًا رسميًا معًا");
  if (bp.coverage.source === "custom" && bp.coverage.custom.length === 0) issues.push("مصدر custom بلا مفاهيم خصصها الأستاذ");
  return { passed: issues.length===0, issues };
}
