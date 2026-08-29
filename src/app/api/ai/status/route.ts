import { z } from "zod";
import { handleRoute, ok } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { checkRateLimit } from "@/lib/rate-limit";
import { getAIStatus, resolveAIProvider } from "@/lib/ai";

/**
 * حالة مزوددي الذكاء الاصطناعي + اختبار اتصال حقيقي.
 * GET  → قائمة السلسلة وأي مزود مفعّل.
 * POST → طلب توليد مصغّر فعلي يمر بنفس مسار الإنتاج،
 *        فنعرف فورًا أي مزود أجاب وبكم من الوقت.
 */

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return handleRoute(async () => {
    await requireUser(request);
    return ok({ status: getAIStatus() });
  });
}

const pingSchema = z.object({ ping: z.string() });

export async function POST(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);

    const limit = checkRateLimit(`ai:ping:${user.id}`, 6, 60_000);
    if (!limit.allowed) {
      return ok(
        {
          ok: false,
          error: "محاولات اختبار كثيرة — انتظر دقيقة ثم أعد المحاولة.",
        },
        { status: 429 },
      );
    }

    const provider = resolveAIProvider();
    const started = Date.now();

    // الوضع التجريبي يعمل محليًا بلا شبكة — نختبره بالسجل مباشرة
    if (provider.isDemo) {
      return ok({
        ok: true,
        provider: "demo",
        model: provider.model,
        isDemo: true,
        durationMs: 0,
        note: "الوضع التجريبي مفعّل — لا يوجد مزود حقيقي. أضف مفتاحًا في متغيرات البيئة لتفعيل التوليد الحقيقي.",
      });
    }

    try {
      const result = await provider.complete({
        task: "strategy",
        system: "أعد JSON حصرًا بالشكل المطلوب.",
        user: 'اختبر الاتصال. أعد JSON حرفيًا: {"ping":"pong"}',
        schema: pingSchema,
        maxOutputTokens: 500,
        temperature: 0,
      });
      return ok({
        ok: true,
        provider: result.provider,
        model: result.model,
        isDemo: result.isDemo,
        durationMs: Date.now() - started,
        attempts: result.attempts,
      });
    } catch (error) {
      return ok(
        {
          ok: false,
          provider: provider.name,
          error: error instanceof Error ? error.message.slice(0, 200) : "خطأ غير متوقع",
          durationMs: Date.now() - started,
        },
        { status: 502 },
      );
    }
  });
}
