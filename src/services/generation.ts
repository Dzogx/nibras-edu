import { randomUUID } from "crypto";
import { getRepository } from "@/lib/data";
import { logger } from "@/lib/logger";
import { generateStructured } from "./ai";
import { methodologyProfileFor, levelDifferentiationNote } from "@/data/methodology-profiles";
import { enforceInspectorStandard } from "./inspector-enforce";
import { fieldExamTitle, repairExamPaper } from "./exam-source-pack";
import { officialDefinitionFromLearningElements, officialSentenceForTerm } from "./kb-memo";
import { CONCEPT_DEFINITIONS } from "@/data/concept-definitions";
import { teacherGlossaryDefinition } from "@/data/teacher-glossary";
import { computePlacement, matchingSlots } from "./placement";
import {
  buildObjectivesPrompt,
  buildLessonPlanPrompt,
  buildActiveCardPrompt,
  buildMindMapPrompt,
  buildActivitiesPrompt,
  buildAssessmentPrompt,
  buildRubricPrompt,
  buildSuggestPrompt,
  buildLearningSituationPrompt,
} from "@/prompts";
import { referenceDocumentSection } from "@/prompts/base";
import { pickBankTexts, bankTextsSection } from "@/lib/bank-texts";
import { varietyFindingsForReview } from "./exam-paper-variety";
/* PR-3b: قاعدة المعرفة تصل إلى المذكرة المطبوعة (نفس الخانات، محتوى رسمي أدقّ) */
import { getExtendedSituationForMeta } from "@/data/curriculum-map-lookup";
import {
  applyKnowledgeBaseToMemo,
  composeEntrySituation,
  kbConceptsOr,
  MAX_KEY_CONCEPTS,
  type KbMemoContext,
  type KbMemoReport,
} from "@/services/kb-memo";
/* PR-lazy-generation: المذكرة والأهداف فورًا، وباقي الموارد عند الطلب */
import {
  computePendingResources,
  stageEnabled,
} from "@/services/lazy-package";
import { leanStrategyProfile,
  objectivesSetSchema,
  quickSuggestSchema,
  quickSuggestionSchema,
  lessonPlanContentSchema,
  lessonPackageInputSchema,
  type LessonPackageInput,
  type LessonPlanContent,
  type ObjectivesSet,
  type QuickSuggestion,
} from "@/schemas/lesson";
import { activeCardContentSchema, type ActiveCardContent } from "@/schemas/active-learning";
import { mindMapContentSchema, type MindMapContent } from "@/schemas/mind-map";
import {
  activitiesContentSchema,
  activitiesInputSchema,
  type ActivitiesContent,
} from "@/schemas/activities";
import {
  assessmentContentSchema,
  assessmentInputSchema,
  type AssessmentContent,
} from "@/schemas/assessment";
import { rubricContentSchema, rubricInputSchema, type RubricContent } from "@/schemas/rubric";
import { validateLessonPlan } from "@/lib/validation/pedagogical";
import { buildKitFacts } from "./kit-content";
import { validateLessonPlanDoc } from "./pedagogical-spec";
import { isOfficialSituationTitle } from "./teacher-context";
import {
  runDocumentGenerator,
  applyPipelineMeta,
  localProvenance,
  type PedagogicalAnchor,
} from "./generator-pipeline";
import { chainStampInputSchema, type ChainStamp } from "@/schemas/chain";
import { buildCreativeSituationPrompt, creativeSituationSchema } from "@/prompts/creative-situation";
import type { LessonMeta } from "@/schemas/lesson";
import { applyClassContinuity, continuityPromptSection, loadClassContinuity } from "@/services/class-continuity";
import type { SituationExtended } from "@/schemas/curriculum";
import {
  checkReassessmentFocus,
  criterionKeyFromLabel,
  stampReassessmentFocus,
} from "@/services/reassessment-focus";
import { learningSituationContentSchema } from "@/schemas/learning-situation";


import { topStrategyForMeta, buildStrategyProfileContent } from "@/lib/strategies/recommend";
import { suggestedBankResources, bankCategoryLabels } from "@/data/resource-bank";
import { getAssessmentRule, getCombinedExamStructure } from "@/data/assessment-rules";
import { resourceTypeLabels, type ResourceType } from "@/schemas/common";
import type { GenerationStage } from "@/schemas/api";

/* ============================================================
 * منظّم التوليد — يبني الحزمة التعليمية الكاملة مرحلة بمرحلة
 * ============================================================ */

/** كل مخرج توليد يبدأ «مسودة» حتى يعتمده الأستاذ */
function asDraft<T extends Record<string, unknown>>(content: T): T {
  return { ...content, approval: { status: "draft" } };
}

export type StageReporter = (stage: GenerationStage, status: "running" | "done" | "skipped") => Promise<void> | void;

/** مرتكز السياق الموحد من بيانات الدرس — لا مولد يبني سياقه بنفسه */
function anchorFromMeta(meta: { level: string; subject: string; title: string; sequence?: string; unit?: string }): PedagogicalAnchor {
  return {
    level: meta.level,
    subject: meta.subject,
    lessonTitle: meta.sequence || meta.title,
    segment: meta.unit,
  };
}

/* P7 «الدرس أولًا»: ترشيح حتمي من طبيعة الدرس (بنك الـ34) — بلا نداء AI.
 * الأستاذ يفرض اختياره عبر strategyMode=manual، والقرار النهائي له دائمًا. */
function resolveStrategy(
  input: LessonPackageInput,
): { strategy: string; rationale: string } {
  if (input.strategyMode === "manual" && input.strategy && input.strategy !== "ai_choice") {
    return { strategy: input.strategy, rationale: "اختيار الأستاذ" };
  }
  const top = topStrategyForMeta({
    subject: input.meta.subject,
    level: input.meta.level,
    title: input.meta.title,
    sequence: input.meta.sequence,
    unit: input.meta.unit,
    situationKind: input.meta.situationKind,
    situationType: input.meta.situationType === "integration" ? "integration" : "learning",
  });
  return { strategy: top.strategy, rationale: top.rationale || "من طبيعة الوضعية" };
}

async function resolveObjectives(
  userId: string,
  input: LessonPackageInput,
  reference: string,
): Promise<ObjectivesSet> {
  if (input.objectivesMode === "manual") {
    const hasAny =
      input.objectives.cognitive.length + input.objectives.skill.length + input.objectives.affective.length > 0;
    if (hasAny) return input.objectives;
  }
  const prompt = buildObjectivesPrompt(input.meta);
  if (reference) prompt.user += reference;
  const result = await generateStructured({
    task: "objectives",
    prompt,
    schema: objectivesSetSchema,
    input: { meta: input.meta },
    userId,
  });
  return result.data;
}

/* ── الإبداع الافتراضي (قرار الأستاذ 2026-10-02): الوضعية المشكلة تُصمَّم
 * من سياق المذكرة (كفاءة/مفاهيم/سندات/مضامين/ولاية) لا تُنسخ منها؛ المذكرة
 * للاستئناس. سقوط كريم: إن تعذّر النموذج تبقى مذكرة الميدان وتُوسم memo-fallback. */
async function applyCreativeSituation(
  userId: string,
  meta: LessonMeta,
  kb: SituationExtended | null,
  plan: LessonPlanContent,
): Promise<void> {
  if (!kb || !plan.dailyMemo) return;
  if ((meta.situationOrigin ?? "creative") !== "creative") {
    plan.situationOrigin = "memo";
    return;
  }
  try {
    const res = await generateStructured({
      task: "creative_situation",
      prompt: buildCreativeSituationPrompt(meta, kb),
      schema: creativeSituationSchema,
      input: { meta },
      userId,
    });
    plan.dailyMemo.entrySituation = composeEntrySituation({
      global: res.data.global,
      partial: res.data.partial,
    });
    plan.situationOrigin = "creative";
  } catch {
    plan.situationOrigin = "memo-fallback";
  }
}

export interface GeneratedPackage {
  lessonId: string;
  strategy: string;
  created: ResourceType[];
  /** موارد طُلبت وأُجِّلت للتوليد عند الطلب (التوليد الكسول) */
  pending?: string[];
  plan?: LessonPlanContent;
  activeCard?: ActiveCardContent;
  mindMap?: MindMapContent;
  activities?: ActivitiesContent;
  formative?: AssessmentContent;
  exam?: AssessmentContent;
  rubric?: RubricContent;
}

/** توليد الحزمة الكاملة مع تقارير المراحل */
export async function generateLessonPackage(
  userId: string,
  input: unknown,
  report: StageReporter,
): Promise<GeneratedPackage> {
  const parsed = lessonPackageInputSchema.parse(input);
  /* التوليد الكسول: ما يُؤجَّل يُسجَّل منتظرًا في الدرس، فتُميّز الواجهة
     بين «لم يُطلب» و«منتظر». المذكرة والأهداف تبقى فورية. */
  const lazyPackage = parsed.lazy;
  const pendingResources = computePendingResources(parsed.resources, lazyPackage);
  const repo = await getRepository();
  const reference = referenceDocumentSection(parsed.documentContext);

  /* بنك نصوص السندات: النصوص الملائمة تُحقن تلقائيًا (مستوى + مادة) */
  let bankSection = "";
  try {
    const bankDocs = await repo.listBankTexts(userId);
    bankSection = bankTextsSection(pickBankTexts(bankDocs, parsed.meta));
  } catch {
    /* بنك النصوص غير مهيأ بعد — التوليد يستمر بدونه */
  }

  await report("analyze", "running");
  // إنشاء سجل الدرس أولًا (يبقى حتى عند الفشل الجزئي)
  /* ربط التحضير بالتوزيع السنوي والجدول الأسبوعي (حتمي) */
    const teacherTimetable =
      typeof repo.getProfile === "function"
        ? await repo
            .getProfile(userId)
            .then((p) => ((p as { settings?: Record<string, unknown> } | null)?.settings?.timetable as { slots?: unknown[] } | undefined)?.slots ?? [])
            .catch(() => [])
        : [];
    const ttSlots = (teacherTimetable as { section: string; subject: string; day: number; startTime: string; endTime: string; room?: string }[]) ?? [];
    const buildPlacement = (parsedInput: typeof parsed, _uid: string) => {
      const chosen = parsedInput.placement;
      const auto = computePlacement(parsedInput.meta, ttSlots);
      if (!chosen) return auto;
      const slot = matchingSlots(parsedInput.meta, ttSlots).find(
        (s2) => s2.section === chosen.section && s2.startTime === chosen.startTime && s2.day === chosen.day,
      );
      return { ...(auto ?? {}), ...(slot ? { section: slot.section, day: slot.day, startTime: slot.startTime, endTime: slot.endTime, room: slot.room } : {}) };
    };
    const placementAuto = buildPlacement(parsed, userId);

  const lesson = await repo.createLesson(userId, {
    title: parsed.meta.title,
    meta: { ...parsed.meta, engine: parsed.engine, placement: placementAuto },
    status: "generating",
  });
  await report("analyze", "done");

  // حفظ الوثيقة المرجعية مع الدرس (أساس مسار RAG لاحقًا)
  if (parsed.documentContext?.text) {
    await repo
      .addLessonDocument(userId, lesson.id, {
        fileName: parsed.documentContext.fileName,
        text: parsed.documentContext.text,
      })
      .catch(() => undefined);
  }

  try {
    /* ══ المرحلة الأولى: الأهداف + الاستراتيجية بالتوازي ══
       كلتاهما تعتمدان على معطيات الوضعية فقط — لا إحداهما على الأخرى */
    await report("objectives", "running");
    await report("strategy", "running");
    const [objectives, strategyPick] = await Promise.all([
      resolveObjectives(userId, parsed, reference),
      Promise.resolve(resolveStrategy(parsed)),
    ]);
    const strategy = strategyPick.strategy;
    const strategyRationale = strategyPick.rationale;
    await repo.updateLesson(userId, lesson.id, { objectives, strategy });
    await report("objectives", "done");
    await report("strategy", "done");

    const created: ResourceType[] = [];
    const result: GeneratedPackage = { lessonId: lesson.id, strategy, created };
    const stageErrors: string[] = [];

    /* ══ المرحلة الثانية: كل موارد الحزمة بالتوازي ══
       كانت الموارد تُولَّد واحدة تلو الأخرى فيبلغ الزمن الكلي دقائق طويلة
       وتُنهك مهلة الدالة (Gateway Timeout)؛ الآن يتحدد الزمن الكلي بأبطأ
       مورد واحد فقط. وكل مورد يُحفظ لحظة اكتماله، وفشل مورد واحد لا
       يُسقط الحزمة — يُسجَّل وتبقى البقية متاحة للتوليد الفردي. */
    const runStage = async (stage: GenerationStage, enabled: boolean, run: () => Promise<void>) => {
      if (!enabled) {
        await report(stage, "skipped");
        return;
      }
      await report(stage, "running");
      try {
        await run();
        await report(stage, "done");
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        stageErrors.push(`${stage}: ${message}`);
        logger.error("package stage failed", { stage, message: message.slice(0, 300) });
        try {
          await report(stage, "skipped");
        } catch {
          /* التقدم إرشادي — لا يوقف المسار */
        }
      }
    };

    const stages: Promise<void>[] = [];
    let planForLater: LessonPlanContent | null = null;
    /* PR-3b: تقرير توصيل قاعدة المعرفة بالمذكرة — يُقرأ في provenance والتحقق */
    let kbMemoReport: KbMemoReport | null = null;
    /* P7: معرفا المذكرة والبطاقة — يُختم النسب بينهما بعد اكتمال المراحل */
    let planResourceId: string | null = null;
    let activeCardResourceId: string | null = null;

    /**
     * البناء المحلي المؤرَّض — مذكرة من بنية مذكرات الميدان في أقل من ثانية.
     * تستعمل حين تجد مذكرة مطابقة (الغالبية الساحقة) — الـAI للتحسين فقط.
     */
    async function buildLocalGroundedPlan(
      meta: typeof parsed.meta,
      strat: string,
      objs: typeof objectives,
      comp: typeof parsed.competency,
      facts: ReturnType<typeof buildKitFacts>,
      /* PR-3b: الوضعية الموسّعة بالمفتاح الرباعي (أو null إن لم توجد/لم تُثْرَ) */
      kb: SituationExtended | null,
    ): Promise<LessonPlanContent | null> {
      const body = facts.memoBody;
      if (!body || (!body.launch && body.blocks.length === 0 && !facts.sourceExcerpt)) return null;
      const { lessonPlanDemo } = await import("@/lib/ai/demo-engine");
      const { buildStrategyProfileContent } = await import("@/lib/strategies/recommend");

      const realComp = { ...comp };
      /* P6: تنظيف نصوص الكفاءة من بقايا OCR وتوحيد الفراغات — قبل العرض */
      const cleanTxt = (x: string | undefined | null): string =>
        (x ?? "").replace(/\s+/g, " ").replace(/[.،؛:]$/, "").trim();
      /* P9-FIX: الكفاءة المستهدفة = الكفاءة الشاملة الكاملة (لا تُقص)
         الكفاءة الختامية القصيرة تذهب إلى components وليس target */
      const globalCompFull = cleanTxt(body.globalCompetency);
      const finalCompShort = cleanTxt(body.finalCompetency) || cleanTxt(facts.competency);
      const finalCompetencyData = globalCompFull.length >= 40 ? globalCompFull : finalCompShort;
      if (finalCompetencyData.length >= 15) realComp.target = finalCompetencyData;
      /* P6: مكونات الكفاءة والكفاءات الختامية والمعارف — من المذكرة الرسمية، لا فراغات */
      const globalComp = globalCompFull;
      const clusterTxt = cleanTxt(body.cluster);
      if (clusterTxt.length >= 10 && (realComp.components ?? []).length === 0) {
        realComp.components = [clusterTxt];
      }
      /* P9-FIX: الكفاءة الختامية كاملة — بلا قص */
      if (globalComp.length >= 20 && (realComp.finals ?? []).length === 0) {
        realComp.finals = [globalComp];
      }
      /* PR-3b: مفاهيم قاعدة المعرفة نظيفة (لا تقطيع عنوان ولا بقايا OCR) */
      const groundedConcepts = kbConceptsOr(kb, facts.concepts);
      if (groundedConcepts.length > 0 && (realComp.knowledgeResources ?? []).length === 0) {
        realComp.knowledgeResources = groundedConcepts.slice(0, MAX_KEY_CONCEPTS);
      }

      const plan = lessonPlanDemo({ meta, objectives: objs, competency: realComp, strategy: strat });
      /* معيار المفتش 2026-10-04: الأولوية للمصادر الرسمية ثم الفرض الموحد */
      plan.competencyGlobal = globalComp;
      plan.competencyFinal = finalCompShort;
      enforceInspectorStandard(plan, meta, cleanTxt(body.launch));
      plan.placement = placementAuto;
      /* P7: سطر الربط فقط — التفاصيل في بطاقة الاستراتيجية المستقلة */
      plan.strategyProfile = leanStrategyProfile(
        buildStrategyProfileContent(strat, {
          subject: meta.subject,
          level: meta.level,
          title: meta.title,
          sequence: meta.sequence,
          unit: meta.unit,
        }).name,
        strategyRationale,
      );

      if (!plan.dailyMemo) {
        plan.dailyMemo = {
          competencyComponent: "",
          product: "",
          entrySituation: "",
          partialSituations: [],
          instructions: [],
          integrationSituation: "",
        };
      }
      const dm = plan.dailyMemo;

      /* الوضعية الانطلاقية: من المذكرة الأصلية أو الوضعية المرجعية */
      const launch = body.launch || facts.sourceExcerpt;
      if (launch && launch.length > 30) dm.entrySituation = launch.slice(0, 500);

      /* التعليمات بسندها ومضامينها — من المذكرة الأصلية */
      if (body.blocks.length > 0) {
        dm.instructions = body.blocks.map((blk) => ({
          text: blk.instruction,
          sources: blk.source || "سندات المذكرة المرجعية",
          knowledge: blk.content,
          concepts: facts.concepts.slice(0, 3),
          indicators: body.cluster || "",
        }));
        dm.partialSituations = body.blocks.map((blk) => blk.instruction);
      }

      if (body.cluster) dm.competencyComponent = body.cluster;
      if (body.globalCompetency) {
        dm.product = dm.product || "الأثر الكتابي (من المذكرة الأصلية)";
      }

      /* P6: واجب منزلي مُأرَّض بالمفاهيم الفعلية (لا غياب) */
      const planWithHomework = plan as { homework?: string };
      if (!planWithHomework.homework && groundedConcepts.length > 0) {
        planWithHomework.homework = `تثبيت المصطلحات الأساسية (${groundedConcepts.slice(0, 3).join("، ")}) في الدفتر، وإنجاز تمارين التقويم المرحلي.`;
      }

      /* المفاهيم — PR-8: التعريفات تُشتق فقط من learningElements الرسمي في مسار
         قاعدة المعرفة (kbKeyTerms)؛ مسار البنك/AI هنا يتركها فارغة بلا اختلاق،
         والأثراء 144/144 يجعل مسار KB هو الغالب دائمًا. */
      if (facts.concepts.length >= 2) {
        /* التعريفات: رسمية من learningElements أولًا، ثم تعريف النموذج إن وجد — بلا اختلاق */
        const kbSit = getExtendedSituationForMeta(parsed.meta);
        const modelDefs = new Map(
          (plan.keyTerms ?? []).filter((k) => k.definition).map((k) => [k.term, k.definition]),
        );
        plan.keyTerms = facts.concepts.slice(0, MAX_KEY_CONCEPTS).map((term) => ({
          term,
          definition:
            (kbSit ? officialDefinitionFromLearningElements(term, kbSit.learningElements) : "") ||
            (kbSit ? officialSentenceForTerm(term, kbSit.learningElements) : "") ||
            teacherGlossaryDefinition(term, parsed.meta.subject) ||
            CONCEPT_DEFINITIONS[term]?.definition ||
            modelDefs.get(term) ||
            "",
        }));
      }

      /* P6: إدراج الوضعية والوثائق الفعلية من المذكرة الرسمية في مراحل السير
             بدل القالب العام — الأستاذ يرى سند درسه الحقيقي */
      const launchClean = cleanTxt(launch);
      const firstBlock = body.blocks[0];
      for (const ph of plan.phases ?? []) {
        const title = String(ph.title ?? "");
        if (/انطلاق|تمهيد|وضعية/i.test(title) && launchClean.length > 40) {
          ph.activity = `وضعية الانطلاق من المذكرة الرسمية: «${launchClean.slice(0, 220)}${launchClean.length > 220 ? "…" : ""}»`;
          if (firstBlock?.source) {
            ph.tools = [...new Set([...(ph.tools ?? []), `السند: ${firstBlock.source}`])];
          }
        }
        if (/بناء التعلمات|بناء/.test(title) && firstBlock) {
          const blkContent = cleanTxt(firstBlock.content).slice(0, 180);
          ph.activity = `${firstBlock.instruction}${firstBlock.source ? ` (السند: ${firstBlock.source})` : ""}${blkContent ? ` — ${blkContent}${firstBlock.content && cleanTxt(firstBlock.content).length > 180 ? "…" : ""}` : ""}`;
        }
      }

      /* بنك السندات */
      plan.bankResources = suggestedBankResources({
        level: meta.level,
        subject: meta.subject,
        title: meta.sequence || meta.title,
        count: 5,
      }).map((r) => ({
        title: r.title,
        url: r.url,
        description: r.description,
        category: bankCategoryLabels[r.category]?.label ?? "",
      }));

      /* ── PR-3b: قاعدة المعرفة أولى من البنك القديم ──────────────────────
         نفس خانات dailyMemo الستة، نفس الترتيب — إسناد قيم فقط (P9 محفوظة).
         كل خانة غاب مصدرها في KB تبقى على البنك القديم (fallback). */
      const kbCtx: KbMemoContext = {
        definitions: facts.definitions,
        bankBlocks: (body.blocks ?? []).map((b) => ({
          instruction: b.instruction ?? "",
          source: b.source ?? "",
          content: b.content ?? "",
        })),
        cluster: body.cluster ?? "",
        subject: meta.subject,
        bankSourceLabel: facts.sourceLabel,
      };
      kbMemoReport = applyKnowledgeBaseToMemo(plan, kb, kbCtx);
      await applyCreativeSituation(userId, meta, kb, plan);

      return plan;
    }

    /* المذكرة */

    /* المذكرة — المحرك المحلي المؤرَّض أولًا (< 1 ثانية)، AI للوضعيات بلا مذكرة مطابقة */
    const memoFactsEarly = buildKitFacts(
      parsed.meta.level,
      parsed.meta.subject,
      parsed.meta.sequence || parsed.meta.title,
      parsed.meta.unit,
    );
    stages.push(
      runStage("plan", parsed.resources.lessonPlan, async () => {
        /* مسار البرق: بنية المذكرة الأصلية جاهزة والوضعية رسمية؟ خذها فورًا.
           الوضعيات غير الرسمية لا ترث مذكرة وضعية شقيقة بصمت — تمضي
           في مسار AI (مع تحذير المراجعة) وإن شحّت تعليماتها رُكّبت فوقها. */
        /* إغلاق الحلقة (قرار الأستاذ): آخر معالجة/تشخيص للقسم من المخزن الدائم */
        const classContinuity = await loadClassContinuity(userId, parsed.meta, repo);
        const isOfficial = isOfficialSituationTitle(
          parsed.meta.level,
          parsed.meta.subject,
          parsed.meta.sequence || parsed.meta.title,
        );
        /* PR-3b: الوضعية الموسّعة بالمفتاح الرباعي — مطابقة حرفية، لا includes() */
        const kbSituation = getExtendedSituationForMeta(parsed.meta);
        const localPlan =
          parsed.engine === "local" && isOfficial
            ? await buildLocalGroundedPlan(
                parsed.meta,
                strategy,
                objectives,
                parsed.competency,
                memoFactsEarly,
                kbSituation,
              )
            : null;
        if (localPlan) {
          applyClassContinuity(localPlan, classContinuity);
          localPlan.pedagogicalScore = validateLessonPlan(localPlan);
          /* المولد المحلي يخضع لنفس تحقق العقد — لا استثناء للمسار السريع */
          const localValidation = validateLessonPlanDoc(
            {
              phases: localPlan.phases?.map((ph) => ({ durationMin: ph.durationMin ?? 0 })) ?? [],
              dailyMemo: localPlan.dailyMemo as { entrySituation?: string; instructions?: { sources?: string; knowledge?: string }[] } | undefined,
            },
            parsed.meta.durationMin,
            { singleInstructionExpected: parsed.meta.situationType === "integration" },
          );
          const planContent = localPlan as unknown as Record<string, unknown>;
          /* PR-3b: عنوان المصدر من المفتاح الرباعي (sourceRef الرسمي)،
             وحارس ضد خلط المواد: إن تناقضت تسمية البنك مع مادة الدرس
             فلا ندّعي مصدرًا لا نملكه → تنزل الدرجة إلى probable_needs_review. */
          const kbTitle = kbMemoReport?.sourceTitleFromKb ?? "";
          const labelContradicts = kbMemoReport?.labelContradictsSubject ?? false;
          const grounded = kbTitle ? true : memoFactsEarly.found && !labelContradicts;
          planContent.provenance = localProvenance("lesson_plan", {
            sourceTitle: kbMemoReport?.sourceTitle ?? memoFactsEarly.sourceLabel,
            sourceLocation: parsed.meta.unit ?? "",
            matchingStatus: grounded && isOfficial ? "confirmed" : "probable_needs_review",
            confidence: grounded && isOfficial ? 0.95 : 0.6,
          });
          /* P6: سجل تحقق كامل بنفس شكل العقد — تقرأه دورة الحياة والواجهة */
          planContent.validation = {
            state: localValidation.passed ? "validated" : "needs_review",
            checkedAt: new Date().toISOString(),
            checkedBy: "local_grounded",
            score: localValidation.score,
            issues: localValidation.issues,
            /* PR-3b: توزيع Bloom المرجعي سطرٌ معلوماتي حتمي — لا إسقاط على
               الأهداف بلا مطابقة (المطابقة الغامضة ممنوعة)، فبقي هنا مرجعًا */
            suggestions: [
              ...(localValidation.suggestions ?? []),
              ...(kbMemoReport?.bloomNote ? [kbMemoReport.bloomNote] : []),
            ],
          };
          if (!localValidation.passed) {
            planContent.needsReview = true;
            planContent.validationIssues = localValidation.issues;
            planContent.validationScore = localValidation.score;
          }
          const localPlanRes = await repo.createResource(userId, {
            id: randomUUID(),
            lessonId: lesson.id,
            userId,
            type: "lesson_plan",
            kind: null,
            title: `مذكرة: ${parsed.meta.sequence || parsed.meta.title}`,
            content: asDraft(planContent as typeof localPlan),
            isFavorite: false,
            tags: [],
          });
          planResourceId = localPlanRes.id;
          created.push("lesson_plan");
          planForLater = localPlan;
          return;
        }

        /* مسار AI: للوضعيات التي لا مذكرة مطابقة لها (نادر) — عبر عقد التوليد */
        const { dailyMemoFallback } = await import("@/lib/ai/demo-engine");
        const planPrompt = await buildLessonPlanPrompt({
          meta: parsed.meta,
          objectives,
          competency: parsed.competency,
          strategy,
          methodology: methodologyProfileFor(parsed.meta.subject),
          levelNote: levelDifferentiationNote(parsed.meta.level),
        });
        if (reference) planPrompt.user += reference;
        if (bankSection) planPrompt.user += bankSection;
        if (classContinuity) planPrompt.user += continuityPromptSection(classContinuity);
        const planRun = await runDocumentGenerator({
          task: "lesson_plan",
          documentType: "lesson_plan",
          prompt: planPrompt,
          schema: lessonPlanContentSchema,
          input: { meta: parsed.meta, objectives, competency: parsed.competency, strategy },
          userId,
          anchor: anchorFromMeta(parsed.meta),
          validationExtra: { durationMin: parsed.meta.durationMin },
          /* التعزيز الحتمي داخل العقد قبل التحقق: سندات المذكرة والبنك والدرجات */
          postProcess: (raw) => {
            const plan = raw as LessonPlanContent;
            enforceInspectorStandard(plan, parsed.meta, memoFactsEarly.memoBody?.launch ?? "");
            plan.placement = placementAuto;
            /* P7 «الدرس أولًا»: strategyProfile خفيف دائمًا — سطر الربط لا شرح.
               (ما يولده المزود من شرح يُستبدل حتميًا — البطاقة المستقلة تحمله) */
            plan.strategyProfile = leanStrategyProfile(
              plan.strategyProfile?.name ||
                buildStrategyProfileContent(strategy, {
                  subject: parsed.meta.subject,
                  level: parsed.meta.level,
                  title: parsed.meta.title,
                  sequence: parsed.meta.sequence,
                  unit: parsed.meta.unit,
                }).name,
              strategyRationale,
            );
            // أضمن المذكرة اليومية الرسمية (وضعيات مشكلة + جدول التعليمات) عند إغفالها
            if (!plan.dailyMemo || (!plan.dailyMemo.entrySituation && plan.dailyMemo.instructions.length === 0)) {
              plan.dailyMemo = dailyMemoFallback(parsed.meta, strategy);
            }
            /* صمام الميدان: إن خرجت التعليمات بلا سندات ولا مضامين معرفية
               (نموذج مهذار أو سقوط لقوالب المحرك) نراكبها ببنية المذكرة الأصلية:
               تعليمات حقيقية بسندها ومضامينها — لا تُقبل مذكرة فارغة */
            const memoFacts = buildKitFacts(
              parsed.meta.level,
              parsed.meta.subject,
              parsed.meta.sequence || parsed.meta.title,
              parsed.meta.unit,
            );
            const memoBody = memoFacts.memoBody;
            if (memoBody && (memoBody.blocks.length > 0 || memoBody.launch || memoFacts.sourceExcerpt)) {
              if (!plan.dailyMemo) {
                plan.dailyMemo = {
                  competencyComponent: memoBody.cluster ?? "",
                  product: "",
                  entrySituation: "",
                  partialSituations: [],
                  instructions: [],
                  integrationSituation: "",
                };
              }
              const dm = plan.dailyMemo;
              const weakInstructions =
                dm.instructions.length === 0 ||
                dm.instructions.filter((i) => (i.sources ?? "").trim().length > 0 && (i.knowledge ?? "").trim().length > 0)
                  .length === 0;
              if (weakInstructions && memoBody.blocks.length > 0) {
                dm.instructions = memoBody.blocks.map((blk) => ({
                  text: blk.instruction,
                  sources: blk.source || "سندات المذكرة المرجعية",
                  knowledge: blk.content,
                  concepts: memoFacts.concepts.slice(0, 3),
                  indicators: memoBody.cluster || "",
                }));
              }
              if (!dm.entrySituation || dm.entrySituation.trim().length < 40) {
                dm.entrySituation = memoBody.launch || memoFacts.sourceExcerpt || dm.entrySituation;
              }
              if (!dm.competencyComponent && memoBody.cluster) dm.competencyComponent = memoBody.cluster;
            }
            // إرفاق السندات الحقيقية المقترحة من بنك الزملاء (حتمي — لا يولدها النموذج)
            plan.bankResources = suggestedBankResources({
              level: parsed.meta.level,
              subject: parsed.meta.subject,
              title: parsed.meta.sequence || parsed.meta.title,
              count: 5,
            }).map((r) => ({
              title: r.title,
              url: r.url,
              description: r.description,
              category: bankCategoryLabels[r.category]?.label ?? "",
            }));
            /* ── PR-3c: قاعدة المعرفة تصل إلى المسار الثاني أيضًا ──────────
               بلا هذا، وضعيات الإدماج الكلي (36 من 144) التي لا مذكرة لها في
               البنك القديم تسقط إلى مسار AI/القوالب فلا ترى الإثراء إطلاقًا،
               ويبقى عنوان مصدرها عرضة لخلط المواد. نفس الوحدة النقية، نفس
               الخانات، نفس قواعد الأولوية وfallback. */
            kbMemoReport = applyKnowledgeBaseToMemo(plan, kbSituation, {
              definitions: memoFacts.definitions,
              bankBlocks: (memoBody?.blocks ?? []).map((b) => ({
                instruction: b.instruction ?? "",
                source: b.source ?? "",
                content: b.content ?? "",
              })),
              cluster: memoBody?.cluster ?? "",
              subject: parsed.meta.subject,
              bankSourceLabel: memoFacts.sourceLabel,
            } satisfies KbMemoContext);

            plan.pedagogicalScore = validateLessonPlan(plan);
            return plan as unknown as typeof raw;
          },
        });
        const plan = planRun.data as LessonPlanContent;
        /* المفاهيم في مسار AI أيضًا: تعريفات رسمية أو مقتبسة من المذكرة — لا مضامين هزيلة (قرار الأستاذ) */
        if (memoFactsEarly.concepts.length >= 2) {
          const kbSitAi = getExtendedSituationForMeta(parsed.meta);
          const modelDefsAi = new Map(
            (plan.keyTerms ?? []).filter((k) => k.definition).map((k) => [k.term, k.definition]),
          );
          plan.keyTerms = memoFactsEarly.concepts.slice(0, MAX_KEY_CONCEPTS).map((term) => ({
            term,
            definition:
              (kbSitAi ? officialDefinitionFromLearningElements(term, kbSitAi.learningElements) : "") ||
              (kbSitAi ? officialSentenceForTerm(term, kbSitAi.learningElements) : "") ||
              teacherGlossaryDefinition(term, parsed.meta.subject) ||
              CONCEPT_DEFINITIONS[term]?.definition ||
              modelDefsAi.get(term) ||
              "",
          }));
        }
        await applyCreativeSituation(userId, parsed.meta, kbSituation, plan);
        applyClassContinuity(plan, classContinuity);
        const planContent = plan as unknown as Record<string, unknown>;
        /* PR-3c: عنوان المصدر من المفتاح الرباعي إن كانت الوضعية مُثراة،
           وحارس خلط المواد في هذا المسار أيضًا — فلا تُدّعى مذكرة جغرافيا
           مصدرًا لدرس تاريخ. وعند التناقض بلا بديل: عنوان فارغ ودرجة أنزل
           (لا ندّعي مصدرًا لا نملكه). */
        const runProv = (planRun.provenance ?? {}) as Record<string, unknown>;
        const kbTitleAi = kbMemoReport?.sourceTitleFromKb ?? "";
        const contradictsAi = kbMemoReport?.labelContradictsSubject ?? false;
        planContent.provenance = {
          ...runProv,
          sourceTitle:
            kbTitleAi || (contradictsAi ? "" : String(runProv.sourceTitle ?? "")),
          matchingStatus:
            contradictsAi && !kbTitleAi
              ? "probable_needs_review"
              : runProv.matchingStatus,
        };
        if (!planRun.validation.passed) {
          planContent.needsReview = true;
          planContent.validationIssues = planRun.validation.issues;
          planContent.validationScore = planRun.validation.score;
        }
        const aiPlanRes = await repo.createResource(userId, {
          id: randomUUID(),
          lessonId: lesson.id,
          userId,
          type: "lesson_plan",
          kind: null,
          title: `مذكرة: ${plan.meta.title}`,
          content: asDraft(plan),
          isFavorite: false,
          tags: [],
        });
        planResourceId = aiPlanRes.id;
        result.plan = plan;
        created.push("lesson_plan");
      }),
    );

    /* النتيجة تربط المذكرة المحلية بعد اكتمال المراحل كلها (كان الربط
       يجري قبل بدء المراحل فلا يُرى أثره — خلل صامت قديم) */

    /* الأنشطة */
    stages.push(
      runStage(
        "activities",
        stageEnabled(lazyPackage, parsed.resources.activities),
        async () => {
        const activitiesPrompt = buildActivitiesPrompt({
          meta: parsed.meta,
          options: activitiesInputSchema.parse({}),
        });
        if (reference) activitiesPrompt.user += reference;
        if (bankSection) activitiesPrompt.user += bankSection;
        const run = await runDocumentGenerator({
          task: "activities",
          documentType: "activity",
          prompt: activitiesPrompt,
          schema: activitiesContentSchema,
          input: { meta: parsed.meta, objectives, options: { count: 4, difficulty: "medium" } },
          userId,
          anchor: anchorFromMeta(parsed.meta),
        });
        await repo.createResource(userId, {
          id: randomUUID(),
          lessonId: lesson.id,
          userId,
          type: "activities",
          kind: null,
          title: `أنشطة: ${parsed.meta.title}`,
          content: asDraft(applyPipelineMeta(run.data as Record<string, unknown>, run)),
          isFavorite: false,
          tags: [],
        });
        result.activities = run.data;
        created.push("activities");
      }),
    );

    /* بطاقة التعلم النشط */
    stages.push(
      runStage(
        "active_card",
        stageEnabled(lazyPackage, parsed.resources.activeCard),
        async () => {
        const cardObjective =
          objectives.skill[0]?.text ?? objectives.cognitive[0]?.text ?? "";
        const cardPrompt = buildActiveCardPrompt({
          meta: parsed.meta,
          strategy,
          objective: cardObjective,
        });
        const run = await runDocumentGenerator({
          task: "active_card",
          documentType: "active_learning_strategy",
          prompt: cardPrompt,
          schema: activeCardContentSchema,
          input: {
            meta: parsed.meta,
            strategy,
            objective: cardObjective,
          },
          userId,
          anchor: anchorFromMeta(parsed.meta),
        });
        /* تصميم 2026-10-10: ربط البطاقة بوضعية الدرس — جملة الاقتباس من
           وثيقة المذكرة المحفوظة نفسها (لا توليد جديد) */
        const cardData = run.data as Record<string, unknown>;
        if (!String(cardData.situationRef ?? "").trim()) {
          const plans = await repo
            .listResources(userId, { lessonId: lesson.id, types: ["lesson_plan"] })
            .catch(() => []);
          const launch = String((plans[0]?.content as Record<string, unknown> | undefined)?.segmentLaunchSituation ?? "").trim();
          if (launch) cardData.situationRef = launch.slice(0, 160);
        }
        /* P7: يُختم النسب بعد اكتمال المراحل (المراحل متوازية — الختم هنا سباق) */
        const cardRes = await repo.createResource(userId, {
          id: randomUUID(),
          lessonId: lesson.id,
          userId,
          type: "active_card",
          kind: null,
          title: `بطاقة تعلم نشط: ${parsed.meta.title}`,
          content: asDraft(applyPipelineMeta(cardData, run)),
          isFavorite: false,
          tags: [],
        });
        activeCardResourceId = cardRes.id;
        result.activeCard = run.data;
        created.push("active_card");
      }),
    );

    /* التقويم: تكويني + فرض كتابي (بالتوازي) */
    stages.push(
      runStage(
        "assessment",
        stageEnabled(lazyPackage, parsed.resources.formative || parsed.resources.exam),
        async () => {
        const inner: Promise<void>[] = [];

        if (parsed.resources.formative) {
          inner.push(
            (async () => {
              const formativeOptions = {
                kind: "formative" as const,
                questionCount: 5,
                totalPoints: 10,
                durationMin: 15,
              };
              const formativePrompt = await buildAssessmentPrompt({
                meta: parsed.meta,
                options: assessmentInputSchema.parse(formativeOptions),
              });
              if (reference) formativePrompt.user += reference;
              if (bankSection) formativePrompt.user += bankSection;
              const run = await runDocumentGenerator({
                task: "assessment",
                documentType: "formative",
                prompt: formativePrompt,
                schema: assessmentContentSchema,
                input: {
                  meta: parsed.meta,
                  objectives,
                  options: formativeOptions,
                },
                userId,
                anchor: anchorFromMeta(parsed.meta),
                /* التقويم التكويني داخل الحزمة قصير (10ن) — يُقاس على سقفه المعلن لا على 20 */
                validationExtra: { expectedPoints: formativeOptions.totalPoints },
                /* F7 (P3.1): النماذج الاستدلالية تستهلك رموز التفكير قبل JSON —
                   أكبر مخطط (تقويم) يحتاج سقفًا أعلى (النموذج يدعم 65536) */
                maxOutputTokens: 32000,
              });
              const formData = applyPipelineMeta(
                { ...(run.data as Record<string, unknown>), kind: "formative" },
                run,
              );
              await repo.createResource(userId, {
                id: randomUUID(),
                lessonId: lesson.id,
                userId,
                type: "assessment",
                kind: "formative",
                title: `تقويم تكويني: ${parsed.meta.title}`,
                content: asDraft(formData),
                isFavorite: false,
                tags: [],
              });
              result.formative = run.data;
              created.push("assessment");
            })(),
          );
        }

        if (parsed.resources.exam) {
          inner.push(
            (async () => {
              const examRule = getAssessmentRule(parsed.meta.level, parsed.meta.subject);
              const examOptions = {
                kind: "exam" as const,
                questionCount: examRule.blueprint.part1MaxQuestions + 1,
                totalPoints: examRule.subjectPoints,
                durationMin: examRule.durationMin,
              };
              const examPrompt = await buildAssessmentPrompt({
                meta: parsed.meta,
                options: assessmentInputSchema.parse(examOptions),
              });
              if (reference) examPrompt.user += reference;
              if (bankSection) examPrompt.user += bankSection;
              const run = await runDocumentGenerator({
                task: "assessment",
                documentType: "exam",
                prompt: examPrompt,
                schema: assessmentContentSchema,
                input: {
                  meta: parsed.meta,
                  objectives,
                  options: examOptions,
                },
                userId,
                anchor: anchorFromMeta(parsed.meta),
                /* سقف الفرض = بنية الورقة كما يطلبها الموجّه نفسه
                   (المشترك: تاريخ+جغرافيا = 20 في كل المستويات؛ مدنية = 20) */
                validationExtra: { expectedPoints: getCombinedExamStructure(parsed.meta.level, parsed.meta.subject).totalPoints },
                /* F7 (P3.1): الفرض أكبر مخطط إخراج — سقف مرتفع (كان 8000) */
                maxOutputTokens: 32000,
              });
              const examData = applyPipelineMeta(
                { ...(run.data as Record<string, unknown>), kind: "exam" },
                run,
              );
              repairExamPaper(examData as { title?: string; questions?: { text?: string; document?: string }[] }, parsed.meta.subject);
              /* تنويع الورقة (VE-13): مولّد المسار الثاني كان يخرج سبعة أسئلة
                 كلامية بلا جدول ولا موقف قيمي ثم تُحفظ «متحقَّقة 100»
                 (الورقة 31095332). الفحص لحظة التوليد يرفع المراجعة. */
              const variety = varietyFindingsForReview(
                ((examData as { questions?: unknown[] }).questions ?? []) as never,
                parsed.meta.level,
                parsed.meta.subject,
              );
              if (variety.length) {
                const d = examData as { needsReview?: boolean; validationIssues?: string[]; validation?: Record<string, unknown> };
                d.needsReview = true;
                d.validationIssues = [...variety, ...(d.validationIssues ?? [])];
                if (d.validation) {
                  d.validation.state = "needs_review";
                  d.validation.issues = [...variety, ...((d.validation.issues as string[] | undefined) ?? [])];
                }
              }
              await repo.createResource(userId, {
                id: randomUUID(),
                lessonId: lesson.id,
                userId,
                type: "assessment",
                kind: "exam",
                title: fieldExamTitle(parsed.meta.subject),
                content: asDraft(examData),
                isFavorite: false,
                tags: [],
              });
              result.exam = run.data;
              created.push("assessment");
            })(),
          );
        }

        await Promise.all(inner);
      }),
    );

    /* الخريطة الذهنية */
    stages.push(
      runStage(
        "mind_map",
        stageEnabled(lazyPackage, parsed.resources.mindMap),
        async () => {
        const mmPrompt = buildMindMapPrompt({ meta: parsed.meta });
        const run = await runDocumentGenerator({
          task: "mind_map",
          documentType: "mind_map",
          prompt: mmPrompt,
          schema: mindMapContentSchema,
          input: { meta: parsed.meta },
          userId,
          anchor: anchorFromMeta(parsed.meta),
        });
        await repo.createResource(userId, {
          id: randomUUID(),
          lessonId: lesson.id,
          userId,
          type: "mind_map",
          kind: null,
          title: `خريطة ذهنية: ${parsed.meta.title}`,
          content: asDraft(applyPipelineMeta(run.data as Record<string, unknown>, run)),
          isFavorite: false,
          tags: [],
        });
        result.mindMap = run.data;
        created.push("mind_map");
      }),
    );

    /* شبكة التقييم */
    stages.push(
      runStage(
        "rubric",
        stageEnabled(lazyPackage, parsed.resources.rubric),
        async () => {
        const rubricTask = rubricInputSchema.parse({
            task: parsed.meta.sequence || parsed.meta.title,
            level: parsed.meta.level,
            competency: parsed.competency.target,
            criteriaCount: 4,
          });
        const rubPrompt = buildRubricPrompt(rubricTask, parsed.meta);
        const run = await runDocumentGenerator({
          task: "rubric",
          documentType: "rubric",
          prompt: rubPrompt,
          schema: rubricContentSchema,
          /* نفس بنية مسار المورد المنفرد: task سلسلة (كان يمرَّر كائنًا
             فيفشل المحرك التجريبي في بنية الناتج — اكتشفه E2E في P5.0) */
          input: rubricTask,
          userId,
          anchor: anchorFromMeta(parsed.meta),
          validationExtra: { criteriaCount: rubricTask.criteriaCount },
        });
        await repo.createResource(userId, {
          id: randomUUID(),
          lessonId: lesson.id,
          userId,
          type: "rubric",
          kind: null,
          title: `شبكة تقييم: ${parsed.meta.title}`,
          content: asDraft(applyPipelineMeta(run.data as Record<string, unknown>, run)),
          isFavorite: false,
          tags: [],
        });
        result.rubric = run.data;
        created.push("rubric");
      }),
    );

    await Promise.all(stages);

    /* P7 «الدرس أولًا»: ختم نسب البطاقة إلى المذكرة — بعد اكتمال المراحل المتوازية.
     * البطاقة مستقل في المحتوى لكن نسبها موثق (سلسلة من المذكرة). */
    if (activeCardResourceId && planResourceId) {
      try {
        const card = await repo.getResource(userId, "active_card", activeCardResourceId);
        if (card) {
          const cardContent = card.content as Record<string, unknown>;
          cardContent.chain = {
            sourceType: "lesson_plan",
            sourceId: planResourceId,
            lessonId: lesson.id,
            target: "active_card",
            resolvedAt: new Date().toISOString(),
          };
          await repo.updateResource(userId, "active_card", activeCardResourceId, {
            content: cardContent,
          });
        }
      } catch {
        /* الختم توثيقي — فشله لا يفشل الحزمة */
      }
    }

    /* ربط مذكرة المسار المحلي بالنتيجة بعد اكتمال كل الموارد */
    if (planForLater) {
      result.plan = planForLater;
    }

    /* كل الموارد فشلت — نرفع أول خطأ لتبقى الحزمة في حالة مسودة */
    if (stageErrors.length > 0 && created.length === 0) {
      throw new Error(stageErrors[0] ?? "فشل توليد موارد الحزمة.");
    }

    await report("finalize", "running");
    await repo.updateLesson(userId, lesson.id, {
      status: "complete",
      /* ما أُجِّل يبقى مسجَّلًا — تُفرّغه الواجهة مع كل توليد عند الطلب */
      ...(pendingResources.length > 0 ? { pendingResources } : {}),
    });
    await report("finalize", "done");

    if (pendingResources.length > 0) result.pending = pendingResources;
    return result;
  } catch (error) {
    // الدرس يبقى موجودًا بحالته حتى يمكن المتابعة أو الحذف
    await repo.updateLesson(userId, lesson.id, { status: "draft" }).catch(() => undefined);
    throw error;
  }
}

/* ============================================================
 * مولدات الموارد المنفردة (من المكتبة أو لوحة التحكم)
 * ============================================================ */

export type SingleResourceType = Exclude<ResourceType, "lesson_plan"> | "learning_situation";

const titleFor = (type: string, lessonTitle: string, kind?: string | null): string => {
  if (type === "assessment") {
    return `${kind === "exam" ? "اختبار" : "تقويم تكويني"}: ${lessonTitle}`;
  }
  if (type === "learning_situation") {
    return `وضعية تعليمية: ${lessonTitle}`;
  }
  return `${resourceTypeLabels[type as ResourceType]}: ${lessonTitle}`;
};

export async function generateSingleResource(
  userId: string,
  type: SingleResourceType,
  body: { lessonId?: string; options: Record<string, unknown> },
): Promise<{ resourceId: string }> {
  const repo = await getRepository();
  const lesson = body.lessonId
    ? await repo.getLesson(userId, body.lessonId)
    : null;
  if (body.lessonId && !lesson) {
    throw new Error("الدرس المحدد غير موجود.");
  }
  const meta = lesson?.meta;
  const objectives = lesson?.objectives ?? undefined;

  let content: unknown;
  let kind: string | null = null;

  /* مرتكز السياق: من الدرس إن وجد، وإلا من الخيارات */
  const anchor: PedagogicalAnchor = meta
    ? anchorFromMeta(meta)
    : {
        level: (body.options.level as string) || "",
        subject: (body.options.subject as string) || "",
        lessonTitle: (body.options.title as string) || (body.options.lessonContext as string) || "",
        segment: (body.options.unit as string) || undefined,
      };

  /* ختم السلسلة: نسب الوثيقة المولَّدة إلى مصدرها (إن جاءت من زر تسلسل) */
  const chainRaw = (body.options.chain as Record<string, unknown>) ?? null;
  const chain: ChainStamp | null = chainRaw
    ? (() => {
        const parsed = chainStampInputSchema.safeParse(chainRaw);
        if (!parsed.success) return null;
        return { ...parsed.data, resolvedAt: new Date().toISOString() };
      })()
    : null;

  /* التوليد المنفرد يخضع لنفس عقد التوليد الموحد — لا مسار موازٍ */
  if (type === "learning_situation") {
    /* الوضعية التعليمية — مورد نشاط بوسم docType داخلي (بلا تغيير قاعدة بيانات) */
    const options = body.options ?? {};

    /* P8.1: الربط بالجدول الأسبوعي — إن وُجدت حصة مطابقة (نفس المادة + قرب المستوى)
       نمرر القسم/اليوم/الحصة للموجّه فتصوغ الوضعية بسياق القسم تحديدًا */
    let timetableContext: { section: string; day: string; timeSlot: string } | null = null;
    try {
      const profile = await repo.getProfile(userId);
      const tt = (profile as { settings?: Record<string, unknown> } | null)?.settings?.timetable;
      if (tt && typeof tt === "object") {
        const slots = ((tt as { slots?: unknown[] }).slots ?? []) as {
          section: string; subject: string; day: number; startTime: string; endTime: string;
        }[];
        const match = slots.find(
          (sl) => sl.subject === anchor.subject && sl.section.includes(anchor.level.replace("السنة ", "").split(" ")[0] ?? ""),
        );
        if (match) {
          const DAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس"];
          timetableContext = {
            section: match.section,
            day: DAYS[match.day] ?? "",
            timeSlot: `${match.startTime}-${match.endTime}`,
          };
        }
      }
    } catch {
      /* الجدول غير مهيأ — الوضعية تُولَّد بلا قيد */
    }

    const run = await runDocumentGenerator({
      task: "activities",
      documentType: "learning_situation",
      prompt: buildLearningSituationPrompt({
        anchor,
        competency: (options.competency as string) || "",
        objectives: (options.objectives as string[]) ?? [],
        durationMin: (options.durationMin as number) ?? 30,
        timetableContext,
      }),
      schema: learningSituationContentSchema,
      input: { anchor, options },
      userId,
      anchor,
    });
    content = applyPipelineMeta(run.data as Record<string, unknown>, run);
    kind = "learning_situation";
  } else if (type === "active_card") {
    /* P7 «الدرس أولًا»: ترشيح حتمي من طبيعة الدرس عند غياب اختيار الأستاذ */
    const strategy =
      (body.options.strategy as string) ||
      lesson?.strategy ||
      (lesson
        ? topStrategyForMeta({
            subject: (lesson.meta as { subject?: string }).subject ?? "",
            level: (lesson.meta as { level?: string }).level ?? "",
            title: (lesson.meta as { title?: string }).title ?? "",
            sequence: (lesson.meta as { sequence?: string }).sequence ?? "",
            unit: (lesson.meta as { unit?: string }).unit,
            situationType:
              (lesson.meta as { situationType?: "learning" | "integration" }).situationType ===
              "integration"
                ? "integration"
                : "learning",
          }).strategy
        : "cooperative_learning");
    const objective = (body.options.objective as string) || "";
    const run = await runDocumentGenerator({
      task: "active_card",
      documentType: "active_learning_strategy",
      prompt: buildActiveCardPrompt({
        meta: meta ?? { title: (body.options.title as string) || "نشاط تعلم نشط" } as never,
        strategy,
        objective,
      }),
      schema: activeCardContentSchema,
      input: {
        meta: meta ?? {
          title: (body.options.title as string) || "نشاط تعلم نشط",
          durationMin: 55,
          learnerCount: 30,
        },
        strategy,
        objective,
      },
      userId,
      anchor,
    });
    content = applyPipelineMeta(run.data as Record<string, unknown>, run);
  } else if (type === "mind_map") {
    const run = await runDocumentGenerator({
      task: "mind_map",
      documentType: "mind_map",
      prompt: buildMindMapPrompt({ meta: meta ?? { title: (body.options.title as string) || "خريطة" } as never }),
      schema: mindMapContentSchema,
      input: { meta: meta ?? { title: (body.options.title as string) || "خريطة ذهنية", durationMin: 55 }, objectives },
      userId,
      anchor,
    });
    content = applyPipelineMeta(run.data as Record<string, unknown>, run);
  } else if (type === "activities") {
    const options = activitiesInputSchema.parse(body.options ?? {});
    const run = await runDocumentGenerator({
      task: "activities",
      documentType: "activity",
      prompt: buildActivitiesPrompt({ meta: meta ?? { title: options.objective || "نشاط" } as never, options }),
      schema: activitiesContentSchema,
      input: { meta: meta ?? { title: options.objective || "نشاط", durationMin: 55, learnerCount: options.learnerCount }, objectives, options },
      userId,
      anchor,
      validationExtra: { durationMin: options.durationMin },
    });
    content = applyPipelineMeta(run.data as Record<string, unknown>, run);
  } else if (type === "assessment") {
    const options = assessmentInputSchema.parse(body.options ?? {});
    kind = options.kind;
    const run = await runDocumentGenerator({
      task: "assessment",
      documentType: options.kind === "exam" ? "exam" : "formative",
      prompt: await buildAssessmentPrompt({ meta: meta ?? { title: options.lessonContext || "تقويم" } as never, options }),
      schema: assessmentContentSchema,
      input: { meta: meta ?? { title: options.lessonContext || "تقويم", durationMin: options.durationMin }, objectives, options },
      userId,
      anchor,
      validationExtra: { expectedPoints: options.totalPoints },
      /* F7 (P3.1): سقف أعلى للتقويمات (النماذج الاستدلالية) */
      maxOutputTokens: 32000,
    });
    content = applyPipelineMeta({ ...(run.data as Record<string, unknown>), kind: options.kind }, run);
    if (options.kind === "exam") {
      repairExamPaper(content as { title?: string; questions?: { text?: string; document?: string }[] }, meta?.subject ?? "");
    }
  } else if (type === "rubric") {
    const options = rubricInputSchema.parse(body.options ?? {});
    const run = await runDocumentGenerator({
      task: "rubric",
      documentType: "rubric",
      prompt: buildRubricPrompt(options),
      schema: rubricContentSchema,
      input: options,
      userId,
      anchor,
      validationExtra: { criteriaCount: options.criteriaCount },
    });
    content = applyPipelineMeta(run.data as Record<string, unknown>, run);
  } else {
    throw new Error("نوع المورد غير مدعوم للتوليد المنفرد.");
  }

  const lessonTitle = lesson?.title ?? ((body.options.title as string) || "مورد مستقل");
  /* الوضعية التعليمية تُخزَّن مورد أنشطة بوسم docType داخل المحتوى —
     عمود resource_type في قاعدة البيانات مقيد بالأنواع الستة */
  const storageType: ResourceType = type === "learning_situation" ? "activities" : (type as ResourceType);
  /* ختم السلسلة يرافق الوثيقة المولَّدة (نسبها إلى مصدرها) */
  let contentWithChain: Record<string, unknown> | unknown = chain
    ? { ...(content as Record<string, unknown>), chain }
    : content;
  /* P4.4: تحقق دلالي حتمي — تقويم التحقق يعالج أضعف معيار المعالجة
   * (المفتاح من ختم السلسلة = لقطة المعالجة وقت إنشائها — لا التشخيص الحالي) */
  if (
    chain?.target === "reassessment" &&
    chain.weakestCriterion &&
    (content as { questions?: unknown[] }).questions
  ) {
    const weakestKey = criterionKeyFromLabel(chain.weakestCriterion);
    if (weakestKey) {
      const check = checkReassessmentFocus(
        (content as { questions: Record<string, unknown>[] }).questions.map((q) => ({
          text: String(q.text ?? ""),
          document: q.document ? String(q.document) : undefined,
          instruction: q.instruction ? String(q.instruction) : undefined,
          context: q.context ? String(q.context) : undefined,
          sources: Array.isArray(q.sources)
            ? (q.sources as { text?: string }[]).map((src) => ({ text: String(src.text ?? "") }))
            : undefined,
        })),
        weakestKey,
        chain.weakestCriterion,
      );
      contentWithChain = stampReassessmentFocus(
        contentWithChain as Record<string, unknown>,
        check,
      );
    }
  }
  const resource = await repo.createResource(userId, {
    id: randomUUID(),
    lessonId: lesson?.id ?? null,
    userId,
    type: storageType,
    kind,
    title: titleFor(type, lessonTitle, kind),
    content: contentWithChain,
    isFavorite: false,
    tags: [],
  });
  return { resourceId: resource.id };
}

/* ============================================================
 * التوليد السريع: اقتراح الباقي من 3 حقول
 * ============================================================ */

export async function quickSuggest(userId: string, input: unknown): Promise<QuickSuggestion> {
  const parsed = quickSuggestSchema.parse(input);
  const result = await generateStructured({
    task: "suggest",
    prompt: buildSuggestPrompt(parsed),
    schema: quickSuggestionSchema,
    input: parsed,
    userId,
  });
  return result.data;
}
