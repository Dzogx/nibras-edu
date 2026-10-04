import puppeteer from "puppeteer";
import fs from "fs";

const BASE = "http://localhost:3000";
const EMAIL = "demo@nibras-edu.local";
const PASSWORD = "Demo1234!";

const pages = [
  { url: "/", name: "الرئيسية", auth: false },
  { url: "/login", name: "تسجيل الدخول", auth: false },
  { url: "/dashboard", name: "لوحة التحكم", auth: true },
  { url: "/generate", name: "معالج التوليد", auth: true },
  { url: "/lessons/demo-lesson-0001", name: "صفحة الدرس", auth: true },
  { url: "/library", name: "المكتبة", auth: true },
  { url: "/curriculum", name: "المناهج", auth: true },
  { url: "/settings", name: "الإعدادات", auth: true },
];

const browser = await puppeteer.launch({ headless: true, args: ["--no-sandbox"] });
const context = await browser.createBrowserContext();
const page = await context.newPage();
// مقاس هاتف حقيقي: iPhone 13
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

const loginRes = await fetch(`${BASE}/api/auth/login`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
});
const TOKEN = (await loginRes.json()).sessionToken;
await page.setCookie({ name: "nibras_session", value: TOKEN, domain: "localhost", path: "/" });

const report = [];
fs.mkdirSync("/home/user/nibras-edu/docs/screenshots/mobile-audit", { recursive: true });

for (const item of pages) {
  try {
    await page.goto(`${BASE}${item.url}`, { waitUntil: "networkidle0", timeout: 45000 });
    await new Promise((r) => setTimeout(r, 2000));

    const audit = await page.evaluate(() => {
      const issues = [];

      // 1) تمرير أفقي (أسوأ مشاكل الهاتف)
      const docEl = document.documentElement;
      const hasHScroll = docEl.scrollWidth > window.innerWidth + 2;
      if (hasHScroll) {
        issues.push(`تمرير أفقي: المحتوى ${docEl.scrollWidth}px > الشاشة ${window.innerWidth}px`);
        // ما الذي يسبب الفائض؟
        const wide = [...document.querySelectorAll("*")]
          .filter((el) => el.getBoundingClientRect().right > window.innerWidth + 8)
          .slice(0, 3)
          .map((el) => `${el.tagName}.${String(el.className).split(" ")[0] ?? ""} (${Math.round(el.getBoundingClientRect().right)}px)`);
        if (wide.length) issues.push(`عناصر فائضة: ${wide.join(" | ")}`);
      }

      // 2) أهداف لمس صغيرة (تحت 36px في أصغر بعد — العتبة المثلى 44)
      const smallTaps = [...document.querySelectorAll("button, a[href], input, select, [role=tab]")]
        .filter((el) => {
          const r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) return false; // مخفي
          const style = getComputedStyle(el);
          if (style.visibility === "hidden" || style.display === "none") return false;
          return r.height < 30 && r.width < 30 && r.height > 0;
        })
        .slice(0, 5)
        .map((el) => `${el.tagName}(${Math.round(el.getBoundingClientRect().width)}×${Math.round(el.getBoundingClientRect().height)})`);
      if (smallTaps.length) issues.push(`أهداف لمس صغيرة: ${smallTaps.join(" | ")}`);

      // 3) نص مقصوص (فائض أفقي في العناصر النصية)
      const clipped = [...document.querySelectorAll("h1,h2,h3,p,span,button")]
        .filter((el) => {
          if (el.children.length > 0) return false;
          return el.scrollWidth > el.clientWidth + 4 && el.clientWidth > 0;
        })
        .slice(0, 4)
        .map((el) => `${el.tagName}«${(el.textContent ?? "").trim().slice(0, 25)}»`);
      if (clipped.length) issues.push(`نص مقصوص: ${clipped.join(" | ")}`);

      return {
        issues,
        innerWidth: window.innerWidth,
        scrollWidth: docEl.scrollWidth,
      };
    });

    report.push({ page: item.name, url: item.url, ok: audit.issues.length === 0, issues: audit.issues });
    await page.screenshot({ path: `/home/user/nibras-edu/docs/screenshots/mobile-audit/${item.name.replace(/\s/g, "-")}.png` });
    console.log(`${audit.issues.length === 0 ? "✅" : "⚠️"} ${item.name} — ${audit.issues.length === 0 ? "سليم" : audit.issues.length + " ملاحظة"}`);
    audit.issues.forEach((i) => console.log(`      • ${i}`));
  } catch (err) {
    report.push({ page: item.name, url: item.url, ok: false, issues: [err.message.slice(0, 120)] });
    console.log(`❌ ${item.name} — ${err.message.slice(0, 100)}`);
  }
}

await context.close();
await browser.close();

const okCount = report.filter((r) => r.ok).length;
console.log(`\n===== خلاصة تدقيق الهاتف: ${okCount}/${report.length} صفحات سليمة =====`);
fs.writeFileSync("/home/user/qa/mobile-audit.json", JSON.stringify(report, null, 2));
