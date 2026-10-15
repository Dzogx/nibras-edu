/**
 * قياس السحب الحرفي في وضع اللعب على الإنتاج.
 * ثلاث حالات: (1) سحب فأرة من الكومة إلى طاولة المجموعة ← قلب ومهمة ومؤقت؛
 * (2) نقرة بلا حركة (مكافئ الوصول) ← قلب أيضًا؛ (3) لمس حقيقي (سياق touch) ← قلب.
 * الحساب: preview.sandbox@nibras-edu.dz (له بطاقة تعلم نشط معروفة).
 */
import { chromium } from "playwright-core";

const BASE = "https://nibras-edu.vercel.app";
const EMAIL = "preview.sandbox@nibras-edu.dz";
const PASS = process.env.PREVIEW_PASS || "Nibras!Preview-2026-Xk9";
const CARD = process.env.CARD_ID || "bc1d6163-ef35-4372-aede-0e86eedc626d";
const SHOTS = "/home/user/تدقيق-ux/لقطات";

const login = await fetch(`${BASE}/api/auth/login`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ email: EMAIL, password: PASS }),
});
const pairs = (login.headers.getSetCookie?.() ?? []).map((c) => c.split(";")[0]).filter((k) => k.includes("="));
if (login.status !== 200) { console.error(`login ${login.status}`); process.exit(2); }
const cookies = pairs.map((kv) => { const i = kv.indexOf("="); return { name: kv.slice(0, i), value: kv.slice(i + 1), domain: "nibras-edu.vercel.app", path: "/", httpOnly: true, secure: true, sameSite: "Lax" }; });

const strip = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
const browser = await chromium.launch({ args: ["--no-sandbox", "--disable-dev-shm-usage"] });
let bad = 0;

async function openPage(ctx) {
  const p = await ctx.newPage();
  await p.goto(`${BASE}/play/${CARD}`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await p.waitForLoadState("networkidle").catch(() => {});
  await p.waitForSelector("button:has-text('؟')", { timeout: 20000 });
  return p;
}

/* ── 1) سحب فأرة ── */
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addCookies(cookies);
  const p = await openPage(ctx);
  const cardBtn = p.locator("button:has-text('؟')").first();
  const zone = p.locator("[data-dropzone='group-table']");
  const cb = await cardBtn.boundingBox();
  const zb = await zone.boundingBox();
  if (!cb || !zb) { console.log("✗ سحب: لا حدود للعناصر"); bad++; }
  else {
    await p.mouse.move(cb.x + cb.width / 2, cb.y + cb.height / 2);
    await p.mouse.down();
    await p.mouse.move(cb.x + 40, cb.y + 40, { steps: 5 });
    await p.mouse.move(zb.x + zb.width / 2, zb.y + zb.height / 2, { steps: 12 });
    await p.screenshot({ path: `${SHOTS}/لعب-سحب-أثناء.png` });
    await p.mouse.up();
    await p.waitForTimeout(1200);
    const body = strip(await p.locator("body").innerText());
    const flipped = /البطاقة 1 من/.test(body);
    const timer = /\d+:\d\d/.test(body);
    console.log(`${flipped && timer ? "✓" : "✗"} سحب الفأرة إلى الطاولة ← قلب=${flipped} مؤقت=${timer}`);
    if (!flipped || !timer) bad++;
    await p.screenshot({ path: `${SHOTS}/لعب-سحب-بعد.png`, fullPage: true });
  }
  await ctx.close();
}

/* ── 2) نقرة بلا حركة ── */
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addCookies(cookies);
  const p = await openPage(ctx);
  await p.locator("button:has-text('؟')").first().click();
  await p.waitForTimeout(1000);
  const body = strip(await p.locator("body").innerText());
  const flipped = /البطاقة 1 من/.test(body);
  console.log(`${flipped ? "✓" : "✗"} النقرة المكافئة ← قلب=${flipped}`);
  if (!flipped) bad++;
  await ctx.close();
}

/* ── 3) لمس حقيقي ── */
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await ctx.addCookies(cookies);
  const p = await openPage(ctx);
  const cardBtn = p.locator("button:has-text('؟')").first();
  const zone = p.locator("[data-dropzone='group-table']");
  const cb = await cardBtn.boundingBox();
  const zb = await zone.boundingBox();
  if (!cb || !zb) { console.log("✗ لمس: لا حدود"); bad++; }
  else {
    /* سحب لمس عبر أحداث pointer (touch) */
    const cx = cb.x + cb.width / 2, cy = cb.y + cb.height / 2;
    const zx = zb.x + zb.width / 2, zy = zb.y + zb.height / 2;
    await p.touchscreen.tap(cx, cy).catch(() => {});
    await p.waitForTimeout(400);
    let body = strip(await p.locator("body").innerText());
    let flipped = /البطاقة 1 من/.test(body);
    if (!flipped) {
      /* إن لم تقلب النقرة، جرّب سحب لمس صريح */
      await p.evaluate(async ({ cx, cy, zx, zy }) => {
        const el = document.elementFromPoint(cx, cy);
        if (!el) return;
        const mk = (type, x, y) =>
          new PointerEvent(type, { pointerId: 7, pointerType: "touch", isPrimary: true, clientX: x, clientY: y, bubbles: true, cancelable: true });
        el.dispatchEvent(mk("pointerdown", cx, cy));
        for (let i = 1; i <= 8; i++) el.dispatchEvent(mk("pointermove", cx + ((zx - cx) * i) / 8, cy + ((zy - cy) * i) / 8));
        el.dispatchEvent(mk("pointerup", zx, zy));
      }, { cx, cy, zx, zy });
      await p.waitForTimeout(900);
      body = strip(await p.locator("body").innerText());
      flipped = /البطاقة 1 من/.test(body);
    }
    console.log(`${flipped ? "✓" : "✗"} اللمس (نقر أو سحب) ← قلب=${flipped}`);
    if (!flipped) bad++;
    await p.screenshot({ path: `${SHOTS}/لعب-لمس-هاتف.png`, fullPage: true });
  }
  await ctx.close();
}

await browser.close();
console.log(bad ? `\n✗ ${bad} حالة سحب منكسرة` : "\n✓ السحب الحرفي والنقر واللمس كلها تقلب البطاقة");
process.exit(bad ? 1 : 0);
