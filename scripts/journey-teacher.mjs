/**
 * جولة الأستاذ في الميدان — «يوم كامل مع نبراس» مُقاس لا مُتخيَّل.
 *
 * الفكرة: الأستاذ لا يفتح «المنصة»، بل يفتحها في لحظة محددة من يومه:
 *   ① ليلًا (تحضير الغد) ② صباحًا (ماذا أدرّس اليوم) ③ في القسم (السبورة/اللعب)
 *   ④ بعد الحصة (التسجيل والطباعة) ⑤ على الهاتف ⑥ في الوضع الداكن ⑦ دون اتصال.
 * كل محطة تُقاس: زمن، نص فعلي على الشاشة، روابط حقيقية، أخطاء console/شبكة،
 * ولقطة تُحفَظ دليلًا. لا ادّعاء بلا رقم.
 *
 * التشغيل:
 *   QA_SHOTS=/home/user/تدقيق-ux/لقطات NIBRAS_PASS=... node journey-teacher.mjs
 * الحساب: qa3.sprite@nibras-edu.dz (حساب تدقيق معزول — لا يمس حساب الأستاذ).
 */
import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.NIBRAS_BASE || "https://nibras-edu.vercel.app";
const EMAIL = "qa3.sprite@nibras-edu.dz";
const PASS = process.env.NIBRAS_PASS || process.env.QA3_PASS || "";
const SHOTS = process.env.QA_SHOTS || "/home/user/تدقيق-ux/لقطات";
const OUT = process.env.JOURNEY_OUT || "/home/user/مخرجات-نبراس/journey-teacher.json";
fs.mkdirSync(SHOTS, { recursive: true });
fs.mkdirSync(path.dirname(OUT), { recursive: true });

const report = { startedAt: new Date().toISOString(), base: BASE, stations: [], findings: [] };
const strip = (s) => String(s ?? "").replace(/<!--\s*-->/g, "").replace(/\s+/g, " ").trim();
const isNoise = (u) => /_rsc=/.test(u) || /\.(png|svg|ico|woff2|jpg|ttf|otf|wasm)(\?|$)/.test(u);

/* ── جلسة واحدة عبر API (حارس الدخول: 10/15د — لا نُهدر محاولات) ── */
const loginRes = await fetch(`${BASE}/api/auth/login`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ email: EMAIL, password: PASS }),
});
const rawCookies = loginRes.headers.getSetCookie?.() ?? [];
const cookies = rawCookies
  .map((c) => c.split(";")[0])
  .filter((kv) => kv.includes("="))
  .map((kv) => {
    const i = kv.indexOf("=");
    return { name: kv.slice(0, i), value: kv.slice(i + 1), domain: new URL(BASE).hostname, path: "/", httpOnly: true, secure: true, sameSite: "Lax" };
  });
if (loginRes.status !== 200 || !cookies.length) {
  console.error(`تعذّر بناء الجلسة: HTTP ${loginRes.status} (429 = حارس المحاولات، انتظر 15 دقيقة)`);
  process.exit(2);
}
console.log(`جلسة API: HTTP ${loginRes.status} · ${cookies.length} كوكي`);

const browser = await chromium.launch({ args: ["--no-sandbox", "--disable-dev-shm-usage"] });

async function newCtx(opts = {}) {
  const ctx = await browser.newContext(opts);
  await ctx.addCookies(cookies);
  return ctx;
}

/** محطة قياس: تفتح، تنتظر، تلتقط الحقائق، تصوّر، وتسجّل الأخطاء */
async function station(id, name, ctx, fn, opts = {}) {
  const page = await ctx.newPage();
  const bag = { console: [], failed: [] };
  const ignore = opts.ignoreConsole ?? null;
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    const t = m.text();
    if (/Download the React DevTools|favicon|service worker|SW/i.test(t)) return;
    if (ignore && ignore.test(t)) return;
    bag.console.push(t.slice(0, 200));
  });
  page.on("pageerror", (e) => bag.console.push("pageerror: " + String(e).slice(0, 200)));
  page.on("requestfailed", (r) => { if (!isNoise(r.url())) bag.failed.push(`${r.method()} ${r.url().slice(0, 100)} — ${r.failure()?.errorText ?? ""}`); });
  page.on("response", (r) => { if (r.status() >= 500 && !isNoise(r.url())) bag.failed.push(`HTTP ${r.status()} ${r.url().slice(0, 100)}`); });

  const t0 = Date.now();
  let res = { ok: true, facts: {}, notes: [] };
  try { res = await fn(page, bag); }
  catch (e) { res = { ok: false, facts: {}, notes: ["استثناء: " + String(e?.message ?? e).slice(0, 180)] }; }
  const ms = Date.now() - t0;
  let shot = "";
  try {
    shot = `${SHOTS}/جولة-${id}.png`;
    await page.screenshot({ path: shot, fullPage: Boolean(opts.fullPage) });
  } catch { shot = ""; }
  await page.close();
  const rec = { id, name, ms, ok: res.ok !== false, facts: res.facts ?? {}, notes: res.notes ?? [], consoleErrors: bag.console, failedRequests: bag.failed, shot };
  report.stations.push(rec);
  console.log(`${rec.ok ? "✓" : "✗"} [${id}] ${name} — ${ms}ms` + (bag.console.length ? ` · console=${bag.console.length}` : "") + (bag.failed.length ? ` · شبكة=${bag.failed.length}` : ""));
  for (const n of (res.notes ?? []).slice(0, 4)) console.log(`     · ${n}`);
  return rec;
}

const note = (rec, text) => { if (rec && !rec.ok) report.findings.push({ station: rec.id, text }); };

/* ═══════════ المحطة ①: شاشة اليوم (المكتب) ═══════════ */
const desk = await newCtx({ viewport: { width: 1440, height: 1000 } });

const s1 = await station("01", "① شاشة اليوم — ماذا أدرّس؟", desk, async (page) => {
  const t = Date.now();
  const r = await page.goto(`${BASE}/today`, { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForSelector("text=/حصص اليوم|لا حصص|مساء الخير|يومك/", { timeout: 20000 }).catch(() => {});
  const body = strip(await page.locator("body").innerText());
  const greeting = (body.match(/(🌙 مساء الخير[^—]*—[^☀🏫]{0,60}|☀ يومك:[^\n🏫]{0,30})/) || [""])[0].trim();
  const sessionsHeader = (body.match(/حصص اليوم — [^\n]+|لا حصص الآن — القادمة: [^\n]+/) || [""])[0].trim();
  const kitButtons = await page.locator("a:has-text('اضغط هنا لتحصل على ما تحتاجه للحصة')").count();
  const prepButtons = await page.locator("a:has-text('جهّز عدّة هذه الحصة معي الآن')").count();
  const harvest = /حصاد أسبوعك/.test(body);
  const reminders = /تذكير|ذكّرني/.test(body);
  const hourNow = new Date().getHours();
  const notes = [];
  if (!greeting) notes.push("لا تحية ظاهرة في أعلى شاشة الحصص");
  if (kitButtons + prepButtons === 0) notes.push("لا زر عدّة واحد ظاهر رغم وجود حصص");
  return {
    ok: r.status() === 200 && (kitButtons + prepButtons) > 0,
    facts: { http: r.status(), ttfbMs: Date.now() - t, hourNow, greeting, sessionsHeader, kitButtons, prepButtons, harvest, reminders, bodyHead: body.slice(0, 260) },
    notes,
  };
}, { fullPage: true });

/* ═══════════ المحطة ②: عدّة الحصة ═══════════ */
const kitHref = await (async () => {
  const p = await desk.newPage();
  await p.goto(`${BASE}/today`, { waitUntil: "domcontentloaded" });
  await p.waitForSelector("a[href^='/kit/']", { timeout: 20000 }).catch(() => {});
  const h = await p.locator("a[href^='/kit/']").first().getAttribute("href").catch(() => null);
  await p.close();
  return h;
})();

let kitTiles = [];
let lessonId = kitHref ? kitHref.split("/")[2] : "";
if (kitHref) {
  const s2 = await station("02", "② عدّة الحصة — كل ما أحتاجه في صفحة", desk, async (page) => {
    const t = Date.now();
    const r = await page.goto(`${BASE}${kitHref}`, { waitUntil: "domcontentloaded" });
    await page.waitForLoadState("networkidle").catch(() => {});
    const tiles = await page.locator("a[href^='/print/'], a[href^='/board/'], a[href^='/play/'], a[href^='/present/'], a[href^='/slides/']").evaluateAll(
      (els) => els.map((e) => ({ text: (e.innerText || "").replace(/\s+/g, " ").trim().slice(0, 70), href: e.getAttribute("href") })),
    );
    const body = strip(await page.locator("body").innerText());
    const notes = [];
    const kinds = tiles.map((x) => x.href);
    if (!kinds.some((h) => h.includes("doc=learner"))) notes.push("ورقة المتعلم غائبة من العدّة");
    if (!kinds.some((h) => h.includes("doc=board"))) notes.push("مخطط السبورة غائب من العدّة");
    if (!kinds.some((h) => h.includes("doc=exit"))) notes.push("بطاقة الخروج غائبة من العدّة");
    if (!kinds.some((h) => h.startsWith("/board/"))) notes.push("السبورة غائبة من العدّة");
    if (!kinds.some((h) => h.startsWith("/play/"))) notes.push("وضع اللعب غائب من العدّة");
    kitTiles = tiles;
    return { ok: r.status() === 200 && tiles.length >= 4, facts: { http: r.status(), ms: Date.now() - t, tiles: tiles.length, list: tiles.map((x) => `${x.text} → ${x.href}`), voice: /صوت القسم/.test(body), hook: (body.match(/«[^»]{5,90}»/) || [""])[0].slice(0, 90) }, notes };
  }, { fullPage: true });
  note(s2, s2.notes.join(" · "));
} else {
  report.findings.push({ station: "02", text: "لا رابط عدّة (/kit/) في شاشة اليوم — الأستاذ لا يصل لعدّته من شاشته اليومية" });
  console.log("✗ [02] لا رابط عدّة في شاشة اليوم");
}

/* ═══════════ المحطة ③: الوثائق المطبوعة (5 وثائق) ═══════════ */
const docsToTest = [];
if (lessonId) {
  docsToTest.push({ id: "03a", name: "③ ورقة المتعلم", url: `/print/lesson_doc/${lessonId}?doc=learner`, expect: /ورقة المتعلم|مهمّة|مهمة|أقيّم نفسي/ });
  docsToTest.push({ id: "03b", name: "③ مخطط السبورة", url: `/print/lesson_doc/${lessonId}?doc=board`, expect: /السبورة|يمين|وسط/ });
  docsToTest.push({ id: "03c", name: "③ بطاقة الخروج", url: `/print/lesson_doc/${lessonId}?doc=exit`, expect: /بطاقة الخروج|تعلّمت|تعلمت|لبس/ });
}
const activeCard = kitTiles.find((t) => t.href?.startsWith("/print/active_card/"));
if (activeCard) docsToTest.push({ id: "03d", name: "③ بطاقة الاستراتيجية (ورق)", url: activeCard.href, expect: /اسحب|اقرأ|أنجز|استراتيجية/ });
const dailySheet = kitTiles.find((t) => t.href?.includes("mode=daily"));
if (dailySheet) docsToTest.push({ id: "03e", name: "③ المذكرة اليومية (ورقة القسم)", url: dailySheet.href, expect: /الحصة|وضعية|المذكرة/ });

for (const d of docsToTest) {
  const rec = await station(d.id, d.name, desk, async (page) => {
    const t = Date.now();
    const r = await page.goto(`${BASE}${d.url}`, { waitUntil: "domcontentloaded" });
    await page.waitForLoadState("networkidle").catch(() => {});
    const body = strip(await page.locator("body").innerText());
    /* قياس PDF فعليًا — الأستاذ يضغط «اطبع» فيخرج ملف */
    let pdf = { ok: false, bytes: 0, pages: 0 };
    try {
      const buf = await page.pdf({ format: "A4", printBackground: true, preferCSSPageSize: true });
      pdf = { ok: buf.length > 8000, bytes: buf.length, pages: (buf.toString("latin1").match(/\/Type\s*\/Page[^s]/g) || []).length };
      fs.writeFileSync(`${SHOTS}/جولة-${d.id}.pdf`, buf);
    } catch (e) { pdf = { ok: false, bytes: 0, pages: 0, err: String(e).slice(0, 80) }; }
    const notes = [];
    if (!d.expect.test(body)) notes.push("النص المتوقع للوثيقة غير موجود — قد تكون فارغة");
    if (/undefined|NaN|\[object Object\]/.test(body)) notes.push("قيم غير مصاغة في الوثيقة (undefined/NaN/[object])");
    if (!pdf.ok) notes.push("PDF لم يخرج سليمًا");
    if (pdf.pages > 4) notes.push(`الوثيقة ${pdf.pages} صفحات — الأستاذ يطبع ورقة واحدة`);
    return { ok: r.status() === 200 && body.length > 200 && !notes.some((n) => n.includes("فارغة")), facts: { http: r.status(), ms: Date.now() - t, chars: body.length, pdf, head: body.slice(0, 150) }, notes };
  }, { fullPage: true });
  note(rec, rec.notes.join(" · "));
}

/* ═══════════ المحطة ④: السبورة في القسم (بروجكتور + هاتف) ═══════════ */
if (lessonId) {
  const s4 = await station("04", "④ السبورة — مقروءة من آخر القسم؟", desk, async (page) => {
    const r = await page.goto(`${BASE}/board/${lessonId}`, { waitUntil: "domcontentloaded" });
    await page.waitForLoadState("networkidle").catch(() => {});
    const body = strip(await page.locator("body").innerText());
    /* أصغر حجم خط مستعمل في المحتوى — تحت 20px على البروجكتور = غير مقروء */
    const sizes = await page.locator("main p, main li, main h1, main h2, main span").evaluateAll((els) =>
      els.filter((e) => (e.innerText || "").trim().length > 2).map((e) => parseFloat(getComputedStyle(e).fontSize)),
    );
    const min = sizes.length ? Math.min(...sizes) : 0;
    const notes = [];
    if (min && min < 18) notes.push(`أصغر خط في السبورة ${min}px — من آخر القسم لا يُقرأ`);
    if (!/مهام|أسئلة|وضعية/.test(body)) notes.push("السبورة بلا مهام/أسئلة ظاهرة");
    return { ok: r.status() === 200 && min >= 18, facts: { http: r.status(), minFontPx: min, fonts: [...new Set(sizes)].sort((a, b) => a - b).slice(0, 8), chars: body.length, head: body.slice(0, 140) }, notes };
  }, { fullPage: true });
  note(s4, s4.notes.join(" · "));
}

/* ═══════════ المحطة ⑤: وضع اللعب (تفاعلي فعلاً؟) ═══════════ */
const playTile = kitTiles.find((t) => t.href?.startsWith("/play/"));
if (playTile) {
  const s5 = await station("05", "⑤ وضع اللعب — كومة، سحب، قلب، مؤقت", desk, async (page) => {
    const r = await page.goto(`${BASE}${playTile.href}`, { waitUntil: "domcontentloaded" });
    await page.waitForLoadState("networkidle").catch(() => {});
    const pile = await page.locator("button:has-text('؟')").count();
    const before = strip(await page.locator("body").innerText());
    let flipped = false, timerText = "", doneVisible = false;
    if (pile > 0) {
      await page.locator("button:has-text('؟')").first().click();
      await page.waitForTimeout(900);
      const after = strip(await page.locator("body").innerText());
      flipped = after !== before && /البطاقة \d+ من/.test(after);
      timerText = (after.match(/\d+:\d\d/) || [""])[0];
      doneVisible = /أنجزنا/.test(after);
      await page.screenshot({ path: `${SHOTS}/جولة-05b-بعد-القلب.png`, fullPage: true });
    }
    const notes = [];
    if (pile === 0) notes.push("لا كومة بطاقات — الصفحة لم تُحمّل البطاقة");
    if (!flipped) notes.push("الضغط على البطاقة لم يقلبها (التفاعل معطوب)");
    if (!timerText) notes.push("لا مؤقت ظاهر بعد القلب");
    if (!doneVisible) notes.push("زر «أنجزنا» غير ظاهر");
    return { ok: r.status() === 200 && pile > 0 && flipped, facts: { http: r.status(), pile, flipped, timerText, doneVisible }, notes };
  }, { fullPage: true });
  note(s5, s5.notes.join(" · "));
} else {
  report.findings.push({ station: "05", text: "لا بطاقة تعلم نشط لهذا الدرس → وضع اللعب غير متاح من العدّة" });
}

/* ═══════════ المحطة ⑥: الهاتف (جيب الأستاذ) ═══════════ */
const phone = await newCtx({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  deviceScaleFactor: 2,
  userAgent: "Mozilla/5.0 (Linux; Android 13; SM-A536B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36",
});

for (const [pid, pname, purl] of [["06a", "⑥ الهاتف — شاشة اليوم", "/today"], ["06b", "⑥ الهاتف — عدّة الحصة", kitHref || "/today"], ["06c", "⑥ الهاتف — الدليل", "/guide"]]) {
  const rec = await station(pid, pname, phone, async (page) => {
    const t = Date.now();
    const r = await page.goto(`${BASE}${purl}`, { waitUntil: "domcontentloaded" });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1200);
    const metrics = await page.evaluate(() => {
      const de = document.documentElement;
      const overflow = de.scrollWidth > de.clientWidth + 1 ? de.scrollWidth - de.clientWidth : 0;
      const small = [];
      document.querySelectorAll("a, button").forEach((e) => {
        const b = e.getBoundingClientRect();
        const txt = (e.innerText || "").trim();
        if (b.width === 0 || b.height === 0 || !txt) return;
        if (b.height < 40 || b.width < 40) small.push(`${txt.slice(0, 22)}=${Math.round(b.width)}×${Math.round(b.height)}`);
      });
      const nav = document.querySelector("nav");
      const navH = nav ? Math.round(nav.getBoundingClientRect().height) : 0;
      return { overflowPx: overflow, smallTargets: small.slice(0, 6), smallCount: small.length, navH };
    });
    /* زمن التفاعل الأول: كم ثانية حتى يرى الأستاذ أول حصة؟ */
    const firstSessionMs = Date.now() - t;
    const notes = [];
    if (metrics.overflowPx > 0) notes.push(`تمرير أفقي ${metrics.overflowPx}px — الصفحة أعرض من الشاشة`);
    if (metrics.smallCount > 0) notes.push(`${metrics.smallCount} هدف لمس أصغر من 40px`);
    return { ok: r.status() === 200 && metrics.overflowPx === 0, facts: { http: r.status(), firstSessionMs, ...metrics }, notes };
  }, { fullPage: true });
  note(rec, rec.notes.join(" · "));
}

/* ═══════════ المحطة ⑦: الوضع الداكن (الأستاذ يصحّح ليلًا) ═══════════ */
const s7 = await station("07", "⑦ الوضع الداكن — ليلًا بلا وهج", desk, async (page) => {
  await page.goto(`${BASE}/today`, { waitUntil: "domcontentloaded" });
  await page.evaluate(() => { localStorage.setItem("nibras-theme", "dark"); document.documentElement.classList.add("dark"); });
  await page.waitForTimeout(800);
  /* قياس تباين صادق: canvas يفكّك كل صيغ الألوان (oklab/color) والخلفية
     الفعلية = تركيب شفافية كل الأسلاف — نفس منطق scripts/contrast-dark.mjs */
  const samples = await page.evaluate(() => {
    const toRGB = (str) => { const c = document.createElement("canvas"); c.width = c.height = 1; const g = c.getContext("2d"); g.fillStyle = str; g.fillRect(0, 0, 1, 1); const d = g.getImageData(0, 0, 1, 1).data; return { r: d[0], g: d[1], b: d[2] }; };
    const alphaOf = (str) => {
    const m = str.match(/rgba?\(([^)]+)\)/);
    if (m) { const p = m[1].split(/[\s,/]+/).filter(Boolean); return p.length > 3 ? Math.min(1, Math.max(0, parseFloat(p[3]))) : 1; }
    /* صيغة الشرطة المائلة: oklch(0.5 0.1 165 / 0.9) أو rgb(1 2 3 / 50%) */
    const slash = str.match(/\/\s*([\d.]+)(%)?\s*\)$/);
    if (slash) return Math.min(1, Math.max(0, slash[2] ? parseFloat(slash[1]) / 100 : parseFloat(slash[1])));
    return str === "transparent" ? 0 : 1;
  };
    const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
    const ratio = (a, b) => { const l1 = lum(a), l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };
    const over = (fg, a, bg) => ({ r: fg.r * a + bg.r * (1 - a), g: fg.g * a + bg.g * (1 - a), b: fg.b * a + bg.b * (1 - a) });
    const stack = (el) => {
      const layers = [];
      let n = el;
      while (n && n !== document.documentElement) {
        const cs = getComputedStyle(n); const a = alphaOf(cs.backgroundColor);
        if (a > 0) layers.push({ a, rgb: toRGB(cs.backgroundColor) });
        if (a >= 1) break;
        n = n.parentElement;
      }
      let base = toRGB("rgb(255,255,255)");
      const hb = getComputedStyle(document.documentElement).backgroundColor;
      if (alphaOf(hb) >= 1) base = toRGB(hb);
      for (const L of layers.reverse()) base = over(L.rgb, L.a, base);
      return base;
    };
    const out = [];
    for (const el of Array.from(document.querySelectorAll("h1,h2,h3,p,span,li,a,button,label,b,strong")).slice(0, 700)) {
      const own = Array.from(el.childNodes).some((n) => n.nodeType === 3 && (n.textContent || "").trim().length > 1);
      if (!own) continue;
      const txt = (el.innerText || "").trim();
      if (txt.length < 2) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 4 || r.height < 4) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === "hidden" || cs.display === "none" || parseFloat(cs.opacity) < 0.15) continue;
      const bg = stack(el);
      const fg = over(toRGB(cs.color), alphaOf(cs.color), bg);
      const c = ratio(fg, bg);
      const fs = parseFloat(cs.fontSize); const fw = parseInt(cs.fontWeight || "400", 10);
      const need = fs >= 24 || (fs >= 18.66 && fw >= 700) ? 3 : 4.5;
      out.push({ tag: el.tagName.toLowerCase(), txt: txt.slice(0, 26), contrast: +c.toFixed(2), need, fg: cs.color });
    }
    return out;
  });
  const bad = samples.filter((s) => s.contrast < s.need).map((s) => `${s.tag} «${s.txt}» ${s.contrast}:1 (يحتاج ${s.need})`);
  const isDark = await page.evaluate(() => document.documentElement.classList.contains("dark"));
  const notes = [];
  if (!isDark) notes.push("الوضع الداكن لم يُفعّل");
  if (bad.length) notes.push(`${bad.length} عنصرًا تباينه تحت 3:1`);
  await page.screenshot({ path: `${SHOTS}/جولة-07b-داكن-كلي.png`, fullPage: true });
  return { ok: isDark && bad.length <= 2, facts: { isDark, sampled: samples.length, lowContrast: bad.length, worst: bad.slice(0, 5) }, notes };
}, { fullPage: true });
note(s7, s7.notes.join(" · "));

/* ═══════════ المحطة ⑧: دون اتصال (المتوسطة بلا نت) ═══════════ */
const s8 = await station("08", "⑧ دون اتصال — هل تعمل الشاشة؟", desk, async (page) => {
  await page.goto(`${BASE}/today`, { waitUntil: "networkidle" }).catch(() => {});
  await page.waitForTimeout(4000); /* ندع عامل الخدمة يخزن */
  const swInfo = await page.evaluate(async () => {
    const regs = await navigator.serviceWorker?.getRegistrations?.();
    return { count: regs?.length ?? 0, scopes: (regs ?? []).map((r) => r.scope), active: (regs ?? []).map((r) => r.active?.scriptURL ?? "").filter(Boolean) };
  });
  await page.context().setOffline(true);
  const t = Date.now();
  let offlineOk = false, offlineUrl = "", offlineBody = "";
  try {
    const r = await page.goto(`${BASE}/today`, { waitUntil: "domcontentloaded", timeout: 15000 });
    offlineOk = r.status() === 200;
    offlineUrl = page.url();
    offlineBody = strip(await page.locator("body").innerText()).slice(0, 140);
  } catch (e) { offlineBody = "فشل: " + String(e).slice(0, 90); }
  const offlineMs = Date.now() - t;
  await page.screenshot({ path: `${SHOTS}/جولة-08b-دون-اتصال.png`, fullPage: true }).catch(() => {});
  await page.context().setOffline(false);
  const notes = [];
  if (!swInfo.count) notes.push("لا عامل خدمة مسجّلًا — دون اتصال ميت");
  if (!offlineOk) notes.push("الشاشة لم تُفتح دون اتصال");
  return { ok: offlineOk, facts: { sw: swInfo, offlineOk, offlineMs, offlineUrl, offlineBody }, notes };
}, { ignoreConsole: /ERR_INTERNET_DISCONNECTED|Failed to load resource|net::/ });
note(s8, s8.notes.join(" · "));

/* ═══════════ المحطة ⑨: دليل «أين أجد ماذا» ═══════════ */
const s9 = await station("09", "⑨ الدليل — أعرف من أين أبدأ", desk, async (page) => {
  const r = await page.goto(`${BASE}/guide`, { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle").catch(() => {});
  const body = strip(await page.locator("body").innerText());
  const links = await page.locator("a[href^='/']").evaluateAll((els) => [...new Set(els.map((e) => e.getAttribute("href")))]);
  const notes = [];
  if (!/لعب|العبها/.test(body)) notes.push("الدليل لا يذكر وضع اللعب");
  if (!/ليل|مساء|ليلةَ/.test(body)) notes.push("الدليل لا يشرح أن اليوم يبدأ ليلًا");
  if (links.length < 3) notes.push("روابط الدليل قليلة — لا يوصل الأستاذ لشيء");
  return { ok: r.status() === 200 && body.length > 400, facts: { http: r.status(), chars: body.length, links: links.slice(0, 14), head: body.slice(0, 180) }, notes };
}, { fullPage: true });
note(s9, s9.notes.join(" · "));

await browser.close();

report.finishedAt = new Date().toISOString();
report.summary = {
  stations: report.stations.length,
  passed: report.stations.filter((s) => s.ok).length,
  failed: report.stations.filter((s) => !s.ok).length,
  consoleErrors: report.stations.reduce((a, s) => a + s.consoleErrors.length, 0),
  failedRequests: report.stations.reduce((a, s) => a + s.failedRequests.length, 0),
  findings: report.findings.length,
};
fs.writeFileSync(OUT, JSON.stringify(report, null, 2));
console.log(`\n══ الملخص: ${report.summary.passed}/${report.summary.stations} محطة خضراء · console=${report.summary.consoleErrors} · شبكة=${report.summary.failedRequests} ══`);
console.log(`التقرير: ${OUT} · اللقطات: ${SHOTS}`);
process.exit(report.summary.failed > 0 ? 1 : 0);
