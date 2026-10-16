/* ورقة عرض تُعاد توليدًا بأمر: npx vitest run scripts/sample-official-perrow-demo.test.ts
   تعبّي خانتَي الاستراتيجية والزمن لكل تعليمة بقيَم مثال لإراءة هيئة الجدول
   حين يسطّر الأستاذ خاناته — الملاحظة خارج الورقة لا داخلها. */
import { describe, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { chromium } from "playwright";
import { OfficialMemoSheet } from "../src/components/export/official-memo-sheet";
import type { LessonPlanContent } from "../src/schemas/lesson";

const KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").replace(/"/g, "");
/* أداة عرض تُregen يدويًا بمتغيرات البيئة — في السويت بلا متغيرات تُتخطى بكرامة */
describe.skipIf(!KEY)("ورقة عرض الخانات لكل تعليمة", () => {
  it("تولّد PDF+PNG في مراجعة-الوثائق", async () => {
    const key = KEY;
    const res = await fetch(
      "https://csyxxkwtyfmlvufonqaj.supabase.co/rest/v1/lesson_plans?id=eq.b72e89d9-b30f-4565-bc87-9b2d760108a3&select=content",
      { headers: { apikey: key, Authorization: `Bearer ${key}` } },
    );
    const content = (await res.json())[0].content as LessonPlanContent;
    const strategies = ["الكرسي الساخن", "محطات التعلم", "التدريس التبادلي", "الصور المتحركة"];
    const times = [15, 20, 20, 15];
    content.dailyMemo!.instructions = content.dailyMemo!.instructions.map((x, i) => ({
      ...x,
      strategy: strategies[i % strategies.length],
      durationMin: times[i % times.length],
    }));
    const sheet = renderToStaticMarkup(
      OfficialMemoSheet({
        content,
        school: "متوسطة الشهيد العربي بن مهدي — ورقلة",
        wilaya: "ورقلة",
        teacherName: "الأستاذ الهاشمي عبيدلي",
      }),
    );
    const html = `<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><style>svg{display:inline-block}.size-7{width:1.75rem;height:1.75rem}.size-12{width:3rem;height:3rem}.rounded-full{border-radius:9999px}.flex{display:flex}.items-start{align-items:flex-start}.justify-between{justify-content:space-between}.gap-3{gap:.75rem}.shrink-0{flex-shrink:0}.flex-1{flex:1}.text-center{text-align:center}.text-left{text-align:left}.leading-snug{line-height:1.375}.mb-2{margin-bottom:.5rem}.font-black{font-weight:900}.font-bold{font-weight:700}.tracking-wide{letter-spacing:.025em}p{margin:0}body{margin:0;background:#fff;font-family:"Noto Naskh Arabic","Segoe UI",Tahoma,serif}.demo-note{background:#fff8e1;border-bottom:0.5mm solid #b8860b;padding:2mm 4mm;font-size:9pt;font-weight:700;text-align:center}</style></head><body><div class="demo-note">ورقة عرض تجريبي: خانتا «الاستراتيجية» و«الزمن» لكل تعليمة معبّأتان بقيَم مثال لإراءة الهيئة — في وثيقتك الحقيقية يسطّرهما قلمك أو يقترح المولّد الزمن.</div><div style="padding:8mm">${sheet}</div></body></html>`;
    const browser = await chromium.launch({ args: ["--no-sandbox", "--disable-dev-shm-usage"] });
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "load" });
    await page.pdf({ path: "/home/user/مراجعة-الوثائق/15-المذكرة-الرسمية-عرض-خانات-لكل-تعليمة.pdf", format: "A4", printBackground: true, preferCSSPageSize: true });
    await page.screenshot({ path: "/home/user/مراجعة-الوثائق/15-المذكرة-الرسمية-عرض-خانات-لكل-تعليمة.png", fullPage: true });
    await browser.close();
  }, 120000);
});
