import { chromium } from "playwright";
import fs from "node:fs";
const BASE = "http://localhost:3100";
const pass = fs.readFileSync("/home/user/.nibras-qa3.env", "utf8").match(/PASS=(.+)/)[1].trim();
const login = await fetch(`${BASE}/api/auth/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: "qa3.sprite@nibras-edu.dz", password: pass }) });
console.log("login", login.status);
const cookie = (login.headers.getSetCookie?.() ?? []).map((c) => c.split(";")[0]).join("; ");
const browser = await chromium.launch({ args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const ctx = await browser.newContext({ viewport: { width: 900, height: 1200 } });
await ctx.addCookies([{ name: "nibras-session", value: cookie.split("=").slice(1).join("="), url: BASE }].concat((login.headers.getSetCookie?.() ?? []).map((c) => { const [nv] = c.split(";"); const i = nv.indexOf("="); return { name: nv.slice(0, i), value: nv.slice(i + 1), url: BASE }; })));
const page = await ctx.newPage();
const t = Date.now();
const url = `${BASE}/print/lesson_plan/b72e89d9-b30f-4565-bc87-9b2d760108a3?mode=official`;
const res = await page.goto(url, { waitUntil: "domcontentloaded" });
console.log("HTTP", res.status(), `${Date.now() - t}ms`);
await page.waitForSelector("text=السندات والتعليمات", { timeout: 30000 });
const text = await page.evaluate(() => document.body.innerText);
for (const probe of ["السندات والتعليمات", "الاستراتيجيات", "الأثر الكتابي", "الزمن", "شرح المصطلحات", "الكفاءة الشاملة", "نشاط الإدماج الجزئي", "استراتيجية الاستقصاء", "30 د"]) {
  console.log((text.includes(probe) ? "✓" : "✗"), probe);
}
console.log("فحص الألوان الخام (تقريبي):", /linear-gradient|#[0-9a-f]{6}(?!.*(000|fff|e4e4e4|efefef))/i.test(await page.evaluate(() => document.querySelector("[data-paper], body")?.innerHTML.slice(0, 200000) ?? "")) ? "تحقق يدوي" : "لا");
await page.pdf({ path: "/home/user/مراجعة-الوثائق/14-المذكرة-الرسمية-نموذج-الأستاذ.pdf", format: "A4", printBackground: true, preferCSSPageSize: true });
await page.screenshot({ path: "/home/user/مراجعة-الوثائق/14-المذكرة-الرسمية-نموذج-الأستاذ.png", fullPage: true });
console.log("PDF+PNG محفوظان");
await browser.close();
