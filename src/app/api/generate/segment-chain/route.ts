import { z } from "zod";
import { NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";
import { requireUser } from "@/lib/auth/session";
import { fail } from "@/lib/api-helpers";
import { listSegmentOptions, generateSegmentChain } from "@/services/segment-chain";

export const dynamic = "force-dynamic";
/* سلسلة المقطع تقوم على عدة حزم — منحناها مهلة كاملة */
export const maxDuration = 300;

const querySchema = z.object({
  level: z.enum(["1AM", "2AM", "3AM", "4AM"]),
  subjectKey: z.enum(["sub-hist", "sub-geo", "sub-civ"]),
});

const bodySchema = z.object({
  level: z.enum(["1AM", "2AM", "3AM", "4AM"]),
  subjectKey: z.enum(["sub-hist", "sub-geo", "sub-civ"]),
  unit: z.string().min(2, "المقطع مطلوب"),
  durationMin: z.coerce.number().int().min(15).max(240).optional(),
  learnerCount: z.coerce.number().int().min(1).max(120).optional(),
  region: z.string().max(60).optional(),
  regionNotes: z.string().max(300).optional(),
  includeExam: z.boolean().optional(),
  depth: z.enum(["memos", "full"]).optional(),
});

/** قائمة مقاطع المادة بمستوى معين — لواجهة اختيار السلسلة */
export async function GET(request: Request) {
  try {
    await requireUser(request);
    const url = new URL(request.url);
    const parsed = querySchema.safeParse({
      level: url.searchParams.get("level") ?? "",
      subjectKey: url.searchParams.get("subjectKey") ?? "",
    });
    if (!parsed.success) return fail("مستوى أو مادة غير صحيحة.", "BAD_REQUEST", 400);
    const segments = listSegmentOptions(parsed.data.level, parsed.data.subjectKey);
    return NextResponse.json({ segments });
  } catch (error) {
    if (error instanceof Error && error.name === "UnauthorizedError") {
      return fail("الجلسة منتهية — سجّل الدخول من جديد.", "UNAUTHORIZED", 401);
    }
    return fail("تعذّر جلب المقاطع.", "INTERNAL_ERROR", 500);
  }
}

/**
 * توليد سلسلة المقطع — بث SSE لتقدم الوضعيات:
 * {type:'step', key, title, status} ثم {type:'done', result} أو {type:'error'}.
 */
export async function POST(request: Request) {
  try {
    const user = await requireUser(request);
    /* السلسلة ثقيلة (عدة حزم) — حد لطيف: سلسلتان في الساعة */
    const limited = checkRateLimit(`gen:chain:${user.id}`, 2, 3600_000);
    if (!limited.allowed) {
      const minutes = Math.ceil(limited.resetInMs / 60000);
      return fail(
        `حد سلاسل المقاطع لهذه الساعة (سلسلتان) — أعد المحاولة بعد ${minutes} دقيقة.`,
        "RATE_LIMITED",
        429,
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = bodySchema.safeParse(body);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "مدخلات غير صالحة.", "BAD_REQUEST", 400);
    }

    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const send = (event: unknown) => {
          try {
            controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
          } catch {
            /* انقطع العميل — التوليد يكمل والنتيجة تُحفظ تدريجيًا */
          }
        };
        try {
          const result = await generateSegmentChain(user.id, { ...parsed.data, levelId: parsed.data.level }, async (step, status) => {
            send({ type: "step", key: step.key, title: step.title, status });
          });
          send({ type: "done", result });
        } catch (error) {
          const message =
            error instanceof Error ? error.message : "تعذّر توليد سلسلة المقطع.";
          logger.error("segment chain failed", { message: message.slice(0, 300) });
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
    return fail("تعذّر بدء السلسلة.", "INTERNAL_ERROR", 500);
  }
}
