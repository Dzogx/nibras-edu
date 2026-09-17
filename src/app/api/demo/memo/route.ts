import { z } from "zod";
import { handleRoute, ok, fail } from "@/lib/api-helpers";
import { checkRateLimit } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";
import { SITUATIONS } from "@/data/situations";
import { BEM_SITUATIONS, bemExamplesFor, bemCoverageYears } from "@/data/bem-exams";
import { lessonPlanDemo, objectivesDemo, competencyDemo } from "@/lib/ai/demo-engine";
import { buildKitFacts } from "@/services/kit-content";
import type { LessonMeta } from "@/schemas/lesson";

/**
 * «المشغّل الحي» — منتجات الزائر العام (مذكرة الدرس / وضعية BEM).
 * المحرك المحلي فقط + تأريض بمعطيات مذكرات الميدان:
 *  • المذكرة: هيكل رسمي (كفاءة، أهداف، مراحل) + وضعية انطلاقية
 *    وتعليمات حقيقية من الوضعيات المرجعية والمذكرات.
 *  • BEM: وضعية إدماجية رسمية فعلية من امتحانات 2007-2024.
 * لا حساب، لا ذكاء اصطناعي مدفوع، لا كتابة في قاعدة البيانات.
 */
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  product: z.enum(["memo", "bem"]),
  level: z.enum(["1AM", "2AM", "3AM", "4AM"]),
  subject: z.enum(["history", "geography", "civics"]),
  situation: z.string().min(2).max(140),
});

const SUBJECT_KEYS: Record<"history" | "geography" | "civics", string> = {
  history: "sub-hist",
  geography: "sub-geo",
  civics: "sub-civ",
};

const LEVEL_NAMES: Record<string, string> = {
  "1AM": "السنة الأولى متوسط",
  "2AM": "السنة الثانية متوسط",
  "3AM": "السنة الثالثة متوسط",
  "4AM": "السنة الرابعة متوسط",
};

const SUBJECT_NAMES: Record<"history" | "geography" | "civics", string> = {
  history: "التاريخ",
  geography: "الجغرافيا",
  civics: "التربية المدنية",
};

const KIND_BY_INDEX = ["cognitive", "methodological", "affective"] as const;
const STRATEGY_BY_KIND: Record<string, string> = {
  cognitive: "brainstorming",
  methodological: "case_study",
  affective: "role_play",
};

const RATE_LIMIT = 30;
const RATE_WINDOW_MS = 3600_000;

export async function POST(request: Request) {
  return handleRoute(async () => {
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      "local";
    const limited = checkRateLimit(`demo-memo:${ip}`, RATE_LIMIT, RATE_WINDOW_MS);
    if (!limited.allowed) {
      const minutes = Math.ceil(limited.resetInMs / 60000);
      return fail(
        `بلغت حد التجربة لهذه الساعة — أنشئ حسابك المجاني، أو انتظر ${minutes} دقيقة.`,
        "RATE_LIMITED",
        429,
      );
    }

    const body = await bodySchema.parseAsync(await request.json().catch(() => ({})));

    /* الوضعية: تطابق تام ضد البرنامج الرسمي (نستخرج مقطعها وترتيبها) */
    const bySubject = (SITUATIONS as Record<string, Record<string, Record<string, { title: string; integration?: boolean }[]>>>)[
      body.level
    ]?.[SUBJECT_KEYS[body.subject]];
    if (!bySubject) return fail("مستوى/مادة غير معروفين.", "BAD_REQUEST", 400);

    let segment: string | null = null;
    let title: string | null = null;
    let orderInSegment = 0;
    for (const [seg, sits] of Object.entries(bySubject)) {
      const learning = sits.filter((s) => !s.integration);
      const idx = learning.findIndex((s) => s.title === body.situation);
      if (idx >= 0) {
        segment = seg;
        title = learning[idx]!.title;
        orderInSegment = idx;
        break;
      }
    }
    if (!title || !segment) {
      return fail("هذه الوضعية غير موجودة في البرنامج الرسمي.", "NOT_FOUND", 404);
    }

    const levelName = LEVEL_NAMES[body.level] ?? body.level;
    const subjectName = SUBJECT_NAMES[body.subject];

    try {
      if (body.product === "bem") {
        if (body.level !== "4AM") {
          return fail("ورق BEM متاحة للسنة الرابعة — جرّب مذكرة الدرس أو عدة الاستراتيجية.", "BAD_REQUEST", 400);
        }
        const matched = bemExamplesFor(subjectName, 1);
        if (matched.length === 0) return fail("لا توجد وضعية BEM مطابقة حاليًا.", "NOT_FOUND", 404);
        const bem = matched[0]!;
        return ok({
          product: "bem",
          bem: {
            year: bem.year,
            subject: bem.subject,
            context: bem.context,
            sources: bem.sources,
            instruction: bem.instruction,
          },
          coverage: bemCoverageYears(),
          totalReal: BEM_SITUATIONS.length,
        });
      }

      /* ══ المذكرة: محرك محلي + تأريض بمعطيات الميدان ══ */
      const facts = buildKitFacts(levelName, subjectName, title, segment);
      const kind = KIND_BY_INDEX[orderInSegment] ?? "cognitive";
      const meta: LessonMeta = {
        country: "الجزائر",
        cycle: "التعليم المتوسط",
        level: levelName,
        subject: subjectName,
        unit: segment,
        sequence: title,
        domain: "",
        title,
        situationType: "learning",
        situationKind: kind,
        durationMin: 55,
        learnerCount: 38,
      };

      const competency = competencyDemo(meta);
      /* كفاءة المذكرة الحقيقية تتفوق على القالب إن وجدت */
      if (facts.competency && facts.competency.length >= 15) {
        competency.target = facts.competency;
      }
      const objectives = objectivesDemo(meta, facts.competency || undefined);
      const plan = lessonPlanDemo({
        meta,
        objectives,
        competency,
        strategy: STRATEGY_BY_KIND[kind] ?? "cooperative_learning",
      });

      /* الأهداف في المحرك كائنات {text, bloom} — للعرض العام نسطّحها نصوصًا */
      const objText = (o: { text: string; bloom?: string }): string => o.text;
      const objectivesFlat = {
        cognitive: (plan.objectives?.cognitive ?? []).map(objText),
        skill: (plan.objectives?.skill ?? []).map(objText),
        affective: (plan.objectives?.affective ?? []).map(objText),
      };

      /* التأريض: الوضعية الانطلاقية والتعليمات من الميدان تحلّ محل القوالب */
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
      if (facts.sourceExcerpt && facts.sourceExcerpt.length > 40) {
        plan.dailyMemo.entrySituation = facts.sourceExcerpt;
      }
      if (facts.instructions.length > 0) {
        plan.dailyMemo.instructions = facts.instructions.slice(0, 3).map((text) => ({
          text,
          sources: "السندات المرجعية المطابقة",
          knowledge: "",
          concepts: [],
          indicators: "",
        }));
      }
      if (facts.concepts.length >= 2) {
        plan.keyTerms = facts.concepts
          .slice(0, 6)
          .map((term) => ({
            term,
            definition: facts.definitions.find((d) => d.term === term)?.text ?? "",
          }));
      }

      return ok({
        product: "memo",
        memo: { ...plan, objectives: objectivesFlat },
        memoBody: facts.memoBody,
        launchFallback: facts.sourceExcerpt,
        competencyFallback: facts.competency,
        sourceLabel: facts.sourceLabel,
        concepts: facts.concepts.slice(0, 6),
        dates: facts.dates.slice(0, 4).map((d) => ({ year: d.year, event: d.event })),
        segment,
        strategyChosen: STRATEGY_BY_KIND[kind] ?? "cooperative_learning",
      });
    } catch (error) {
      logger.error("demo memo failed", { message: String(error).slice(0, 200) });
      return fail("تعذّر التوليد لهذه الوضعية — جرّب وضعية أخرى.", "INTERNAL_ERROR", 500);
    }
  });
}
