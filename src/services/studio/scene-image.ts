/* ============================================================
 * صور المشاهد — توليد مجاني من المتصفح عبر Pollinations
 * لا مفتاح ولا خادم: fetch مباشر (CORS مفتوح — مُثبت)
 * مع وكيل خادم احتياطي عند حجب الأصل.
 * ============================================================ */

export interface PollinationsOptions {
  width?: number;
  height?: number;
  /** نفس البذرة = نفس الصورة (قابلية إعادة الإنتاج) */
  seed?: number;
  /** flux (أفضل جودة) أو turbo (أسرع) */
  model?: "flux" | "turbo";
  nologo?: boolean;
}

const MAX_DIM = 1536;

/** بناء رابط الصورة — برومبت إنجليزي فقط (النماذج لا تفهم العربية) */
export function buildPollinationsUrl(prompt: string, opts: PollinationsOptions = {}): string {
  const clean = prompt.replace(/\s+/g, " ").trim().slice(0, 900);
  if (!clean) throw new Error("البرومبت فارغ");
  const w = Math.min(Math.max(Math.round(opts.width ?? 1280), 256), MAX_DIM);
  const h = Math.min(Math.max(Math.round(opts.height ?? 720), 256), MAX_DIM);
  const params = new URLSearchParams({
    width: String(w),
    height: String(h),
    model: opts.model ?? "flux",
  });
  if (opts.seed !== undefined) params.set("seed", String(Math.floor(opts.seed)));
  if (opts.nologo !== false) params.set("nologo", "true");
  return `https://image.pollinations.ai/prompt/${encodeURIComponent(clean)}?${params.toString()}`;
}

/** بذرة عشوائية — للتجديد عند عدم رضا الأستاذ */
export function randomSeed(): number {
  return Math.floor(Math.random() * 1_000_000);
}

/**
 * توليد صورة مشهد من المتصفح.
 * 1) محاولة مباشرة إلى Pollinations (بلا خادم — CORS مفتوح من الأصول الحقيقية)
 * 2) إن حُجبت (مثل أصول localhost أو شبكات مقيدة) ← وكيل خادمنا يجلبه
 * يعيد Blob جاهزًا للمعاينة والرفع إلى المونتاج.
 */
export async function generateSceneImage(prompt: string, opts: PollinationsOptions = {}): Promise<Blob> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 90_000);
  try {
    /* 1) المسار المباشر */
    const directUrl = buildPollinationsUrl(prompt, { width: 1280, height: 720, ...opts });
    try {
      const res = await fetch(directUrl, { signal: controller.signal, mode: "cors" });
      if (res.ok) {
        const blob = await res.blob();
        if (blob.type.startsWith("image/") && blob.size > 2000) return blob;
      }
    } catch {
      /* شبكة/CORS — نكمل للوكيل */
    }

    /* 2) وكيل الخادم */
    const w = Math.min(Math.max(Math.round(opts.width ?? 1280), 256), 1536);
    const h = Math.min(Math.max(Math.round(opts.height ?? 720), 256), 1536);
    const proxy = new URL("/api/studio/image", window.location.origin);
    proxy.searchParams.set("prompt", prompt.slice(0, 900));
    proxy.searchParams.set("width", String(w));
    proxy.searchParams.set("height", String(h));
    proxy.searchParams.set("model", opts.model ?? "flux");
    if (opts.seed !== undefined) proxy.searchParams.set("seed", String(Math.floor(opts.seed)));
    const res2 = await fetch(proxy.toString(), { signal: controller.signal });
    if (!res2.ok) {
      const body = (await res2.json().catch(() => null)) as { error?: string } | null;
      throw new Error(body?.error ?? `تعذّر التوليد (${res2.status})`);
    }
    const blob2 = await res2.blob();
    if (!blob2.type.startsWith("image/") || blob2.size < 2000) {
      throw new Error("الصورة الناتجة غير سليمة — أعد المحاولة");
    }
    return blob2;
  } catch (e) {
    if (e instanceof Error && e.name === "AbortError") {
      throw new Error("انتهت مهلة التوليد (90 ثانية) — أعد المحاولة");
    }
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
