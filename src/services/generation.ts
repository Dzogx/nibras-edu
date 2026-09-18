import { randomUUID } from "crypto";
import { getRepository } from "@/lib/data";
import { logger } from "@/lib/logger";
import { generateStructured, strategyChoiceSchema } from "./ai";
import {
  buildObjectivesPrompt,
  buildStrategyPrompt,
  buildLessonPlanPrompt,
  buildActiveCardPrompt,
  buildMindMapPrompt,
  buildActivitiesPrompt,
  buildAssessmentPrompt,
  buildRubricPrompt,
  buildSuggestPrompt,
} from "@/prompts";
import { referenceDocumentSection } from "@/prompts/base";
import { pickBankTexts, bankTextsSection } from "@/lib/bank-texts";
import {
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
import { strategyLabels } from "@/data/strategies";
import { STRATEGIES_BANK } from "@/data/strategies-bank";
import { buildKitFacts } from "./kit-content";
import { validateAssessment, validateLessonPlanDoc, DOCUMENT_SPECS, specPromptSection } from "./pedagogical-spec";
import { withPedagogicalContext } from "./teacher-context";


import { buildStrategyProfileContent } from "@/lib/strategies/recommend";
import { suggestedBankResources, bankCategoryLabels } from "@/data/resource-bank";
import { getAssessmentRule } from "@/data/assessment-rules";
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

/** حل الاستراتيجية الفعلية عندما يختار المستخدم اقتراح الذكاء الاصطناعي */
async function resolveStrategy(
  userId: string,
  input: LessonPackageInput,
): Promise<string> {
  if (input.strategyMode === "manual" && input.strategy && input.strategy !== "ai_choice") {
    return input.strategy;
  }
  const result = await generateStructured({
    task: "strategy",
    prompt: buildStrategyPrompt(input.meta),
    schema: strategyChoiceSchema,
    input: { meta: input.meta },
    userId,
  });
  const choice = result.data.strategy as string;
  /* نقبل المعرفات القديمة ومعرفات بنك الـ34 معًا */
  const bankIds = new Set(STRATEGIES_BANK.map((s) => s.id));
  return choice in strategyLabels || bankIds.has(choice) ? choice : "cooperative_learning";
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

export interface GeneratedPackage {
  lessonId: string;
  strategy: string;
  created: ResourceType[];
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
  const lesson = await repo.createLesson(userId, {
    title: parsed.meta.title,
    meta: parsed.meta,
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
    const [objectives, strategy] = await Promise.all([
      resolveObjectives(userId, parsed, reference),
      resolveStrategy(userId, parsed),
    ]);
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
    ): Promise<LessonPlanContent | null> {
      const body = facts.memoBody;
      if (!body || (!body.launch && body.blocks.length === 0 && !facts.sourceExcerpt)) return null;
      const { lessonPlanDemo } = await import("@/lib/ai/demo-engine");
      const { buildStrategyProfileContent } = await import("@/lib/strategies/recommend");

      const realComp = { ...comp };
      const finalComp = body.finalCompetency || facts.competency;
      if (finalComp && finalComp.length >= 15) realComp.target = finalComp;

      const plan = lessonPlanDemo({ meta, objectives: objs, competency: realComp, strategy: strat });
      plan.strategyProfile = buildStrategyProfileContent(strat, {
        subject: meta.subject,
        level: meta.level,
        title: meta.title,
        sequence: meta.sequence,
        unit: meta.unit,
      });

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

      /* المفاهيم */
      if (facts.concepts.length >= 2) {
        plan.keyTerms = facts.concepts.slice(0, 6).map((term) => ({
          term,
          definition: facts.definitions.find((d) => d.term === term)?.text ?? "",
        }));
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
        /* مسار البرق: بنية المذكرة الأصلية جاهزة؟ خذها فورًا */
        const localPlan = await buildLocalGroundedPlan(
          parsed.meta,
          strategy,
          objectives,
          parsed.competency,
          memoFactsEarly,
        );
        if (localPlan) {
          localPlan.pedagogicalScore = validateLessonPlan(localPlan);
          await repo.createResource(userId, {
            id: randomUUID(),
            lessonId: lesson.id,
            userId,
            type: "lesson_plan",
            kind: null,
            title: `مذكرة: ${parsed.meta.sequence || parsed.meta.title}`,
            content: asDraft(localPlan),
            isFavorite: false,
            tags: [],
          });
          created.push("lesson_plan");
          planForLater = localPlan;
          return;
        }

        /* مسار AI: للوضعيات التي لا مذكرة مطابقة لها (نادر) */
        const planPrompt = await buildLessonPlanPrompt({
          meta: parsed.meta,
          objectives,
          competency: parsed.competency,
          strategy,
        });
        if (reference) planPrompt.user += reference;
        if (bankSection) planPrompt.user += bankSection;
        const planResult = await generateStructured({
          task: "lesson_plan",
          prompt: planPrompt,
          schema: lessonPlanContentSchema,
          input: { meta: parsed.meta, objectives, competency: parsed.competency, strategy },
          userId,
        });
        const plan = planResult.data as LessonPlanContent;
        // أضمن ملف استراتيجية التعلم النشط (الأدوار والخطوات) حتى لو أغفله المزود
        if (!plan.strategyProfile || !plan.strategyProfile.name) {
          plan.strategyProfile = buildStrategyProfileContent(strategy, {
            subject: parsed.meta.subject,
            level: parsed.meta.level,
            title: parsed.meta.title,
            sequence: parsed.meta.sequence,
            unit: parsed.meta.unit,
          });
        }
        // أضمن المذكرة اليومية الرسمية (وضعيات مشكلة + جدول التعليمات) عند إغفالها
        if (!plan.dailyMemo || (!plan.dailyMemo.entrySituation && plan.dailyMemo.instructions.length === 0)) {
          const { dailyMemoFallback } = await import("@/lib/ai/demo-engine");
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
        plan.pedagogicalScore = validateLessonPlan(plan);
        /* التحقق البيداغوجي الموحد: بنية الوضعية والتعليمات والسندات */
        const planValidation = validateLessonPlanDoc(
          {
            phases: plan.phases?.map((ph) => ({ durationMin: ph.durationMin ?? 0 })) ?? [],
            dailyMemo: plan.dailyMemo as { entrySituation?: string; instructions?: { sources?: string; knowledge?: string }[] } | undefined,
          },
          parsed.meta.durationMin,
        );
        if (!planValidation.passed) {
          plan.meta_info = plan.meta_info ?? {};
          (plan.meta_info as Record<string, unknown>).needsReview = true;
          (plan.meta_info as Record<string, unknown>).validationIssues = planValidation.issues;
        }
        await repo.createResource(userId, {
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
        result.plan = plan;
        created.push("lesson_plan");
      }),
    );

    /* إن وُلّدت المذكرة محليًا، اربطها بالنتيجة بعد اكتمال كل الموارد */
    if (planForLater) {
      result.plan = planForLater;
    }

    /* الأنشطة */
    stages.push(
      runStage("activities", parsed.resources.activities, async () => {
        const actCtx = await withPedagogicalContext({
          level: parsed.meta.level, subject: parsed.meta.subject,
          lessonTitle: parsed.meta.sequence || parsed.meta.title, segment: parsed.meta.unit,
        });
        const activitiesPrompt = buildActivitiesPrompt({
          meta: parsed.meta,
          options: activitiesInputSchema.parse({}),
        });
        activitiesPrompt.user = actCtx.ctxText + specPromptSection(DOCUMENT_SPECS.activity) + activitiesPrompt.user;
        if (reference) activitiesPrompt.user += reference;
        if (bankSection) activitiesPrompt.user += bankSection;
        const activitiesResult = await generateStructured({
          task: "activities",
          prompt: activitiesPrompt,
          schema: activitiesContentSchema,
          input: { meta: parsed.meta, objectives, options: { count: 4, difficulty: "medium" } },
          userId,
        });
        await repo.createResource(userId, {
          id: randomUUID(),
          lessonId: lesson.id,
          userId,
          type: "activities",
          kind: null,
          title: `أنشطة: ${parsed.meta.title}`,
          content: asDraft(activitiesResult.data),
          isFavorite: false,
          tags: [],
        });
        result.activities = activitiesResult.data;
        created.push("activities");
      }),
    );

    /* بطاقة التعلم النشط */
    stages.push(
      runStage("active_card", parsed.resources.activeCard, async () => {
        const cardObjective =
          objectives.skill[0]?.text ?? objectives.cognitive[0]?.text ?? "";
        const cardCtx = await withPedagogicalContext({
          level: parsed.meta.level, subject: parsed.meta.subject,
          lessonTitle: parsed.meta.sequence || parsed.meta.title, segment: parsed.meta.unit,
        });
        const cardPrompt = buildActiveCardPrompt({
          meta: parsed.meta,
          strategy,
          objective: cardObjective,
        });
        cardPrompt.user = cardCtx.ctxText + specPromptSection(DOCUMENT_SPECS.active_learning_strategy) + cardPrompt.user;
        const cardResult = await generateStructured({
          task: "active_card",
          prompt: cardPrompt,
          schema: activeCardContentSchema,
          input: {
            meta: parsed.meta,
            strategy,
            objective: cardObjective,
          },
          userId,
        });
        await repo.createResource(userId, {
          id: randomUUID(),
          lessonId: lesson.id,
          userId,
          type: "active_card",
          kind: null,
          title: `بطاقة تعلم نشط: ${parsed.meta.title}`,
          content: asDraft(cardResult.data),
          isFavorite: false,
          tags: [],
        });
        result.activeCard = cardResult.data;
        created.push("active_card");
      }),
    );

    /* التقويم: تكويني + فرض كتابي (بالتوازي) */
    stages.push(
      runStage("assessment", parsed.resources.formative || parsed.resources.exam, async () => {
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
              const formativeResult = await generateStructured({
                task: "assessment",
                prompt: formativePrompt,
                schema: assessmentContentSchema,
                input: {
                  meta: parsed.meta,
                  objectives,
                  options: formativeOptions,
                },
                userId,
              });
              const formValidation = validateAssessment(
                formativeResult.data as { questions: { points: number; type: string; bloom?: string; answer?: string }[]; totalPoints?: number },
                DOCUMENT_SPECS.formative,
              );
              const formData = { ...formativeResult.data, kind: "formative" } as Record<string, unknown>;
              if (!formValidation.passed) {
                formData.needsReview = true;
                formData.validationIssues = formValidation.issues;
                formData.validationScore = formValidation.score;
              }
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
              result.formative = formativeResult.data;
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
              const examResult = await generateStructured({
                task: "assessment",
                prompt: examPrompt,
                schema: assessmentContentSchema,
                input: {
                  meta: parsed.meta,
                  objectives,
                  options: examOptions,
                },
                userId,
              });
              const examValidation = validateAssessment(
                examResult.data as { questions: { points: number; type: string; bloom?: string; answer?: string }[]; totalPoints?: number },
                DOCUMENT_SPECS.exam,
              );
              const examData = { ...examResult.data, kind: "exam" } as Record<string, unknown>;
              if (!examValidation.passed) {
                examData.needsReview = true;
                examData.validationIssues = examValidation.issues;
                examData.validationScore = examValidation.score;
              }
              await repo.createResource(userId, {
                id: randomUUID(),
                lessonId: lesson.id,
                userId,
                type: "assessment",
                kind: "exam",
                title: `الفرض الكتابي: ${parsed.meta.title}`,
                content: asDraft(examData),
                isFavorite: false,
                tags: [],
              });
              result.exam = examResult.data;
              created.push("assessment");
            })(),
          );
        }

        await Promise.all(inner);
      }),
    );

    /* الخريطة الذهنية */
    stages.push(
      runStage("mind_map", parsed.resources.mindMap, async () => {
        const mmPrompt = buildMindMapPrompt({ meta: parsed.meta });
        try {
          const mmCtx = await withPedagogicalContext({
            level: parsed.meta.level, subject: parsed.meta.subject,
            lessonTitle: parsed.meta.sequence || parsed.meta.title, segment: parsed.meta.unit,
          });
          mmPrompt.user = mmCtx.ctxText + specPromptSection(DOCUMENT_SPECS.mind_map) + mmPrompt.user;
        } catch { /* بلا سياق في بيئة الاختبار */ }
        const mapResult = await generateStructured({
          task: "mind_map",
          prompt: mmPrompt,
          schema: mindMapContentSchema,
          input: { meta: parsed.meta },
          userId,
        });
        await repo.createResource(userId, {
          id: randomUUID(),
          lessonId: lesson.id,
          userId,
          type: "mind_map",
          kind: null,
          title: `خريطة ذهنية: ${parsed.meta.title}`,
          content: asDraft(mapResult.data),
          isFavorite: false,
          tags: [],
        });
        result.mindMap = mapResult.data;
        created.push("mind_map");
      }),
    );

    /* شبكة التقييم */
    stages.push(
      runStage("rubric", parsed.resources.rubric, async () => {
        const rubricTask = rubricInputSchema.parse({
            task: parsed.meta.sequence || parsed.meta.title,
            level: parsed.meta.level,
            competency: parsed.competency.target,
            criteriaCount: 4,
          });
        const rubPrompt = buildRubricPrompt(rubricTask, parsed.meta);
        try {
          const rubCtx = await withPedagogicalContext({
            level: parsed.meta.level, subject: parsed.meta.subject,
            lessonTitle: parsed.meta.sequence || parsed.meta.title, segment: parsed.meta.unit,
          });
          rubPrompt.user = rubCtx.ctxText + specPromptSection(DOCUMENT_SPECS.answer_key) + rubPrompt.user;
        } catch { /* بلا سياق */ }
        const rubricResult = await generateStructured({
          task: "rubric",
          prompt: rubPrompt,
          schema: rubricContentSchema,
          input: {
            task: rubricTask,
            level: parsed.meta.level,
            competency: parsed.competency.target,
            criteriaCount: 4,
          },
          userId,
        });
        await repo.createResource(userId, {
          id: randomUUID(),
          lessonId: lesson.id,
          userId,
          type: "rubric",
          kind: null,
          title: `شبكة تقييم: ${parsed.meta.title}`,
          content: asDraft(rubricResult.data),
          isFavorite: false,
          tags: [],
        });
        result.rubric = rubricResult.data;
        created.push("rubric");
      }),
    );

    await Promise.all(stages);

    /* كل الموارد فشلت — نرفع أول خطأ لتبقى الحزمة في حالة مسودة */
    if (stageErrors.length > 0 && created.length === 0) {
      throw new Error(stageErrors[0] ?? "فشل توليد موارد الحزمة.");
    }

    await report("finalize", "running");
    await repo.updateLesson(userId, lesson.id, { status: "complete" });
    await report("finalize", "done");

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

export type SingleResourceType = Exclude<ResourceType, "lesson_plan">;

const titleFor = (type: ResourceType, lessonTitle: string, kind?: string | null): string => {
  if (type === "assessment") {
    return `${kind === "exam" ? "اختبار" : "تقويم تكويني"}: ${lessonTitle}`;
  }
  return `${resourceTypeLabels[type]}: ${lessonTitle}`;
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

  if (type === "active_card") {
    const strategy = (body.options.strategy as string) || lesson?.strategy || "cooperative_learning";
    const objective = (body.options.objective as string) || "";
    const result = await generateStructured({
      task: "active_card",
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
    });
    content = result.data;
  } else if (type === "mind_map") {
    const result = await generateStructured({
      task: "mind_map",
      prompt: buildMindMapPrompt({ meta: meta ?? { title: (body.options.title as string) || "خريطة" } as never }),
      schema: mindMapContentSchema,
      input: { meta: meta ?? { title: (body.options.title as string) || "خريطة ذهنية", durationMin: 55 }, objectives },
      userId,
    });
    content = result.data;
  } else if (type === "activities") {
    const options = activitiesInputSchema.parse(body.options ?? {});
    const result = await generateStructured({
      task: "activities",
      prompt: buildActivitiesPrompt({ meta: meta ?? { title: options.objective || "نشاط" } as never, options }),
      schema: activitiesContentSchema,
      input: { meta: meta ?? { title: options.objective || "نشاط", durationMin: 55, learnerCount: options.learnerCount }, objectives, options },
      userId,
    });
    content = result.data;
  } else if (type === "assessment") {
    const options = assessmentInputSchema.parse(body.options ?? {});
    kind = options.kind;
    const result = await generateStructured({
      task: "assessment",
      prompt: await buildAssessmentPrompt({ meta: meta ?? { title: options.lessonContext || "تقويم" } as never, options }),
      schema: assessmentContentSchema,
      input: { meta: meta ?? { title: options.lessonContext || "تقويم", durationMin: options.durationMin }, objectives, options },
      userId,
    });
    content = result.data;
  } else if (type === "rubric") {
    const options = rubricInputSchema.parse(body.options ?? {});
    const result = await generateStructured({
      task: "rubric",
      prompt: buildRubricPrompt(options),
      schema: rubricContentSchema,
      input: options,
      userId,
    });
    content = result.data;
  } else {
    throw new Error("نوع المورد غير مدعوم للتوليد المنفرد.");
  }

  const lessonTitle = lesson?.title ?? ((body.options.title as string) || "مورد مستقل");
  const resource = await repo.createResource(userId, {
    id: randomUUID(),
    lessonId: lesson?.id ?? null,
    userId,
    type,
    kind,
    title: titleFor(type, lessonTitle, kind),
    content,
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
