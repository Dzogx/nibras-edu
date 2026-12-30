import { checkRateLimit } from "@/lib/rate-limit";
import { randomUUID } from "crypto";
import { z } from "zod";
import type { NextResponse } from "next/server";
import { handleRoute, ok, fail } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { buildSemesterExamPrompt, type TaughtSituation } from "@/prompts/semester-exam";
import { runDocumentGenerator, applyPipelineMeta } from "@/services/generator-pipeline";
import { getCombinedExamStructure as combinedStructure } from "@/data/assessment-rules";
import { assessmentContentSchema } from "@/schemas/assessment";
import { semesterLabels, combinedExamSubjects, officialExamDisplayTitle } from "@/data/assessment-rules";
import { logger } from "@/lib/logger";
import { SITUATIONS } from "@/data/situations";
import { buildCoverageGraph } from "@/graph/teacher/coverage";
import { buildBlueprint, blueprintToPromptConstraints, validateBlueprintInvariant } from "@/graph/assessment/blueprint";
import { examLevelShort, parseCustomExamConcepts, segmentOrderForLesson } from "@/lib/exam-segments";
import { anyVerifiedPack, buildExamSourcePack, filterPackElements, fillQuestionsFromPacks, mergeLessonPlanIntoPack, type FillableExamQuestion } from "@/services/exam-source-pack";
import { auditExamCoverage, auditExamGrounding, packCorpus } from "@/services/exam-grounding";
import { auditExamInspector } from "@/services/exam-inspector-audit";
import { deriveValidationState, mergeFindingsIntoValidation } from "@/lib/document-lifecycle";
import { listCurriculumCatalog } from "@/data/curriculum-map-lookup";
import { buildDeterministicPaper, deterministicEngineEnabled } from "@/services/semester-paper-engine";

/** تحويل مستوى عربي إلى مختصر 1AM…4AM */
function levelShortOf(level: string): string {
  return examLevelShort(level);
}
function subjectIdOf(subject: string): string {
  if (/جغراف/.test(subject)) return "sub-geo";
  if (/مدني/.test(subject)) return "sub-civ";
  return "sub-hist";
}

/**
 * W1: قضايا التحقق النهائية كما استقرّت في المحتوى بعد كل عمليات الدمج
 * (validation المهيكل + الحقل القديم validationIssues) — مصدر واحد للحقيقة
 * كي لا تعرض الواجهة نجاحًا بينما المحتوى needs_review بمصدر قضايا آخر.
 */
function finalValidationIssues(content: Record<string, unknown>): string[] {
  const fromField = Array.isArray(content.validationIssues) ? (content.validationIssues as string[]) : [];
  const recordIssues = (content.validation as { issues?: unknown } | undefined)?.issues;
  const fromRecord = Array.isArray(recordIssues) ? (recordIssues as string[]) : [];
  return [...new Set([...fromRecord, ...fromField].map((x) => String(x ?? "").trim()).filter(Boolean))];
}
/** الوضعيات الرسمية لمقطع معين — fallback عندما لا يملك الأستاذ مذكرات بعد */
function officialSituationsForSemester(
  level: string,
  subject: string,
  semester: 1 | 2 | 3,
  onlySubject?: string,
): TaughtSituation[] {
  const short = levelShortOf(level);
  if (!short) return [];
  const subjects = onlySubject ? [onlySubject] : combinedExamSubjects(subject);
  const idx = semester - 1;
  const out: TaughtSituation[] = [];
  const gap: string[] = [];
  for (const subj of subjects) {
    const sid = subjectIdOf(subj);
    const segments = (SITUATIONS as Record<string, Record<string, Record<string, { title: string; integration?: boolean }[]>>>)[short]?.[sid] ?? {};
    /* الخلل (2026-11-25): كان الترتيب يُقرأ بـ index على كل مادة، ومقاطع التاريخ
       والجغرافيا ليست متوازية العدد — فكانت الجغرافيا تسقط والمقطع يُقرأ خطأ.
       الآن يُحدد المقطع باسمه الرسمي عبر segmentOrderForLesson، ولكل مادة. */
    const segName = Object.keys(segments).find((name) => segmentOrderForLesson(name, subj, level) === idx);
    if (!segName) {
      gap.push(subj);
      continue;
    }
    for (const s of segments[segName] ?? []) {
      if (s.integration) continue;
      out.push({ title: s.title, segment: segName, subject: subj, competency: "" });
    }
  }
  /* مادة لا مقطع لها في هذا الفصل: نُبقي الأخرى بدل إسقاط الورقة كلها */
  if (out.length > 0 && gap.length > 0) {
    logger.warn("semester exam: subject has no segment for semester", { level, semester, missing: gap });
  }
  return out;
}
function officialSegmentNames(level: string, subject: string): string[] {
  const short = levelShortOf(level);
  if (!short) return ["الأول", "الثاني", "الثالث"];
  const firstSubj = combinedExamSubjects(subject)[0] ?? subject;
  const sid = subjectIdOf(firstSubj);
  const segs = Object.keys((SITUATIONS as Record<string, Record<string, Record<string, unknown>>>)[short]?.[sid] ?? {});
  return segs.length === 3 ? segs : ["الأول", "الثاني", "الثالث"];
}

/**
 * مولّد اختبار الفصل التلقائي:
 * يقرأ مذكرات الأستاذ في المستوى/المادة المحددين، يحدد الوضعيات
 * المدروسة فعلاً في فصل معين (مقطع = فصل)، يجمع رؤى من التصحيحات
 * المحفوظة (أضعف المعايير)، ثم يولّد اختباراً رسمياً كاملاً منها.
 * إن لم تكن مذكرات في المقطع، يولّد من الوضعيات الرسمية للمقطع
 * نفسه (لا طريق مسدود — الزر عملي حتى للأستاذ الجديد).
 */
export const maxDuration = 300;

/** أحداث بث توليد الاختبار (SSE): نبضات تمنع قطع الاتصال الصامت + مراحل + النتيجة */
type ExamSSEEvent =
  | { type: "stage"; stage: "blueprint" | "ai" | "validation"; status: "running" | "done" }
  | { type: "ping"; elapsedMs: number }
  | {
      type: "done";
      result: {
        lessonId: null;
        resourceId: string;
        situationsUsed: string[];
        overallWeakest: string | null;
        usedOfficialFallback: boolean;
        usedOfficialSupplement: boolean;
        needsReview: boolean;
        groundingIssues: string[];
        /** كل قضايا التحقق النهائية المدمجة في المحتوى (pipeline + استناد + مفتش) */
        validationIssues: string[];
        /** «detector» = مولّد الورقة الحتمي · «ai» = مزوّد ذكاء حقيقي ·
         * «demo» = الوضع التجريبي (محرك القوالب) — من مسار التوليد الفعلي */
        paperSource: "detector" | "ai" | "demo";
        message: string;
      };
    }
  | { type: "error"; message: string; code?: string };

const examLevelSchema = z.enum([
  "السنة الأولى متوسط",
  "السنة الثانية متوسط",
  "السنة الثالثة متوسط",
  "السنة الرابعة متوسط",
]);
const examSubjectSchema = z.enum(["التاريخ والجغرافيا", "التاريخ", "الجغرافيا", "التربية المدنية"]);

const selectedSituationSchema = z.object({
  title: z.string().min(1).max(200),
  subject: z.string().min(1).max(80),
  elements: z.array(z.string().min(1).max(400)).min(1).max(20),
  segment: z.string().max(120).optional(),
});

const bodySchema = z.object({
  level: examLevelSchema,
  subject: examSubjectSchema,
  semester: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  semesters: z.array(z.union([z.literal(1), z.literal(2), z.literal(3)])).min(1).max(3).optional(),
  examKind: z.enum(["semester", "quiz"]).optional(),
  customConcepts: z.array(z.string().min(1)).max(30).optional(),
  selectedSituations: z.array(selectedSituationSchema).max(24).optional(),
});

export async function POST(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    /* حارس الحصص المجانية — حماية من الاستنزاف لا من الاستعمال */
    const limited = checkRateLimit(`gen:exam:${user.id}`, 6, 3600000);
    if (!limited.allowed) {
      const minutes = Math.ceil(limited.resetInMs / 60000);
      return fail(`بلغت حد اختبارات الفصل لهذه الساعة (${minutes} دقيقة متبقية) — حصص الذكاء المجانية مشتركة بين الأساتذة، والحد يحميها للجميع.`, "RATE_LIMITED", 429);
    }

    const body = await bodySchema.parseAsync(await request.json().catch(() => ({})));
    const examKind = body.examKind === "quiz" ? "quiz" : "semester";
    const includeIntegration = examKind !== "quiz";
    const pickedSemesters = (body.semesters?.length ? body.semesters : [body.semester]) as (1 | 2 | 3)[];
    if (examKind === "quiz" && /الرابعة|4AM/.test(body.level)) {
      return fail("السنة الرابعة: التقويم التحصيلي أو التجريبي BEM مع إدماج. الفرض بلا إدماج للمستويات 1–3 فقط.", "BAD_REQUEST", 400);
    }
    const repo = await getRepository();

    // 1) جمع كل دروس الأستاذ في هذا المستوى — الاختبار المشترك يقرأ المادتين معًا
    const subjects = combinedExamSubjects(body.subject);
    const isCombined = subjects.length > 1;
    const lessons = await repo.listLessons(user.id);
    const matching = lessons.filter(
      (l) => l.meta?.level === body.level && subjects.includes(l.meta?.subject ?? ""),
    );

    // 2) تحديد الوضعيات المدروسة في الفصل المطلوب (مقطع = فصل)
    const segmentIndex = body.semester - 1; // 0-based
    const segNamesOfficial = officialSegmentNames(body.level, body.subject);
    const segName = segNamesOfficial[segmentIndex] ?? ["الأول", "الثاني", "الثالث"][segmentIndex] ?? "الأول";

    const situations: TaughtSituation[] = [];
    const correctionTotals = new Map<string, { sum: number; count: number }>();
    const criterionKeys = {
      الوجاهة: "relevanceScore",
      "الاستعمال السليم": "toolsScore",
      الانسجام: "coherenceScore",
      الإتقان: "masteryScore",
    } as const;
    /* P4.5: معرفات دروس الوضعيات المغطاة — تُختم على الوثيقة
     * فيظهر الاختبار في مساحة عمل كل درس من دروسها */
    const linkedLessonIds: string[] = [];
    let usedOfficialFallback = false;
    let usedOfficialSupplement = false;

    if (matching.length > 0) {
      for (const lesson of matching) {
        const unit = lesson.meta?.unit ?? "";
        const seq = lesson.meta?.sequence ?? lesson.meta?.title ?? "";
        // ترتيب المقطع حسب موضوع الدرس نفسه (التاريخ في مقاطع التاريخ والجغرافيا في مقاطعها)
        const order = segmentOrderForLesson(unit, lesson.meta?.subject ?? body.subject, lesson.meta?.level ?? body.level);
        /* المقطع غير المعروف لا يُسند تخمينًا لأي فصل؛ يُكمل الرسمي فقط مادةً بمادة */
        const isRightSegment = pickedSemesters.some((n) => order === n - 1);

        if (!isRightSegment) continue;

        const taughtTitle = seq || lesson.title;
        let sourcePack = buildExamSourcePack({
          level: body.level,
          subject: lesson.meta?.subject ?? body.subject,
          unit: unit || undefined,
          title: taughtTitle,
          sequence: seq || taughtTitle,
        });
        const plans = await repo.listResources(user.id, { lessonId: lesson.id, types: ["lesson_plan"] }).catch(() => []);
        if (plans[0]?.content) sourcePack = mergeLessonPlanIntoPack(sourcePack, plans[0].content);
        situations.push({
          title: taughtTitle,
          segment: unit || segName,
          subject: lesson.meta?.subject ?? body.subject,
          competency: lesson.meta?.domain ?? "",
          source: "taught",
          sourcePack,
        });
        linkedLessonIds.push(lesson.id);

        // نجمع درجات التصحيح الفعلية عبر كل الأوراق؛ لا نختار أضعف معيار من أول درس فقط.
        const corrections = (lesson.meta as { corrections?: { result?: Record<string, unknown> }[] })?.corrections ?? [];
        for (const correction of corrections) {
          for (const [label, key] of Object.entries(criterionKeys)) {
            const value = Number(correction.result?.[key]);
            if (!Number.isFinite(value)) continue;
            const aggregate = correctionTotals.get(label) ?? { sum: 0, count: 0 };
            aggregate.sum += value;
            aggregate.count++;
            correctionTotals.set(label, aggregate);
          }
        }
      }
    }

    if (situations.length === 0) {
      // Fallback: لا مذكرات في هذا المقطع — نولّد من الوضعيات الرسمية للمقطع نفسه
      const official = pickedSemesters.flatMap((n) => officialSituationsForSemester(body.level, body.subject, n));
      if (official.length > 0) {
        situations.push(
          ...official.map((item) => ({
            ...item,
            source: "official" as const,
            sourcePack: buildExamSourcePack({
              level: body.level,
              subject: item.subject,
              unit: item.segment,
              title: item.title,
              sequence: item.title,
            }),
          })),
        );
        usedOfficialFallback = true;
      } else {
        // لا مذكرات ولا وضعيات رسمية معروفة — طريق مسدود حقيقي
        const semestersWithLessons = new Set<number>();
        for (const lesson of matching) {
          const order = segmentOrderForLesson(lesson.meta?.unit ?? "", lesson.meta?.subject ?? body.subject, lesson.meta?.level ?? body.level);
          if (order >= 0) semestersWithLessons.add(order + 1);
        }
        const hint =
          semestersWithLessons.size > 0
            ? ` مذكراتك الموجودة في ${[...semestersWithLessons].sort().map((s) => semesterLabels[s as 1 | 2 | 3]).join(" و")} — بدّل الفصل في الأعلى إلى أحدها.`
            : ` سيولّد التقويم من الوضعيات الرسمية للمقطع «${segName}» (لا مذكرات مطلوبة).`;
        // إن كانت الوضعيات الرسمية موجودة فعليًا لا نصل هنا — لكن نحتاط
        if (official.length === 0) {
          return fail(
            `لا وضعيات مدروسة في ${semesterLabels[body.semester]} (مقطع ${segName}).${hint}`,
            "BAD_REQUEST",
            400,
          );
        }
      }
    }

    /* الاختبار مشترك حتى لو اختار الأستاذ التاريخ أو الجغرافيا منفردة:
       إن وُجدت مذكرات مادة واحدة فقط، نُكمل المادة الأخرى من وضعياتها الرسمية
       المحددة لذلك المستوى والمقطع، ونوسم مصدر كل وضعية بدل أن نطلب من النموذج اختراعها. */
    if (situations.length > 0 && isCombined) {
      const missingSubjects = subjects.filter((subj) => !situations.some((s) => s.subject === subj));
      for (const missingSubject of missingSubjects) {
        const officialSupplement = pickedSemesters.flatMap((n) =>
          officialSituationsForSemester(body.level, body.subject, n, missingSubject),
        );
        if (officialSupplement.length > 0) {
          situations.push(
            ...officialSupplement.map((item) => ({
              ...item,
              source: "official" as const,
              sourcePack: buildExamSourcePack({
                level: body.level,
                subject: item.subject,
                unit: item.segment,
                title: item.title,
                sequence: item.title,
              }),
            })),
          );
          usedOfficialSupplement = true;
        }
      }
    }

    // مفاهيم مخصصة من الأستاذ — تتقدم على كل شيء (حتى مذكراته والرسمية)
    if (body.customConcepts && body.customConcepts.length > 0) {
      const custom = parseCustomExamConcepts(
        body.customConcepts,
        isCombined,
        isCombined ? body.subject : "التربية المدنية",
      );
      if (custom.error) return fail(custom.error, "BAD_REQUEST", 400);
      const customSits: TaughtSituation[] = custom.concepts.map((concept) => ({
        title: concept.title,
        segment: segName,
        subject: concept.subject,
        competency: "",
        source: "custom",
      }));
      situations.length = 0;
      situations.push(...customSits);
      linkedLessonIds.length = 0;
      usedOfficialFallback = false;
      usedOfficialSupplement = false;
    }

    if (!body.customConcepts?.length && body.selectedSituations && body.selectedSituations.length > 0) {
      const picked: TaughtSituation[] = [];
      for (const sel of body.selectedSituations) {
        const subj = sel.subject;
        if (isCombined && subj !== "التاريخ" && subj !== "الجغرافيا") {
          return fail("في الورقة المشتركة اختر وضعيات من التاريخ والجغرافيا فقط.", "BAD_REQUEST", 400);
        }
        if (!isCombined && subj !== body.subject && subj !== "التربية المدنية") {
          return fail(`الوضعية «${sel.title}» ليست من مادة ${body.subject}.`, "BAD_REQUEST", 400);
        }
        let sourcePack = buildExamSourcePack({
          level: body.level,
          subject: subj,
          unit: segName,
          title: sel.title,
          sequence: sel.title,
        });
        if (!sel.elements.length) {
          return fail(`حدّد عناصر تعلم لـ «${sel.title}» — الأسئلة تُبنى منها لا من العنوان وحده.`, "NEEDS_ELEMENTS", 400);
        }
        sourcePack = filterPackElements(sourcePack, sel.elements);
        const taughtMatch = situations.find((s) => s.title === sel.title && s.subject === subj);
        if (taughtMatch?.sourcePack) sourcePack = filterPackElements(taughtMatch.sourcePack, sel.elements);
        picked.push({
          title: sel.title,
          segment: sel.segment || taughtMatch?.segment || segName,
          subject: subj,
          competency: taughtMatch?.competency || sourcePack.competency || "",
          source: taughtMatch?.source === "taught" ? "taught" : "official",
          sourcePack,
          focusElements: sel.elements,
        });
      }
      if (isCombined) {
        const missing = subjects.filter((subj) => !picked.some((s) => s.subject === subj));
        if (missing.length) return fail(`الاختبار مشترك؛ أضف وضعية واحدة على الأقل من ${missing.join(" و")}.`, "BAD_REQUEST", 400);
      }
      situations.length = 0;
      situations.push(...picked);
      usedOfficialFallback = picked.every((s) => s.source === "official");
      usedOfficialSupplement = picked.some((s) => s.source === "official") && picked.some((s) => s.source === "taught");
      linkedLessonIds.length = 0;
      for (const s of picked) {
        const lesson = matching.find((l) => (l.meta?.sequence ?? l.meta?.title ?? l.title) === s.title);
        if (lesson) linkedLessonIds.push(lesson.id);
      }
    }

    // Phase 2: Coverage Graph + Blueprint — Graph يقرر القيود، LLM ينفذ فقط
    const coverageGraph = buildCoverageGraph(lessons, {
      level: body.level,
      subject: body.subject,
      levelShort: levelShortOf(body.level) as "1AM" | "2AM" | "3AM" | "4AM",
      subjectId: subjectIdOf(body.subject) as "sub-hist" | "sub-geo" | "sub-civ",
    });
    const blueprint = buildBlueprint({
      level: body.level,
      subject: body.subject,
      segment: segName,
      semester: body.semester,
      coverageGraph,
      taughtTitles: situations.filter((s) => s.source === "taught").map((s) => s.title),
      officialTitles: officialSituationsForSemester(body.level, body.subject, body.semester).map((s) => s.title),
      officialSupplementTitles: situations.filter((s) => s.source === "official" && !usedOfficialFallback).map((s) => s.title),
      customTitles: situations.filter((s) => s.source === "custom").map((s) => s.title),
      usedCustomConcepts: Boolean(body.customConcepts?.length),
      usedOfficialFallback,
    });
    const bpCheck = validateBlueprintInvariant(blueprint);
    if (!bpCheck.passed) {
      logger.warn("blueprint invariant failed", { issues: bpCheck.issues.join(" | ").slice(0, 200) });
    }

    // 3) أضعف معيار عام: المتوسط الموزون من جميع أوراق التصحيح في المقطع.
    const overallWeakest = [...correctionTotals.entries()]
      .filter(([, value]) => value.count > 0)
      .map(([label, value]) => [label, value.sum / value.count] as const)
      .sort((a, b) => a[1] - b[1])[0]?.[0];

    // 4) إنشاء حاوية التقويم — **لا ننشئ درسًا في (دروسي)** — الحفظ الصحيح في المكتبة فقط
    // تصحيح مكان الحفظ: التقويم وثيقة تقويمية مستقلة (assessment/exam) بلا درس وهمي
    const semLabel = pickedSemesters.length === 1 ? semesterLabels[pickedSemesters[0]!] : "مقاطع متعددة";
    const examSubject = isCombined ? "التاريخ والجغرافيا" : body.subject;
    const combined = combinedStructure(body.level, body.subject);
    const paperTitle = officialExamDisplayTitle(examSubject, semLabel, "", {
      kind: examKind,
      multi: pickedSemesters.length > 1,
    });
    const topicTitle = situations[0]?.title || segName;
    const examMeta = {
      country: "الجزائر",
      cycle: "التعليم المتوسط",
      level: body.level,
      subject: examSubject,
      unit: `مقطع ${segName}`,
      sequence: topicTitle,
      domain: "",
      title: topicTitle,
      /* رقم الفصل (1/2/3) — يحفظه المولّد ليطبع قالب الورقة «الأول/الثاني/الثالث»
         بلا اشتقاق نصي هش. متعدد المقاطع ← بلا رتبة. */
      semesterNumber: pickedSemesters.length === 1 ? pickedSemesters[0] : undefined,
      durationMin: combined.durationMin,
      learnerCount: 32,
      situationType: includeIntegration ? ("integration" as const) : ("learning" as const),
    };

    // 5) توليد الاختبار — عبر عقد التوليد الموحد (سياق + مواصفة + تحقق + مصدر) — Phase 2: Blueprint يقيّد LLM
    const basePrompt = buildSemesterExamPrompt({
      level: body.level,
      subject: body.subject,
      semester: body.semester,
      situations,
      overallWeakest,
      learnerCount: 32,
      examKind,
    });
    const prompt = {
      ...basePrompt,
      user: basePrompt.user + "\n\n" + blueprintToPromptConstraints(blueprint),
      version: basePrompt.version + "+blueprint",
    };

    /* بث SSE بدل رد JSON الواحد: 55–75 ثانية بلا بايتات كانت تُقتل على شبكات
       الجوال فيبدو التوليد «معطّلًا» رغم حفظه على الخادم (سجل ai_generations
       أثبت وصول محاولتين كاملتين دون أن يرى الأستاذ شيئًا). النبضات كل 10 ثوانٍ
       تُبقي الاتصال حيًّا، وأحداث المراحل تُظهر التقدّم، والعميل يستعيد المورد
       ذاتيًا إن انقطع البث رغم ذلك. */
    const encoder = new TextEncoder();
    const startedAtMs = Date.now();
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const send = (event: ExamSSEEvent) => {
          try {
            controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
          } catch {
            /* انقطع العميل — التوليد يكمل والمكتمل يُحفظ */
          }
        };
        const heartbeat = setInterval(() => {
          send({ type: "ping", elapsedMs: Date.now() - startedAtMs });
        }, 10000);
        send({ type: "stage", stage: "blueprint", status: "done" });
        send({ type: "stage", stage: "ai", status: "running" });
        try {
      /* ═══ مصدر الورقة ═══
         المولّد الحتمي (`buildSemesterPaper`) يُجرَّب أولًا حين يُشغّله
         `SEMESTER_PAPER_ENGINE=deterministic`. ولا يُعتمد مخرَجه إلا بعد
         بواباته الثلاث (20 نقطة · عشرون معيارًا · تغطية ومفتش)؛ وإن سقط
         نكمل إلى مزوّد AI بلا أن يرى الأستاذ فرقًا في الواجهة. عندها
         `paperSource` في النتيجة يقول له — ولي — أيّ ورقةٍ طُبعت فعلًا.
         (لأن الأثر السلوكي يجب أن يكون مرئيًا لا مفترضًا.) */
      /* ورقة متعددة المقاطع لا يبنيها المولّد الحتمي بعد (يأخذ مقطعًا واحدًا
         لكل مادة)، فلا نجعلها تسقط صامتة على مقطع أول: تذهب إلى AI. */
      const engineEnabled = deterministicEngineEnabled() && pickedSemesters.length === 1;
      if (engineEnabled) {
        const gate = buildDeterministicPaper({
          level: body.level,
          subject: body.subject,
          semester: pickedSemesters[0] ?? body.semester,
          examKind,
          situations,
        });
        if (gate.paper) {
          const paper = gate.paper.paper;
          const examId = randomUUID();
          const content = {
            kind: "exam" as const,
            title: paper.title,
            instructions: "",
            questions: paper.questions,
            totalPoints: paper.totalPoints,
            durationMin: paper.durationMin,
            examMeta: paper.examMeta,
            situationsUsed: paper.situationsUsed,
            notes: paper.notes,
            blueprint,
            linkedLessons: linkedLessonIds,
            approval: { status: "draft" },
            /* W3: ختم نسب صريح للمولّد الحتمي نفسه — بلا مزوّد/نموذج AI مختلق.
               بلا هذا الختم كانت الورقة النظيفة تتجاوز بوابة الاعتماد لأن
               البوابة تبحث عن provenance.generator. */
            provenance: {
              generator: "detector",
              model: "semester-paper-engine",
              generatedAt: new Date().toISOString(),
            },
            paperSource: "detector",
            paperSettings: {
              examTitle: paper.title,
              level: body.level,
              subject: examSubject,
              showStudentFields: false,
              footerText: "بالتوفيق والنجاح",
              fontFamily: "Traditional Arabic",
              marginsMm: 10,
              fontSizePt: 12,
            },
            sourceNote: usedOfficialFallback
              ? `مولّد من الوضعيات الرسمية لمقطع «${segName}» — بلا مذكرات مسبقة`
              : usedOfficialSupplement
                ? `مزيج موثق: من مذكرات الأستاذ للمواد المدروسة، ومُكمل بوضعيات المادة الأخرى الرسمية لمقطع «${segName}»`
                : undefined,
          };
          const warnings = gate.paper.warnings;
          if (warnings.length) {
            mergeFindingsIntoValidation(content, warnings, {
              suggestion: "راجع السند والتغطية قبل الاعتماد.",
              source: "semester-paper-engine",
            });
          }
          await repo.createResource(user.id, {
            id: examId,
            lessonId: null,
            userId: user.id,
            type: "assessment",
            kind: "exam",
            title: paper.title,
            content,
            isFavorite: false,
            tags: [body.level, examSubject, `مقطع ${segName}`, semLabel],
          });
          send({ type: "stage", stage: "validation", status: "done" });
          send({
            type: "done",
            result: {
              lessonId: null,
              resourceId: examId,
              situationsUsed: paper.situationsUsed.map((s) => s.title),
              overallWeakest: overallWeakest ?? null,
              usedOfficialFallback,
              usedOfficialSupplement,
              /* W1: من الحالة النهائية الموحدة للمحتوى، لا من warnings وحدها */
              needsReview: deriveValidationState(content) === "needs_review",
              groundingIssues: warnings,
              validationIssues: finalValidationIssues(content),
              paperSource: "detector",
              message: `وُلّدت ورقة ${semLabel} بمولّد الورقة الحتمي (${paper.questions.length} سؤالًا · ${paper.totalPoints} نقطة) من ${paper.situationsUsed.length} وضعية — محفوظة في المكتبة كمسودة، راجعها واعتمدها`,
            },
          });
          /* الإغلاق الوحيد في finally أدناه — إغلاقه هنا ثم return كان
             يرفع Invalid state عند الإغلاق الثاني. */
          return;
        }
        logger.warn("semester paper engine fell back to AI", {
          failures: gate.failures.map((f) => `${f.stage}: ${f.reason}`).join(" | ").slice(0, 300),
        });
      }
      const run = await runDocumentGenerator({
        task: "assessment",
        documentType: includeIntegration ? "semester_exam" : "exam",
        prompt,
        schema: assessmentContentSchema,
        input: {
          meta: examMeta,
          situations,
          /* المزوّد التجريبي يشتق النوع من العنوان فيسقط إلى قوالب تكوينية
             جوفاء لأن «التقويم التحصيلي» لا يطابق /اختبار|exam/. نمرّر
             الخيارات صراحةً: ورقة اختبار بالبنية الرسمية (ن=20، 90د). */
          options: {
            kind: "exam" as const,
            questionCount: 6,
            totalPoints: combined.totalPoints,
            difficulty: "medium" as const,
            durationMin: combined.durationMin,
            bloom: "understand" as const,
            types: [],
          },
        },
        userId: user.id,
        anchor: {
          level: body.level,
          subject: body.subject,
          lessonTitle: topicTitle,
          segment: segName,
        },
        temperature: 0.4,
        validationExtra: {
          expectedPoints: combined.totalPoints,
          sourceAvailability: anyVerifiedPack(situations.flatMap((s) => (s.sourcePack ? [s.sourcePack] : [])))
            ? "verified"
            : "titles_only",
        },
        /* F7 (P3.1): سقف أعلى لأكبر وثيقة تقويم (كان 8000) */
        maxOutputTokens: 32000,
        /* تُملأ الفراغات من حزم المصادر قبل التطبيع والتحقق؛ لا تُستبدل إجابات النموذج. */
        postProcess: (data) => {
          const questions = (data as unknown as { questions?: FillableExamQuestion[] }).questions ?? [];
          fillQuestionsFromPacks(
            questions,
            situations
              .filter((s) => s.sourcePack)
              .map((s) => ({ subject: s.subject, pack: s.sourcePack! })),
            { level: body.level },
          );
          return data;
        },
      });
      send({ type: "stage", stage: "ai", status: "done" });
      send({ type: "stage", stage: "validation", status: "running" });

      const examId = randomUUID();
      /* W2: مصدر الورقة من حقيقة المسار الفعلي — نتيجة المزود (isDemo)،
         لا ختم «ai» قسري: ورقة الوضع التجريبي تُعلن demo في الحدث والتخزين */
      const paperSource: "ai" | "demo" =
        run.isDemo === true || (run.isDemo === undefined && run.provider === "demo") ? "demo" : "ai";
      const content = {
        ...applyPipelineMeta(run.data as Record<string, unknown>, run),
        paperSource,
        title: paperTitle,
        durationMin: combined.durationMin,
        blueprint, // Phase 2: Graph يقرر القيود قبل LLM
        // النماذج قد تُغفل kind رغم الهيكل — الاختبار هنا رسمي دائمًا
        kind: "exam",
        // الحاوية الجديدة: لا lessonId — يُحفظ في المكتبة فقط، مع ربطه بالمقطع للعرض في مساحات الدروس
        examMeta,
        /* P4.5: نسب الاختبار إلى دروس الوضعيات التي بُني منها —
         * مساحة عمل كل درس تعرضه ضمن «التقويمات التحصيلية المرتبطة» */
        linkedLessons: linkedLessonIds,
        approval: { status: "draft" },
        paperSettings: {
          examTitle: paperTitle,
          level: body.level,
          subject: examSubject,
          showStudentFields: false,
          footerText: "بالتوفيق والنجاح",
          fontFamily: "Traditional Arabic",
          marginsMm: 10,
          fontSizePt: 12,
        },
        ...(usedOfficialFallback
          ? { sourceNote: `مولّد من الوضعيات الرسمية لمقطع «${segName}» — بلا مذكرات مسبقة` }
          : usedOfficialSupplement
            ? { sourceNote: `مزيج موثق: من مذكرات الأستاذ للمواد المدروسة، ومُكمل بوضعيات المادة الأخرى الرسمية لمقطع «${segName}»` }
            : {}),
      };
      const packs = situations.flatMap((s) => (s.sourcePack ? [s.sourcePack] : []));
      const examQuestions = ((content as { questions?: unknown[] }).questions ?? []) as never;
      const leakedTitle = (examQuestions as { text?: string; context?: string }[]).some((q) =>
        /التقويم التحصيلي/.test(`${q.text ?? ""} ${q.context ?? ""}`),
      );
      if (leakedTitle) {
        /* P0-2: عبر الدمج نفسه كي تتّسق حالة التحقق مع علامة المراجعة (كانت تبقى «validated») */
        mergeFindingsIntoValidation(
          content as Record<string, unknown>,
          ["المولّد أعاد عنوان الورقة بدل محتوى الوضعية — أعد التوليد بعد اختيار عناصر التعلم."],
          { source: "generator-pipeline" },
        );
      }
      const inspector = auditExamInspector(examQuestions, packs, {
        durationMin: (content as { durationMin?: number }).durationMin,
        totalPoints: 20,
        isBem: /الرابعة|4AM/.test(body.level),
      });
      const groundingIssues = [
        ...auditExamGrounding(examQuestions, packCorpus(packs)),
        ...auditExamCoverage(examQuestions, packs),
        ...inspector.issues,
      ].slice(0, 12);
      Object.assign(content, { inspectorChecks: inspector.checks });
      if (groundingIssues.length) {
        /* P0-2: دمج لا استبدال — كان هذا الكائن يمحو قضايا العلامات وبلوم والسلم ودرجة الجودة */
        mergeFindingsIntoValidation(content as Record<string, unknown>, groundingIssues, {
          suggestion: "احذف التاريخ غير الوارد في الكتاب أو ثبّت أصل السند قبل الاعتماد.",
          source: "exam-grounding",
        });
      }

      await repo.createResource(user.id, {
        id: examId,
        lessonId: null,
        userId: user.id,
        type: "assessment",
        kind: "exam",
        title: paperTitle,
        content,
        isFavorite: false,
        tags: [body.level, examSubject, `مقطع ${segName}`, semLabel],
      });
      send({ type: "stage", stage: "validation", status: "done" });

      const bySubjCount = subjects
        .map((subj) => {
          const n = situations.filter((x) => x.subject === subj).length;
          return n > 0 ? `${n} وضعية ${subj}` : null;
        })
        .filter(Boolean)
        .join(" و");
      const result = {
        lessonId: null,
        resourceId: examId,
        situationsUsed: situations.map((s) => s.title),
        overallWeakest: overallWeakest ?? null,
        usedOfficialFallback,
        usedOfficialSupplement,
        /* W1: إشارة النجاح من الحالة الموحدة النهائية — تشمل قضايا pipeline
           المدمجة وقضية العنوان المسرّب، لا grounding وحدها */
        needsReview: deriveValidationState(content) === "needs_review",
        groundingIssues,
        validationIssues: finalValidationIssues(content as Record<string, unknown>),
        paperSource,
        /* W2: رسالة الحدث نفسها تُفصح عن التجريبي — لا نجاح أخضر صامتًا بورقة قوالب */
        message: (() => {
          const base = usedOfficialFallback
            ? `وُلّد التقويم التحصيلي ${semLabel} — مقطع «${segName}» من الوضعيات الرسمية (${bySubjCount}) — راجعه في المكتبة واعتمده، وعدّل أي سؤال قبل الطباعة`
            : usedOfficialSupplement
              ? `وُلّد التقويم التحصيلي ${semLabel} من مذكراتك (${situations.filter((s) => s.source === "taught").length}) مع استكمال المادة الأخرى بوضعياتها الرسمية (${bySubjCount}) — تحقّق من المواد والمصادر قبل الاعتماد`
              : `وُلّد اختبار ${semLabel} — ورقة ${examSubject} من ${bySubjCount || `${situations.length} وضعية`}${overallWeakest ? ` — مع تركيز على ${overallWeakest}` : ""} — محفوظ في المكتبة`;
          return paperSource === "demo"
            ? `${base} — تنبيه: ورقة تجريبية من الوضع التجريبي (محرك القوالب المحلي) بلا مزود ذكاء اصطناعي حقيقي، محفوظة كمسودة للمراجعة`
            : base;
        })(),
      };
      send({ type: "done", result });
        } catch (error) {
          logger.error("semester exam generation failed", { error: String(error).slice(0, 200) });
          send({
            type: "error",
            message: "تعذّر توليد الاختبار — أعد المحاولة (تأكد من تفعيل مزود AI).",
            code: "AI_ERROR",
          });
        } finally {
          clearInterval(heartbeat);
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      },
    }) as unknown as NextResponse;
  });
}

/** GET: معاينة الوضعيات المتاحة لكل فصل */
export async function GET(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const url = new URL(request.url);
    const levelRaw = url.searchParams.get("level") ?? "";
    const subjectRaw = url.searchParams.get("subject") ?? "";
    const levelParsed = examLevelSchema.safeParse(levelRaw);
    const subjectParsed = examSubjectSchema.safeParse(subjectRaw);
    if (!levelParsed.success || !subjectParsed.success) {
      return fail("اختر مستوى من 1AM إلى 4AM ومادة من قائمة التقويم الرسمية.", "BAD_REQUEST", 400);
    }
    const level = levelParsed.data;
    const subject = subjectParsed.data;

    const repo = await getRepository();
    const subjects = combinedExamSubjects(subject);
    const lessons = await repo.listLessons(user.id);
    const matching = lessons.filter(
      (l) => l.meta?.level === level && subjects.includes(l.meta?.subject ?? ""),
    );

    const bySemester: Record<
      string,
      { title: string; segment: string; hasCorrections: boolean; subject: string }[]
    > = {
      "1": [], "2": [], "3": [],
    };
    const unassigned: { title: string; segment: string; subject: string }[] = [];

    for (const lesson of matching) {
      const unit = lesson.meta?.unit ?? "";
      const seq = lesson.meta?.sequence ?? lesson.meta?.title ?? "";
      // دروس الاختبارات المولدة ليست وضعيات مدروسة — تُتجاهل في المعاينة
      if (/^اختبار/.test(seq) || /^اختبار/.test(lesson.title) || /التقويم التحصيلي/.test(seq) || /التقويم التحصيلي/.test(lesson.title)) continue;
      const lessonSubject = lesson.meta?.subject ?? subject;
      const hasCorrections = ((lesson.meta as { corrections?: unknown[] })?.corrections?.length ?? 0) > 0;

      const item = {
        title: seq || lesson.title,
        segment: unit || "غير محدد",
        hasCorrections,
        subject: lessonSubject,
      };

      const order = segmentOrderForLesson(unit, lessonSubject, lesson.meta?.level ?? level);
      if (order === 0) bySemester["1"]!.push(item);
      else if (order === 1) bySemester["2"]!.push(item);
      else if (order === 2) bySemester["3"]!.push(item);
      else {
        /* لا ننسخ درسًا مجهول المقطع إلى الفصول الثلاثة؛ يظهر في مراجعة مستقلة */
        unassigned.push({ title: item.title, segment: item.segment, subject: item.subject });
      }
    }

    const segmentNames = officialSegmentNames(level, subject);
    const officialBySemester: Record<string, { title: string; segment: string; subject: string }[]> = {
      "1": officialSituationsForSemester(level, subject, 1).map((s) => ({ title: s.title, segment: s.segment, subject: s.subject })),
      "2": officialSituationsForSemester(level, subject, 2).map((s) => ({ title: s.title, segment: s.segment, subject: s.subject })),
      "3": officialSituationsForSemester(level, subject, 3).map((s) => ({ title: s.title, segment: s.segment, subject: s.subject })),
    };

    const catalogSubjects = combinedExamSubjects(subject);
    const catalogAll = catalogSubjects.flatMap((subj) => listCurriculumCatalog(level, subj));
    const catalogBySemester: Record<string, {
      title: string; segment: string; subject: string; isIntegration: boolean;
      learningElements: string[]; instructionTexts: string[];
    }[]> = { "1": [], "2": [], "3": [] };
    for (const item of catalogAll) {
      const key = String(item.unitNumber) as "1" | "2" | "3";
      if (key !== "1" && key !== "2" && key !== "3") continue;
      catalogBySemester[key]!.push({
        title: item.situationTitle,
        segment: item.unitTitle,
        subject: item.subject,
        isIntegration: item.isIntegration,
        learningElements: item.learningElements,
        instructionTexts: item.instructionTexts,
      });
    }

    return ok({ bySemester, total: matching.length, unassigned, segmentNames, officialBySemester, catalogBySemester });
  });
}
