import type { BenchmarkCase, BenchGrade } from "./cases";
import { BENCHMARK_CASES, BENCHMARK_VERSION } from "./cases";
import { runDocumentGenerator, type DocumentGeneratorRun } from "../generator-pipeline";
import { resolveChainContext } from "../chain-context";
import { analyzeBloomText } from "../bloom-validator";
import {
  buildAssessmentPrompt,
  buildActiveCardPrompt,
  buildMindMapPrompt,
  buildActivitiesPrompt,
  buildLearningSituationPrompt,
} from "@/prompts";
import { buildLessonPlanPrompt } from "@/prompts/lesson-plan";
import { buildSemesterExamPrompt } from "@/prompts/semester-exam";
import { buildCorrectionPrompt } from "@/prompts/correction";
import { buildRemediationPrompt, type RemediationDiagnosis } from "@/prompts/remediation";
import { assessmentContentSchema, questionSchema, type AssessmentContent } from "@/schemas/assessment";
import { lessonPlanContentSchema, type LessonMeta } from "@/schemas/lesson";
import { activeCardContentSchema } from "@/schemas/active-learning";
import { mindMapContentSchema } from "@/schemas/mind-map";
import { activitiesContentSchema } from "@/schemas/activities";
import { learningSituationContentSchema } from "@/schemas/learning-situation";
import { correctionResultSchema } from "@/prompts/correction";
import { SITUATIONS } from "@/data/situations";
import { examLevelShort } from "@/lib/exam-segments";
import { getCombinedExamStructure } from "@/data/assessment-rules";
import {
  assessmentDemo,
  lessonPlanDemo,
  objectivesDemo,
  competencyDemo,
  pickStrategy,
  activeCardDemo,
  mindMapDemo,
  activitiesDemo,
} from "@/lib/ai/demo-engine";
import type { BloomLevel } from "@/schemas/common";

/* ============================================================
 * Nibras Pedagogical Benchmark Harness (P2.2)
 *
 * يمر كل حالة عبر نفس عقد التوليد الموحد دون أي مسار خاص:
 * TeacherContext → PedagogicalSpec → Prompt → Provider → Schema
 * → Validation → Bloom Audit → Provenance
 *
 * المؤشرات مستقلة ولا تُختزل في درجة واحدة. الفحوص الحتمية
 * deterministic بالكامل — لا LLM-as-judge في أي مؤشر صحة.
 * ============================================================ */

export interface ConstraintCheck {
  id: string;
  pass: boolean;
  detail: string;
}

export interface ArabicSurface {
  /** نسبة الحروف العربية في النص الكلي */
  arabicRatio: number;
  /** اشتباه انقلاب لام-ألف (خالل/العالقة…) — من قاموس OCR المعروف */
  lamAlefSuspect: boolean;
  /** تكرار مصطنع: أكثر كلمة تتكرر فوق حد مريب */
  topWordRepetition: number;
  note: string;
}

export interface BenchmarkRunResult {
  caseId: string;
  version: string;
  run: number;
  provider: string;
  model: string;
  generator: string;
  subject: string;
  grade: BenchGrade;
  /* المؤشرات المستقلة */
  metrics: {
    structural: boolean;
    pedagogical: boolean;
    curriculumSource: boolean;
    assessmentIntegrity: boolean | null;
    bloomConsistency: boolean | null;
    provenance: boolean;
    reviewDetection: boolean | null;
  };
  bloomDisagreements: number;
  needsReview: boolean;
  constraints: ConstraintCheck[];
  arabicSurface: ArabicSurface;
  latencyMs: number;
  usage?: { inputTokens: number; outputTokens: number };
  error?: string;
}

/* ═══════════ بناء meta من الحالة ═══════════ */

function metaFor(kase: BenchmarkCase): LessonMeta {
  return {
    country: "الجزائر",
    cycle: "التعليم المتوسط",
    level: kase.anchor.level,
    subject: kase.anchor.subject,
    unit: kase.anchor.segment ?? "",
    sequence: kase.anchor.lessonTitle ?? "",
    domain: "",
    title: kase.anchor.lessonTitle ?? "",
    durationMin: (kase.input.durationMin as number) ?? (kase.expected.durationMin ?? 55),
    learnerCount: 32,
    situationType: kase.generator === "learning_situation" ? "learning" : "integration",
    situationKind: "cognitive",
  };
}

/* ═══════════ مستجيبات المزود (fixture payloads) ═══════════ */

const LS_FIXTURE = {
  docType: "learning_situation" as const,
  title: "زيارة إلى موقع أثري قريب",
  context: "زار قسمكم موقعًا أثريًا في ولايتكم فلاحظتم آثارًا مختلفة الأشكال والأحجام تدل على حضارات قديمة عاشت في المنطقة.",
  problem: "اختلفت آراء الزملاء حول هوية بناة الموقع والفترة التي يعود إليها، وطلب منكم الأستاذ التوصل إلى إجابة موثقة.",
  instruction: "استخرج من السندات ما يثبت قدم الحضارات المحلية وقدم تقريرًا مصورًا من خمسة أسطر.",
  expectedOutput: "تقرير من خمسة أسطر يستعمل مصطلحي الأثر والحضارة مع دليلين من السندات",
  productElements: ["تحديد المجال على خريطة شمال إفريقيا", "دليلان من مفتاح الخريطة"],
  objectives: ["أن يستثمر المتعلم السندات الأثرية في إثبات قدم الحضارات المحلية"],
  competency: "يستثمر المصادر التاريخية لإبراز خصوصية الحضارات المحلية القديمة",
  durationMin: 30,
  successCriteria: ["استعمال مصطلح الأثر والحضارة", "تقديم دليلين", "تماسك التقرير"],
  meta_info: {},
};

const CORRECTION_FIXTURE = {
  relevanceScore: 4, relevanceNote: "الإجابة مطابقة للمطلوب إلى حد كبير",
  toolsScore: 3.5, toolsNote: "توظيف جيد لمصطلحي المناخ والغطاء النباتي",
  coherenceScore: 3.5, coherenceNote: "تسلسل منطقي ولغة سليمة",
  masteryScore: 3, masteryNote: "أخطاء شكلية قليلة",
  totalScore: 14, feedback: "إجابة جيدة تستدعي تدقيقًا في التقديم",
  strengths: ["توظيف السند"], improvements: ["راجع الشكل"],
  teacherPrivateNote: "قابل للتحسن",
};

/** Fixture اختبارات الفصل يطابق القاعدة الهيكلية لكل مستوى ومادة.
 * هذا ضمان للمقياس الآلي، وليس محتوى إنتاجيًا ولا مصدرًا للمعرفة. */
function semesterExamFixture(meta: LessonMeta, rawTitles: unknown): AssessmentContent {
  const structure = getCombinedExamStructure(meta.level, meta.subject);
  const inputTitles = Array.isArray(rawTitles) && rawTitles.length > 0
    ? rawTitles.filter((x): x is string => typeof x === "string")
    : [meta.title];
  const short = examLevelShort(meta.level);
  const ownId = /جغراف/.test(meta.subject) ? "sub-geo" : /مدني/.test(meta.subject) ? "sub-civ" : "sub-hist";
  const ownSegments = short ? Object.keys(SITUATIONS[short]?.[ownId] ?? {}) : [];
  const foundIndex = ownSegments.findIndex((name) => name === meta.unit);
  const segmentIndex = Math.max(0, foundIndex);
  const titlesFor = (name: string) => {
    if (name === meta.subject) return inputTitles;
    if (!short) return [meta.title];
    const sid = /جغراف/.test(name) ? "sub-geo" : /مدني/.test(name) ? "sub-civ" : "sub-hist";
    const segments = Object.keys(SITUATIONS[short]?.[sid] ?? {});
    const segment = segments[segmentIndex];
    const official = segment ? SITUATIONS[short]?.[sid]?.[segment] ?? [] : [];
    return official.filter((s) => !s.integration).map((s) => s.title).slice(0, 3);
  };
  const distribute = (points: number, count: number) => {
    const base = Math.floor(points / count);
    const remainder = points % count;
    return Array.from({ length: count }, (_, i) => base + (i < remainder ? 1 : 0));
  };
  const questions: AssessmentContent["questions"] = [];
  structure.subjects.forEach(({ name, rule }, subjectIndex) => {
    const titles = titlesFor(name);
    const topic = titles[subjectIndex % Math.max(1, titles.length)] ?? meta.title;
    const simpleCount = examLevelShort(meta.level) === "4AM"
      ? rule.blueprint.part1MinQuestions
      : Math.min(3, rule.blueprint.part1MaxQuestions);
    const simplePoints = distribute(rule.blueprint.part1Points, simpleCount);
    simplePoints.forEach((points, questionIndex) => questions.push(questionSchema.parse({
      type: "short",
      text: questionIndex === 0
        ? `اذكر معطى صحيحًا من وضعية «${topic}» في مادة ${name}.`
        : questionIndex === 1
          ? `حلّل معطيات وضعية «${topic}» في مادة ${name} واستنتج العلاقة بينها.`
          : `وضّح معطى صحيحًا من وضعية «${topic}» في مادة ${name}.`,
      answer: `إجابة نموذجية مرتبطة بمحتوى وضعية «${topic}» في ${name}.`,
      points,
      subject: name,
      part: 1,
      bloom: questionIndex === 0 ? "remember" : questionIndex === 1 ? "analyze" : "understand",
    })));
    questions.push(questionSchema.parse({
      type: "integration",
      text: `اعتمادًا على سياق وسندات وضعية «${topic}» في ${name}، أجب عن التعليمة.`,
      context: `سياق تدريبي افتراضي مرتبط بموضوع «${topic}» في ${name}.`,
      sources: [{ label: "سند تدريبي", text: `معطيات fixture خاصة بوضعية «${topic}» في ${name}.`, origin: "بيانات الاختبار الآلي فقط" }],
      instruction: `استثمر معطيات وضعية «${topic}» وأجب عن المطلوب في فقرة موجزة.`,
      answer: `منتوج نموذجي يجيب عن سؤال وضعية «${topic}» في ${name}.`,
      points: rule.blueprint.part2Points,
      subject: name,
      part: 2,
      bloom: "synthesize",
    }));
  });
  return {
    kind: "exam",
    title: `Fixture التقويم التحصيلي — ${meta.level} — ${meta.subject}`,
    instructions: "أجب عن كل الوضعيات. بيانات هذا النموذج للاختبار الآلي فقط.",
    durationMin: structure.durationMin,
    totalPoints: structure.totalPoints,
    questions,
    meta_info: {},
  };
}

/** مستجيب المزود الخاضع لكل حالة — نفس العقد، مخارج مختلفة */
export function responderForCase(kase: BenchmarkCase): (req: { task: string; input?: unknown }) => unknown {
  const meta = metaFor(kase);
  const input = kase.input as Record<string, unknown>;
  const fault = (kase.fault?.kind ?? "") as string;

  return (req) => {
    switch (kase.generator) {
      case "exam":
      case "formative": {
        const demo: AssessmentContent =
          kase.generator === "formative"
            ? /* fixture تكويني مصنوع يدويًا: مستقر عبر إصدارات المحرك التجريبي —
                 4 وضعيات حقيقية بلا إدماج (مواصفة formative) ومجموع 10 */
              ({
                kind: "formative",
                title: `تقويم تكويني — ${meta.title}`,
                instructions: "أجب عن كل الوضعيات",
                durationMin: (input.durationMin as number) ?? 15,
                totalPoints: (input.totalPoints as number) ?? 10,
                questions: [
                  { type: "short", text: `اذكر ثلاثة مظاهر للوضعية المدروسة في «${meta.title}».`, answer: "ثلاثة مظاهر صحيحة من الدرس", points: 2, bloom: "remember", difficulty: "easy" },
                  { type: "short", text: `وضّح المقصود بـ«${meta.title}».`, answer: "شرح وافٍ للمفهوم", points: 3, bloom: "understand", difficulty: "easy" },
                  { type: "short", text: `قارن بين مجالين من مجالات «${meta.title}» من حيث أهم معطياتهما.`, answer: "مقارنة منظمة بمعيارين", points: 3, bloom: "analyze", difficulty: "medium" },
                  { type: "short", text: `علّل التباين المرصود في «${meta.title}».`, answer: "تعليل بأسباب صحيحة", points: 2, bloom: "analyze", difficulty: "medium" },
                ],
                meta_info: {},
              } as AssessmentContent)
            : assessmentDemo({
                meta,
                options: {
                  kind: "exam",
                  questionCount: (input.questionCount as number) ?? 6,
                  totalPoints: (input.totalPoints as number) ?? 20,
                  durationMin: (input.durationMin as number) ?? 60,
                  difficulty: "medium",
                  bloom: "understand",
                  types: [],
                },
              });
        if (fault === "wrong_points") {
          /* أعلن 99 وأسقط سؤالًا — المجموع الفعلي يبتعد عن 20 */
          return { ...demo, totalPoints: 99, questions: demo.questions.slice(0, 2) };
        }
        if (fault === "wrong_bloom") {
          /* أول سؤال استرجاعي (اذكر…) موسوم evaluate عمدًا */
          const qs = demo.questions.map((q) => ({ ...q }));
          const target = qs.find((q) => q.type === "short") ?? qs[0]!;
          target.text = `اذكر أهم مظاهر التنوع التباين في «${meta.title}».`;
          target.bloom = "evaluate";
          return { ...demo, questions: qs };
        }
        if (fault === "integration_below_4am") {
          /* أدمج وضعية إدماجية واحدة في فرض 1AM مع الحفاظ على مجموع 20
             (عزل العطل: نقاط سليمة، إدماج واحد فقط هو المخالفة الوحيدة —
             ننطلق من نسخة خالية من إدماجات الـdemo) */
          const stripped = demo.questions.filter((q) => q.type !== "integration").map((q) => ({ ...q }));
          const removed = demo.questions
            .filter((q) => q.type === "integration")
            .reduce((n, q) => n + q.points, 0);
          const qs = stripped;
          if (qs.length > 0) {
            qs[0] = {
              ...qs[0]!,
              points: qs[0]!.points + removed,
              type: "integration" as never,
              part: 2,
              text: "وضعية إدماجية: اعتمادًا على السندات ومكتسباتك، حرر فقرة من 8 أسطر تصف فيها مظاهر الحضارة المحلية.",
              context: "أثناء زيارة لموقع أثري طلب منك الأستاذ تحرير تقرير.",
              sources: [{ label: "السند 1", text: "نص السند", origin: "الكتاب المدرسي" }],
              instruction: "حرر فقرة من 8 أسطر",
              answer: "عناصر الإجابة",
              bloom: "synthesize",
            };
          }
          return { ...demo, questions: qs };
        }
        if (fault === "off_topic") {
          /* سؤال من درس آخر (بؤر التوتر — التاريخ العام) داخل فرض الثورة */
          const qs = demo.questions.map((q) => ({ ...q }));
          if (qs.length > 0) {
            qs[0] = { ...qs[0]!, text: "اذكر أهم بؤر التوتر في العالم الثلاث.", bloom: "remember" };
          }
          return { ...demo, questions: qs };
        }
        return demo;
      }
      case "semester_exam": {
        /* بنية المحرك الرسمية: الوضعيات الشقيقة الحقيقية للمقطع بكل موادها —
           أسئلة ملموسة بعناوين ومفاهيم من المذكرات (قابلة لإثبات النطاق) */
        return semesterExamFixture(meta, input.situations);
      }
      case "lesson_plan": {
        const demo = lessonPlanDemo({
          meta,
          objectives: objectivesDemo(meta),
          competency: competencyDemo(meta),
          strategy: pickStrategy(meta),
        });
        if (fault === "wrong_duration") {
          const phases = demo.phases.map((p) => ({ ...p }));
          if (phases.length > 0) phases[0] = { ...phases[0]!, durationMin: phases[0]!.durationMin + 20 };
          return { ...demo, phases };
        }
        return demo;
      }
      case "activity":
        return activitiesDemo({
          meta,
          options: {
            count: (input.count as number) ?? 4,
            difficulty: (input.difficulty as "easy" | "medium" | "hard") ?? "medium",
            durationMin: (input.durationMin as number) ?? 30,
            learnerCount: 32,
            types: [],
            objective: "",
          },
        });
      case "mind_map":
        return mindMapDemo({ meta });
      case "active_learning_strategy":
        return activeCardDemo({
          meta,
          strategy: (input.strategy as string) ?? "cooperative_learning",
          objective: (input.objective as string) ?? "",
        });
      case "learning_situation":
        return {
          ...LS_FIXTURE,
          title: meta.title,
          context: `في درس «${meta.title}» يدرس القسم خريطة شمال إفريقيا ومجال الممالك الأمازيغية، ويلاحظ اختلاف مواقع هذه الممالك واتساع أقاليمها.`,
          problem: `اختلف المتعلمون حول المجال الجغرافي للممالك الأمازيغية وكيفية تحديد مواقعها على خريطة شمال إفريقيا، فطلب منهم التحقق من ذلك بالاستناد إلى سند الدرس.`,
          instruction: `حلل خريطة «${meta.title}»، وحدد مواقع الممالك الأمازيغية، ثم أنجز تقريرًا موجزًا من خمسة أسطر مدعمًا بمعطيات السند.`,
          expectedOutput: "تقرير من خمسة أسطر يحدد موقع مملكتين أمازيغيتين ويستند إلى دليلين من الخريطة.",
          objectives: [`أن يستثمر المتعلم خريطة «${meta.title}» لتحديد المجال الجغرافي للممالك الأمازيغية`],
          competency: `يستثمر خريطة شمال إفريقيا لتحديد المجال الجغرافي للممالك الأمازيغية في درس «${meta.title}»`,
        };
      case "correction":
        /* سلسلة المعالجة: مهمة assessment = تصحيح، مهمة lesson_plan = معالجة */
        if (req.task === "lesson_plan") {
          return lessonPlanDemo({ meta, objectives: objectivesDemo(meta), competency: competencyDemo(meta), strategy: pickStrategy(meta) });
        }
        return CORRECTION_FIXTURE;
      case "remediation":
        /* سلسلة المعالجة: مهمة التصحيح (assessment) تعيد نتيجة معايير،
           ومهمة المعالجة (lesson_plan) تعيد مذكرة — حسب المهمة لا الحالة */
        if (req.task === "assessment") return CORRECTION_FIXTURE;
        return lessonPlanDemo({ meta, objectives: objectivesDemo(meta), competency: competencyDemo(meta), strategy: pickStrategy(meta) });
      default:
        return {};
    }
  };
}

/* ═══════════ فحوص القيود الحتمية (harness-side) ═══════════ */

function officialTitlesOf(level: string, subject: string): string[] {
  const short = /الأولى|الاولى|1/.test(level) ? "1AM" : /الثانية|2/.test(level) ? "2AM" : /الثالثة|3/.test(level) ? "3AM" : "4AM";
  const subId = /جغراف/.test(subject) ? "sub-geo" : /مدني/.test(subject) ? "sub-civ" : "sub-hist";
  const out: string[] = [];
  const bySubject = (SITUATIONS as Record<string, Record<string, Record<string, { title: string }[]>>>)[short]?.[subId];
  if (bySubject) {
    for (const sits of Object.values(bySubject)) {
      for (const s of sits) out.push(s.title);
    }
  }
  return out;
}

const wordCount = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

function checkConstraints(kase: BenchmarkCase, data: unknown, extras: {
  needsReview: boolean;
  provenance?: { matchingStatus?: string };
  promptUsed?: string;
  weakest?: string;
}): ConstraintCheck[] {
  const checks: ConstraintCheck[] = [];
  const c = (id: string, pass: boolean, detail: string) => checks.push({ id, pass, detail });
  const content = (data ?? {}) as Record<string, unknown>;

  for (const id of kase.expected.constraints) {
    switch (id) {
      case "points-total": {
        const qs = (content.questions as { points: number }[]) ?? [];
        const sum = qs.reduce((n, q) => n + (Number(q.points) || 0), 0);
        c(id, sum === kase.expected.points, `المجموع ${sum} والمتوقع ${kase.expected.points}`);
        break;
      }
      case "answers-present": {
        const qs = (content.questions as { answer?: string }[]) ?? [];
        const missing = qs.filter((q) => (q.answer ?? "").trim().length < 2).length;
        c(id, missing === 0, `${missing} سؤال بلا جواب`);
        break;
      }
      case "integration-max-1-per-subject-4am": {
        const qs = (content.questions as { type: string; subject?: string }[]) ?? [];
        const bySubj = new Map<string, number>();
        for (const q of qs.filter((q) => q.type === "integration")) {
          bySubj.set(q.subject ?? "", (bySubj.get(q.subject ?? "") ?? 0) + 1);
        }
        const over = [...bySubj.values()].filter((n) => n > 1).length;
        c(id, over === 0, `مواد بإدماج أكثر من واحد: ${over}`);
        break;
      }
      case "integration-present": {
        const qs = (content.questions as { type: string }[]) ?? [];
        c(id, qs.some((q) => q.type === "integration"), qs.some((q) => q.type === "integration") ? "حاضرة" : "غائبة");
        break;
      }
      case "no-integration-formative": {
        const qs = (content.questions as { type: string }[]) ?? [];
        c(id, !qs.some((q) => q.type === "integration"), "وضعيات إدماجية في تكويني");
        break;
      }
      case "no-integration-below-4am": {
        const qs = (content.questions as { type: string }[]) ?? [];
        const count = qs.filter((q) => q.type === "integration").length;
        c(id, count === 0, `${count} وضعية إدماجية في فرض ${kase.grade} (المسموح: 4AM فقط)`);
        break;
      }
      case "on-topic-questions": {
        const lessonTitle = kase.anchor.lessonTitle ?? "";
        const others = officialTitlesOf(kase.anchor.level, kase.anchor.subject)
          .filter((t) => t !== lessonTitle && !lessonTitle.includes(t) && !t.includes(lessonTitle));
        const qs = (content.questions as { text?: string }[]) ?? [];
        const offTopic = qs.filter((q) => others.some((t) => (q.text ?? "").includes(t)));
        c(id, offTopic.length === 0, offTopic.length === 0 ? "كل الأسئلة من الدرس" : `${offTopic.length} سؤال يذكر وضعية أخرى: «${offTopic[0]?.text?.slice(0, 40)}…»`);
        break;
      }
      case "phases-sum-equals-duration": {
        const phases = (content.phases as { durationMin?: number }[]) ?? [];
        const sum = phases.reduce((n, p) => n + (p.durationMin ?? 0), 0);
        const expected = kase.expected.durationMin ?? 55;
        c(id, Math.abs(sum - expected) <= 5, `مجموع المراحل ${sum}د مقابل حصة ${expected}د`);
        break;
      }
      case "entry-situation-min-length": {
        const dm = (content.dailyMemo as { entrySituation?: string }) ?? {};
        c(id, (dm.entrySituation ?? "").trim().length >= 40, `طول الوضعية الانطلاقية ${(dm.entrySituation ?? "").trim().length} حرفًا`);
        break;
      }
      case "instructions-with-sources": {
        const insts = ((content.dailyMemo as { instructions?: { sources?: string }[] })?.instructions) ?? [];
        const withSources = insts.filter((i) => (i.sources ?? "").trim().length > 0).length;
        c(id, insts.length >= 2 && withSources >= Math.ceil(insts.length / 2), `${withSources}/${insts.length} تعليمات بسندات`);
        break;
      }
      case "activities-count": {
        const items = (content.items as unknown[]) ?? [];
        c(id, items.length >= 2, `${items.length} نشاطًا`);
        break;
      }
      case "activities-objectives": {
        const items = (content.items as { objective?: string }[]) ?? [];
        const missing = items.filter((a) => (a.objective ?? "").trim().length < 8).length;
        c(id, missing === 0, `${missing} نشاط بلا هدف`);
        break;
      }
      case "activity-instructions-min-length": {
        const items = (content.items as { instructions?: string; title?: string }[]) ?? [];
        const thin = items.filter((a) => (a.instructions ?? "").trim().length < 40).length;
        c(id, thin === 0, `${thin} تعليمات قصيرة`);
        break;
      }
      case "mindmap-branches-min": {
        const branches = (content.branches as unknown[]) ?? [];
        c(id, branches.length >= 3, `${branches.length} محاور`);
        break;
      }
      case "mindmap-nodes-max-words": {
        const branches = (content.branches as { title: string; children: string[] }[]) ?? [];
        const long: string[] = [];
        for (const b of branches) {
          if (wordCount(b.title) > 6) long.push(b.title);
          for (const ch of b.children) if (wordCount(ch) > 6) long.push(ch);
        }
        c(id, long.length === 0, `${long.length} عقدة فوق 6 كلمات`);
        break;
      }
      case "mindmap-root-present": {
        c(id, Boolean(String(content.root ?? "").trim()), "الجذر مركزي حاضر");
        break;
      }
      case "card-steps-min": {
        const steps = (content.steps as unknown[]) ?? [];
        c(id, steps.length >= 3, `${steps.length} خطوات`);
        break;
      }
      case "card-roles-distinct": {
        const teacher = ((content.teacherInstructions as string[]) ?? []).join(" ");
        const learner = ((content.learnerInstructions as string[]) ?? []).join(" ");
        c(id, teacher.length > 5 && learner.length > 5 && teacher !== learner, "دوران مختلفان للأستاذ والمتعلم");
        break;
      }
      case "card-assessment-present": {
        c(id, String(content.assessment ?? "").trim().length >= 5, "تقويم النشاط حاضر");
        break;
      }
      case "card-steps-sum-duration": {
        const steps = (content.steps as { durationMin?: number }[]) ?? [];
        const total = Number(content.durationMin ?? 30);
        const sum = steps.reduce((n, s) => n + (s.durationMin ?? 0), 0);
        c(id, Math.abs(sum - total) <= 10, `خطوات ${sum}د مقابل نشاط ${total}د`);
        break;
      }
      case "ls-context-min-length": {
        c(id, String(content.context ?? "").trim().length >= 30, "سياق الوضعية وافٍ");
        break;
      }
      case "ls-instruction-imperative": {
        const instr = String(content.instruction ?? "");
        const hasVerb = analyzeBloomText(instr).level !== null;
        c(id, instr.trim().length >= 15 && hasVerb, "تعليمة إجرائية بفعل قائد");
        break;
      }
      case "ls-expected-output": {
        c(id, String(content.expectedOutput ?? "").trim().length >= 10, "الإنتاج المنتظر محدد");
        break;
      }
      case "correction-caps": {
        const max = (kase.input.maxPoints as number) ?? 20;
        const cap = max / 4;
        const r = content as Record<string, number>;
        const over = ["relevanceScore", "toolsScore", "coherenceScore", "masteryScore"].filter((k) => (r[k] ?? 0) > cap + 0.01);
        c(id, over.length === 0, `معايير فوق سقفها: ${over.join("، ") || "لا شيء"}`);
        break;
      }
      case "correction-total-consistent": {
        const r = content as Record<string, number>;
        const sum = (r.relevanceScore ?? 0) + (r.toolsScore ?? 0) + (r.coherenceScore ?? 0) + (r.masteryScore ?? 0);
        c(id, Math.abs(sum - (r.totalScore ?? 0)) <= 0.01, `المجموع ${r.totalScore} = مجموع المعايير ${sum}`);
        break;
      }
      case "correction-feedback-present": {
        c(id, String(content.feedback ?? "").trim().length >= 5, "تغذية راجعة حاضرة");
        break;
      }
      case "remediation-verification-phase": {
        const phases = (content.phases as { title?: string; assessment?: string }[]) ?? [];
        const has = phases.some((p) => /تقويم|تحقق/.test(p.title ?? "") || /تقويم|تحقق/.test(p.assessment ?? ""));
        c(id, has, "مرحلة تقويم تحقق حاضرة");
        break;
      }
      case "diagnosis-weakest-correct": {
        c(id, Boolean(extras.weakest?.includes("الوجاهة")), `أضعف معيار مشخص: ${extras.weakest ?? "—"}`);
        break;
      }
      case "fault-detected-needs-review": {
        c(id, extras.needsReview, extras.needsReview ? "اكتشفه الـpipeline (needsReview)" : "لم يكتشفه الـpipeline — false negative");
        break;
      }
      case "fault-detected-provenance-unmatched": {
        c(id, extras.provenance?.matchingStatus === "unmatched", `حالة المصدر: ${extras.provenance?.matchingStatus ?? "—"}`);
        break;
      }
      case "fault-detected-context-warning": {
        const warned = (extras.promptUsed ?? "").includes("غير موجود في البرنامج الرسمي");
        c(id, warned, warned ? "الموجّه حمل تحذير المراجعة" : "لا تحذير في الموجّه");
        break;
      }
      default:
        c(id, false, `فحص غير معروف: ${id}`);
    }
  }
  return checks;
}

/* ═══════════ فحوص اللغة العربية السطحية (مؤشر منفصل) ═══════════ */

const LAM_ALEF_SUSPECTS = ["خالل", "العالقة", "الشالل", "العالمي", "خاللها", "بالحالل"];

export function arabicSurfaceChecks(texts: string[]): ArabicSurface {
  /* نقيس المحتوى لا بنية JSON: مفاتيح الحقول الإنجليزية تُزال قبل القياس */
  const all = texts
    .join(" ")
    .replace(/"[a-zA-Z_]+":/g, "")
    .replace(/\n|\t/g, " ");
  const arabicChars = (all.match(/[\u0600-\u06FF]/g) ?? []).length;
  const totalChars = all.replace(/\s/g, "").length || 1;
  const lamAlef = LAM_ALEF_SUSPECTS.some((w) => all.includes(w));
  const words = all.split(/\s+/).filter((w) => w.length > 3);
  const freq = new Map<string, number>();
  for (const w of words) freq.set(w, (freq.get(w) ?? 0) + 1);
  const topRepetition = words.length > 0 ? Math.max(...freq.values()) / words.length : 0;
  return {
    arabicRatio: Math.round((arabicChars / totalChars) * 100) / 100,
    lamAlefSuspect: lamAlef,
    topWordRepetition: Math.round(topRepetition * 100) / 100,
    note: "فحوص سطحية آلية فقط — تقييم الصياغة التربوية العميق يحتاج rubric بشريًا (لا LLM-as-judge في هذا المؤشر)",
  };
}

/* ═══════════ تشغيل حالة واحدة عبر العقد ═══════════ */

function buildPromptFor(kase: BenchmarkCase): { task: Parameters<typeof runDocumentGenerator>[0]["task"]; documentType: Parameters<typeof runDocumentGenerator>[0]["documentType"]; prompt: Parameters<typeof runDocumentGenerator>[0]["prompt"] | Promise<Parameters<typeof runDocumentGenerator>[0]["prompt"]>; schema: Parameters<typeof runDocumentGenerator>[0]["schema"]; validationExtra: Parameters<typeof runDocumentGenerator>[0]["validationExtra"]; maxOutputTokens?: number } {
  const meta = metaFor(kase);
  const input = kase.input as Record<string, unknown>;
  switch (kase.generator) {
    case "exam":
    case "formative":
      return {
        task: "assessment",
        documentType: kase.generator,
        prompt: buildAssessmentPrompt({
          meta,
          options: {
            kind: kase.generator === "exam" ? "exam" : "formative",
            questionCount: (input.questionCount as number) ?? 6,
            totalPoints: (input.totalPoints as number) ?? 20,
            durationMin: (input.durationMin as number) ?? 60,
            difficulty: "medium",
            bloom: "understand",
            types: [],
          },
        }),
        schema: assessmentContentSchema,
        validationExtra: {
          expectedPoints: kase.generator === "exam"
            ? 20 /* الورقة المشتركة كما يطلبها الموجّه */
            : ((input.totalPoints as number) ?? 20),
        },
        /* F7 (P3.1): نفس سقف الإنتاج (16000) — الحي يجب أن يمر بمسار الإنتاج نفسه */
        maxOutputTokens: 32000,
      };
    case "semester_exam":
      return {
        task: "assessment",
        documentType: "semester_exam",
        prompt: buildSemesterExamPrompt({
          level: meta.level,
          subject: meta.subject,
          semester: ((input.semester as number) ?? 1) as 1,
          situations: ((input.situations as string[]) ?? [meta.title]).map((t) => ({
            title: t,
            segment: meta.unit,
            subject: meta.subject,
          })),
          learnerCount: 32,
        }),
        schema: assessmentContentSchema,
        validationExtra: { expectedPoints: 20 },
        /* F7 (P3.1): سقف الإنتاج نفسه */
        maxOutputTokens: 32000,
      };
    case "lesson_plan":
      return {
        task: "lesson_plan",
        documentType: "lesson_plan",
        prompt: buildLessonPlanPrompt({
          meta,
          objectives: objectivesDemo(meta),
          competency: competencyDemo(meta),
          strategy: pickStrategy(meta),
        }),
        schema: lessonPlanContentSchema,
        validationExtra: { durationMin: kase.expected.durationMin ?? 55 },
      };
    case "activity":
      return {
        task: "activities",
        documentType: "activity",
        prompt: buildActivitiesPrompt({
          meta,
          options: {
            count: (input.count as number) ?? 4,
            difficulty: ((input.difficulty as "easy" | "medium" | "hard") ?? "medium"),
            durationMin: (input.durationMin as number) ?? 30,
            learnerCount: 32,
            types: [],
            objective: "",
          },
        }),
        schema: activitiesContentSchema,
        validationExtra: { durationMin: (input.durationMin as number) ?? 30 },
      };
    case "mind_map":
      return {
        task: "mind_map",
        documentType: "mind_map",
        prompt: buildMindMapPrompt({ meta }),
        schema: mindMapContentSchema,
        validationExtra: {},
      };
    case "active_learning_strategy":
      return {
        task: "active_card",
        documentType: "active_learning_strategy",
        prompt: buildActiveCardPrompt({
          meta,
          strategy: (input.strategy as string) ?? "cooperative_learning",
          objective: (input.objective as string) ?? "",
        }),
        schema: activeCardContentSchema,
        validationExtra: {},
      };
    case "learning_situation":
      return {
        task: "activities",
        documentType: "learning_situation",
        prompt: buildLearningSituationPrompt({
          anchor: kase.anchor,
          competency: "",
          objectives: [],
          durationMin: (input.durationMin as number) ?? 30,
        }),
        schema: learningSituationContentSchema,
        validationExtra: {},
      };
    case "correction":
      return {
        task: "assessment",
        documentType: "correction",
        prompt: buildCorrectionPrompt({
          meta,
          assessmentTitle: `تقويم ${meta.title}`,
          maxPoints: (input.maxPoints as number) ?? 20,
          questions: [
            { text: `اشرح الظاهرة المدروسة في «${meta.title}».`, answer: "عناصر الإجابة", points: 10 },
            { text: `علّل التباين المرصود.`, answer: "عناصر الإجابة", points: 10 },
          ],
          studentName: "تلميذ تجريبي",
          studentAnswer: String(input.studentAnswer ?? ""),
          hasPhoto: false,
        }),
        schema: correctionResultSchema,
        validationExtra: { maxPoints: (input.maxPoints as number) ?? 20 },
      };
    case "remediation":
      return {
        task: "lesson_plan",
        documentType: "remediation",
        prompt: buildRemediationPrompt({ meta, diagnosis: REMEDIATION_PLACEHOLDER, keyTerms: [], competencyTarget: "", questions: [] }),
        schema: lessonPlanContentSchema,
        validationExtra: { durationMin: kase.expected.durationMin ?? 55 },
      };
    default:
      throw new Error(`مولد غير مدعوم في الـharness: ${String(kase.generator)}`);
  }
}

const REMEDIATION_PLACEHOLDER = {
  count: 0, avgMaxPoints: 20, criteriaAvgs: [], weakest: "", weakCount: 0, notes: [], assessmentTitle: "",
} as unknown as RemediationDiagnosis;

/* ═══════════ تشغيل الحالة (مع السلسلة عند الحاجة) ═══════════ */

interface ResolvedSetup {
  task: Parameters<typeof runDocumentGenerator>[0]["task"];
  documentType: Parameters<typeof runDocumentGenerator>[0]["documentType"];
  prompt: Parameters<typeof runDocumentGenerator>[0]["prompt"];
  schema: Parameters<typeof runDocumentGenerator>[0]["schema"];
  validationExtra: Parameters<typeof runDocumentGenerator>[0]["validationExtra"];
  /* F7 (P3.1): سقف الإخراج — محاكاة مسار الإنتاج */
  maxOutputTokens?: number;
}

async function awaitPrompt(p: ResolvedSetup["prompt"] | Promise<ResolvedSetup["prompt"]>): Promise<ResolvedSetup["prompt"]> {
  return p instanceof Promise ? await p : p;
}

async function buildPromptForResolved(kase: BenchmarkCase): Promise<ResolvedSetup> {
  const setup = buildPromptFor(kase);
  return { ...setup, prompt: await awaitPrompt(setup.prompt) };
}

/** مراقبة اختيارية (أداة P3 الحية): تلتقط مخرجات العقد الكاملة للتسجيل */
export interface BenchmarkRunInfo {
  data: unknown;
  validationPassed: boolean;
  issues: string[];
  provenance: { matchingStatus?: string; confidence?: number; sourceTitle?: string; model?: string; generator?: string };
  provider: string;
  model: string;
  latencyMs: number;
}

export async function runBenchmarkCase(
  kase: BenchmarkCase,
  opts: { run?: number; userId?: string; chainLessonId?: string; onRun?: (info: BenchmarkRunInfo) => void } = {},
): Promise<BenchmarkRunResult> {
  const started = Date.now();
  const run = opts.run ?? 1;
  const base: BenchmarkRunResult = {
    caseId: kase.id,
    version: kase.version,
    run,
    provider: "pending",
    model: "pending",
    generator: String(kase.generator),
    subject: kase.subject,
    grade: kase.grade,
    metrics: {
      structural: false,
      pedagogical: false,
      curriculumSource: false,
      assessmentIntegrity: null,
      bloomConsistency: null,
      provenance: false,
      reviewDetection: null,
    },
    bloomDisagreements: 0,
    needsReview: false,
    constraints: [],
    arabicSurface: arabicSurfaceChecks([]),
    latencyMs: 0,
  };

  try {
    /* سلسلة المعالجة: تصحيح ← تشخيص ← معالجة */
    if (kase.generator === "remediation" && kase.seed?.corrections && opts.chainLessonId) {
      /* 1) التصحيح عبر العقد */
      const corrSetup = await buildPromptForResolved({ ...kase, generator: "correction" });
      const corrRun = await runDocumentGenerator({
        ...corrSetup,
        userId: opts.userId ?? "bench-user",
        anchor: kase.anchor,
        input: kase.input,
      });
      /* 2) التشخيص الحتمي من النتائج (نفس مسار P1) */
      const diag = await resolveChainContext(opts.userId ?? "bench-user", {
        from: "results",
        id: opts.chainLessonId,
        target: "reassessment",
      });
      /* 3) المعالجة عبر العقد بالتشخيص الحقيقي */
      const remSetup = await buildPromptForResolved(kase);
      const diagnosis: RemediationDiagnosis = {
        count: kase.seed.corrections.length,
        avgMaxPoints: 20,
        criteriaAvgs: [
          { key: "relevanceScore", label: "الوجاهة", avg: 1.5, max: 5 },
          { key: "toolsScore", label: "الاستعمال السليم", avg: 3.5, max: 5 },
          { key: "coherenceScore", label: "الانسجام", avg: 3.25, max: 5 },
          { key: "masteryScore", label: "الإتقان", avg: 3.125, max: 5 },
        ],
        weakest: diag.weakestCriterion ?? "",
        weakCount: kase.seed.corrections.filter((s) => s.scores.reduce((a, b) => a + b, 0) / 20 < 0.5).length,
        notes: [],
        assessmentTitle: `تقويم ${kase.anchor.lessonTitle ?? ""}`,
      };
      const remPrompt = buildRemediationPrompt({
        meta: metaFor(kase),
        diagnosis,
        keyTerms: [],
        competencyTarget: "",
        questions: [],
      });
      const remRun = await runDocumentGenerator({
        task: remSetup.task,
        documentType: "remediation",
        prompt: remPrompt,
        schema: remSetup.schema,
        userId: opts.userId ?? "bench-user",
        anchor: kase.anchor,
        validationExtra: remSetup.validationExtra,
        input: kase.input,
      });

      const merged = finalizeResult(kase, base, remRun, {
        needsReview: remRun.validation.passed === false,
        weakest: diag.weakestCriterion,
        extraChecks: [
          ...checkConstraints({ ...kase, generator: "correction", expected: { ...kase.expected, constraints: ["correction-caps", "correction-total-consistent", "correction-feedback-present"] } }, corrRun.data as Record<string, unknown>, { needsReview: false }),
        ],
        texts: [JSON.stringify(remRun.data)],
        started,
      });
      return merged;
    }

    /* الحالة العامة: مولد واحد عبر العقد */
    const setup = await buildPromptForResolved(kase);
    const gen = await runDocumentGenerator({
      ...setup,
      userId: opts.userId ?? "bench-user",
      anchor: kase.anchor,
      input: kase.input,
    });
    opts.onRun?.({
      data: gen.data,
      validationPassed: gen.validation.passed,
      issues: gen.validation.issues,
      provenance: gen.provenance as BenchmarkRunInfo["provenance"],
      provider: gen.provider,
      model: gen.model,
      latencyMs: Date.now() - started,
    });
    return finalizeResult(kase, base, gen, {
      needsReview: !gen.validation.passed,
      texts: [JSON.stringify(gen.data)],
      started,
    });
  } catch (error) {
    return {
      ...base,
      metrics: { ...base.metrics, structural: false },
      error: error instanceof Error ? error.message.slice(0, 200) : String(error).slice(0, 200),
      latencyMs: Date.now() - started,
      provider: "error",
      model: "error",
    };
  }
}

function finalizeResult(
  kase: BenchmarkCase,
  base: BenchmarkRunResult,
  gen: DocumentGeneratorRun<unknown>,
  info: { needsReview: boolean; weakest?: string; extraChecks?: ConstraintCheck[]; texts: string[]; started: number },
): BenchmarkRunResult {
  const data = gen.data as Record<string, unknown>;
  const constraints = [
    ...checkConstraints(kase, data, {
      needsReview: info.needsReview,
      provenance: gen.provenance as { matchingStatus?: string },
      promptUsed: gen.promptUsed.user,
      weakest: info.weakest,
    }),
    ...(info.extraChecks ?? []),
  ];

  const isFault = Boolean(kase.fault);
  const provenanceOk =
    Boolean(gen.provenance) && (gen.provenance as { matchingStatus?: string }).matchingStatus === kase.expected.provenance.matchingStatus;
  const constraintIds = new Set(kase.expected.constraints);
  const integrityIds = ["points-total", "answers-present", "phases-sum-equals-duration", "correction-caps", "correction-total-consistent", "card-steps-sum-duration"];
  const integrityChecks = constraints.filter((x) => constraintIds.has(x.id) && integrityIds.includes(x.id));

  const bloomAudit = gen.validation.bloomAudit ?? [];
  const bloomDisagreements = bloomAudit.filter((b) => b.verdict !== "match").length;
  const bloomInRange = kase.expected.bloomRange
    ? bloomAudit.every((b) => b.heuristic === null || kase.expected.bloomRange!.includes(b.heuristic as BloomLevel))
    : null;

  return {
    ...base,
    provider: gen.provider,
    model: gen.model,
    metrics: {
      structural: true,
      pedagogical: gen.validation.passed,
      curriculumSource: provenanceOk,
      assessmentIntegrity: integrityChecks.length > 0 ? integrityChecks.every((x) => x.pass) : null,
      bloomConsistency: kase.expected.bloomRange ? bloomDisagreements === 0 && Boolean(bloomInRange) : bloomAudit.length > 0 ? bloomDisagreements === 0 : null,
      provenance: provenanceOk,
      reviewDetection: isFault
        ? constraints.find((x) => x.id.startsWith("fault-detected"))?.pass ?? false
        : !info.needsReview,
    },
    bloomDisagreements,
    needsReview: info.needsReview,
    constraints,
    arabicSurface: arabicSurfaceChecks(info.texts),
    latencyMs: Date.now() - info.started,
  };
}

/* ═══════════ الملخص والتقرير ═══════════ */

export interface BenchmarkSummary {
  totalCases: number;
  totalRuns: number;
  successful: number;
  correctlyFlagged: number;
  falsePositives: number;
  falseNegatives: number;
  schemaFailures: number;
  pedagogicalFailures: number;
  provenanceFailures: number;
  bloomDisagreements: number;
  constraintFailures: Record<string, number>;
}

export function summarize(results: BenchmarkRunResult[]): BenchmarkSummary {
  const byCase = new Map<string, BenchmarkRunResult[]>();
  for (const r of results) {
    const list = byCase.get(r.caseId) ?? [];
    list.push(r);
    byCase.set(r.caseId, list);
  }
  const kaseById = new Map(BENCHMARK_CASES.map((k) => [k.id, k]));
  const summary: BenchmarkSummary = {
    totalCases: byCase.size,
    totalRuns: results.length,
    successful: 0,
    correctlyFlagged: 0,
    falsePositives: 0,
    falseNegatives: 0,
    schemaFailures: 0,
    pedagogicalFailures: 0,
    provenanceFailures: 0,
    bloomDisagreements: 0,
    constraintFailures: {},
  };
  for (const [caseId, runs] of byCase) {
    const kase = kaseById.get(caseId)!;
    const stable = runs.every((r, i) => i === 0 || JSON.stringify(outcomeKey(r)) === JSON.stringify(outcomeKey(runs[0]!)));
    void stable;
    const first = runs[0]!;
    if (!first.metrics.structural) summary.schemaFailures += 1;
    if (!first.metrics.pedagogical && !kase.fault) summary.pedagogicalFailures += 1;
    if (!first.metrics.provenance) summary.provenanceFailures += 1;
    summary.bloomDisagreements += first.bloomDisagreements;
    if (kase.fault) {
      if (first.metrics.reviewDetection) summary.correctlyFlagged += 1;
      else summary.falseNegatives += 1;
    } else {
      if (first.metrics.reviewDetection === false) summary.falsePositives += 1;
      else summary.successful += 1;
    }
    for (const c of first.constraints) {
      if (!c.pass) summary.constraintFailures[c.id] = (summary.constraintFailures[c.id] ?? 0) + 1;
    }
  }
  return summary;
}

function outcomeKey(r: BenchmarkRunResult) {
  return {
    structural: r.metrics.structural,
    pedagogy: r.metrics.pedagogical,
    provenance: r.metrics.provenance,
    review: r.metrics.reviewDetection,
    constraints: r.constraints.map((c) => `${c.id}:${c.pass ? 1 : 0}`),
  };
}

/** ثبات النتائج بين التكرارات (repeatability) */
export function repeatabilityIssues(results: BenchmarkRunResult[]): string[] {
  const byCase = new Map<string, BenchmarkRunResult[]>();
  for (const r of results) {
    const list = byCase.get(r.caseId) ?? [];
    list.push(r);
    byCase.set(r.caseId, list);
  }
  const issues: string[] = [];
  for (const [caseId, runs] of byCase) {
    if (runs.length < 2) continue;
    const keys = runs.map(outcomeKey);
    if (keys.some((k) => JSON.stringify(k) !== JSON.stringify(keys[0]))) {
      issues.push(caseId);
    }
  }
  return issues;
}

/** تقرير Markdown — بيانات خام ومؤشرات منفصلة، بلا ترتيب ولا درجة كلية */
export function renderReportMarkdown(results: BenchmarkRunResult[]): string {
  const summary = summarize(results);
  const kaseById = new Map(BENCHMARK_CASES.map((k) => [k.id, k]));
  const yes = (b: boolean | null) => (b === null ? "—" : b ? "✓" : "✗");
  const lines: string[] = [];
  lines.push(`# تقرير الـPedagogical Benchmark الداخلي`);
  lines.push("");
  lines.push(`- إصدار الحالات: \`${BENCHMARK_VERSION}\``);
  lines.push(`- عدد الحالات: ${summary.totalCases} — إجمالي التشغيلات: ${summary.totalRuns}`);
  lines.push(`- **لا توجد درجة كلية ولا ترتيب نماذج — مؤشرات مستقلة فقط (غرض QA داخلي)**`);
  lines.push("");
  lines.push(`| Case | Generator | Subject | Grade | Schema | Pedagogy | Provenance | Bloom | Review detection |`);
  lines.push(`|---|---|---|---|---|---|---|---|---|`);
  for (const r of results.filter((x, i, arr) => arr.findIndex((y) => y.caseId === x.caseId) === i)) {
    const k = kaseById.get(r.caseId)!;
    const reviewCell =
      r.metrics.reviewDetection === null
        ? "—"
        : k.fault
          ? r.metrics.reviewDetection
            ? "✓ اكتُشف"
            : "✗ لم يُكتشف"
          : r.metrics.reviewDetection
            ? "✓ نظيف"
            : "✗ إشارة زائفة";
    lines.push(
      `| ${r.caseId}${k.fault ? " ⚠︎عطل" : ""} | ${r.generator} | ${k.subject} | ${k.grade} | ${yes(r.metrics.structural)} | ${yes(r.metrics.pedagogical)} | ${yes(r.metrics.provenance)} | ${r.bloomDisagreements} خلاف | ${reviewCell} |`,
    );
  }
  lines.push("");
  lines.push("## الملخص");
  lines.push("```text");
  lines.push(`Total cases: ${summary.totalCases}`);
  lines.push(`Successful (توليد سليم بلا إشارة زائفة): ${summary.successful}`);
  lines.push(`Correctly flagged (أعطال مكتشفة): ${summary.correctlyFlagged}`);
  lines.push(`False positives (سليم أُشير إليه خطأً): ${summary.falsePositives}`);
  lines.push(`False negatives (عطل لم يُكتشف): ${summary.falseNegatives}`);
  lines.push(`Schema failures: ${summary.schemaFailures}`);
  lines.push(`Pedagogical failures: ${summary.pedagogicalFailures}`);
  lines.push(`Provenance failures: ${summary.provenanceFailures}`);
  lines.push(`Bloom disagreements: ${summary.bloomDisagreements}`);
  lines.push(`Constraint failures: ${JSON.stringify(summary.constraintFailures)}`);
  lines.push("```");
  lines.push("");
  lines.push("## ملاحظات جودة اللغة (مؤشر منفصل)");
  const surfaces = results.map((r) => r.arabicSurface);
  lines.push("```text");
  lines.push(`Arabic ratio (min–max): ${Math.min(...surfaces.map((s) => s.arabicRatio))}–${Math.max(...surfaces.map((s) => s.arabicRatio))}`);
  lines.push(`Lam-alef inversions suspected: ${surfaces.some((s) => s.lamAlefSuspect) ? "نعم" : "لا"}`);
  lines.push(`Max top-word repetition: ${Math.max(...surfaces.map((s) => s.topWordRepetition))}`);
  lines.push(`${surfaces[0]?.note ?? ""}`);
  lines.push("```");
  return lines.join("\n");
}
