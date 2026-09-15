import { z } from "zod";
import { NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";
import { requireUser } from "@/lib/auth/session";
import { fail } from "@/lib/api-helpers";
import { getRepository } from "@/lib/data";
import { STRATEGIES_BANK } from "@/data/strategies-bank";
import { generateStructured } from "@/services/ai";
import { z as zod } from "zod";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const bodySchema = z.object({
  strategyId: z.string().min(2),
  lessonId: z.string().min(8),
});

const kitContentSchema = zod.object({
  boardMission: zod.string().min(20),
  roleCards: zod.array(zod.object({
    header: zod.string().min(3),
    body: zod.string().min(20),
    footer: zod.string().min(5),
  })).min(2).max(8),
  worksheetSections: zod.array(zod.object({
    header: zod.string().min(5),
    hint: zod.string().min(10),
  })).min(2).max(5),
});

export async function POST(request: Request) {
  try {
    const user = await requireUser(request);
    const limited = checkRateLimit(`gen:kit:${user.id}`, 12, 3600_000);
    if (!limited.allowed) {
      return fail("بلغت حد توليد العدد لهذه الساعة — أعد المحاولة لاحقًا.", "RATE_LIMITED", 429);
    }
    const body = await request.json().catch(() => null);
    const parsed = bodySchema.safeParse(body);
    if (!parsed.success) return fail("مدخلات غير صالحة.", "BAD_REQUEST", 400);

    const strategy = STRATEGIES_BANK.find((s) => s.id === parsed.data.strategyId);
    if (!strategy) return fail("استراتيجية غير معروفة.", "BAD_REQUEST", 400);

    const repo = await getRepository();
    const lesson = await repo.getLesson(user.id, parsed.data.lessonId).catch(() => null);
    if (!lesson?.meta) return fail("الدرس المحدد غير موجود.", "NOT_FOUND", 404);
    const m = lesson.meta;

    const result = await generateStructured({
      task: "strategy_kit" as never,
      prompt: {
        system: `أنت خبير جزائري في التعلم النشط لمادة الاجتماعيات (تاريخ، جغرافيا، تربية مدنية) للتعليم المتوسط. تصمّم مواد طباعية عملية بأدق تفاصيل القسم الجزائري.`,
        version: "strategy-kit-v1",
        user: `صمّم محتوى عدة توظيف استراتيجية «${strategy.name}» على الوضعية التالية:

المادة: ${m.subject} | المستوى: ${m.level} | المقطع: ${m.unit}
الوضعية: ${m.sequence || m.title}
آلية الاستراتيجية: ${strategy.definition}
خطواتها: ${strategy.steps.join(" ← ")}

أعد JSON:
{
  "boardMission": "مهمة اليوم بجملة محفزة واحدة لملصق السبورة — مرتبطة بالوضعية بالاسم",
  "roleCards": [{ "header": "عنوان البطاقة (أيقونة + اسم)", "body": "المهمة بضمير المخاطب، مرتبطة بموضوع الوضعية تحديدًا", "footer": "قاعدة سلوكية قصيرة" }] — من ${Math.max(3, strategy.tools.length)} إلى ${Math.max(4, strategy.tools.length + 2)} بطاقة حسب آلية الاستراتيجية (${strategy.family}) والعدة: ${strategy.tools.join("، ")}
  "worksheetSections": [{ "header": "عنوان القسم", "hint": "تلميح موجه للمتعلم" }] — 3 أقسام متدرجة
}

قواعد صارمة:
- كل نص يرتبط بموضوع الوضعية «${m.sequence || m.title}» حصرًا — لا محتوى عامًا
- لغة عربية فصحى بسيطة تناسب ${m.level}
- البطاقات قابلة للقص والتوزيع فورًا`,
      },
      schema: kitContentSchema,
      input: { strategyId: strategy.id, meta: m },
      userId: user.id,
    }).catch(async () => {
      /* احتياط: المحرك المحلي — العدة الموثقة من البنك */
      return { data: null };
    });

    /* إن فشل AI أو أعاد فارغًا — البناء المحلي من البنك (دائمًا متاح) */
    const kit = result.data ?? null;
    return NextResponse.json({
      strategyId: strategy.id,
      lessonId: parsed.data.lessonId,
      lesson: { title: m.sequence || m.title, subject: m.subject, level: m.level },
      ai: kit,
      note: kit ? "مولّد بالذكاء الاصطناعي" : "العدة الموثقة من بنك الاستراتيجيات (المحرك المحلي)",
    });
  } catch (error) {
    if (error instanceof Error && error.name === "UnauthorizedError") {
      return fail("الجلسة منتهية.", "UNAUTHORIZED", 401);
    }
    logger.error("strategy kit generation failed", { message: String(error).slice(0, 300) });
    return fail("تعذّر توليد العدة.", "INTERNAL_ERROR", 500);
  }
}
