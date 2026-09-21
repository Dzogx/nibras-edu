import { z } from "zod";
import { fail } from "@/lib/api-helpers";
import { requireUser, UnauthorizedError } from "@/lib/auth/session";
import { checkRateLimitShared } from "@/lib/rate-limit";
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";
import { studioVoiceSchema } from "@/schemas/studio";

/* ============================================================
 * استوديو نبراس — السرد الصوتي (أصوات عصبية مجانية)
 * نص عربي ↦ MP3 بصوت جزائري افتراضيًا.
 * الحماية: مستخدِم مسجَّل + حد 60 طلبًا/ساعة + 400 حرف/طلب.
 * ============================================================ */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  text: z.string().min(1, "نص السرد فارغ").max(400, "النص طويل — قسّمه على المشاهد"),
  voice: studioVoiceSchema.default("ar-DZ-AminaNeural"),
});

export async function POST(request: Request): Promise<Response> {
  try {
    const user = await requireUser(request);

    /* حد الاستعمال: 60 سردًا في الساعة لكل مستخدم */
    const rl = await checkRateLimitShared(`studio:narrate:${user.id}`, 60, 3600_000).catch(() => ({ allowed: true }));
    if (!rl.allowed) {
      return fail("طلبات سرد كثيرة — انتظر قليلًا ثم أعد المحاولة.", "RATE_LIMITED", 429);
    }

    const body = await bodySchema.parseAsync(await request.json().catch(() => ({})));

    try {
      const tts = new MsEdgeTTS();
      await tts.setMetadata(body.voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
      const { audioStream } = tts.toStream(body.text);
      const chunks: Buffer[] = [];
      for await (const chunk of audioStream) chunks.push(chunk as Buffer);
      const mp3 = Buffer.concat(chunks);
      if (mp3.length < 500) {
        return fail("لم يُنتج المحرك صوتًا — أعد المحاولة.", "TTS_EMPTY", 502);
      }
      return new Response(new Uint8Array(mp3), {
        status: 200,
        headers: {
          "Content-Type": "audio/mpeg",
          "Content-Length": String(mp3.length),
          "Cache-Control": "no-store",
        },
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      return fail(`تعذّر توليد الصوت: ${message.slice(0, 120)}`, "TTS_FAILED", 502);
    }
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return fail("الجلسة منتهية — سجّل الدخول من جديد.", "UNAUTHORIZED", 401);
    }
    const message = error instanceof Error ? error.message : "خطأ غير متوقع";
    return fail(message, "BAD_REQUEST", 400);
  }
}
