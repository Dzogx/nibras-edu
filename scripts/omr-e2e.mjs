/**
 * قياس طرف-لطرف لقارئ الأوراق بالضوء على الإنتاج:
 * دفتر تجريبي ← مسودة جلسة ← ورقة مطبوعة مسوّدة ومائلة 1.5° (صورة تركيبية)
 * ← رفعها للقارئ ← كشف الزوايا ← قراءة ← تأكيد ← العمود في الدفتر ← تنظيف.
 * لا كاميرا: الصورة تُلتقط من الورقة المطبوعة نفسها بعد تدويرها — وهو أصعب
 * من صورة الهاتف الحقيقية (بلا ضجيز ولا منظور)، فإن نجح فكيف لا تنجح الحقيقية؟
 */
import { chromium } from "playwright-core";

const BASE = process.env.NIBRAS_BASE || "https://nibras-edu.vercel.app";
const EMAIL = "qa3.sprite@nibras-edu.dz";
const PASS = process.env.NIBRAS_PASS || "";
const KEY = ["أ", "ب", "ج", "د", "أ"];
const NAMES = ["أمل نور", "أمين فجر", "سلمى ضحى", "ياسر فجر", "ريم سنا"];

const login = await fetch(`${BASE}/api/auth/login`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ email: EMAIL, password: PASS }),
});
const ck = (login.headers.getSetCookie?.() ?? []).map((c) => c.split(";")[0]).join("; ");
if (login.status !== 200) {
  console.error(`login ${login.status}`);
  process.exit(2);
}
const H = { "Content-Type": "application/json", Cookie: ck };
const J = (r) => r.json();

/* 1) دفتر تجريبي */
const gbRes = await fetch(`${BASE}/api/gradebooks`, {
  method: "POST",
  headers: H,
  body: JSON.stringify({ className: "4م9", level: "4AM", semester: 1, students: NAMES }),
});
const gbJ = await J(gbRes);
const gb = gbJ?.gradebook ?? gbJ?.data?.gradebook;
console.log("1) دفتر تجريبي:", gbRes.status, gb?.id?.slice(0, 8) ?? "FAIL");
if (!gb) process.exit(1);

/* 2) مسودة جلسة OMR */
const get1 = await J(await fetch(`${BASE}/api/gradebooks/${gb.id}`, { headers: H }));
const content0 = get1.gradebook.content;
const patch1 = await fetch(`${BASE}/api/gradebooks/${gb.id}`, {
  method: "PATCH",
  headers: H,
  body: JSON.stringify({
    content: {
      ...content0,
      omr: { draft: { title: "فرض الضوء", questions: 5, key: KEY, createdAt: new Date().toISOString() } },
    },
  }),
});
console.log("2) مسودة الجلسة:", patch1.status);

/* 3) صورة تركيبية: الورقة مسوّدة بالمفتاح ومائلة 1.5° */
const browser = await chromium.launch({ args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const ctx = await browser.newContext({ viewport: { width: 1000, height: 1400 } });
await ctx.addCookies(
  ck.split("; ").map((kv) => {
    const i = kv.indexOf("=");
    return { name: kv.slice(0, i), value: kv.slice(i + 1), domain: new URL(BASE).hostname, path: "/", httpOnly: true, secure: true, sameSite: "Lax" };
  }),
);
const p = await ctx.newPage();
await p.goto(`${BASE}/print/omr/${gb.id}?fill=${KEY.join(",")}`, { waitUntil: "domcontentloaded", timeout: 90000 });
await p.waitForTimeout(2500);
await p.evaluate(() => {
  const el = document.querySelector("div[dir='rtl'] > div.mx-auto:not(.no-print)");
  if (el) el.style.transform = "rotate(1.5deg)";
});
await p.waitForTimeout(400);
const sheet = p.locator("div[dir='rtl'] > div.mx-auto:not(.no-print)");
const buf = await sheet.screenshot();
console.log("3) صورة الورقة المائلة:", buf.length, "بايت");

/* 4) القارئ: رفع ← كشف ← قراءة */
const p2 = await ctx.newPage();
await p2.goto(`${BASE}/omr/${gb.id}`, { waitUntil: "domcontentloaded", timeout: 90000 });
await p2.waitForTimeout(2500);
await p2.setInputFiles("input[type='file']", { name: "sheet.png", mimeType: "image/png", buffer: buf });
await p2.waitForSelector("table", { timeout: 30000 });
await p2.waitForTimeout(1500);
const rows = await p2.locator("tbody tr").count();
const marks = await p2.locator("tbody tr td:last-child").allInnerTexts();
console.log("4) القراءة:", rows, "صفوف · العلامات:", marks.join(","));
const autoMsg = await p2.locator("text=قرأتُ مربعات التسجيل تلقائيًا").count();
console.log("   كشف تلقائي للزوايا:", autoMsg > 0 ? "✓" : "✗ (يدوي)");

/* 5) تأكيد ← العمود في الدفتر */
await p2.locator("button:has-text('تأكيد وكتابة العلامات')").click();
await p2.waitForTimeout(3500);
const get2 = await J(await fetch(`${BASE}/api/gradebooks/${gb.id}`, { headers: H }));
const cols = get2.gradebook.content.columns ?? [];
const omrCol = cols.find((c) => c.label === "فرض الضوء");
const marks2 = (get2.gradebook.content.students ?? []).map((s) => s.marks?.[omrCol?.id]);
console.log("5) العمود في الدفتر:", omrCol ? "✓ " + omrCol.kind : "✗", "· العلامات:", marks2.join(","));

/* 5.5) بطاقة تسليم القسم تُطبع من ذاكرة الدفتر */
const p3 = await ctx.newPage();
const ho = await p3.goto(`${BASE}/print/class_handover/${gb.id}`, { waitUntil: "domcontentloaded", timeout: 60000 });
await p3.waitForTimeout(2000);
const hoText = (await p3.locator("body").innerText()).replace(/\s+/g, " ");
console.log(
  "5.5) بطاقة التسليم:",
  ho.status(),
  "· بطاقات التلاميذ:",
  NAMES.filter((n) => hoText.includes(n)).length,
  "/5 · سطر الأمانة:",
  hoText.includes("ذاكرة التلاميذ أمانة") ? "✓" : "✗",
);
await p3.screenshot({ path: "/home/user/تدقيق-ux/لقطات/بطاقة-تسليم-القسم.png", fullPage: true });
await p3.close();

/* 6) تنظيف */
const del = await fetch(`${BASE}/api/gradebooks/${gb.id}`, { method: "DELETE", headers: H });
console.log("6) تنظيف الدفتر التجريبي:", del.status);
await browser.close();

const ok = rows === NAMES.length && marks.every((m) => m.trim() === "20") && omrCol && marks2.every((m) => m === 20);
console.log(ok ? "\n✓ قارئ الأوراق: طرف-لطرف ناجح (طباعة ← ميل ← قراءة ← دفتر)" : "\n✗ إخفاق في خطوة ما أعلاه");
process.exit(ok ? 0 : 1);
