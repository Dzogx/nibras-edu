import { checkRateLimit } from "@/lib/rate-limit";
import { randomUUID } from "crypto";
import { z } from "zod";
import { handleRoute, ok, fail } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { buildRemediationPrompt } from "@/prompts/remediation";
import { runDocumentGenerator, applyPipelineMeta, localProvenance } from "@/services/generator-pipeline";
import { validateDocument } from "@/services/pedagogical-spec";
import { lessonPlanContentSchema, type LessonPlanContent } from "@/schemas/lesson";
import { assessmentContentSchema } from "@/schemas/assessment";
import {
  buildClassDiagnosis,
  latestCorrectionRecords,
  toCorrectionRecords,
  type RemediationSnapshot,
} from "@/services/class-diagnosis";
import { logger } from "@/lib/logger";

/**
 * مولّد مذكرة المعالجة البيداغوجية — يغلق الحلقة:
 * تصحيح بالمعايير ← تشخيص (ذاكرة القسم) ← مذكرة علاج رسمية.
 * تُخزَّن المذكرة موردًا كاملًا (lesson_plan) في نفس الدرس فترث
 * المحرر والاعتماد والطباعة والتصدير تلقائيًا.
 *
 * P4.3:
 * - التشخيص من المصدر الموحد buildClassDiagnosis (آخر تصحيح لكل تلميذ×تقويم).
 * - التقويم المصدر: أحدث تقويم له أوراق، أو ما يحدده الأستاذ صراحة.
 * - remediationMeta: لقطة التشخيص وقت التوليد — مرجع لا يعاد حسابه أثرًا رجعيًا.
 */
export const maxDuration = 300;

const bodySchema = z.object({
  lessonId: z.string().min(1),
  /** P4.3: تقويم المصدر صراحةً (من صفحة التصحيح) — وإلا فالأحدث له أوراق */
  assessmentId: z.string().min(1).optional(),
});

export async function POST(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    /* حارس الحصص المجانية — حماية من الاستنزاف لا من الاستعمال */
    const limited = checkRateLimit(`gen:rem:${user.id}`, 12, 3600000);
    if (!limited.allowed) {
      const minutes = Math.ceil(limited.resetInMs / 60000);
      return fail(`بلغت حد المعالجة لهذه الساعة (${minutes} دقيقة متبقية) — حصص الذكاء المجانية مشتركة بين الأساتذة، والحد يحميها للجميع.`, "RATE_LIMITED", 429);
    }

    const body = await bodySchema.parseAsync(await request.json().catch(() => ({})));
    const repo = await getRepository();

    const lesson = await repo.getLesson(user.id, body.lessonId);
    if (!lesson) return fail("الدرس غير موجود.", "NOT_FOUND", 404);
    const resources = await repo.listResources(user.id, { lessonId: lesson.id });
    const hasAssessment = resources.some((r) => r.type === "assessment");

    /* 1) التشخيص من المصدر الموحد (P4.3) — آخر تصحيح لكل تلميذ×تقويم هو المعتمد */
    const rawCorrections = (lesson.meta as unknown as { corrections?: unknown })?.corrections;
    const records = toCorrectionRecords(rawCorrections);

    if (records.length === 0) {
      /* حالة C: فرق واضح بين «لا تقويم أصلًا» و«تقويم بلا تصحيحات بعد» */
      return fail(
        hasAssessment
          ? "لا تصحيحات محفوظة في هذا الدرس بعد — صحّح أوراقًا قليلة على الأقل بـ«مساعد التصحيح» ثم عُد لإنشاء المعالجة."
          : "لا يوجد تقويم محفوظ لهذا الدرس بعد — أنشئ تقويمًا من تبويب «التقويم» أولًا، ثم صحّح أوراقه لتصبح المعالجة ممكنة.",
        "BAD_REQUEST",
        400,
      );
    }
    const diagnosis = buildClassDiagnosis(records)!;

    /* 2) التقويم المصدر — حتمي: صريح من الأستاذ، وإلا أحدث تقويم له أوراق
     *    (byAssessment مرتبة بالأحدث أولًا في الخدمة الموحدة) */
    let sourceAssessmentId: string;
    if (body.assessmentId) {
      if (!diagnosis.byAssessment.some((a) => a.assessmentId === body.assessmentId)) {
        return fail(
          "التقويم المحدد لا توجد له تصحيحات محفوظة في هذا الدرس — اختر تقويمًا صُحّحت أوراقه.",
          "BAD_REQUEST",
          400,
        );
      }
      sourceAssessmentId = body.assessmentId;
    } else {
      sourceAssessmentId = diagnosis.byAssessment[0]!.assessmentId;
    }
    const sourceAssessmentTitle =
      records.find((c) => c.assessmentId === sourceAssessmentId)?.assessmentTitle || "التقويم";

    const weakest = diagnosis.weakest?.label ?? "الوجاهة (فهم التعليمة)";

    /* أقوى الملاحظات من التغذية الراجعة — من آخر تصحيح معتمد فقط (بلا أسماء — 3 فقط) */
    const notes = [
      ...new Set(
        latestCorrectionRecords(records)
          .flatMap((c) =>
            [c.result.improvements?.[0], c.result.teacherPrivateNote].filter(Boolean) as string[],
          ),
      ),
    ]
      .filter((n) => n && !n.startsWith("تقدير آلي"))
      .slice(0, 3);

    /* 2-b) اللقطة المرجعية — ما بُنيت عليه المعالجة (لا يعاد حسابه أبدًا) */
    const remediationMeta: RemediationSnapshot = {
      assessmentId: sourceAssessmentId,
      assessmentTitle: sourceAssessmentTitle,
      weakest: diagnosis.weakest ?? {
        key: "relevanceScore",
        label: weakest,
      },
      weakCount: diagnosis.weakStudents.length,
      studentsCount: diagnosis.studentsCount,
      criteriaAvgs: diagnosis.criteriaAvgs,
      generatedAt: new Date().toISOString(),
    };

    /* 2) السياق الأصلي: المذكرة والتقييم المصحَّح (P4.3: التقويم المصدر المنتقى) */
    const planResource = resources.find(
      (r) => r.type === "lesson_plan" && (r.kind == null || r.kind === ""),
    );
    const plan = planResource
      ? lessonPlanContentSchema.safeParse(planResource.content).data ?? null
      : null;

    const assessmentResource = resources.find(
      (r) => r.type === "assessment" && r.id === sourceAssessmentId,
    );
    const assessment = assessmentResource
      ? assessmentContentSchema.safeParse(assessmentResource.content).data ?? null
      : null;

    /* 3) التوليد — عبر عقد التوليد الموحد */
    const remPrompt = buildRemediationPrompt({
      meta: lesson.meta,
      diagnosis: {
        count: diagnosis.count,
        avgMaxPoints: diagnosis.maxAvg,
        criteriaAvgs: diagnosis.criteriaAvgs,
        weakest,
        weakCount: diagnosis.weakStudents.length,
        notes,
        assessmentTitle: sourceAssessmentTitle,
      },
      keyTerms: (plan?.keyTerms ?? []).filter((t) => t.term).slice(0, 8),
      competencyTarget: plan?.competency?.target ?? "",
      questions: (assessment?.questions ?? [])
        .slice(0, 8)
        .map((q) => ({ text: q.text, answer: q.answer ?? "", points: q.points })),
    });

    let content: Record<string, unknown>;
    let usedLocalFallback = false;
    try {
      const run = await runDocumentGenerator({
        task: "lesson_plan",
        documentType: "remediation",
        prompt: remPrompt,
        schema: lessonPlanContentSchema,
        input: { meta: lesson.meta },
        userId: user.id,
        anchor: {
          level: (lesson.meta as { level?: string }).level ?? "",
          subject: (lesson.meta as { subject?: string }).subject ?? "",
          lessonTitle: (lesson.meta as { title?: string; sequence?: string }).sequence || (lesson.meta as { title?: string }).title || "",
          segment: (lesson.meta as { unit?: string }).unit,
        },
        temperature: 0.4,
        validationExtra: { durationMin: (lesson.meta as { durationMin?: number }).durationMin ?? 55 },
        /* العنوان والوسم الرسمي للمعالجة — حتمي داخل العقد قبل التحقق */
        postProcess: (raw) => {
          const c = raw as Record<string, unknown>;
          return {
            ...c,
            meta: {
              ...((c.meta as Record<string, unknown>) ?? {}),
              title: `معالجة — ${lesson.meta?.sequence || lesson.title}`,
              sequence: "مذكرة معالجة",
              situationType: "learning",
            },
          } as typeof raw;
        },
      });
      content = applyPipelineMeta(run.data as Record<string, unknown>, run);
    } catch (error) {
      /* كل المزودين تعذروا — مذكرة علاج محلية من التشخيص نفسه (إطار يُحرّره الأستاذ) */
      logger.error("remediation generation failed — local fallback", {
        error: String(error).slice(0, 200),
      });
      const local = localRemediationMemo(
        lesson.meta,
        weakest,
        diagnosis.weakStudents.length,
        diagnosis.count,
        plan,
      );
      const check = lessonPlanContentSchema.safeParse(local);
      if (!check.success) {
        return fail("تعذّر توليد مذكرة المعالجة — أعد المحاولة بعد قليل.", "AI_ERROR", 500);
      }
      /* المسار المحلي يخضع لنفس تحقق العقد — لا استثناء للبدائل */
      const localValidation = validateDocument(
        "remediation",
        check.data,
        { durationMin: (lesson.meta as { durationMin?: number }).durationMin ?? 55 },
      );
      content = {
        ...(check.data as unknown as Record<string, unknown>),
        provenance: localProvenance("remediation", {
          sourceTitle: sourceAssessmentTitle,
          sourceLocation: (lesson.meta as { unit?: string }).unit ?? "",
          matchingStatus: "confirmed",
          confidence: 0.8,
        }),
      };
      if (!localValidation.passed) {
        content.needsReview = true;
        content.validationIssues = localValidation.issues;
        content.validationScore = localValidation.score;
      }
      usedLocalFallback = true;
    }

    /* 3-b) كيان التشخيص المستقل (kind=diagnosis): عقدة حقيقية في السلسلة
     *    remediation → diagnosis → assessment → lesson، تُقرأ لاحقًا للاستمرارية */
    const diagnosisResource = await repo.createResource(user.id, {
      id: randomUUID(),
      lessonId: lesson.id,
      userId: user.id,
      type: "lesson_plan",
      kind: "diagnosis",
      title: `تشخيص قسم: ${lesson.meta?.sequence || lesson.title}`,
      content: {
        assessmentId: sourceAssessmentId,
        assessmentTitle: sourceAssessmentTitle,
        lessonId: lesson.id,
        criteriaAvgs: diagnosis.criteriaAvgs,
        weakest: remediationMeta.weakest,
        weakCount: diagnosis.weakStudents.length,
        studentsCount: diagnosis.studentsCount,
        correctionIds: records.map((r) => r.id),
        generatedAt: remediationMeta.generatedAt,
      },
      isFavorite: false,
      tags: ["diagnosis"],
    });
    remediationMeta.diagnosisId = diagnosisResource.id;

    /* 4) الحفظ موردًا في نفس الدرس (العنوان والوسم ضُبطا داخل العقد)
     *    + اللقطة المرجعية remediationMeta (P4.3) — تُقرأ لاحقًا ولا تعاد حسابها */
    const finalContent = {
      ...content,
      remediationMeta,
      approval: { status: "draft" },
    };

    const resource = await repo.createResource(user.id, {
      id: randomUUID(),
      lessonId: lesson.id,
      userId: user.id,
      type: "lesson_plan",
      kind: "remediation",
      title: `مذكرة معالجة: ${lesson.meta?.sequence || lesson.title}`,
      content: finalContent,
      isFavorite: false,
      tags: ["معالجة", ...(usedLocalFallback ? ["إطار محلي"] : [])],
    });

    const weakCount = diagnosis.weakStudents.length;
    return ok({
      lessonId: lesson.id,
      resourceId: resource.id,
      sourceAssessmentId,
      weakest,
      weakCount,
      count: diagnosis.count,
      remediationMeta,
      message:
        `وُلّدت مذكرة المعالجة من تشخيص ${diagnosis.count} ورقة مصححة — التركيز على ${weakest}` +
        `${weakCount > 0 ? ` و${weakCount} متعثرًا` : ""}` +
        (usedLocalFallback ? " (إطار محلي جاهز للتحرير — تعذر المحرك لحظتها)" : ""),
    });
  });
}

/* مذكرة علاج محلية من التشخيص — شبكة أمان تعذر فيها كل مزود AI */
function localRemediationMemo(
  meta: import("@/schemas/lesson").LessonMeta,
  weakest: string,
  weakCount: number,
  count: number,
  originalPlan: LessonPlanContent | null,
): unknown {
  const keyTerms = (originalPlan?.keyTerms ?? []).filter((t) => t.term).slice(0, 4);
  const duration = Math.min(meta.durationMin || 55, 55);
  return {
    meta: { ...meta, title: `معالجة — ${meta.sequence || meta.title}`, sequence: "مذكرة معالجة" },
    competency: originalPlan?.competency ?? {
      target: "معالجة التعثر المُشخَّص",
      finals: [],
      components: [weakest],
      knowledgeResources: [],
      methodologicalResources: [],
    },
    objectives: {
      cognitive: [
        {
          text: `أن يعالج المتعثر خطأه في ${weakest} عبر تمارين مكافئة مبسطة`,
          bloom: "apply",
        },
      ],
      skill: [{ text: "أن يعيد استثمار المفاهيم المتعثرة في وضعية إدماج مبسطة", bloom: "apply" }],
      affective: [{ text: "أن يستعيد الثقة في التعامل مع الوضعيات المشابهة", bloom: "understand" }],
    },
    prerequisites: [`مكتسبات الوضعية: ${meta.sequence || meta.title}`],
    materials: ["نماذج إجابات مصححة", "بطاقات تمارين مكافئة", "السبورة"],
    teachingMethods: ["العمل بالمجموعات", "دعم الأقران", "التمرين الموجه"],
    phases: [
      {
        title: "وضعية انطلاق علاجية",
        durationMin: 10,
        teacherRole: "يطمئن المتعثرين ويقدم وضعية قصيرة مبسطة تعيد الثقة",
        learnerRole: "يحاول حل الوضعية البسيطة بلا خوف",
        activity: "مناقشة موجزة لخطأ شائع ظهر في التصحيح (بلا ذكر أسماء)",
        tools: ["السبورة"],
        assessment: "ملاحظة شفهية",
      },
      {
        title: "تذكير بالمفاهيم المتعثرة",
        durationMin: 10,
        teacherRole: "يلخص المفاهيم التي ظهر تعثرها في التقييم",
        learnerRole: "يعيد تنظيم مكتسباته حول المفاهيم",
        activity: "خرائط مفاهيمية سريعة على السبورة",
        tools: ["السبورة", keyTerms.length > 0 ? "بطاقات المفاهيم" : "الكتاب"].filter(Boolean),
        assessment: "أسئلة شفهية موجهة",
      },
      {
        title: "نشاط تصحيحي جماعي",
        durationMin: 15,
        teacherRole: "يعرض الخطأ الشائع في «" + weakest + "» ويصححه جماعيًا خطوة بخطوة",
        learnerRole: "يشارك في تصحيح الخطأ ويتعرف على معايير الإجابة السليمة",
        activity: "تصحيح جماعي لنموذج إجابة متعثر مقابل نموذج سليم",
        tools: ["نموذجا الإجابة"],
        assessment: "مناقشة موجهة",
      },
      {
        title: "عمل المجموعات — دعم الأقران",
        durationMin: 10,
        teacherRole: "يشكل مجموعات تضم متعثرين ومتفوقين مساعدين ويوزع التمارين المكافئة",
        learnerRole: "المتعثر يحل بمساعدة قرينه، والمتفوق يشرح ويوجه",
        activity: "حل تمارين مكافئة للتقييم المصحح بمستوى أبسط درجة",
        tools: ["بطاقات التمارين"],
        assessment: "متابعة فردية",
      },
      {
        title: "تقويم العلاج",
        durationMin: Math.max(5, duration - 45),
        teacherRole: "يعرض وضعية إدماج مبسطة مكافئة ويتحقق من زوال التعثر",
        learnerRole: "ينجز الوضعية فرديًا",
        activity: "وضعية إدماج مبسطة مكافئة للتقييم",
        tools: ["ورقة التقويم"],
        assessment: "مقارنة بمعايير الإجابة الأربعة",
      },
    ],
    dailyMemo: {
      competencyComponent: weakest,
      product: "ورقة تصحيح مؤشرات الخطأ + تمرين إدماج مبسط",
      entrySituation:
        weakCount > 0
          ? `صحّح أستاذك أوراقكم في «${meta.sequence || meta.title}» فوجد أن ${weakCount} من ${count} بحاجة إلى مراجعة ${weakest} — لنسوّ ذلك معًا اليوم بوضعية أبسط ننجح فيها جميعًا.`
          : `أحسنتم في «${meta.sequence || meta.title}»، لكن معيار «${weakest}» يحتاج تقوية عند القسم كله — لنتقنه معًا اليوم بوضعية ناجحة.`,
      partialSituations: [],
      instructions: [
        {
          text: "استخرج من النموذج المصحح الخطأ الشائع وصححه",
          sources: "نماذج الإجابات",
          knowledge: "معايير الإجابة السليمة",
          concepts: keyTerms.map((t) => t.term).slice(0, 3),
          indicators: "تمييز الإجابة السليمة من المتعثرة",
        },
        {
          text: "أنجز التمرين المكافئ بمستوى أبسط ثم قارن بمعايير التصحيح",
          sources: "بطاقات التمارين",
          knowledge: "المضامين المتعثرة",
          concepts: [],
          indicators: "بلوغ نصف العلامة على الأقل",
        },
      ],
      integrationSituation: `بالاعتماد على ما صحّحته اليوم، أنجز وضعية إدماج مبسطة مكافئة لتقويم «${meta.sequence || meta.title}».`,
    },
    assessment: "تقويم العلاج: وضعية مكافئة مبسطة — يعتبر العلاج ناجحًا إذا بلغ المتعثر نصف العلامة",
    summary:
      weakCount > 0
        ? `علاج مستهدف لـ«${weakest}» لدى ${weakCount} متعثرًا من ${count} — إطار محلي جاهز للتحرير.`
        : `تقوية مستهدفة لـ«${weakest}» عند القسم كله — إطار محلي جاهز للتحرير.`,
    keyTerms:
      keyTerms.length > 0
        ? keyTerms
        : [{ term: "المعالجة البيداغوجية", definition: "معالجة التعثر بعد التشخيص" }],
    bankResources: [],
    meta_info: { note: "مذكرة معالجة محلية من التشخيص — حررها بما يناسب قسمك" },
    pedagogicalScore: { score: 0, strengths: [], weaknesses: [], suggestions: [] },
  };
}
