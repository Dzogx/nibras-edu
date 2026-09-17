import { z } from "zod";
import { handleRoute, ok, fail } from "@/lib/api-helpers";
import { checkRateLimit } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";
import { SITUATIONS } from "@/data/situations";
import { STRATEGIES_BANK } from "@/data/strategies-bank";
import { buildStrategyKit } from "@/services/strategy-kit";

/**
 * «المشغل الحي» — عدة استراتيجية كاملة للزائر بلا حساب.
 * المحرك المحلي المؤرَّض حصرًا (مذكرات الميدان + الحقائق الموثقة) —
 * لا ذكاء اصطناعي مدفوع ولا بيانات مستخدم: حساب لحظي صرف.
 * الوضعية والاستراتيجية تُتحققان ضد القوائم الرسمية (لا حقن حرًا).
 */
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  level: z.enum(["1AM", "2AM", "3AM", "4AM"]),
  subject: z.enum(["history", "geography", "civics"]),
  /** عنوان الوضعية الرسمي — يجب أن يوجد في البرنامج */
  situation: z.string().min(2).max(140),
  /** معرف استراتيجية من بنك الـ34 */
  strategy: z.string().min(2).max(60),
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

const RATE_LIMIT = 30;
const RATE_WINDOW_MS = 3600_000;

export async function POST(request: Request) {
  return handleRoute(async () => {
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      "local";
    const limited = checkRateLimit(`demo-kit:${ip}`, RATE_LIMIT, RATE_WINDOW_MS);
    if (!limited.allowed) {
      const minutes = Math.ceil(limited.resetInMs / 60000);
      return fail(
        `بلغت حد التجربة لهذه الساعة (${RATE_LIMIT}) — أنشئ حسابك المجاني للتجربة الكاملة، أو انتظر ${minutes} دقيقة.`,
        "RATE_LIMITED",
        429,
      );
    }

    const body = await bodySchema.parseAsync(await request.json().catch(() => ({})));

    /* الوضعية: تطابق تام ضد البرنامج الرسمي — نستخرج مقطعها */
    const bySubject = SITUATIONS[body.level]?.[SUBJECT_KEYS[body.subject]];
    if (!bySubject) return fail("مستوى/مادة غير معروفين.", "BAD_REQUEST", 400);

    let segment: string | null = null;
    let title: string | null = null;
    for (const [seg, sits] of Object.entries(bySubject)) {
      const found = sits.find((s) => s.title === body.situation && !s.integration);
      if (found) {
        segment = seg;
        title = found.title;
        break;
      }
    }
    if (!title || !segment) {
      return fail("هذه الوضعية غير موجودة في البرنامج الرسمي.", "NOT_FOUND", 404);
    }

    const strategy = STRATEGIES_BANK.find((s) => s.id === body.strategy);
    if (!strategy) return fail("استراتيجية غير معروفة.", "NOT_FOUND", 404);

    try {
      const kit = buildStrategyKit({
        strategyId: strategy.id,
        lesson: {
          title,
          subject: SUBJECT_NAMES[body.subject],
          level: LEVEL_NAMES[body.level] ?? body.level,
        },
        segment,
      });
      return ok({
        kit,
        segment,
        levelName: LEVEL_NAMES[body.level],
        subjectName: SUBJECT_NAMES[body.subject],
      });
    } catch (error) {
      logger.error("demo kit build failed", { message: String(error).slice(0, 200) });
      return fail("تعذّر بناء العدة لهذه الوضعية — جرّب وضعية أخرى.", "INTERNAL_ERROR", 500);
    }
  });
}
