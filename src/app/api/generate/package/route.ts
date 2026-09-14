import { checkRateLimit } from "@/lib/rate-limit";
import { getPackageQuota } from "@/services/quota";
import { generateLessonPackage, type StageReporter } from "@/services/generation";
import { requireUser } from "@/lib/auth/session";
import { fail } from "@/lib/api-helpers";
import { logger } from "@/lib/logger";
import type { SSEEvent } from "@/schemas/api";

export const dynamic = "force-dynamic";
// 60 ثانية للتوافق مع الخطة المجانية في Vercel (Hobby).
// ملاحظة: الموارد تُحفظ تدريجيًا — إن انقطع البث تظل المكتملة محفوظة
// ويمكن توليد البقية فرديًا من صفحة الدرس (كل مورد = استدعاء واحد قصير).
export const maxDuration = 300;

/**
 * توليد الحزمة التعليمية الكاملة — بث SSE لتقدم المراحل.
 * العميل يقرأ الأحداث: {type:'stage'...} ثم {type:'done', lessonId} أو {type:'error'}.
 */
export async function POST(request: Request) {
  try {
    const user = await requireUser(request);
    /* حارس الحصص المجانية — حماية من الاستنزاف لا من الاستعمال */
    const limited = checkRateLimit(`gen:pkg:${user.id}`, 12, 3600000);
    if (!limited.allowed) {
      const minutes = Math.ceil(limited.resetInMs / 60000);
      return fail(`بلغت حد حزمتك الساعية لهذه الساعة (${minutes} دقيقة متبقية) — حصص الذكاء المجانية مشتركة بين الأساتذة، والحد يحميها للجميع.`, "RATE_LIMITED", 429);
    }

    /* حصة الشهر — سقف الاستهلاك وحماية حدود الذكاء */
    const quota = await getPackageQuota(user.id);
    if (quota.remaining <= 0) {
      return fail(
        `بلغت حصة التوليد لشهر ${quota.monthLabel} (${quota.allowance} حزمة مجانًا). الموارد الموجودة تظل مفتوحة للتعديل والطباعة، ويمكنك توليد الموارد الفردية من دروسك القائمة — أما الحزم الجديدة فتعود أول الشهر القادم.`,
        "MONTHLY_QUOTA_EXCEEDED",
        429,
      );
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return fail("جسم الطلب غير صالح.", "BAD_REQUEST", 400);
    }

    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const send = (event: SSEEvent) => {
          try {
            controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
          } catch {
            /* انقطع العميل — التوليد يكمل والمكتمل يُحفظ */
          }
        };
        const report: StageReporter = (stage, status) => {
          send({ type: "stage", stage, status });
        };
        try {
          const result = await generateLessonPackage(user.id, body, report);
          send({ type: "done", lessonId: result.lessonId });
        } catch (error) {
          const message =
            error instanceof Error ? error.message : "تعذّر إنشاء الحزمة التعليمية.";
          logger.error("package generation failed", { message });
          send({ type: "error", message, code: "GENERATION_FAILED" });
        } finally {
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
    });
  } catch (error) {
    if (error instanceof Error && error.name === "UnauthorizedError") {
      return fail("الجلسة منتهية — سجّل الدخول من جديد.", "UNAUTHORIZED", 401);
    }
    return fail("تعذّر بدء التوليد.", "INTERNAL_ERROR", 500);
  }
}
