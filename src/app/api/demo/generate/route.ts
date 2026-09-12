import { z } from "zod";
import { NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";
import {
  objectivesDemo,
  competencyDemo,
  lessonPlanDemo,
  pickStrategy,
} from "@/lib/ai/demo-engine";
import { getCompetencyData } from "@/data/competencies";
import { validateLessonPlan } from "@/lib/validation/pedagogical";
import { strategyLabels, type TeachingStrategy } from "@/data/strategies";
import type { LessonMeta } from "@/schemas/lesson";

export const dynamic = "force-dynamic";

/* ============================================================
 * «جرّب الآن» — توليد مذكرة حقيقية للزائر بلا حساب.
 * المحرك المحلي فقط: دوال نقية على الخادم، بلا مزود ذكاء اصطناعي،
 * بلا قاعدة بيانات، بلا كتابة أي شيء. حد المعدل: 12/ساعة لكل IP.
 * ============================================================ */

const SUBJECTS = {
  history: { name: "التاريخ", unit: "الوثائق التاريخية", title: "دراسة نقدية لرسالة بولينياك", kind: "methodological" },
  geography: { name: "الجغرافيا", unit: "المجال الجغرافي", title: "موقع الجزائر وأهميته", kind: "cognitive" },
  civics: { name: "التربية المدنية", unit: "الحياة الديمقراطية", title: "احترام القانون أساس العدل والأمن", kind: "affective" },
} as const;

type SubjectKey = keyof typeof SUBJECTS;

const bodySchema = z.object({
  subject: z.enum(["history", "geography", "civics"]),
});

const RATE_LIMIT = 12;
const RATE_WINDOW_MS = 3600_000;

export async function POST(request: Request) {
  try {
    /* حد المعدل بالعنوان — حماية لطيفة لخدمة مجانية */
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      "local";
    const limited = checkRateLimit(`demo:${ip}`, RATE_LIMIT, RATE_WINDOW_MS);
    if (!limited.allowed) {
      const minutes = Math.ceil(limited.resetInMs / 60000);
      return NextResponse.json(
        {
          error: `وصلت حد التجربة المجانية (${RATE_LIMIT} في الساعة) — أعد المحاولة بعد ${minutes} دقيقة، أو أنشئ حسابك المجاني للتجربة الكاملة.`,
          code: "RATE_LIMIT_EXCEEDED",
        },
        { status: 429 },
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = bodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "اختر مادة من الثلاث: التاريخ، الجغرافيا، التربية المدنية.", code: "BAD_REQUEST" },
        { status: 400 },
      );
    }

    const subject = SUBJECTS[parsed.data.subject as SubjectKey];
    const meta: LessonMeta = {
      country: "الجزائر",
      systemId: "sys-dz",
      cycle: "التعليم المتوسط",
      level: "السنة الرابعة متوسط",
      subject: subject.name,
      unit: subject.unit,
      sequence: subject.title,
      domain: subject.unit,
      title: subject.title,
      durationMin: 55,
      learnerCount: 42,
      situationType: "learning",
      situationKind: subject.kind,
    };

    const strategy = pickStrategy({
      subject: subject.name,
      level: meta.level,
      title: subject.title,
      sequence: subject.title,
      unit: subject.unit,
      situationType: "learning",
      situationKind: subject.kind,
    });
    /* الكفاءة الرسمية من المخطط السنوي — أول ما يراه الزائر يجب أن يكون رسميًا */
    const official = getCompetencyData("4AM", subject.name, subject.unit);
    const objectives = objectivesDemo(meta, official.final || undefined);
    const competency = official.final
      ? {
          ...competencyDemo(meta),
          target: official.final,
          finals: [official.comprehensive].filter(Boolean),
        }
      : competencyDemo(meta);
    const plan = lessonPlanDemo({ meta, objectives, competency, strategy });
    plan.pedagogicalScore = validateLessonPlan(plan);

    const strategyLabel =
      strategy in strategyLabels ? strategyLabels[strategy as TeachingStrategy] : strategy;
    const memo = plan.dailyMemo!;

    /* ناتج خفيف للعرض: ما يحتاجه مكوّن المعاينة فقط */
    return NextResponse.json({
      title: plan.meta.title,
      subject: plan.meta.subject,
      level: plan.meta.level,
      unit: plan.meta.unit,
      durationMin: plan.meta.durationMin,
      strategy: strategyLabel,
      competency: plan.competency.target,
      objectives: [
        ...objectives.cognitive.slice(0, 2).map((o) => o.text),
        ...objectives.skill.slice(0, 1).map((o) => o.text),
      ],
      dailyMemo: {
        entrySituation: memo.entrySituation,
        instructions: memo.instructions.map((i) => ({
          text: i.text,
          sources: i.sources,
        })),
        integrationSituation: memo.integrationSituation,
      },
      phases: plan.phases.map((p) => ({ title: p.title, durationMin: p.durationMin })),
      pedagogicalScore: plan.pedagogicalScore.score,
      note: "هذه نسخة محلية مبسطة مولّدة في لحظتها — داخل نبراس: 13 موردًا لكل درس، حفظ وتعديل وتصدير DOCX/PDF ووضع دون اتصال.",
    });
  } catch (error) {
    logger.error("demo generate failed", {
      message: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json(
      { error: "تعذّر توليد النسخة التجريبية — أعد المحاولة.", code: "INTERNAL_ERROR" },
      { status: 500 },
    );
  }
}
