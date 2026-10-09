/**
 * تدقيق التصميم وتجربة المستخدم — نبراس (قياس لا انطباع)
 *
 * يفحص كل صفحة يواجهها الأستاذ على سطح المكتب والهاتف، ويقيس:
 *   الأداء (LCP/التحميل) · أخطاء console · الطلبات الفاشلة
 *   الوصولية (alt، تسميات الحقول، أهداف اللمس 44px، التباين WCAG)
 *   السلامة البصرية (فيض أفقي، نص مقطوع، dir/lang)
 * ثم يلتقط لقطة لكل صفحة (سطح مكتب + هاتف) للمراجعة البصرية.
 *
 * الحساب: qa3.sprite (معزول) — جلستان فقط (واحدة لكل مقاس) احترامًا لحارس الدخول.
 * لا توليد بالذكاء الاصطناعي، لا حذف، لا تعديل بيانات.
 * الشعار وأصوله خارج نطاق التعديل إطلاقًا (قرار الأستاذ).
 */
import { chromium } from "playwright-core";
import fs from "node:fs";

const BASE = "https://nibras-edu.vercel.app";
const EMAIL = "qa3.sprite@nibras-edu.dz";
const PASS_FILE = process.env.QA3_PASS_FILE || "/home/user/.nibras-qa3.env";
const PASS = process.env.QA3_PASS || (fs.existsSync(PASS_FILE) ? (fs.readFileSync(PASS_FILE, "utf8").match(/PASS=(.*)/) || [, ""])[1].trim() : "");
const LESSON = "38961ddd-f091-420f-b3f1-3ee3c4582a07";
const RESOURCE = "3fc6863b-dcc6-4d1e-b048-9d09a79106db";
const OUT = process.env.UX_OUT || "/home/user/تدقيق-ux";
fs.mkdirSync(`${OUT}/لقطات`, { recursive: true });

if (!PASS) { console.error("يلزم QA3_PASS"); process.exit(2); }

const PAGES = [
  ["01", "/", "صفحة الهبوط", "public"],
  ["02", "/login", "تسجيل الدخول", "public"],
  ["03", "/guide", "دليل الأستاذ", "public"],
  ["04", "/app", "نسخة الهاتف (Flutter)", "public"],
  ["05", "/dashboard", "لوحة البداية", "app"],
  ["06", "/today", "اليوم", "app"],
  ["07", "/lessons", "دروسي", "app"],
  ["08", `/lessons/${LESSON}`, "صفحة الدرس", "app"],
  ["09", "/generate", "معالج التحضير", "app"],
  ["10", "/timetable", "الجدول الأسبوعي", "app"],
  ["11", "/schedule", "جدول اليوم", "app"],
  ["12", "/weekly", "الأسبوع", "app"],
  ["13", "/pace", "التوزيع السنوي", "app"],
  ["14", "/library", "المكتبة", "app"],
  ["15", "/analytics", "التحليلات", "app"],
  ["16", "/gradebook", "دفتر التنقيط", "app"],
  ["17", "/inspection", "التفتيش", "app"],
  ["18", "/bank", "بنك النصوص", "app"],
  ["19", "/community", "الجماعة", "app"],
  ["20", "/tools", "الأدوات", "app"],
  ["21", `/workspace/lesson/${LESSON}`, "فضاء الدرس", "app"],
  ["22", "/settings", "الإعدادات", "app"],
];
const PRINT_PAGES = [
  ["23", `/print/lesson_plan/${RESOURCE}`, "طباعة — بطاقات", "print"],
  ["24", `/print/lesson_plan/${RESOURCE}?mode=daily`, "طباعة — يومية", "print"],
];

const isNoise = (u) => /_rsc=/.test(u) || /\.(png|svg|ico|woff2|jpg|jpeg|webp)(\?|$)/.test(u);

const MEASURE = () => {
  const clean = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
  const out = {
    dir: document.documentElement.getAttribute("dir"),
    lang: document.documentElement.getAttribute("lang"),
    title: clean(document.title).slice(0, 90),
    h1: [...document.querySelectorAll("h1")].map((h) => clean(h.innerText)).slice(0, 3),
    h: { h1: document.querySelectorAll("h1").length, h2: document.querySelectorAll("h2").length, h3: document.querySelectorAll("h3").length },
    /* alt="" صورة زخرفية = ممارسة صحيحة؛ يُرفع العلم فقط عند غياب السمة */
    imgsNoAlt: [...document.querySelectorAll("img")].filter((i) => !i.hasAttribute("alt")).map((i) => (i.currentSrc || i.src || "").slice(-44)),
    imgsBroken: [...document.querySelectorAll("img")].filter((i) => i.complete && i.naturalWidth === 0).map((i) => (i.currentSrc || i.src || "").slice(-44)),
    glassPane: Boolean(document.querySelector("flt-glass-pane, flt-scene-host, flutter-view")),
    inputsNoLabel: [...document.querySelectorAll("input:not([type=hidden]), select, textarea")]
      .filter((el) => {
        const id = el.id;
        const hasLabel = id && document.querySelector(`label[for="${CSS.escape(id)}"]`);
        const wrapped = el.closest("label");
        const aria = el.getAttribute("aria-label") || el.getAttribute("aria-labelledby") || el.getAttribute("placeholder") || el.getAttribute("title");
        return !hasLabel && !wrapped && !aria;
      })
      .map((el) => `${el.tagName.toLowerCase()}#${el.id || "(بلا معرّف)"}[${el.type ?? ""}]`),
    buttonsNoName: [...document.querySelectorAll("button")]
      .filter((b) => !clean(b.innerText) && !b.getAttribute("aria-label") && !b.querySelector("img[alt]"))
      .length,
    linksEmpty: [...document.querySelectorAll("a")].filter((a) => !clean(a.innerText) && !a.getAttribute("aria-label") && !a.querySelector("img[alt]")).length,
    docScrollW: document.documentElement.scrollWidth,
    winW: window.innerWidth,
    textLen: clean(document.body.innerText).length,
    fontFamilies: [...new Set([...document.querySelectorAll("body, h1, p, td, button")].map((e) => getComputedStyle(e).fontFamily.split(",")[0]))].slice(0, 5),
  };
  out.hOverflow = out.docScrollW > out.winW + 1 ? out.docScrollW - out.winW : 0;

  /* أهداف اللمس الأصغر من 44px (خارج الجداول والطباعة) */
  const small = [];
  document.querySelectorAll("a, button, input, select, textarea, [role='button'], [role='radio'], [tabindex]:not([tabindex='-1'])").forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    const st = getComputedStyle(el);
    if (st.display === "none" || st.visibility === "hidden") return;
    if (el.closest("table") || el.closest("[data-family-zone]") || el.closest("header nav")) return;
    if (r.height < 44 || r.width < 44) small.push({ t: (clean(el.innerText) || el.getAttribute("aria-label") || el.tagName).slice(0, 34), w: Math.round(r.width), h: Math.round(r.height) });
  });
  out.smallTargets = { count: small.length, sample: small.slice(0, 8) };
  const tiny = [];
  document.querySelectorAll("a, button, input, select, textarea, [role='button'], [role='radio'], [tabindex]:not([tabindex='-1'])").forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    const st = getComputedStyle(el);
    if (st.display === "none" || st.visibility === "hidden") return;
    if (el.closest("table") || el.closest("[data-family-zone]")) return;
    if (r.height < 24 || r.width < 24) tiny.push({ el, t: (clean(el.innerText) || el.getAttribute("aria-label") || el.tagName).slice(0, 30), w: Math.round(r.width), h: Math.round(r.height) });
  });
  /* استثناء المسافة WCAG 2.5.8: دائرة 24px حول المركز لا تقطع دائرة هدف آخر */
  const centers = [];
  document.querySelectorAll("a, button, input, select, textarea, [role='button'], [role='radio'], [tabindex]:not([tabindex='-1'])").forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    const st = getComputedStyle(el);
    if (st.display === "none" || st.visibility === "hidden") return;
    centers.push({ x: r.left + r.width / 2, y: r.top + r.height / 2, el });
  });
  const realTiny = tiny.filter((t) => {
    const me = centers.find((c) => c.el === t.el);
    if (!me) return false;
    return centers.some((o) => o.el !== me.el && Math.abs(o.x - me.x) < 24 && Math.abs(o.y - me.y) < 24);
  }).map(({ el, ...rest }) => rest);
  out.tinyTargets = { count: realTiny.length, sample: realTiny.slice(0, 8) };

  /* فيض النص الأفقي (نص مقطوع) */
  const clipped = [];
  document.querySelectorAll("p, span, td, th, div, button, a, li, h1, h2, h3").forEach((el) => {
    if (clipped.length >= 8) return;
    if (el.children.length > 0 && el.tagName !== "TD" && el.tagName !== "TH") return;
    const st = getComputedStyle(el);
    if (st.overflowX === "visible") return;
    if (el.scrollWidth - el.clientWidth > 24 && el.clientWidth > 24 && clean(el.innerText)) {
      clipped.push({ t: clean(el.innerText).slice(0, 34), over: el.scrollWidth - el.clientWidth });
    }
  });
  out.clippedText = { count: clipped.length, sample: clipped.slice(0, 6) };

  /* عناصر تتجاوز عرض الشاشة (فوضى التمرير الأفقي على الهاتف) */
  const wide = [];
  document.querySelectorAll("body *").forEach((el) => {
    if (wide.length >= 6) return;
    const r = el.getBoundingClientRect();
    if (r.width > 0 && (r.right > window.innerWidth + 8 || r.left < -8)) {
      if (getComputedStyle(el).position === "fixed") return;
      wide.push({ tag: el.tagName.toLowerCase(), cls: (el.className && String(el.className).slice(0, 40)) || "", right: Math.round(r.right), w: Math.round(r.width) });
    }
  });
  out.offscreen = { count: wide.length, sample: wide };

  /* التباين — عيّنة من عناصر النص المرئي */
  const lum = (c) => { const [r, g, b] = c; const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  /* تطبيع أي صيغة لون (rgb/oklch/color-mix) عبر canvas → [r,g,b,a] */
  const cv = document.createElement("canvas"); cv.width = cv.height = 1;
  const cx = cv.getContext("2d", { willReadFrequently: true });
  const parse = (str) => {
    if (!str) return null;
    try {
      const ok = parseOk(String(str).trim());
      if (ok) return [...ok, 1];
      cx.clearRect(0, 0, 1, 1);
      cx.fillStyle = "#000";
      cx.fillStyle = str;              // إن كانت الصيغة غير صالحة تُتجاهل
      const computed = cx.fillStyle;   // تُعاد بصيغة #rrggbb أو rgba()
      if (/^#[0-9a-f]{6}$/i.test(computed)) {
        return [parseInt(computed.slice(1, 3), 16), parseInt(computed.slice(3, 5), 16), parseInt(computed.slice(5, 7), 16), 1];
      }
      const m = computed.match(/[\d.]+/g);
      return m ? [Number(m[0]), Number(m[1]), Number(m[2]), m.length > 3 ? Number(m[3]) : 1] : null;
    } catch { return null; }
  };
  /* oklch/oklab → sRGB (خوارزمية Björn Ottosson) — canvas Chromium لا يقبلها */
  const gam = (x) => { x = Math.max(0, Math.min(1, x)); return x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055; };
  const oklabToRgb = (L, A, B) => {
    const l_ = L + 0.3963377774 * A + 0.2158037573 * B;
    const m_ = L - 0.1055613458 * A - 0.0638541728 * B;
    const s_ = L - 0.0894841775 * A - 1.291485548 * B;
    const l3 = l_ ** 3, m3 = m_ ** 3, s3 = s_ ** 3;
    const r = 4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3;
    const g = -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3;
    const b = -0.0041960863 * l3 - 0.7034186147 * m3 + 1.707614701 * s3;
    return [Math.round(gam(r) * 255), Math.round(gam(g) * 255), Math.round(gam(b) * 255)];
  };
  const parseOk = (str) => {
    let m = str.match(/^oklch\(\s*([\d.]+)%?\s+([\d.]+)\s+([\d.]+)/);
    if (m) {
      const L = m[1].includes("%") || Number(m[1]) > 1 ? Number(m[1]) / 100 : Number(m[1]);
      const h = Number(m[3]) * Math.PI / 180;
      return oklabToRgb(L, Number(m[2]) * Math.cos(h), Number(m[2]) * Math.sin(h));
    }
    m = str.match(/^oklab\(\s*([\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)/);
    if (m) return oklabToRgb(Number(m[1]), Number(m[2]), Number(m[3]));
    m = str.match(/^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)/);
    if (m) return [Math.round(Number(m[1]) * 255), Math.round(Number(m[2]) * 255), Math.round(Number(m[3]) * 255)];
    return null;
  };
  const alphaOf = (str) => { const m = String(str).match(/rgba?\(([^)]+)\)/); if (!m) return 1; const parts = m[1].split(/[\s,\/]+/).filter(Boolean); return parts.length > 3 ? Number(parts[3]) : 1; };
  const bgOf = (el) => {
    /* تركّب الشفافية من العنصر صعودًا؛ والتدرج/الزخرفة = غير قابل للقياس */
    const stack = [];
    let n = el;
    while (n && n !== document.documentElement) {
      const st = getComputedStyle(n);
      if (/gradient/.test(st.backgroundImage)) return "GRADIENT";
      const raw = st.backgroundColor;
      const c = parse(raw);
      if (c) {
        const a = alphaOf(raw);
        stack.push({ c: c.slice(0, 3), a });
        if (a > 0.97) break;
      }
      n = n.parentElement;
    }
    let base = [255, 255, 255];
    for (let i = stack.length - 1; i >= 0; i--) {
      const { c, a } = stack[i];
      base = [c[0] * a + base[0] * (1 - a), c[1] * a + base[1] * (1 - a), c[2] * a + base[2] * (1 - a)];
    }
    return base.map(Math.round);
  };
  const low = [];
  let gradSkipped = 0;
  const nodes = [...document.querySelectorAll("p, span, a, button, td, th, li, h1, h2, h3, label, div")].filter((el) => {
    if (el.children.length > 0) return false;
    const t = clean(el.innerText);
    if (!t || t.length > 80) return false;
    const r = el.getBoundingClientRect();
    return r.width > 4 && r.height > 4 && r.top < window.innerHeight * 3;
  }).slice(0, 400);
  for (const el of nodes) {
    const st = getComputedStyle(el);
    const fg = parse(st.color); if (!fg) continue;
    const bg = bgOf(el);
    if (bg === "GRADIENT") { gradSkipped++; continue; }
    const l1 = lum(fg), l2 = lum(bg);
    const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    const size = parseFloat(st.fontSize);
    const bold = parseInt(st.fontWeight, 10) >= 700;
    const large = size >= 24 || (size >= 18.66 && bold);
    if (ratio < (large ? 3 : 4.5)) low.push({ t: clean(el.innerText).slice(0, 28), ratio: Math.round(ratio * 100) / 100, size: Math.round(size), fg: st.color, bg: `rgb(${bg.join(",")})` });
  }
  out.contrast = { sampled: nodes.length, gradSkipped, fails: low.length, worst: low.sort((a, b) => a.ratio - b.ratio).slice(0, 8) };

  /* LCP تقريبي */
  try {
    const e = performance.getEntriesByType("largest-contentful-paint");
    out.lcp = e && e.length ? Math.round(e[e.length - 1].startTime) : null;
  } catch { out.lcp = null; }
  return out;
};

const results = [];
const browser = await chromium.launch({ args: ["--no-sandbox", "--disable-dev-shm-usage"] });

async function loginCookies() {
  const r = await fetch(`${BASE}/api/auth/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: EMAIL, password: PASS }) });
  const raw = r.headers.getSetCookie?.() ?? [];
  return raw.map((c) => c.split(";")[0]).filter((kv) => kv.includes("=")).map((kv) => {
    const i = kv.indexOf("=");
    return { name: kv.slice(0, i), value: kv.slice(i + 1), domain: "nibras-edu.vercel.app", path: "/", httpOnly: true, secure: true, sameSite: "Lax" };
  });
}

async function audit(vlabel, viewport, isTouch, pages) {
  const cookies = await loginCookies();
  const ctx = await browser.newContext({ viewport, isMobile: isTouch, hasTouch: isTouch, deviceScaleFactor: isTouch ? 2 : 1 });
  await ctx.addCookies(cookies);
  const page = await ctx.newPage();

  for (const [id, path, name, kind] of pages) {
    const bag = { console: [], failed: [], notfound: [] };
    const onC = (m) => { if (m.type() === "error" && !/DevTools|favicon|status of (401|403|429)/.test(m.text())) bag.console.push(m.text().slice(0, 160)); };
    const onP = (e) => bag.console.push("pageerror: " + String(e).slice(0, 160));
    const onRF = (r) => { if (!isNoise(r.url())) bag.failed.push(`${r.method()} ${r.url().slice(0, 90)} ${r.failure()?.errorText ?? ""}`); };
    const onR = (r) => {
      if (r.status() >= 500 && !isNoise(r.url())) bag.failed.push(`HTTP ${r.status()} ${r.url().slice(0, 90)}`);
      else if (r.status() === 404) bag.notfound.push(`${r.url().replace(BASE, "").slice(0, 90)}`);
    };
    page.on("console", onC); page.on("pageerror", onP); page.on("requestfailed", onRF); page.on("response", onR);

    const t0 = Date.now();
    let status = 0;
    try {
      const res = await page.goto(BASE + path, { waitUntil: "domcontentloaded", timeout: 45000 });
      status = res ? res.status() : 0;
    } catch (e) { status = -1; bag.failed.push("goto: " + String(e).slice(0, 80)); }
    await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(path === "/app" ? 15000 : kind === "public" ? 4000 : 3000);
    const loadMs = Date.now() - t0;

    let m = {};
    try { m = await page.evaluate(MEASURE); } catch (e) { m = { error: String(e).slice(0, 120) }; }
    const finalUrl = page.url();
    const shot = `${OUT}/لقطات/${vlabel}-${id}-${name.replace(/[\s\/()?!+—:]/g, "-")}.png`;
    try { await page.screenshot({ path: shot }); } catch {}

    results.push({ viewport: vlabel, id, path, name, kind, status, loadMs, finalUrl: finalUrl.replace(BASE, ""), ...m, consoleErrors: bag.console, failedRequests: bag.failed, notFound: bag.notfound });
    const flags = [
      m.hOverflow ? `فيض أفقي ${m.hOverflow}px` : "",
      m.contrast?.fails ? `تباين ${m.contrast.fails}/${m.contrast.sampled}` : "",
      isTouch && m.smallTargets?.count ? `أهداف صغيرة ${m.smallTargets.count}` : "",
      m.imgsNoAlt?.length ? `بلا alt ${m.imgsNoAlt.length}` : "",
      m.inputsNoLabel?.length ? `حقول بلا تسمية ${m.inputsNoLabel.length}` : "",
      bag.console.length ? `console ${bag.console.length}` : "",
      bag.failed.length ? `شبكة ${bag.failed.length}` : "",
    ].filter(Boolean).join(" · ");
    console.log(`${vlabel === "سطح-مكتب" ? "🖥" : "📱"} [${id}] ${name} — HTTP ${status} · ${loadMs}ms · LCP=${m.lcp ?? "?"} · نص=${m.textLen} · dir=${m.dir}${flags ? " · ⚠ " + flags : ""}`);

    page.removeAllListeners("console"); page.removeAllListeners("pageerror");
    page.removeAllListeners("requestfailed"); page.removeAllListeners("response");
  }
  await ctx.close();
}

await audit("سطح-مكتب", { width: 1440, height: 1000 }, false, [...PAGES, ...PRINT_PAGES]);
await audit("هاتف", { width: 390, height: 844 }, true, PAGES.filter((p) => p[3] !== "print"));

/* الوضع الداكن — عيّنة (3 صفحات) */
{
  const cookies = await loginCookies();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  await ctx.addCookies(cookies);
  const page = await ctx.newPage();
  for (const [id, path, name] of [["05", "/dashboard", "لوحة البداية"], ["08", `/lessons/${LESSON}`, "صفحة الدرس"], ["13", "/pace", "التوزيع السنوي"]]) {
    await page.goto(BASE + path, { waitUntil: "domcontentloaded" }).catch(() => {});
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.evaluate(() => document.documentElement.classList.add("dark"));
    await page.waitForTimeout(1500);
    const m = await page.evaluate(MEASURE).catch(() => ({}));
    await page.screenshot({ path: `${OUT}/لقطات/داكن-${id}-${name.replace(/[\s\/()?!+—:]/g, "-")}.png` }).catch(() => {});
    results.push({ viewport: "داكن", id, path, name, kind: "dark", status: 200, ...m, consoleErrors: [], failedRequests: [] });
    console.log(`🌙 [${id}] ${name} (داكن) — تباين ${m.contrast?.fails ?? "?"}/${m.contrast?.sampled ?? "?"}`);
  }
  await ctx.close();
}

await browser.close();
fs.writeFileSync(`${OUT}/ux-audit.json`, JSON.stringify({ ranAt: new Date().toISOString(), base: BASE, results }, null, 2));

/* ملخص */
const sum = (vp) => {
  const rs = results.filter((r) => r.viewport === vp);
  const bad = (f) => rs.filter(f).length;
  console.log(`\n=== ${vp}: ${rs.length} صفحة · HTTP≠200: ${bad((r) => r.status !== 200)} · فيض أفقي: ${bad((r) => r.hOverflow > 0)} · console: ${rs.reduce((a, r) => a + (r.consoleErrors?.length ?? 0), 0)} · شبكة فاشلة: ${rs.reduce((a, r) => a + (r.failedRequests?.length ?? 0), 0)} · بلا alt: ${rs.reduce((a, r) => a + (r.imgsNoAlt?.length ?? 0), 0)} · حقول بلا تسمية: ${rs.reduce((a, r) => a + (r.inputsNoLabel?.length ?? 0), 0)} · إخفاق تباين: ${rs.reduce((a, r) => a + (r.contrast?.fails ?? 0), 0)} · أهداف<44: ${rs.reduce((a, r) => a + (r.smallTargets?.count ?? 0), 0)} · أهداف<24(AA): ${rs.reduce((a, r) => a + (r.tinyTargets?.count ?? 0), 0)} · 404: ${rs.reduce((a, r) => a + (r.notFound?.length ?? 0), 0)}`);
};
sum("سطح-مكتب"); sum("هاتف"); sum("داكن");
console.log(`\nالتقرير: ${OUT}/ux-audit.json · اللقطات: ${OUT}/لقطات/ (${fs.readdirSync(`${OUT}/لقطات`).length} لقطة)`);
