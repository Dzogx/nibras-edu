import { randomUUID } from "crypto";
import { getRepository } from "@/lib/data";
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
import { strategyLabels, type TeachingStrategy } from "@/data/strategies";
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
  const choice = result.data.strategy as TeachingStrategy;
  return choice in strategyLabels ? choice : "cooperative_learning";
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
    /* الأهداف */
    await report("objectives", "running");
    const objectives = await resolveObjectives(userId, parsed, reference);
    await repo.updateLesson(userId, lesson.id, { objectives });
    await report("objectives", "done");

    /* الاستراتيجية */
    await report("strategy", "running");
    const strategy = await resolveStrategy(userId, parsed);
    await repo.updateLesson(userId, lesson.id, { strategy });
    await report("strategy", "done");

    const created: ResourceType[] = [];
    const result: GeneratedPackage = { lessonId: lesson.id, strategy, created };

    /* المذكرة */
    if (parsed.resources.lessonPlan) {
      await report("plan", "running");
      const planPrompt = buildLessonPlanPrompt({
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
      await report("plan", "done");
    } else {
      await report("plan", "skipped");
    }

    /* الأنشطة */
    if (parsed.resources.activities) {
      await report("activities", "running");
      const activitiesPrompt = buildActivitiesPrompt({
        meta: parsed.meta,
        options: activitiesInputSchema.parse({}),
      });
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
      await report("activities", "done");
    } else {
      await report("activities", "skipped");
    }

    /* بطاقة التعلم النشط */
    if (parsed.resources.activeCard) {
      await report("active_card", "running");
      const cardResult = await generateStructured({
        task: "active_card",
        prompt: buildActiveCardPrompt({
          meta: parsed.meta,
          strategy,
          objective: objectives.skill[0]?.text ?? objectives.cognitive[0]?.text ?? "",
        }),
        schema: activeCardContentSchema,
        input: {
          meta: parsed.meta,
          strategy,
          objective: objectives.skill[0]?.text ?? objectives.cognitive[0]?.text ?? "",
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
      await report("active_card", "done");
    } else {
      await report("active_card", "skipped");
    }

    /* الخريطة الذهنية */
    if (parsed.resources.mindMap) {
      await report("mind_map", "running");
      const mapResult = await generateStructured({
        task: "mind_map",
        prompt: buildMindMapPrompt({ meta: parsed.meta }),
        schema: mindMapContentSchema,
        input: { meta: parsed.meta, objectives },
        userId,
      });
      await repo.createResource(userId, {
        id: randomUUID(),
        lessonId: lesson.id,
        userId,
        type: "mind_map",
        kind: null,
        title: `خريطة ذهنية: ${parsed.meta.title}`,
        content: mapResult.data,
        isFavorite: false,
        tags: [],
      });
      result.mindMap = mapResult.data;
      created.push("mind_map");
      await report("mind_map", "done");
    } else {
      await report("mind_map", "skipped");
    }

    /* التقويم + الاختبار */
    if (parsed.resources.formative || parsed.resources.exam) {
      await report("assessment", "running");
      if (parsed.resources.formative) {
        const formativePrompt = buildAssessmentPrompt({
          meta: parsed.meta,
          options: assessmentInputSchema.parse({
            kind: "formative",
            questionCount: 5,
            totalPoints: 10,
            durationMin: 15,
          }),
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
            options: {
              kind: "formative",
              questionCount: 5,
              totalPoints: 10,
              durationMin: 15,
            },
          },
          userId,
        });
        await repo.createResource(userId, {
          id: randomUUID(),
          lessonId: lesson.id,
          userId,
          type: "assessment",
          kind: "formative",
          title: `تقويم تكويني: ${parsed.meta.title}`,
          content: asDraft({ ...formativeResult.data, kind: "formative" }),
          isFavorite: false,
          tags: [],
        });
        result.formative = formativeResult.data;
        created.push("assessment");
      }
      if (parsed.resources.exam) {
        // التوزيع الرسمي للتقويم التحصيلي (دليل 2018): نقاط المادة داخل الاختبار
        const examRule = getAssessmentRule(parsed.meta.level, parsed.meta.subject);
        const examOptions = {
          kind: "exam" as const,
          questionCount: examRule.blueprint.part1MaxQuestions + 1,
          totalPoints: examRule.subjectPoints,
          durationMin: examRule.durationMin,
        };
        const examPrompt = buildAssessmentPrompt({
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
        await repo.createResource(userId, {
          id: randomUUID(),
          lessonId: lesson.id,
          userId,
          type: "assessment",
          kind: "exam",
          title: `اختبار: ${parsed.meta.title}`,
          content: asDraft({ ...examResult.data, kind: "exam" }),
          isFavorite: false,
          tags: [],
        });
        result.exam = examResult.data;
        created.push("assessment");
      }
      await report("assessment", "done");
    } else {
      await report("assessment", "skipped");
    }

    /* شبكة التقييم */
    if (parsed.resources.rubric) {
      await report("rubric", "running");
      const rubricResult = await generateStructured({
        task: "rubric",
        prompt: buildRubricPrompt(
          rubricInputSchema.parse({
            task: `إنجاز وضعية إدماجية حول «${parsed.meta.title}»`,
            level: parsed.meta.level,
            competency: parsed.competency.target,
            criteriaCount: 4,
          }),
          parsed.meta,
        ),
        schema: rubricContentSchema,
        input: {
          task: `إنجاز وضعية إدماجية حول «${parsed.meta.title}»`,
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
      await report("rubric", "done");
    } else {
      await report("rubric", "skipped");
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
      prompt: buildAssessmentPrompt({ meta: meta ?? { title: options.lessonContext || "تقويم" } as never, options }),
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
