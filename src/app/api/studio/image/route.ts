import { fail } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { checkRateLimitShared } from "@/lib/rate-limit";

/* ============================================================
 * استوديو نبراس — وكيل صور المشاهد (الاحتياط)
 * المتصفح يجرّب Pollinations مباشرة أولًا (مجانًا ولا خادم)؛
 * فإن حُجب (بعض الأصول/الشبكات) يمر من هنا: الخادم يجلب ويبث.
 * ============================================================ */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const ALLOWED_MODELS = new Set(["flux", "turbo"]);

export async function GET(request: Request): Promise<Response> {
  try {
    const user = await requireUser(request);

    /* حد: 60 صورة/ساعة لكل مستخدم — حماية الحصة المجانية */
    const rl = await checkRateLimitShared(`studio:image:${user.id}`, 60, 3600_000).catch(() => ({ allowed: true }));
    if (!rl.allowed) {
      return fail("طلبات صور كثيرة — انتظر قليلًا ثم أعد المحاولة.", "RATE_LIMITED", 429);
    }

    const url = new URL(request.url);
    const prompt = (url.searchParams.get("prompt") ?? "").trim().slice(0, 900);
    const seed = Number(url.searchParams.get("seed") ?? "0") || 0;
    const width = Math.min(Math.max(Number(url.searchParams.get("width") ?? "1280") || 1280, 256), 1536);
    const height = Math.min(Math.max(Number(url.searchParams.get("height") ?? "720") || 720, 256), 1536);
    const model = url.searchParams.get("model") ?? "flux";
    if (!prompt) return fail("البرومبت فارغ.", "BAD_REQUEST", 400);
    if (!ALLOWED_MODELS.has(model)) return fail("نموذج غير مدعوم.", "BAD_REQUEST", 400);

    const target =
      `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}` +
      `?width=${width}&height=${height}&model=${model}&nologo=true` +
      (seed ? `&seed=${Math.floor(seed)}` : "");

    /* مهلة 55 ثانية داخل حد Vercel البالغ 60 */
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 55_000);
    try {
      const res = await fetch(target, { signal: controller.signal });
      if (!res.ok) {
        return fail(`خدمة الصور ردّت ${res.status} — أعد المحاولة بعد قليل.`, "UPSTREAM_ERROR", 502);
      }
      const buf = new Uint8Array(await res.arrayBuffer());
      if (buf.byteLength < 2000) {
        return fail("الصورة الناتجة غير سليمة — أعد المحاولة.", "UPSTREAM_INVALID", 502);
      }
      return new Response(buf, {
        status: 200,
        headers: {
          "Content-Type": res.headers.get("content-type") ?? "image/jpeg",
          "Content-Length": String(buf.byteLength),
          "Cache-Control": "private, max-age=86400",
        },
      });
    } finally {
      clearTimeout(timer);
    }
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      return fail("انتهت مهلة خدمة الصور (55 ثانية) — أعد المحاولة.", "TIMEOUT", 504);
    }
    const message = error instanceof Error ? error.message : "خطأ غير متوقع";
    return fail(message, "INTERNAL_ERROR", 500);
  }
}
