/**
 * فحص التباين في الوضع الداكن — قياس صادق لا تقريبي.
 *
 * الفروق عن القياس السريع في جولة الأستاذ:
 *  1) الألوان تُقرأ canvas → rgb موحّد (oklab/color() تُفكّك صحيحًا).
 *  2) الخلفية الفعلية = تركيب كل الأسلاف الشفافين فوق بعضهم (alpha compositing)
 *     حتى سطح معتم — لا «أول خلفية غير شفافة».
 *  3) الحد: 4.5:1 للنص العادي، 3:1 للنص الكبير (≥24px أو ≥18.66px عريض) — WCAG AA.
 *
 * التشغيل: DARK_URLS="/today,/guide" node contrast-dark.mjs
 */
import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.NIBRAS_BASE || "https://nibras-edu.vercel.app";
const EMAIL = "qa3.sprite@nibras-edu.dz";
const PASS = process.env.NIBRAS_PASS || "";
const OUT = process.env.CONTRAST_OUT || "/home/user/مخرجات-نبراس/contrast-dark.json";
const URLS = (process.env.DARK_URLS || "/today,/guide,/lessons").split(",").filter(Boolean);
const THEME = process.env.THEME || "dark";
fs.mkdirSync(path.dirname(OUT), { recursive: true });

/* جلسة مخزونة (45 دقيقة) توفيرًا لحارس المحاولات 10/15د — القياس لا يحرق الدخول */
import os from "node:os";
const SESSION_FILE = path.join(os.tmpdir(), "nibras-qa3-session.json");
let rawCookies = [];
try {
  const cached = JSON.parse(fs.readFileSync(SESSION_FILE, "utf8"));
  if (Date.now() - cached.at < 45 * 60_000 && Array.isArray(cached.cookies)) rawCookies = cached.cookies;
} catch { /* لا جلسة مخزونة */ }
let login = { status: rawCookies.length ? 200 : 0, headers: { getSetCookie: () => [] } };
if (!rawCookies.length) {
  login = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: EMAIL, password: PASS }),
  });
  rawCookies = login.headers.getSetCookie?.() ?? [];
  if (login.status === 429) {
    console.log("تخطٍّ صادق: حارس المحاولات (429) — أعد القياس بعد 15 دقيقة");
    process.exit(2);
  }
  if (login.status === 200 && rawCookies.length) {
    fs.writeFileSync(SESSION_FILE, JSON.stringify({ at: Date.now(), cookies: rawCookies }));
  }
}
const cookies = rawCookies.map((c) => c.split(";")[0]).filter((kv) => kv.includes("=")).map((kv) => {
  const i = kv.indexOf("=");
  return { name: kv.slice(0, i), value: kv.slice(i + 1), domain: new URL(BASE).hostname, path: "/", httpOnly: true, secure: true, sameSite: "Lax" };
});
if (login.status !== 200 || !rawCookies.length) { console.error(`login HTTP ${login.status}`); process.exit(2); }

const browser = await chromium.launch({ args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
await ctx.addCookies(cookies);

function contrastProbe() {
  const toRGB = (str) => {
    const c = document.createElement("canvas"); c.width = c.height = 1;
    const g = c.getContext("2d"); g.fillStyle = str; g.fillRect(0,0,1,1);
    const d = g.getImageData(0,0,1,1).data;
    return { r: d[0], g: d[1], b: d[2] };
  };
  const parseAlpha = (str) => {
    const m = str.match(/rgba?\(([^)]+)\)/);
    if (m) { const p = m[1].split(/[\s,/]+/).filter(Boolean); return p.length > 3 ? Math.min(1, Math.max(0, parseFloat(p[3]))) : 1; }
    /* صيغة الشرطة المائلة: oklch(0.5 0.1 165 / 0.9) أو rgb(1 2 3 / 50%) */
    const slash = str.match(/\/\s*([\d.]+)(%)?\s*\)$/);
    if (slash) return Math.min(1, Math.max(0, slash[2] ? parseFloat(slash[1]) / 100 : parseFloat(slash[1])));
    return str === "transparent" ? 0 : 1;
  };
  const lum = ({r,g,b}) => { const f=(v)=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)}; return 0.2126*f(r)+0.7152*f(g)+0.0722*f(b); };
  const ratio = (a,b) => { const l1=lum(a), l2=lum(b); return (Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05); };
  const over = (fg, a, bg) => ({ r: fg.r*a + bg.r*(1-a), g: fg.g*a + bg.g*(1-a), b: fg.b*a + bg.b*(1-a) });

  const stackOf = (el) => {
    const layers = [];
    let n = el;
    while (n && n !== document.documentElement) {
      const cs = getComputedStyle(n);
      const bgc = cs.backgroundColor;
      const a = parseAlpha(bgc);
      if (a > 0) layers.push({ a, rgb: toRGB(bgc), cls: (n.className && typeof n.className === "string") ? n.className : "" });
      if (a >= 1) break;
      n = n.parentElement;
    }
    let base = { r: 255, g: 255, b: 255 };
    const htmlBg = getComputedStyle(document.documentElement).backgroundColor;
    if (parseAlpha(htmlBg) >= 1) base = toRGB(htmlBg);
    else { const bodyBg = getComputedStyle(document.body).backgroundColor; if (parseAlpha(bodyBg) >= 1) base = toRGB(bodyBg); }
    for (const L of layers.reverse()) base = over(L.rgb, L.a, base);
    return { bg: base, layers };
  };

  const out = [];
  const els = document.querySelectorAll("h1,h2,h3,h4,p,span,li,a,button,label,td,th,div>small,b,strong");
  for (const el of Array.from(els).slice(0, 1200)) {
    const own = Array.from(el.childNodes).some((n) => n.nodeType === 3 && (n.textContent||"").trim().length > 1);
    if (!own) continue;
    const txt = (el.innerText || "").trim().replace(/\s+/g," ");
    if (txt.length < 2 || txt.length > 160) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === "hidden" || cs.display === "none" || parseFloat(cs.opacity) < 0.15) continue;
    const fgA = parseAlpha(cs.color);
    const fgRaw = toRGB(cs.color);
    const { bg, layers } = stackOf(el);
    const fg = over(fgRaw, fgA, bg);
    const c = ratio(fg, bg);
    const fs = parseFloat(cs.fontSize);
    const fw = parseInt(cs.fontWeight || "400", 10);
    const large = fs >= 24 || (fs >= 18.66 && fw >= 700);
    const need = large ? 3 : 4.5;
    out.push({ txt: txt.slice(0, 40), tag: el.tagName.toLowerCase(), cls: (typeof el.className === "string" ? el.className : "").slice(0, 110), fontSize: fs, fontWeight: fw, contrast: +c.toFixed(2), need, pass: c >= need, fg: cs.color, bgTop: layers.length ? layers[layers.length-1].cls.slice(0,70) : "" });
  }
  return out;

}

const report = { theme: THEME, base: BASE, at: new Date().toISOString(), pages: [] };
for (const u of URLS) {
  const page = await ctx.newPage();
  await page.goto(`${BASE}${u}`, { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.evaluate((t) => { localStorage.setItem("nibras-theme", t); document.documentElement.classList.toggle("dark", t === "dark"); }, THEME);
  await page.waitForTimeout(700);
  const items = await page.evaluate(contrastProbe);
  const bad = items.filter((i) => !i.pass).sort((a, b) => a.contrast - b.contrast);
  report.pages.push({ url: u, sampled: items.length, failing: bad.length, worst: bad.slice(0, 12) });
  console.log(`\n── ${u} (${THEME}) ── مفحوص=${items.length} · دون AA=${bad.length}`);
  for (const b of bad.slice(0, 8)) console.log(`   ${b.contrast}:1 (يحتاج ${b.need}) <${b.tag}> «${b.txt}» · ${b.fontSize}px/${b.fontWeight} · cls=${b.cls.slice(0, 70)}`);
  await page.close();
}
await browser.close();
fs.writeFileSync(OUT, JSON.stringify(report, null, 2));
const totalBad = report.pages.reduce((a, p) => a + p.failing, 0);
console.log(`\n══ المجموع: ${totalBad} عنصرًا دون AA في ${THEME} ══ → ${OUT}`);
process.exit(totalBad > 0 ? 1 : 0);
