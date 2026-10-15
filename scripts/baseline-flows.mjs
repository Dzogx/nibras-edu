/**
 * خط الأساس — جولة Playwright على المسارات التي ستُعطى لـ TestSprite.
 *
 * الغرض: توثيق «قبل» بالقياس، حتى تكون كل نتيجة من الأداة الخارجية بعدها
 * إمّا خللًا جديدًا (🟢) أو إنذارًا كاذبًا (🟡) أو حدًّا مقصودًا (🟣) — لا تخمين.
 *
 * ملاحظات تقنية تعلّمناها من التشغيل:
 *  1) كوكيز الجلسة httpOnly → لا تُلتقط بـ storageState. الحل: جلسة واحدة
 *     تُبنى من /api/auth/login وتُحقن في السياق (addCookies).
 *  2) حارس الدخول: 10 محاولات / 15 دقيقة لكل (بريد+IP) → نقلّل الاستهلاك
 *     إلى محاولتين فقط في الجولة كلها (واحدة ناجحة عبر API وواحدة فاشلة).
 *  3) روابط /pace العميقة هي المصدر الحقيقي لاختبار المعالج (لا رابط من تأليفنا).
 *  4) الطباعة تستعمل **معرّف المورد** لا معرّف الدرس.
 *
 * لا يمسّ إلا حساب التدقيق المعزول qa3.sprite@nibras-edu.dz.
 * لا توليد بالذكاء الاصطناعي، لا حذف، لا تعديل إعدادات.
 */
import { chromium } from "playwright-core";
import fs from "node:fs";

const BASE = "https://nibras-edu.vercel.app";
const EMAIL = "qa3.sprite@nibras-edu.dz";
const PASS = process.env.NIBRAS_PASS || process.env.QA3_PASS || "";
const LESSON = "38961ddd-f091-420f-b3f1-3ee3c4582a07";
const RESOURCE = "3fc6863b-dcc6-4d1e-b048-9d09a79106db"; // مورد المذكرة — الطباعة تستعمله
const SHOTS = process.env.QA_SHOTS || "/tmp/خط-الأساس-qa";
fs.mkdirSync(SHOTS, { recursive: true });

const results = [];
const strip = (s) => String(s ?? "").replace(/<!--\s*-->/g, "").replace(/\s+/g, " ").trim();
const isNoise = (u) => /_rsc=/.test(u) || /\.(png|svg|ico|woff2|jpg)(\?|$)/.test(u);

/* ── جلسة واحدة عبر API (توفيرًا لمحاولات الدخول المحروسة) ──── */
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
    return { name: kv.slice(0, i), value: kv.slice(i + 1), domain: "nibras-edu.vercel.app", path: "/", httpOnly: true, secure: true, sameSite: "Lax" };
  });
const meJson = await (await fetch(`${BASE}/api/auth/me`, { headers: { cookie: rawCookies.map((c) => c.split(";")[0]).join("; ") } })).json().catch(() => ({}));
const sessionOk = loginRes.status === 200 && cookies.length > 0 && Boolean(meJson?.user?.id ?? meJson?.id);
console.log(`جلسة API: HTTP ${loginRes.status} · ${cookies.length} كوكي · مستخدم=${meJson?.user?.id ?? meJson?.id ?? "—"} · 429=${loginRes.status === 429}`);
if (!sessionOk) {
  console.error("تعذّر بناء الجلسة (غالبًا حارس المحاولات 429 — انتظر 15 دقيقة وأعد القياس).");
  process.exit(2);
}

const browser = await chromium.launch({ args: ["--no-sandbox", "--disable-dev-shm-usage"] });

function track(page, bag) {
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    const t = m.text();
    if (/Download the React DevTools|favicon/i.test(t)) return;
    if (/status of (401|429)/.test(t) && bag.expectAuthNoise) return;
    bag.console.push(t.slice(0, 220));
  });
  page.on("pageerror", (e) => bag.console.push("pageerror: " + String(e).slice(0, 220)));
  page.on("requestfailed", (r) => {
    if (isNoise(r.url())) return;
    bag.failed.push(`${r.method()} ${r.url().slice(0, 110)} — ${r.failure()?.errorText ?? ""}`);
  });
  page.on("response", (r) => {
    if (r.status() >= 500 && !isNoise(r.url())) bag.failed.push(`HTTP ${r.status()} ${r.url().slice(0, 110)}`);
  });
}

async function flow(id, name, page, fn, opts = {}) {
  const bag = { console: [], failed: [], expectAuthNoise: Boolean(opts.expectAuthNoise) };
  track(page, bag);
  const t0 = Date.now();
  let ok = true, detail = "", facts = {};
  try {
    const out = await fn(page, bag);
    ok = out.ok !== false;
    detail = out.detail ?? "";
    facts = out.facts ?? {};
  } catch (e) {
    ok = false;
    detail = "استثناء: " + String(e?.message ?? e).slice(0, 200);
  }
  const ms = Date.now() - t0;
  try { await page.screenshot({ path: `${SHOTS}/${id}-${name.replace(/[\s\/()?!+—:]/g, "-")}.png` }); } catch {}
  page.removeAllListeners("console"); page.removeAllListeners("pageerror");
  page.removeAllListeners("requestfailed"); page.removeAllListeners("response");
  results.push({ id, name, ok, ms, detail, facts, consoleErrors: bag.console, failedRequests: bag.failed });
  console.log(`${ok ? "✓" : "✗"} [${id}] ${name} — ${ms}ms${detail ? " · " + detail : ""}`);
  if (bag.console.length) console.log(`    console: ${bag.console.length} → ${bag.console[0].slice(0, 110)}`);
  if (bag.failed.length) console.log(`    شبكة: ${bag.failed.length} → ${bag.failed[0].slice(0, 110)}`);
  return ok;
}

/* ── السياق المصادَق الوحيد ─────────────────────────────────── */
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
await ctx.addCookies(cookies);
const P = await ctx.newPage();

/* ── 1) الدخول + الجلسة ───────────────────────────────────── */
await flow("01", "الدخول والجلسة (API + لوحة البداية)", P, async (page) => {
  const r = await page.goto(`${BASE}/dashboard`, { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(3000);
  const url = page.url();
  const dir = await page.evaluate(() => document.documentElement.getAttribute("dir"));
  const body = strip(await page.locator("body").innerText());
  return {
    ok: r.status() === 200 && /\/dashboard|\/today/.test(url) && dir === "rtl" && !/تسجيل الدخول/.test(body.slice(0, 200)),
    detail: `HTTP ${r.status()} · → ${url.replace(BASE, "")} · dir=${dir} · الجلسة حية=${!/تسجيل الدخول/.test(body.slice(0, 200))}`,
    facts: { status: r.status(), url, dir, apiLogin: loginRes.status, userId: meJson?.user?.id ?? meJson?.id, head: body.slice(0, 160) },
  };
});

/* ── 2) الدخول الفاشل — سياق منفصل (محاولة واحدة فقط) ─────── */
{
  const c2 = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const p2 = await c2.newPage();
  await flow("02", "الدخول الفاشل (كلمة مرور خاطئة)", p2, async (page, bag) => {
    const seen = [];
    page.on("response", (r) => { if (r.url().includes("/api/auth/login")) seen.push(r.status()); });
    await page.goto(`${BASE}/login`, { waitUntil: "domcontentloaded" });
    /* انتظار الإماهة (hydration) قبل الملء: الملء قبلها يُرسل قيم React الفارغة
       فيردّ الخادم 400 «بريد إلكتروني غير صالح» — تسابق في الاختبار لا في المنصة.
       (ملاحظة مسجّلة: يُستحسن تعطيل زر الدخول حتى الإماهة — انظر التقرير) */
    await page.waitForFunction(() => typeof window.next !== "undefined" || document.querySelectorAll("input[type='email']").length > 0, null, { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(3000);
    await page.fill('input[type="email"]', EMAIL);
    await page.fill('input[type="password"]', "كلمة-مرور-خاطئة-تماما");
    await page.waitForTimeout(800);
    const sent = await page.evaluate(() => ({
      email: document.querySelector('input[type="email"]')?.value ?? "",
      pass: (document.querySelector('input[type="password"]')?.value ?? "").length,
    }));
    await page.click('button[type="submit"]');
    await page.waitForTimeout(7000);
    const url = page.url();
    const body = strip(await page.locator("body").innerText());
    const rejected = /غير صحيحة|خاطئ|فشل|تعذّر|تعذر/.test(body);
    const guarded = /محاولات كثيرة|انتظر \d+ دقيقة/.test(body);
    const has500 = seen.some((s) => s >= 500);
    return {
      /* الرفض (401) والحدّ (429) كلاهما صواب — المهم: لا دخول، ولا 5xx */
      ok: /\/login/.test(url) && (rejected || guarded) && !has500 && sent.email === EMAIL,
      detail: `بقي في ${url.replace(BASE, "")} · HTTP=${seen.join(",") || "—"} · رفض=${rejected} · حد=${guarded} · 5xx=${has500} · أُرسل البريد=${sent.email === EMAIL}`,
      facts: { url, statuses: seen, rejected, guarded, sentEmail: sent.email, sentPassLen: sent.pass, message: body.slice(0, 220) },
    };
  }, { expectAuthNoise: true });
  await c2.close();
}

/* ── 3) لوحة البداية ──────────────────────────────────────── */
await flow("03", "لوحة البداية /dashboard", P, async (page, bag) => {
  const r = await page.goto(`${BASE}/dashboard`, { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(3000);
  const body = strip(await page.locator("body").innerText());
  const dir = await page.evaluate(() => document.documentElement.getAttribute("dir"));
  const bad = (body.match(/NaN|undefined|\[object Object\]/g) ?? []).length;
  return {
    ok: r.status() === 200 && dir === "rtl" && bad === 0 && bag.console.length === 0 && !/\/login/.test(page.url()),
    detail: `HTTP ${r.status()} · dir=${dir} · NaN/undefined=${bad} · console=${bag.console.length}`,
    facts: { status: r.status(), url: page.url(), dir, bad, head: body.slice(0, 220) },
  };
});

/* ── 4) دروسي ─────────────────────────────────────────────── */
await flow("04", "دروسي /lessons", P, async (page, bag) => {
  const r = await page.goto(`${BASE}/lessons`, { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForSelector('a[href*="/lessons/"]', { timeout: 15000 }).catch(() => {});
  const links = await page.locator('a[href*="/lessons/"]').count();
  const body = strip(await page.locator("body").innerText());
  const first = links ? strip((await page.locator('a[href*="/lessons/"]').allInnerTexts())[0]) : "";
  return {
    ok: r.status() === 200 && links >= 2 && !/\/login/.test(page.url()),
    detail: `HTTP ${r.status()} · ${links} رابط درس · الأول: ${first.slice(0, 50)}`,
    facts: { status: r.status(), url: page.url(), links, first: first.slice(0, 90), head: body.slice(0, 160) },
  };
});

/* ── 5) صفحة الدرس ────────────────────────────────────────── */
await flow("05", "صفحة الدرس /lessons/{id}", P, async (page, bag) => {
  const r = await page.goto(`${BASE}/lessons/${LESSON}`, { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(5000);
  const zones = await page.locator("[data-family-zone]").count();
  const body = strip(await page.locator("body").innerText());
  const has = (s) => body.includes(s);
  return {
    ok: r.status() === 200 && !/\/login/.test(page.url()) && body.length > 1500 && bag.console.length === 0,
    detail: `HTTP ${r.status()} · مناطق أسرية=${zones} · حجم النص=${body.length} · console=${bag.console.length}`,
    facts: {
      status: r.status(), url: page.url(), zones, len: body.length,
      markers: {
        "المنتوج الكتابي": has("المنتوج الكتابي"),
        "الدرس الكامل للكراس": has("الدرس الكامل للكراس"),
        "مقطع": has("مقطع"),
        "الحصة القادمة/الربط": /الحصة|القسم/.test(body),
      },
      head: body.slice(0, 240),
    },
  };
});

/* ── 6) المعالج برابط عميق حقيقي من /pace ─────────────────── */
await flow("06", "المعالج /generate برابط عميق من التوزيع السنوي", P, async (page, bag) => {
  await page.goto(`${BASE}/pace`, { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForSelector('a[href*="/generate?"]', { timeout: 20000 }).catch(() => {});
  const hrefs = await page.locator('a[href*="/generate?"]').evaluateAll((els) => els.map((e) => e.getAttribute("href")).filter(Boolean));
  const target = hrefs.find((h) => h.includes("title=") && h.includes("unit=") && h.includes("level=") && h.includes("subject=")) ?? hrefs[0];
  if (!target) return { ok: false, detail: "لا رابط عميق في /pace", facts: { count: hrefs.length } };
  const params = Object.fromEntries(new URL(target.startsWith("http") ? target : BASE + target).searchParams);

  const r = await page.goto(target.startsWith("http") ? target : BASE + target, { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(6000);
  const vals = await page.evaluate(() => {
    const clean = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
    const selects = [...document.querySelectorAll("select")].map((el) => ({
      id: el.id ?? "",
      value: clean(el.value),
      options: el.options.length,
      listed: [...el.options].some((o) => o.value === el.value && el.value !== ""),
    }));
    return {
      selects,
      subjectChecked: [...document.querySelectorAll('[role="radio"][aria-checked="true"]')].map((b) => clean(b.textContent)),
      hidden: [...document.querySelectorAll('input[type="hidden"]')].map((el) => clean(el.value)).filter(Boolean).slice(0, 6),
      generate: [...document.querySelectorAll("button")].filter((b) => /توليد/.test(clean(b.innerText))).map((b) => ({ t: clean(b.innerText).slice(0, 24), disabled: b.disabled })),
    };
  });
  const body = strip(await page.locator("body").innerText());
  const unitSel = vals.selects.find((s) => s.id === "unit");
  const checks = {
    level: vals.selects.some((s) => s.id === "level" && s.value === params.level),
    subject: vals.subjectChecked.includes(params.subject),
    unit: Boolean(unitSel && unitSel.value === params.unit),
    title: body.includes(params.title ?? "___") || vals.hidden.some((h) => h.includes(params.title ?? "___")),
  };
  const passed = Object.values(checks).filter(Boolean).length;
  return {
    ok: r.status() === 200 && passed === 4,
    detail: `HTTP ${r.status()} · تعبئة ${passed}/4 · ${decodeURIComponent(target).slice(0, 92)}`,
    facts: { status: r.status(), params, checks, unitSelect: unitSel, subjectChecked: vals.subjectChecked, hidden: vals.hidden, generate: vals.generate.slice(0, 3), deepLinksInPace: hrefs.length },
  };
});

/* ── 7) الجدول الأسبوعي ───────────────────────────────────── */
await flow("07", "الجدول الأسبوعي /timetable", P, async (page, bag) => {
  const r = await page.goto(`${BASE}/timetable`, { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(5000);
  const body = strip(await page.locator("body").innerText());
  const badge = (body.match(/(\d+)\s*حصة\s*\/?\s*أسبوع/) ?? [])[1];
  const sections = [...new Set(body.match(/\dم\d/g) ?? [])];
  const times = [...new Set(body.match(/\d{2}:\d{2}\s*[-–]\s*\d{2}:\d{2}/g) ?? [])].slice(0, 14);
  const subjects = ["التاريخ", "الجغرافيا", "التربية المدنية"].filter((s) => body.includes(s));
  return {
    ok: r.status() === 200 && Number(badge) === 18 && subjects.length === 3,
    detail: `HTTP ${r.status()} · الشارة=${badge} · المواد ${subjects.length}/3 · أقسام=${sections.join(",")} · أجراس 55د=${times.filter((t) => /:55/.test(t)).length}`,
    facts: { status: r.status(), url: page.url(), badge, sections, subjects, times, head: body.slice(0, 200) },
  };
});

/* ── 8) التوزيع السنوي المربوط ────────────────────────────── */
await flow("08", "التوزيع السنوي /pace", P, async (page, bag) => {
  const r = await page.goto(`${BASE}/pace`, { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(6000);
  const body = strip(await page.locator("body").innerText());
  const segRows = (body.match(/\d+\s*\/\s*\d+\s*وضعيات/g) ?? []).length;
  const deepLinks = await page.locator('a[href*="/generate?"]').count();
  const lessonLinks = await page.locator('a[href*="/lessons"]').count();
  return {
    ok: r.status() === 200 && !/\/login/.test(page.url()) && segRows >= 1 && deepLinks >= 1,
    detail: `HTTP ${r.status()} · مقاطع=${segRows} · ✓=${(body.match(/✓/g) ?? []).length} ○=${(body.match(/○/g) ?? []).length} · روابط معالج=${deepLinks} · دروس=${lessonLinks}`,
    facts: { status: r.status(), url: page.url(), segRows, deepLinks, lessonLinks, head: body.slice(0, 220) },
  };
});

/* ── 9) الطباعة: الملف التحضيري (بطاقات) ──────────────────── */
await flow("09", "الطباعة — الملف التحضيري (بطاقات)", P, async (page, bag) => {
  const r = await page.goto(`${BASE}/print/lesson_plan/${RESOURCE}`, { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(4000);
  const body = strip(await page.locator("body").innerText());
  const zones = await page.locator("[data-family-zone]").count();
  const cards = await page.locator("[data-family-zone] section").count();
  const credit = body.includes("نبراس") && !body.includes("عبيدلي"); /* قرار الأستاذ: لا اسم في الطباعة */
  const toggle = await page.locator('a[href="?mode=daily"]').count();
  const overflow = await page.evaluate(() => {
    let n = 0;
    document.querySelectorAll("section, td, th, pre").forEach((el) => { if (el.scrollWidth - el.clientWidth > 60 && el.clientWidth > 60) n++; });
    return n;
  });
  const familyTitles = ["الهوية والكفاءات", "الوضعيات", "المنهج والأهداف", "سير الحصة", "المفاهيم والمنتوج الكتابي", "التقويم والنشاط المنزلي"].filter((t) => body.includes(t));
  return {
    ok: r.status() === 200 && zones === 1 && cards >= 6 && familyTitles.length === 6 && credit && toggle >= 1 && overflow === 0,
    detail: `HTTP ${r.status()} · غلاف=${zones} · بطاقات=${cards} · أسر ${familyTitles.length}/6 · الفضل=${credit} · تبديل=${toggle} · فيض=${overflow}`,
    facts: {
      status: r.status(), url: page.url(), zones, cards, familyTitles, credit, toggle, overflow, len: body.length,
      markers: { "الدرس الكامل للكراس": body.includes("الدرس الكامل للكراس"), "تُدوَّن أثناء الحصة": body.includes("تُدوَّن أثناء الحصة"), "توقيع الأستاذ": body.includes("توقيع الأستاذ") },
    },
  };
});

/* ── 10) الطباعة: المذكرة اليومية ─────────────────────────── */
await flow("10", "الطباعة — المذكرة اليومية (?mode=daily)", P, async (page, bag) => {
  const r = await page.goto(`${BASE}/print/lesson_plan/${RESOURCE}?mode=daily`, { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(4000);
  const body = strip(await page.locator("body").innerText());
  const tables = await page.locator("table").count();
  const overflow = await page.evaluate(() => {
    const bad = [];
    document.querySelectorAll("td, th").forEach((el) => {
      if (el.scrollWidth - el.clientWidth > 40 && el.clientWidth > 60) bad.push(String(el.innerText).replace(/\s+/g, " ").trim().slice(0, 40));
    });
    return { count: bad.length, sample: bad.slice(0, 3) };
  });
  const written = body.includes("المنتوج الكتابي");
  return {
    ok: r.status() === 200 && tables >= 1 && written && overflow.count === 0,
    detail: `HTTP ${r.status()} · جداول=${tables} · خلايا تفيض=${overflow.count} · «المنتوج الكتابي»=${written}`,
    facts: { status: r.status(), url: page.url(), tables, overflow, written, len: body.length, credit: body.includes("الهاشمي عبيدلي") },
  };
});

/* ── 11) عدّة الحصة ─────────────────────────────────────── */
await flow("11", "عدّة الحصة /kit", P, async (page) => {
  const r = await page.goto(`${BASE}/kit/${LESSON}`, { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(3000);
  const t = await page.evaluate(() => document.body.innerText);
  const tiles = ["ورقة المتعلم", "مخطط السبورة", "بطاقة الخروج"].filter((x) => t.includes(x)).length;
  return { ok: r.status() === 200 && tiles === 3, detail: `بلاطات ${tiles}/3 · خطاف=${t.includes("خطّاف الافتتاح")}`, facts: { tiles, hook: t.includes("خطّاف الافتتاح") } };
});

/* ── 12..14) وثائق القسم الثلاث ─────────────────────────── */
for (const [doc, id, must] of [
  ["learner", "12", ["ورقة المتعلم", "أقيّم نفسي", "الواجب المنزلي"]],
  ["board", "13", ["مخطط السبورة", "يمين السبورة", "وسط السبورة"]],
  ["exit", "14", ["بطاقة الخروج", "تُقص وتُسلّم"]],
]) {
  await flow(id, `وثيقة القسم: ${doc}`, P, async (page) => {
    const r = await page.goto(`${BASE}/print/lesson_doc/${LESSON}?doc=${doc}`, { waitUntil: "domcontentloaded" });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(2500);
    const t = await page.evaluate(() => document.body.innerText);
    const miss = must.filter((m) => !t.includes(m));
    return { ok: r.status() === 200 && miss.length === 0, detail: miss.length ? `ينقص: ${miss.join("،")}` : "كل العلامات حاضرة", facts: { miss } };
  });
}

/* ── 15) وضع السبورة ───────────────────────────────────── */
await flow("15", "وضع السبورة /board", P, async (page) => {
  const r = await page.goto(`${BASE}/board/${LESSON}`, { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(2500);
  const t = await page.evaluate(() => document.body.innerText);
  const svg = await page.locator("svg[aria-label*='شريط زمن الحصة']").count();
  return { ok: r.status() === 200 && t.includes("وضعية اليوم"), detail: `ساعة الحصة svg=${svg}`, facts: { svg } };
});

await ctx.close();
await browser.close();

const passed = results.filter((r) => r.ok).length;
const totalConsole = results.reduce((a, r) => a + r.consoleErrors.length, 0);
const totalFailed = results.reduce((a, r) => a + r.failedRequests.length, 0);
const OUT_DIR = "/home/user/مخرجات-نبراس";
fs.mkdirSync(OUT_DIR, { recursive: true });
fs.writeFileSync(
  `${OUT_DIR}/qa3-baseline.json`,
  JSON.stringify({ ranAt: new Date().toISOString(), base: BASE, account: EMAIL, passed, total: results.length, totalConsole, totalFailed, results }, null, 2),
);
console.log(`\n=== خط الأساس: ${passed}/${results.length} مسارًا ناجح · أخطاء console=${totalConsole} · طلبات فاشلة/5xx=${totalFailed} ===`);
console.log(`التقرير: ${OUT_DIR}/qa3-baseline.json · اللقطات: ${SHOTS}`);
process.exit(passed === results.length && totalFailed === 0 ? 0 : 1);
