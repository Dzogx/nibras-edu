/**
 * مراجعة الوثائق المنتَجة — محتوىً وتصميمًا (2026-10-14)
 * تطبع كل وثيقة من بيانات حقيقية (حسابا التدقيق والمعاينة)، وتقيس:
 *  المحتوى: أرقام غربية؟ بتر «...»؟ اسم الأستاذ متسرب؟ مصطلح «وحدة» بدل «مقطع»؟ علامات الوثيقة الأساسية حاضرة؟
 *  التصميم: عدد صفحات A4، أصغر خط في جسم الوثيقة، ألوان مشبعة خارج هوية الطباعة؟
 * المخرجات: PNG+PDF لكل وثيقة في /home/user/مراجعة-الوثائق/ + جدول نتائج.
 */
import { chromium } from "playwright-core";
import fs from "node:fs";

const BASE = "https://nibras-edu.vercel.app";
const OUT = "/home/user/مراجعة-الوثائق";
fs.mkdirSync(OUT, { recursive: true });
const ids = JSON.parse(fs.readFileSync("/tmp/preview-ids.json", "utf8"));

const DOCS: { name: string; account: "qa3" | "preview"; url: string; markers: string[] }[] = [
  { name: "01-المذكرة-اليومية", account: "qa3", url: "/print/lesson_plan/b72e89d9-b30f-4565-bc87-9b2d760108a3?mode=daily", markers: ["المذكرة اليومية", "الأهداف", "المراحل", "الوضعية"] },
  { name: "02-الملف-التحضيري", account: "qa3", url: "/print/lesson_plan/b72e89d9-b30f-4565-bc87-9b2d760108a3", markers: ["الملف التحضيري", "الكفاءة", "المقاطع"] },
  { name: "03-ورقة-المتعلم", account: "qa3", url: "/print/lesson_doc/71669b95-9ad0-418a-b2e2-ef78433a4f4a?doc=learner", markers: ["ورقة المتعلم", "أقيّم نفسي", "مهمة"] },
  { name: "04-مخطط-السبورة", account: "qa3", url: "/print/lesson_doc/71669b95-9ad0-418a-b2e2-ef78433a4f4a?doc=board", markers: ["السبورة"] },
  { name: "05-بطاقة-الخروج", account: "qa3", url: "/print/lesson_doc/71669b95-9ad0-418a-b2e2-ef78433a4f4a?doc=exit", markers: ["بطاقة الخروج", "تعلّمت"] },
  { name: "06-السبورة-عرض", account: "qa3", url: "/board/71669b95-9ad0-418a-b2e2-ef78433a4f4a", markers: ["وضعية اليوم", "مهامكم"] },
  { name: "07-جدول-الأسبوع", account: "qa3", url: "/api/timetable/print", markers: ["الجدول الأسبوعي", "الأحد"] },
  { name: "08-بطاقة-الاستراتيجية", account: "preview", url: `/print/active_card/${ids.card}`, markers: ["اسحب", "اقرأ", "أنجز"] },
  { name: "09-تقويم-تكويني", account: "preview", url: `/print/assessment/${ids.ass}`, markers: ["تقويم", "السند"] },
  { name: "10-شبكة-تقييم", account: "preview", url: `/print/rubric/${ids.rub}`, markers: ["شبكة", "المعايير"] },
  { name: "11-أنشطة", account: "preview", url: `/print/activities/${ids.act}`, markers: ["أنشطة"] },
  { name: "12-خريطة-ذهنية", account: "preview", url: `/print/mind_map/${ids.mind}`, markers: ["خريطة"] },
  { name: "13-BEM", account: "preview", url: "/print/bem/0", markers: ["شهادة", "منهجية"] },
];

const PASSES: Record<string, string> = {};
async function login(email: string, pass: string) {
  const r = await fetch(`${BASE}/api/auth/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password: pass }) });
  return (r.headers.getSetCookie?.() ?? []).map((c) => c.split(";")[0]).join("; ");
}
PASSES.qa3 = await login("qa3.sprite@nibras-edu.dz", process.env.NIBRAS_PASS!);
PASSES.preview = await login("preview.sandbox@nibras-edu.dz", "Nibras!Preview-2026-Xk9");

const browser = await chromium.launch({ args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const report: Record<string, unknown>[] = [];

for (const d of DOCS) {
  const ctx = await browser.newContext({ viewport: { width: 1100, height: 1400 } });
  await ctx.addCookies(
    PASSES[d.account].split("; ").map((kv) => {
      const i = kv.indexOf("=");
      return { name: kv.slice(0, i), value: kv.slice(i + 1), domain: "nibras-edu.vercel.app", path: "/", httpOnly: true, secure: true, sameSite: "Lax" };
    }),
  );
  const p = await ctx.newPage();
  const r = await p.goto(BASE + d.url, { waitUntil: "domcontentloaded", timeout: 60000 });
  await p.waitForTimeout(2500);
  const text = (await p.locator("body").innerText()).replace(/\s+/g, " ");
  const checks = {
    http: r.status(),
    crash: /Application error/.test(text),
    markersMissing: d.markers.filter((m) => !text.includes(m)),
    arabicDigits: (text.match(/[٠-٩]/g) ?? []).length,
    ellipsis: (text.match(/\.\.\.|…/g) ?? []).length,
    teacherName: /الهاشمي|عبيدلي/.test(text),
    wahda: /وحدة تعليمية|الوحدة التعليمية/.test(text),
  };
  const metrics = await p.evaluate(() => {
    const sizes: number[] = [];
    const saturated: string[] = [];
    for (const el of Array.from(document.querySelectorAll("body *"))) {
      const t = (el.textContent ?? "").trim();
      if (!t || el.children.length) continue;
      const cs = getComputedStyle(el);
      const fs2 = parseFloat(cs.fontSize);
      if (fs2) sizes.push(fs2);
      const m = cs.color.match(/\d+/g);
      if (m && m.length >= 3) {
        const [rr, gg, bb] = m.map(Number);
        const mx = Math.max(rr!, gg!, bb!);
        const mn = Math.min(rr!, gg!, bb!);
        if (mx - mn > 90 && mx > 120) saturated.push(`${cs.color}@${t.slice(0, 12)}`);
      }
    }
    return { minFont: sizes.length ? Math.min(...sizes) : 0, saturated: saturated.slice(0, 6), saturatedCount: saturated.length };
  });
  await p.screenshot({ path: `${OUT}/${d.name}.png`, fullPage: true });
  try {
    const pdf = await p.pdf({ format: "A4", printBackground: true, preferCSSPageSize: true });
    fs.writeFileSync(`${OUT}/${d.name}.pdf`, pdf);
    (checks as Record<string, unknown>).pages = (pdf.toString("latin1").match(/\/Type\s*\/Page[^s]/g) ?? []).length;
  } catch {
    (checks as Record<string, unknown>).pages = 0;
  }
  report.push({ doc: d.name, ...checks, ...metrics });
  console.log(
    `${d.name}: HTTP ${r.status} · صفحات ${checks.pages} · أصغر خط ${metrics.minFont}px · ألوان مشبعة ${metrics.saturatedCount} · علامات ناقصة ${checks.markersMissing.length ? JSON.stringify(checks.markersMissing) : "—"} · أرقام عربية ${checks.arabicDigits} · بتر ${checks.ellipsis} · اسم الأستاذ ${checks.teacherName ? "✗" : "لا"}`,
  );
  await ctx.close();
}
fs.writeFileSync(`${OUT}/تقرير-الفحص-الآلي.json`, JSON.stringify(report, null, 2));
await browser.close();
console.log("تم حفظ اللقطات والـPDFات وتقرير الفحص الآلي في", OUT);
