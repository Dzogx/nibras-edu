/** تحقق حي: وثائق القسم + المذكرة اليومية بعد إصلاح f581ede */
const BASE="https://nibras-edu.vercel.app";
const PASS=process.env.NIBRAS_PASS||"";
const login=await fetch(`${BASE}/api/auth/login`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email:"qa3.sprite@nibras-edu.dz",password:PASS})});
const cookie=(login.headers.getSetCookie?.()??[]).map(c=>c.split(";")[0]).join("; ");
console.log("login HTTP",login.status);
const L="71669b95-9ad0-418a-b2e2-ef78433a4f4a"; // الدرس الذي كان ينكس
const R="b72e89d9-b30f-4565-bc87-9b2d760108a3"; // مذكرته
const D="3fc6863b-dcc6-4d1e-b048-9d09a79106db"; // مذكرة الدرس الآخر
const diag="8d49e70a"; // كيان تشخيص داخلي
const targets=[
 ["ورقة المتعلم",`/print/lesson_doc/${L}?doc=learner`,/ورقة المتعلم|أقيّم نفسي|مهم/],
 ["مخطط السبورة",`/print/lesson_doc/${L}?doc=board`,/السبورة|يمين|وسط/],
 ["بطاقة الخروج",`/print/lesson_doc/${L}?doc=exit`,/بطاقة الخروج|تعلّمت|تعلمت|لبس/],
 ["المذكرة اليومية",`/print/lesson_plan/${R}?mode=daily`,/الحصة|وضعية|المذكرة|اليومية/],
 ["الملف التحضيري",`/print/lesson_plan/${R}`,/بطاقة|وضعية|كفاءة/],
 ["مذكرة أخرى (يومية)",`/print/lesson_plan/${D}?mode=daily`,/الحصة|وضعية|المذكرة|اليومية/],
];
let bad=0;
for(const [name,url,re] of targets){
  const t=Date.now();
  const r=await fetch(`${BASE}${url}`,{headers:{cookie},redirect:"follow"});
  const html=await r.text();
  const text=html.replace(/<script[\s\S]*?<\/script>/g," ").replace(/<style[\s\S]*?<\/style>/g," ").replace(/<[^>]+>/g," ").replace(/\s+/g," ");
  const appErr=/Application error/.test(text);
  const hit=re.test(text);
  const ok=r.status===200&&!appErr&&hit;
  if(!ok)bad++;
  console.log(`${ok?"✓":"✗"} ${name}: HTTP ${r.status} · ${Date.now()-t}ms · نص متوقع=${hit} · خطأ تطبيق=${appErr} · chars=${text.length}`);
  if(!ok) console.log("   مقتطف:",text.slice(0,220).trim());
}
console.log(bad?`\n✗ ${bad} وثيقة ما زالت منكسرة`:"\n✓ كل الوثائق تُطبع (HTTP 200 + نصها الحقيقي ظاهر)");
process.exit(bad?1:0);
