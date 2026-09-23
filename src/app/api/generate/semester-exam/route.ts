import { checkRateLimit } from "@/lib/rate-limit";
import { randomUUID } from "crypto";
import { z } from "zod";
import { handleRoute, ok, fail } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { buildSemesterExamPrompt, type TaughtSituation } from "@/prompts/semester-exam";
import { runDocumentGenerator, applyPipelineMeta } from "@/services/generator-pipeline";
import { getCombinedExamStructure as combinedStructure } from "@/data/assessment-rules";
import { assessmentContentSchema } from "@/schemas/assessment";
import { semesterLabels, combinedExamSubjects } from "@/data/assessment-rules";
import { logger } from "@/lib/logger";
import { SITUATIONS } from "@/data/situations";
import { buildCoverageGraph } from "@/graph/teacher/coverage";
import { buildBlueprint, blueprintToPromptConstraints, validateBlueprintInvariant } from "@/graph/assessment/blueprint";

/** تحويل مستوى عربي إلى مختصر 1AM…4AM */
function levelShortOf(level: string): string {
  if (/الأولى|1/.test(level)) return "1AM";
  if (/الثانية|2/.test(level)) return "2AM";
  if (/الثالثة|3/.test(level)) return "3AM";
  if (/الرابعة|4/.test(level)) return "4AM";
  return "";
}
function subjectIdOf(subject: string): string {
  if (/جغراف/.test(subject)) return "sub-geo";
  if (/مدني/.test(subject)) return "sub-civ";
  return "sub-hist";
}
/** الوضعيات الرسمية لمقطع معين — fallback عندما لا يملك الأستاذ مذكرات بعد */
function officialSituationsForSemester(level: string, subject: string, semester: 1 | 2 | 3): TaughtSituation[] {
  const short = levelShortOf(level);
  if (!short) return [];
  const subjects = combinedExamSubjects(subject);
  const idx = semester - 1;
  const out: TaughtSituation[] = [];
  for (const subj of subjects) {
    const sid = subjectIdOf(subj);
    const segNames = Object.keys((SITUATIONS as Record<string, Record<string, Record<string, { title: string; integration?: boolean }[]>>>)[short]?.[sid] ?? {});
    const segName = segNames[idx];
    if (!segName) continue;
    const sits = (SITUATIONS as Record<string, Record<string, Record<string, { title: string; integration?: boolean }[]>>>)[short]?.[sid]?.[segName] ?? [];
    for (const s of sits) {
      if (s.integration) continue;
      out.push({ title: s.title, segment: segName, subject: subj, competency: "" });
    }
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

/** ترتيب المقطع حسب اسمه (0=الأول، 1=الثاني، 2=الثالث) */
function segmentOrder(unit: string, subject: string): number {
  const subjId = /جغراف/.test(subject) ? "sub-geo" : /مدني/.test(subject) ? "sub-civ" : "sub-hist";
  for (const levelData of Object.values(SITUATIONS)) {
    const bySegment = levelData[subjId];
    if (!bySegment) continue;
    const names = Object.keys(bySegment);
    const idx = names.findIndex((n) => unit.includes(n) || n.includes(unit));
    if (idx >= 0) return idx;
  }
  return -1;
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

const bodySchema = z.object({
  level: z.string().min(1),
  subject: z.string().min(1),
  semester: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  customConcepts: z.array(z.string().min(1)).max(30).optional(),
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
    const correctionsInsight: { subject: string; weakest?: string }[] = [];
    /* P4.5: معرفات دروس الوضعيات المغطاة — تُختم على الوثيقة
     * فيظهر الاختبار في مساحة عمل كل درس من دروسها */
    const linkedLessonIds: string[] = [];
    let usedOfficialFallback = false;

    if (matching.length > 0) {
      for (const lesson of matching) {
        const unit = lesson.meta?.unit ?? "";
        const seq = lesson.meta?.sequence ?? lesson.meta?.title ?? "";
        // ترتيب المقطع حسب موضوع الدرس نفسه (التاريخ في مقاطع التاريخ والجغرافيا في مقاطعها)
        const order = segmentOrder(unit, lesson.meta?.subject ?? body.subject);
        const isRightSegment = order === segmentIndex || (order === -1 && !unit);

        if (!isRightSegment) continue;

        situations.push({
          title: seq || lesson.title,
          segment: unit || segName,
          subject: lesson.meta?.subject ?? body.subject,
          competency: lesson.meta?.domain ?? "",
        });
        linkedLessonIds.push(lesson.id);

        // رؤى من التصحيحات
        const corrections = (lesson.meta as { corrections?: { result?: { relevanceScore?: number; toolsScore?: number; coherenceScore?: number; masteryScore?: number } }[] })?.corrections ?? [];
        if (corrections.length > 0) {
          const avg = (key: string) =>
            corrections.reduce((a, c) => a + ((c.result as Record<string, number>)?.[key] ?? 0), 0) / corrections.length;
          const avgs = {
            الوجاهة: avg("relevanceScore"),
            "الاستعمال السليم": avg("toolsScore"),
            الانسجام: avg("coherenceScore"),
            الإتقان: avg("masteryScore"),
          };
          const weakest = Object.entries(avgs).sort((a, b) => a[1] - b[1])[0];
          if (weakest) correctionsInsight.push({ subject: lesson.meta?.subject ?? body.subject, weakest: weakest[0] });
        }
      }
    }

    if (situations.length === 0) {
      // Fallback: لا مذكرات في هذا المقطع — نولّد من الوضعيات الرسمية للمقطع نفسه
      const official = officialSituationsForSemester(body.level, body.subject, body.semester);
      if (official.length > 0) {
        situations.push(...official);
        usedOfficialFallback = true;
      } else {
        // لا مذكرات ولا وضعيات رسمية معروفة — طريق مسدود حقيقي
        const semestersWithLessons = new Set<number>();
        for (const lesson of matching) {
          const order = segmentOrder(lesson.meta?.unit ?? "", lesson.meta?.subject ?? body.subject);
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

    // مفاهيم مخصصة من الأستاذ — تتقدم على كل شيء (حتى مذكراته والرسمية)
    if (body.customConcepts && body.customConcepts.length > 0) {
      const customSits: TaughtSituation[] = body.customConcepts.map((title) => ({
        title: title.trim(),
        segment: segName,
        subject: isCombined
          ? title.includes("جغراف")
            ? "الجغرافيا"
            : "التاريخ"
          : body.subject.includes("مدني")
            ? "التربية المدنية"
            : body.subject,
        competency: "",
      }));
      if (isCombined && customSits.length >= 2) {
        const hasHist = customSits.some((s) => s.subject === "التاريخ");
        const hasGeo = customSits.some((s) => s.subject === "الجغرافيا");
        if (!hasHist || !hasGeo) {
          customSits.forEach((s, i) => {
            s.subject = i % 2 === 0 ? "التاريخ" : "الجغرافيا";
          });
        }
      }
      situations.length = 0;
      situations.push(...customSits);
      linkedLessonIds.length = 0;
      usedOfficialFallback = false;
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
      taughtTitles: situations.filter(() => !usedOfficialFallback).map((s) => s.title),
      officialTitles: officialSituationsForSemester(body.level, body.subject, body.semester).map((s) => s.title),
      usedOfficialFallback,
    });
    const bpCheck = validateBlueprintInvariant(blueprint);
    if (!bpCheck.passed) {
      logger.warn("blueprint invariant failed", { issues: bpCheck.issues.join(" | ").slice(0, 200) });
    }

    // 3) أضعف معيار عام (إن وُجدت تصحيحات)
    const overallWeakest = correctionsInsight.length > 0
      ? correctionsInsight[0]?.weakest
      : undefined;

    // 4) إنشاء درس حاوي — الورقة المشتركة تحمل المادتين
    const semLabel = semesterLabels[body.semester];
    const examSubject = isCombined ? "التاريخ والجغرافيا" : body.subject;
    const lesson = await repo.createLesson(user.id, {
      title: `التقويم التحصيلي ${semLabel} — ${examSubject} ${body.level} — مقطع «${segName}»`,
      meta: {
        country: "الجزائر",
        cycle: "التعليم المتوسط",
        level: body.level,
        subject: examSubject,
        unit: `مقطع ${segName}`,
        sequence: `التقويم التحصيلي ${semLabel}`,
        domain: "",
        title: `التقويم التحصيلي ${semLabel}`,
        durationMin: 90,
        learnerCount: 32,
        situationType: "integration" as const,
      },
      status: "generating",
    });

    // 5) توليد الاختبار — عبر عقد التوليد الموحد (سياق + مواصفة + تحقق + مصدر) — Phase 2: Blueprint يقيّد LLM
    const combined = combinedStructure(body.level, body.subject);
    const basePrompt = buildSemesterExamPrompt({
      level: body.level,
      subject: body.subject,
      semester: body.semester,
      situations,
      overallWeakest,
      learnerCount: 32,
    });
    const prompt = {
      ...basePrompt,
      user: basePrompt.user + "\n\n" + blueprintToPromptConstraints(blueprint),
      version: basePrompt.version + "+blueprint",
    };

    try {
      const run = await runDocumentGenerator({
        task: "assessment",
        documentType: "semester_exam",
        prompt,
        schema: assessmentContentSchema,
        input: { meta: lesson.meta, situations },
        userId: user.id,
        anchor: {
          level: body.level,
          subject: body.subject,
          lessonTitle: situations[0]?.title ?? segName,
          segment: segName,
        },
        temperature: 0.4,
        validationExtra: { expectedPoints: combined.totalPoints },
        /* F7 (P3.1): سقف أعلى لأكبر وثيقة تقويم (كان 8000) */
        maxOutputTokens: 32000,
      });

      const content = {
        ...applyPipelineMeta(run.data as Record<string, unknown>, run),
        blueprint, // Phase 2: Graph يقرر القيود قبل LLM
        // النماذج قد تُغفل kind رغم الهيكل — الاختبار هنا رسمي دائمًا
        kind: "exam",
        /* P4.5: نسب الاختبار إلى دروس الوضعيات التي بُني منها —
         * مساحة عمل كل درس تعرضه ضمن «التقويمات التحصيلية المرتبطة» */
        linkedLessons: linkedLessonIds,
        approval: { status: "draft" },
        ...(usedOfficialFallback ? { sourceNote: `مولّد من الوضعيات الرسمية لمقطع «${segName}» — بلا مذكرات مسبقة` } : {}),
      };

      await repo.createResource(user.id, {
        id: randomUUID(),
        lessonId: lesson.id,
        userId: user.id,
        type: "assessment",
        kind: "exam",
        title: `التقويم التحصيلي ${semLabel} — مقطع «${segName}» — ${examSubject} ${body.level}`,
        content,
        isFavorite: false,
        tags: [],
      });

      await repo.updateLesson(user.id, lesson.id, { status: "complete" });

      const bySubjCount = subjects
        .map((subj) => {
          const n = situations.filter((x) => x.subject === subj).length;
          return n > 0 ? `${n} وضعية ${subj}` : null;
        })
        .filter(Boolean)
        .join(" و");
      return ok({
        lessonId: lesson.id,
        situationsUsed: situations.map((s) => s.title),
        overallWeakest: overallWeakest ?? null,
        usedOfficialFallback,
        message: usedOfficialFallback
          ? `وُلّد التقويم التحصيلي ${semLabel} — مقطع «${segName}» من الوضعيات الرسمية (${bySubjCount}) — راجعه واعتمده، وعدّل أي سؤال قبل الطباعة`
          : `وُلّد اختبار ${semLabel} — ورقة ${examSubject} من ${bySubjCount || `${situations.length} وضعية`}${overallWeakest ? ` — مع تركيز على ${overallWeakest}` : ""}`,
      });
    } catch (error) {
      logger.error("semester exam generation failed", { error: String(error).slice(0, 200) });
      await repo
        .updateLesson(user.id, lesson.id, { status: "draft" })
        .catch(() => undefined);
      return fail(
        "تعذّر توليد الاختبار — أعد المحاولة (تأكد من تفعيل مزود AI).",
        "AI_ERROR",
        500,
      );
    }
  });
}

/** GET: معاينة الوضعيات المتاحة لكل فصل */
export async function GET(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const url = new URL(request.url);
    const level = url.searchParams.get("level") ?? "";
    const subject = url.searchParams.get("subject") ?? "";

    if (!level || !subject) return fail("level وsubject مطلوبان.", "BAD_REQUEST", 400);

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

    for (const lesson of matching) {
      const unit = lesson.meta?.unit ?? "";
      const seq = lesson.meta?.sequence ?? lesson.meta?.title ?? "";
      // دروس الاختبارات المولدة ليست وضعيات مدروسة — تُتجاهل في المعاينة
      if (/^اختبار/.test(seq) || /^اختبار/.test(lesson.title) || /التقويم التحصيلي/.test(seq) || /التقويم التحصيلي/.test(lesson.title)) continue;
      const lessonSubject = lesson.meta?.subject ?? subject;
      const hasCorrections = Array.isArray((lesson.meta as { corrections?: unknown[] })?.corrections);

      const item = {
        title: seq || lesson.title,
        segment: unit || "غير محدد",
        hasCorrections,
        subject: lessonSubject,
      };

      const order = segmentOrder(unit, lessonSubject);
      if (order === 0) bySemester["1"]!.push(item);
      else if (order === 1) bySemester["2"]!.push(item);
      else if (order === 2) bySemester["3"]!.push(item);
      else {
        bySemester["1"]!.push(item);
        bySemester["2"]!.push(item);
        bySemester["3"]!.push(item);
      }
    }

    const segmentNames = officialSegmentNames(level, subject);
    const officialBySemester: Record<string, { title: string; segment: string; subject: string }[]> = {
      "1": officialSituationsForSemester(level, subject, 1).map((s) => ({ title: s.title, segment: s.segment, subject: s.subject })),
      "2": officialSituationsForSemester(level, subject, 2).map((s) => ({ title: s.title, segment: s.segment, subject: s.subject })),
      "3": officialSituationsForSemester(level, subject, 3).map((s) => ({ title: s.title, segment: s.segment, subject: s.subject })),
    };

    return ok({ bySemester, total: matching.length, segmentNames, officialBySemester });
  });
}
