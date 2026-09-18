import { getRepository } from "@/lib/data";
import { buildTeacherContext, type Provenance } from "./teacher-context";
import { chainContextSchema, type ChainContext, type ChainRequest, type ChainTarget } from "@/schemas/chain";
import type { CorrectionRecord } from "@/prompts/correction";

/* ============================================================
 * محرك حل سياق التسلسل — Chain Context Resolver
 *
 * يبني السياق المتسلسل من الوثيقة المصدر نفسها (لا من URL)،
 * ويعيد بناء TeacherContext في كل مرة — خاصة عند تعديل الأستاذ
 * للمستوى/المادة/الدرس — فلا يُمرَّر سياق قديم أبدًا.
 *
 * كل مولد يستقبل هذا السياق يمر بدوره عبر عقد التوليد الموحد،
 * فيُعاد بناء السياق والتحقق على الخادم مرة أخرى وقت التوليد.
 * ============================================================ */

interface SourceDoc {
  type: string;
  id: string;
  lessonId: string | null;
  title: string;
  content: unknown;
}

/** قراءة حقول السياق من محتوى الوثيقة حسب نوعها */
function extractFromContent(doc: SourceDoc): {
  anchor: { level: string; subject: string; unit: string; lessonTitle: string };
  competency: string;
  durationMin?: number;
  objectives: string[];
  strategy?: string;
  provenance?: Provenance;
  weakestCriterion?: string;
} {
  const content = (doc.content ?? {}) as Record<string, unknown>;
  const meta = (content.meta ?? {}) as Record<string, unknown>;

  switch (doc.type) {
    case "lesson_plan": {
      const plan = content as {
        competency?: { target?: string };
        objectives?: { cognitive?: { text: string }[]; skill?: { text: string }[]; affective?: { text: string }[] };
        provenance?: Provenance;
        strategyProfile?: { name?: string };
        meta?: Record<string, unknown>;
      };
      const objs = [
        ...(plan.objectives?.cognitive ?? []).map((o) => o.text),
        ...(plan.objectives?.skill ?? []).map((o) => o.text),
        ...(plan.objectives?.affective ?? []).map((o) => o.text),
      ].slice(0, 6);
      return {
        anchor: {
          level: String(meta.level ?? ""),
          subject: String(meta.subject ?? ""),
          unit: String(meta.unit ?? ""),
          lessonTitle: String(meta.sequence ?? meta.title ?? doc.title),
        },
        competency: plan.competency?.target ?? String(meta.domain ?? ""),
        durationMin: typeof meta.durationMin === "number" ? meta.durationMin : undefined,
        objectives: objs,
        strategy: plan.strategyProfile?.name,
        provenance: plan.provenance,
      };
    }
    case "assessment": {
      const assessment = content as { totalPoints?: number; durationMin?: number; provenance?: Provenance; meta?: Record<string, unknown> };
      return {
        anchor: {
          level: String(meta.level ?? ""),
          subject: String(meta.subject ?? ""),
          unit: String(meta.unit ?? ""),
          lessonTitle: String(meta.sequence ?? meta.title ?? doc.title),
        },
        competency: String(meta.domain ?? ""),
        durationMin: assessment.durationMin,
        objectives: [],
        provenance: assessment.provenance,
      };
    }
    case "activities": {
      const ls = content as { docType?: string; objectives?: string[]; competency?: string; durationMin?: number; provenance?: Provenance };
      return {
        anchor: {
          level: String(meta.level ?? ""),
          subject: String(meta.subject ?? ""),
          unit: String(meta.unit ?? ""),
          lessonTitle: String(meta.sequence ?? meta.title ?? doc.title),
        },
        competency: ls.competency ?? String(meta.domain ?? ""),
        durationMin: ls.durationMin,
        objectives: ls.objectives ?? [],
        provenance: ls.provenance,
      };
    }
    case "active_card": {
      const card = content as { objective?: string; durationMin?: number; strategy?: string; provenance?: Provenance };
      return {
        anchor: {
          level: String(meta.level ?? ""),
          subject: String(meta.subject ?? ""),
          unit: String(meta.unit ?? ""),
          lessonTitle: String(meta.sequence ?? meta.title ?? doc.title),
        },
        competency: String(meta.domain ?? ""),
        durationMin: card.durationMin,
        objectives: card.objective ? [card.objective] : [],
        strategy: card.strategy,
        provenance: card.provenance,
      };
    }
    default:
      return {
        anchor: {
          level: String(meta.level ?? ""),
          subject: String(meta.subject ?? ""),
          unit: String(meta.unit ?? ""),
          lessonTitle: String(meta.sequence ?? meta.title ?? doc.title),
        },
        competency: String(meta.domain ?? ""),
        objectives: [],
      };
  }
}

/** تعبئة مسبقة خاصة بكل هدف — من سياق المصدر لا من فراغ */
function prefillForTarget(
  target: ChainTarget,
  extracted: ReturnType<typeof extractFromContent>,
  ctx: { weakest?: string },
): Record<string, unknown> {
  switch (target) {
    case "active_card":
      return {
        strategy: extracted.strategy ?? "",
        objective: extracted.objectives[0] ?? "",
        durationMin: Math.min(30, extracted.durationMin ?? 30),
      };
    case "activities":
      return {
        objective: extracted.objectives[0] ?? "",
        count: 4,
        difficulty: "medium",
        durationMin: Math.min(30, extracted.durationMin ?? 30),
      };
    case "assessment":
      return {
        kind: "formative",
        questionCount: 5,
        totalPoints: 10,
        durationMin: 15,
        lessonContext: extracted.anchor.lessonTitle,
      };
    case "reassessment":
      /* تقويم التحقق: قصير ومركز على أضعف معيار ظهر في التشخيص —
         التركيز يُدمج في سياق الدرس فيقرأه موجّه التقويم (بلا تغيير مسارات) */
      return {
        kind: "formative",
        questionCount: 4,
        totalPoints: 10,
        durationMin: 12,
        lessonContext: ctx.weakest
          ? `تقويم تحقق بعد المعالجة — «${extracted.anchor.lessonTitle}» مع التركيز على ${ctx.weakest}`
          : `تقويم تحقق بعد المعالجة — «${extracted.anchor.lessonTitle}»`,
      };
    case "mind_map":
      return {};
    case "learning_situation":
      return {
        competency: extracted.competency,
        objectives: extracted.objectives,
        durationMin: Math.min(30, extracted.durationMin ?? 30),
      };
    case "correction":
    case "results_analysis":
    case "remediation":
      return {};
    default:
      return {};
  }
}

/**
 * حل السياق المتسلسل من وثيقة مصدر إلى مولد هدف.
 * يرفع خطأ واضحًا إذا لم توجد الوثيقة أو كان السياق ناقصًا.
 */
export async function resolveChainContext(
  userId: string,
  request: ChainRequest,
): Promise<ChainContext> {
  const repo = await getRepository();
  const warnings: string[] = [];
  let source: SourceDoc;
  let extracted: ReturnType<typeof extractFromContent>;
  let weakest: string | undefined;

  /* ═══ 1) تحميل المصدر حسب نوعه ═══ */
  if (request.from === "results" || request.from === "diagnosis") {
    /* النتائج/التشخيص: ذاكرة القسم في الدرس */
    const lesson = await repo.getLesson(userId, request.id);
    if (!lesson) throw new Error("الدرس غير موجود — لا يمكن حل سياق النتائج.");
    const corrections = (
      (lesson.meta as { corrections?: unknown })?.corrections ?? []
    ) as CorrectionRecord[];
    if (corrections.length === 0) {
      throw new Error("لا تصحيحات محفوظة في هذا الدرس بعد — صحّح أوراقًا أولًا.");
    }
    /* أضعف معيار — نفس منطق مولد المعالجة (حتمي) */
    const CRITERIA: [string, keyof CorrectionRecord["result"]][] = [
      ["الوجاهة (مطابقة الإجابة للمطلوب)", "relevanceScore"],
      ["الاستعمال السليم لأدوات المادة", "toolsScore"],
      ["الانسجام (التسلسل واللغة)", "coherenceScore"],
      ["الإتقان (الاكتمال والشكل)", "masteryScore"],
    ];
    weakest = [...CRITERIA]
      .map(([label, key]) => ({
        label,
        avg: corrections.reduce((a, c) => a + Number(c.result[key] ?? 0), 0) / corrections.length,
      }))
      .sort((a, b) => a.avg - b.avg)[0]!.label;

    const first = corrections[0]!;
    const assessmentResource = first.assessmentId
      ? await repo.getResource(userId, "assessment", first.assessmentId).catch(() => null)
      : null;
    source = {
      type: "results",
      id: request.id,
      lessonId: lesson.id,
      title: `نتائج ${corrections.length} ورقة مصححة`,
      content: assessmentResource?.content ?? {},
    };
    extracted = extractFromContent({
      type: assessmentResource ? "assessment" : "activities",
      id: first.assessmentId ?? "",
      lessonId: lesson.id,
      title: assessmentResource?.title ?? lesson.title,
      content: assessmentResource?.content ?? {
        meta: { ...lesson.meta },
      },
    });
    if (!extracted.anchor.level) {
      extracted.anchor = {
        level: String((lesson.meta as { level?: string }).level ?? ""),
        subject: String((lesson.meta as { subject?: string }).subject ?? ""),
        unit: String((lesson.meta as { unit?: string }).unit ?? ""),
        lessonTitle: String((lesson.meta as { sequence?: string; title?: string }).sequence ?? lesson.title),
      };
    }
  } else {
    const resource = await repo.getResource(userId, request.from as never, request.id);
    if (!resource) throw new Error("الوثيقة المصدر غير موجودة.");
    source = {
      type: resource.type,
      id: resource.id,
      lessonId: resource.lessonId,
      title: resource.title,
      content: resource.content,
    };
    extracted = extractFromContent(source);

    /* المذكرة المعالجة: أضعف معيار من ذاكرة القسم (لتقويم التحقق) */
    if (request.from === "lesson_plan") {
      const content = resource.content as { meta?: Record<string, unknown> };
      const isRemediation = String(content.meta?.sequence ?? "") === "مذكرة معالجة" || String(content.meta?.title ?? "").startsWith("معالجة");
      if (isRemediation && resource.lessonId) {
        const lesson = await repo.getLesson(userId, resource.lessonId).catch(() => null);
        const corrections = ((lesson?.meta as { corrections?: unknown } | undefined)?.corrections ?? []) as CorrectionRecord[];
        if (corrections.length > 0) {
          const CRIT: [string, keyof CorrectionRecord["result"]][] = [
            ["الوجاهة", "relevanceScore"],
            ["الاستعمال السليم لأدوات المادة", "toolsScore"],
            ["الانسجام", "coherenceScore"],
            ["الإتقان", "masteryScore"],
          ];
          weakest = [...CRIT]
            .map(([label, key]) => ({
              label,
              avg: corrections.reduce((a, c) => a + Number(c.result[key] ?? 0), 0) / corrections.length,
            }))
            .sort((a, b) => a.avg - b.avg)[0]!.label;
        }
      }
    }

    /* الوثيقة بلا meta؟ اقرأ السياق من الدرس الأم */
    if (!extracted.anchor.level && resource.lessonId) {
      const lesson = await repo.getLesson(userId, resource.lessonId).catch(() => null);
      if (lesson) {
        extracted.anchor = {
          level: String((lesson.meta as { level?: string }).level ?? ""),
          subject: String((lesson.meta as { subject?: string }).subject ?? ""),
          unit: String((lesson.meta as { unit?: string }).unit ?? ""),
          lessonTitle: String((lesson.meta as { sequence?: string; title?: string }).sequence ?? lesson.title),
        };
      }
    }
  }

  /* ═══ 2) تعديلات الأستاذ — تُطبق قبل إعادة البناء ═══ */
  const overrides = request.overrides ?? {};
  const anchor = {
    level: overrides.level || extracted.anchor.level,
    subject: overrides.subject || extracted.anchor.subject,
    unit: overrides.unit ?? extracted.anchor.unit,
    lessonTitle: overrides.lessonTitle || extracted.anchor.lessonTitle,
  };
  const changedContext =
    (overrides.level && overrides.level !== extracted.anchor.level) ||
    (overrides.subject && overrides.subject !== extracted.anchor.subject) ||
    (overrides.lessonTitle && overrides.lessonTitle !== extracted.anchor.lessonTitle);

  /* ═══ 3) إعادة بناء TeacherContext دائمًا — سياق طازج لا قديم ═══ */
  const teacherCtx = await buildTeacherContext(userId, {
    level: anchor.level,
    subject: anchor.subject,
    lessonTitle: anchor.lessonTitle,
    segment: anchor.unit || undefined,
  }).catch(() => null);

  /* ═══ 4) تحذيرات سلامة السياق ═══ */
  if (changedContext) {
    warnings.push("عدّلت بيانات السياق — أُعيد بناؤه من المصادر الرسمية وفق تعديلك.");
  }
  if (teacherCtx && anchor.lessonTitle && !teacherCtx.isOfficialLesson) {
    warnings.push(`الدرس «${anchor.lessonTitle}» غير موجود في البرنامج الرسمي لهذا المستوى/المادة — المحتوى سيُولَّد بحاجة إلى مراجعة.`);
  }
  if (teacherCtx && teacherCtx.isOfficialLesson && !teacherCtx.memoAvailable) {
    warnings.push("لا مذكرة مرجعية مطابقة لهذا الدرس — سيُولَّد من البنية العامة مع وسم مراجعة.");
  }
  if (!anchor.level || !anchor.subject) {
    warnings.push("المستوى أو المادة غير محددين في الوثيقة المصدر — اخترهما قبل التوليد.");
  }
  if (request.target === "reassessment" && !weakest) {
    warnings.push("لم يُعثر على تشخيص (تصحيحات محفوظة) — سيكون تقويم التحقق عامًا لا مركزًا.");
  }

  /* ═══ 5) التعبئة المسبقة والتحقق من المخطط ═══ */
  const prefill = prefillForTarget(request.target, extracted, { weakest });

  const context = chainContextSchema.parse({
    target: request.target,
    source: {
      type: source.type,
      id: source.id,
      lessonId: source.lessonId ?? undefined,
      title: source.title,
    },
    anchor: {
      level: anchor.level || "غير محدد",
      subject: anchor.subject || "غير محدد",
      unit: anchor.unit,
      lessonTitle: anchor.lessonTitle,
    },
    competency: extracted.competency || teacherCtx?.competency || "",
    durationMin: extracted.durationMin,
    objectives: extracted.objectives,
    strategy: extracted.strategy,
    weakestCriterion: weakest,
    prefill,
    provenance: extracted.provenance ?? teacherCtx?.provenance,
    contextSnapshot: {
      isOfficialLesson: teacherCtx?.isOfficialLesson ?? false,
      memoAvailable: teacherCtx?.memoAvailable ?? false,
      segment: teacherCtx?.segment ?? anchor.unit,
      matchingStatus: teacherCtx?.provenance?.matchingStatus ?? "unmatched",
      confidence: teacherCtx?.provenance?.confidence ?? 0,
    },
    warnings,
    issuedAt: new Date().toISOString(),
  });

  return context;
}
