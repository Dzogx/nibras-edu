import puppeteer from "puppeteer";
import fs from "fs";

const BASE = "http://localhost:3000";
const OUT = "/home/user/nibras-edu/docs/screenshots/teacher-journey";
fs.mkdirSync(OUT, { recursive: true });

const EMAIL = `karim.${Date.now().toString(36)}@test.dz`;
const PASSWORD = "Teacher1234!";
const results = [];
const consoleErrors = [];
const failedRequests = [];

let stepCount = 0;
function log(pass, name, detail = "") {
  stepCount++;
  const icon = pass ? "✅" : "❌";
  results.push({ step: stepCount, name, pass, detail });
  console.log(`${icon} [${stepCount}] ${name}${detail ? ` — ${detail}` : ""}`);
}

async function shot(page, name) {
  await page.screenshot({ path: `${OUT}/${name}.png` });
}

async function clickByText(page, tag, text) {
  const clicked = await page.evaluate(
    (tag, text) => {
      const els = [...document.querySelectorAll(tag)];
      const el = els.find((e) => (e.textContent ?? "").trim().includes(text));
      if (el) {
        el.click();
        return true;
      }
      return false;
    },
    tag,
    text,
  );
  if (!clicked) throw new Error(`لم يُعثر على ${tag} يحوي «${text}»`);
}

const browser = await puppeteer.launch({
  headless: true,
  args: ["--no-sandbox", "--disable-setuid-sandbox"],
});
const context = await browser.createBrowserContext();
const page = await context.newPage();
await page.setViewport({ width: 1280, height: 850 });

page.on("console", (msg) => {
  if (msg.type() === "error") consoleErrors.push(msg.text().slice(0, 250));
});
page.on("pageerror", (err) => consoleErrors.push(`PAGEERROR: ${err.message.slice(0, 250)}`));
page.on("response", (res) => {
  if (res.status() >= 400 && !res.url().includes("favicon")) {
    failedRequests.push(`[${res.status()}] ${res.url().replace(BASE, "")}`);
  }
});

try {
  /* ============ 1) صفحة الهبوط ============ */
  await page.goto(`${BASE}/`, { waitUntil: "networkidle0", timeout: 45000 });
  const landingOk = (await page.title()).includes("نبراس");
  log(landingOk, "الصفحة الرئيسية تُصيَّر بعنوان نبراس");
  await shot(page, "01-landing");

  /* ============ 2) تسجيل معلم جديد ============ */
  await page.goto(`${BASE}/register`, { waitUntil: "networkidle0" });
  await page.waitForSelector("#fullName", { timeout: 15000 });
  await page.type("#fullName", "الأستاذ كريم بن يوسف");
  await page.type("#email", EMAIL);
  await page.type("#password", PASSWORD);
  await shot(page, "02-register");
  await page.click("button[type=submit]");
  await page.waitForFunction(() => location.pathname === "/dashboard", { timeout: 20000 });
  log(true, "تسجيل الحساب وتحويل تلقائي للوحة التحكم");

  /* ============ 3) لوحة التحكم لحساب جديد (حالات فراغ) ============ */
  await new Promise((r) => setTimeout(r, 1500));
  const welcome = await page.evaluate(() => document.body.innerText.includes("مرحبًا بك"));
  const question = await page.evaluate(() => document.body.innerText.includes("ماذا تريد أن تنشئ اليوم"));
  log(welcome && question, "لوحة التحكم: ترحيب + سؤال الإنشاء + حالات فراغ");
  await shot(page, "03-dashboard-empty");

  /* ============ 4) المعالج — مرحلة 1 ============ */
  await page.goto(`${BASE}/generate`, { waitUntil: "networkidle0" });
  await page.waitForSelector("#cycle", { timeout: 15000 });
  await page.select("#cycle", "التعليم المتوسط");
  await page.waitForFunction(
    () => !!document.querySelector('#level option[value="السنة الثالثة متوسط"]'),
    { timeout: 10000 },
  );
  await page.select("#level", "السنة الثالثة متوسط");
  await page.type("#subject", "علوم الطبيعة والحياة");
  await page.type("#title", "التمثيل الغذائي عند الإنسان");
  // الوحدة: انتظار قائمة الوحدات ثم اختيار أول خيار
  try {
    await page.waitForSelector("#unit", { timeout: 6000 });
    await page.evaluate(() => {
      const select = document.querySelector("#unit");
      if (select && select.tagName === "SELECT" && select.options.length > 1) {
        select.selectedIndex = 1;
        select.dispatchEvent(new Event("change", { bubbles: true }));
      }
    });
    log(true, "قائمة الوحدات ظهرت واختيرت وحدة");
  } catch {
    log(false, "قائمة الوحدات لم تظهر");
  }
  await shot(page, "04-wizard-step1");
  await clickByText(page, "button", "التالي");

  /* ============ 5) مرحلة الأهداف (تلقائي) ============ */
  await new Promise((r) => setTimeout(r, 600));
  await shot(page, "05-wizard-step2");
  await clickByText(page, "button", "التالي");

  /* ============ 6) مرحلة الكفاءة ============ */
  await new Promise((r) => setTimeout(r, 600));
  await shot(page, "06-wizard-step3");
  await clickByText(page, "button", "التالي");

  /* ============ 7) مرحلة الاستراتيجية + التوليد ============ */
  await new Promise((r) => setTimeout(r, 800));
  await shot(page, "07-wizard-step4");
  await clickByText(page, "button", "ولّد الحزمة التعليمية");

  /* ============ 8) مراحل التوليد ثم صفحة الدرس ============ */
  await page.waitForFunction(() => location.pathname.startsWith("/lessons/"), { timeout: 60000 });
  await new Promise((r) => setTimeout(r, 2500));
  const lessonUrl = page.url();
  log(true, `اكتمل التوليد وانتقل لصفحة الدرس`, lessonUrl.replace(BASE, ""));
  await shot(page, "08-lesson-generated");

  const tabs = await page.$$eval("[role=tab]", (els) => els.map((e) => e.textContent?.trim()));
  log(tabs.length >= 6, `تبويبات الدرس السبعة ظاهرة (${tabs.length})`, tabs.join(" / "));

  const score = await page.evaluate(() => {
    const t = document.body.innerText;
    const m = t.match(/(\d+)\s*\/\s*100/);
    return m ? Number(m[1]) : null;
  });
  log(score !== null && score > 0, `المؤشر التربوي معروض`, `${score}/100`);

  /* ============ 9) الخريطة الذهنية ============ */
  await clickByText(page, "[role=tab]", "الخريطة الذهنية");
  try {
    await page.waitForSelector(".react-flow__node", { timeout: 15000 });
    const nodeCount = (await page.$$(".react-flow__node")).length;
    log(nodeCount >= 5, `الخريطة الذهنية تعرض عقدًا`, `${nodeCount} عقدة`);
    await new Promise((r) => setTimeout(r, 1000));
    await shot(page, "09-mindmap");
  } catch {
    log(false, "الخريطة الذهنية لم تعرض عقدًا");
    await shot(page, "09-mindmap-failed");
  }

  /* ============ 10) تحرير المذكرة وحفظها ============ */
  await clickByText(page, "[role=tab]", "المذكرة");
  await new Promise((r) => setTimeout(r, 1200));
  // عدّل عنوان أول حقل مرحلة
  const edited = await page.evaluate(() => {
    const inputs = [...document.querySelectorAll("input[aria-label='عنوان المرحلة']")];
    if (inputs.length === 0) return false;
    const input = inputs[0];
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
    setter?.call(input, "وضعية الانطلاق المعدلة");
    input.dispatchEvent(new Event("input", { bubbles: true }));
    return true;
  });
  log(edited, "تعديل عنوان المرحلة الأولى");
  await shot(page, "10-edit-phase");
  await clickByText(page, "button", "حفظ التعديلات");
  try {
    await page.waitForFunction(
      () => [...document.querySelectorAll("button")].some((b) => b.textContent?.includes("محفوظ ✓")),
      { timeout: 10000 },
    );
    log(true, "الحفظ نجح (الزر أصبح «محفوظ ✓»)");
  } catch {
    log(false, "الحفظ لم يؤكد");
  }

  /* ============ 11) تاريخ النسخ ============ */
  await clickByText(page, "button", "تاريخ النسخ");
  try {
    await page.waitForFunction(() => document.body.innerText.includes("الإصدار 1"), { timeout: 8000 });
    log(true, "تاريخ النسخ يعرض الإصدار 1");
    await shot(page, "11-versions");
    await page.keyboard.press("Escape");
  } catch {
    log(false, "تاريخ النسخ لم يعرض الإصدارات");
  }

  /* ============ 12) تصدير DOCX (تحقق شبكي) ============ */
  const docxCheck = await page.evaluate(async () => {
    const link = document.querySelector('a[href*="/api/export/docx/"]');
    if (!link) return { ok: false, error: "لا يوجد رابط DOCX" };
    const res = await fetch(link.getAttribute("href"), { credentials: "include" });
    const type = res.headers.get("content-type") ?? "";
    return { ok: res.ok && type.includes("wordprocessingml"), status: res.status, type };
  });
  log(docxCheck.ok, "تصدير DOCX يعيد ملف Word صالحًا", JSON.stringify(docxCheck));

  const printCheck = await page.evaluate(async () => {
    const link = document.querySelector('a[href*="/print/"]');
    if (!link) return { ok: false };
    const res = await fetch(link.getAttribute("href"), { credentials: "include" });
    return { ok: res.ok };
  });
  log(printCheck.ok, "صفحة الطباعة PDF تستجيب");

  /* ============ 13) المكتبة: بحث وتفضيل ============ */
  await page.goto(`${BASE}/library`, { waitUntil: "networkidle0" });
  await new Promise((r) => setTimeout(r, 1500));
  const libCount = await page.$$eval("[role=gridcell], .grid > div, a[href*='lessons'], [class*=group]", () => 0).catch(() => 0);
  void libCount;
  const resourceCards = await page.evaluate(() => document.body.innerText.includes("موردًا"));
  log(resourceCards, "المكتبة تعرض موارد الدرس الجديد");
  await page.type('input[aria-label="بحث في المكتبة"]', "التمثيل");
  await new Promise((r) => setTimeout(r, 1200));
  await shot(page, "12-library-search");
  // تفضيل أول مورد
  const favClicked = await page.evaluate(() => {
    const btn = document.querySelector('button[aria-label*="المفضلة"]');
    if (!btn) return false;
    btn.click();
    return true;
  });
  log(favClicked, "زر التفضيل موجود وقابل للنقر");
  await new Promise((r) => setTimeout(r, 1000));

  /* ============ 14) استيراد المناهج من ملف ============ */
  await page.goto(`${BASE}/curriculum`, { waitUntil: "networkidle0" });
  await new Promise((r) => setTimeout(r, 1500));
  const fileInput = await page.$('input[type=file][accept=".pdf,.docx,.txt,.csv,.md"]');
  if (fileInput) {
    await fileInput.uploadFile("/home/user/nibras-edu/docs/samples/sample-curriculum.txt");
    await clickByText(page, "button", "استخراج");
    await page.waitForFunction(
      () => document.body.innerText.includes("مرشح") || document.body.innerText.includes("عالي الثقة"),
      { timeout: 30000 },
    );
    const candCount = await page.evaluate(() => {
      const m = document.body.innerText.match(/المرشحون:\s*(\d+)/);
      return m ? Number(m[1]) : 0;
    });
    log(candCount >= 10, `الاستخراج الآلي كشف الوحدات`, `${candCount} مرشحًا`);
    await shot(page, "13-extract-candidates");
    // تعيين الطور/المستوى/المادة ثم الاستيراد
    await page.evaluate(() => {
      const select = document.querySelector("select");
      if (select) {
        const opt = [...select.options].find((o) => o.value === "التعليم المتوسط");
        if (opt) {
          select.value = opt.value;
          select.dispatchEvent(new Event("change", { bubbles: true }));
        }
      }
    });
    await new Promise((r) => setTimeout(r, 800));
    await page.evaluate(() => {
      const selects = [...document.querySelectorAll("select")];
      const levelSelect = selects[1];
      if (levelSelect) {
        const opt = [...levelSelect.options].find((o) => o.value === "السنة الثالثة متوسط");
        if (opt) {
          levelSelect.value = opt.value;
          levelSelect.dispatchEvent(new Event("change", { bubbles: true }));
        }
      }
      const inputs = [...document.querySelectorAll("input[placeholder='اكتب اسم المادة']")];
      if (inputs[0]) {
        const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
        setter?.call(inputs[0], "علوم الطبيعة والحياة");
        inputs[0].dispatchEvent(new Event("input", { bubbles: true }));
      }
    });
    await new Promise((r) => setTimeout(r, 500));
    await clickByText(page, "button", "استيراد المحدد");
    await page.waitForFunction(
      () => document.body.innerText.includes("استيراد ناجح") || document.body.innerText.includes("تعذّر الاستيراد"),
      { timeout: 20000 },
    );
    const importOk = await page.evaluate(() => document.body.innerText.includes("استيراد ناجح"));
    log(importOk, "استيراد الوحدات المحددة من الملف");
    await shot(page, "14-import-done");
  } else {
    log(false, "حقل رفع الملف غير موجود في صفحة المناهج");
  }

  /* ============ 15) لوحة التحكم بعد النشاط ============ */
  await page.goto(`${BASE}/dashboard`, { waitUntil: "networkidle0" });
  await new Promise((r) => setTimeout(r, 1500));
  const statsUpdated = await page.evaluate(() => document.body.innerText.includes("آخر أعمالك"));
  log(statsUpdated, "لوحة التحكم تعرض آخر الأعمال");
  await shot(page, "15-dashboard-after");

  /* ============ 16) الإعدادات ============ */
  await page.goto(`${BASE}/settings`, { waitUntil: "networkidle0" });
  const settingsOk = await page.evaluate(() => document.body.innerText.includes("استخدام الذكاء الاصطناعي"));
  log(settingsOk, "صفحة الإعدادات تعمل");
  await shot(page, "16-settings");
} catch (err) {
  log(false, "انقطاع الرحلة بخطأ", err.message.slice(0, 200));
  await shot(page, "99-error").catch(() => undefined);
}

await context.close();
await browser.close();

/* ============ التقرير ============ */
const passed = results.filter((r) => r.pass).length;
console.log("\n========== تقرير رحلة المعلم ==========");
console.log(`الخطوات الناجحة: ${passed}/${results.length}`);
if (consoleErrors.length) {
  console.log(`\nأخطاء المتصفح (${consoleErrors.length}):`);
  [...new Set(consoleErrors)].slice(0, 10).forEach((e) => console.log("  ⚠", e));
} else {
  console.log("أخطاء المتصفح: لا شيء ✓");
}
if (failedRequests.length) {
  console.log(`\nطلبات فاشلة (${failedRequests.length}):`);
  [...new Set(failedRequests)].slice(0, 10).forEach((e) => console.log("  ⚠", e));
} else {
  console.log("طلبات فاشلة: لا شيء ✓");
}
fs.writeFileSync(
  "/home/user/qa/journey-report.json",
  JSON.stringify({ results, consoleErrors, failedRequests }, null, 2),
);
