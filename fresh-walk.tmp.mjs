import { chromium } from "playwright-core";
import fs from "node:fs";
const BASE="https://nibras-edu.vercel.app";
const [EMAIL,PASS]=fs.readFileSync("/tmp/fresh-creds.txt","utf8").trim().split(" ");
const SHOTS="/home/user/تدقيق-ux/لقطات";
const r=await fetch(`${BASE}/api/auth/login`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email:EMAIL,password:PASS})});
const cookies=(r.headers.getSetCookie?.()??[]).map(c=>c.split(";")[0]).map(kv=>{const i=kv.indexOf("=");return{name:kv.slice(0,i),value:kv.slice(i+1),domain:"nibras-edu.vercel.app",path:"/",httpOnly:true,secure:true,sameSite:"Lax"}});
const b=await chromium.launch({args:["--no-sandbox","--disable-dev-shm-usage"]});
const ctx=await b.newContext({viewport:{width:1440,height:1000}});
await ctx.addCookies(cookies);
const p=await ctx.newPage();
let clicks=0;
const click=async(sel,label)=>{ await p.locator(sel).first().click({timeout:20000}); clicks++; console.log(`نقرة ${clicks}: ${label}`); await p.waitForTimeout(1200); };
const strip=s=>String(s??"").replace(/\s+/g," ").trim();
await p.goto(`${BASE}/today`,{waitUntil:"domcontentloaded",timeout:90000});
await p.waitForLoadState("networkidle").catch(()=>{});
await p.waitForTimeout(3000);
let t=strip(await p.locator("body").innerText());
console.log("== الشاشة الأولى بعد الدخول ==");
console.log("مودال ترحيب:", t.includes("أهلًا بك في نبراس"));
await p.screenshot({path:`${SHOTS}/جديد-01-اول-شاشة.png`,fullPage:false});
if(t.includes("أهلًا بك في نبراس")){ await click("button:has-text('فهمت — لننطلق')","إغلاق مودال الترحيب"); }
t=strip(await p.locator("body").innerText());
console.log("بطاقات الحالة الفارغة:", ["أكمل جدولك الأسبوعي","أنشئ أول مذكرة","خذ نسختك الاحتياطية"].map(k=>`${k}=${t.includes(k)}`).join(" "));
await p.screenshot({path:`${SHOTS}/جديد-02-اليوم-فارغ.png`,fullPage:true});
await click("a:has-text('أنشئ أول مذكرة')","أنشئ أول مذكرة");
await p.waitForTimeout(2500);
t=strip(await p.locator("body").innerText());
console.log("== المعالج ==");
console.log("عناوين:", ["المستوى","المادة","المقطع","الوضعية","الولاية"].map(k=>`${k}=${t.includes(k)}`).join(" "));
console.log("ولاية غرداية ظاهرة:", t.includes("غرداية"));
await p.screenshot({path:`${SHOTS}/جديد-03-المعالج.png`,fullPage:true});
const selects=p.locator("select");
const n=await selects.count();
console.log("عدد القوائم المنسدلة:", n);
for(let i=0;i<Math.min(n,5);i++){
  const opts=await selects.nth(i).locator("option").allInnerTexts();
  console.log(`  select${i}:`, opts.slice(0,5).join(" | ").slice(0,110));
}
if(n>=1){ await selects.nth(0).selectOption({index:3}); clicks++; console.log(`نقرة ${clicks}: اختيار المستوى`); await p.waitForTimeout(900); }
if(await p.locator("select").count()>=2){ await p.locator("select").nth(1).selectOption({index:0}); clicks++; console.log(`نقرة ${clicks}: اختيار المادة`); await p.waitForTimeout(900); }
if(await p.locator("select").count()>=3){ await p.locator("select").nth(2).selectOption({index:0}); clicks++; console.log(`نقرة ${clicks}: اختيار المقطع`); await p.waitForTimeout(900); }
if(await p.locator("select").count()>=4){ await p.locator("select").nth(3).selectOption({index:0}); clicks++; console.log(`نقرة ${clicks}: اختيار الوضعية`); await p.waitForTimeout(900); }
await p.screenshot({path:`${SHOTS}/جديد-04-المعالج-معبأ.png`,fullPage:true});
const genBtn=p.locator("button:has-text('ولّد'), button:has-text('توليد'), button:has-text('أنشئ الحزمة'), button:has-text('ابدأ التوليد')").first();
console.log("زر التوليد:", await genBtn.innerText().catch(()=>"غير موجود"));
await genBtn.click(); clicks++; console.log(`نقرة ${clicks}: توليد الحزمة`);
await p.waitForTimeout(5000);
for(let i=0;i<20;i++){
  t=strip(await p.locator("body").innerText());
  if(/اعتماد|المذكرة جاهزة|اكتمل|نجح التوليد/.test(t)) break;
  await p.waitForTimeout(4000);
}
await p.screenshot({path:`${SHOTS}/جديد-05-بعد-التوليد.png`,fullPage:true});
console.log("== بعد التوليد (مقتطف) ==");
console.log(t.slice(0,260));
console.log("مجموع النقرات حتى أول حزمة:", clicks);
await b.close();
