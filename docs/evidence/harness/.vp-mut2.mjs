import fs from "node:fs"; import crypto from "node:crypto";
const BASE = "https://nibras-edu.vercel.app";
const SB = "https://csyxxkwtyfmlvufonqaj.supabase.co";
const st = JSON.parse(fs.readFileSync("/home/user/.vp-state.json", "utf-8"));
const SR = st.SR; const rh = { apikey: SR, Authorization: `Bearer ${SR}`, "Content-Type": "application/json" };
const setDataset = async (weak) => {
  const DS = weak === "tools"
    ? { relevance: [4,4,3,4,4], tools: [1,0,1,0,1], coherence: [3,3,2,3,2], mastery: [3,4,3,4,3] }
    : { relevance: [1,0,1,0,1], tools: [4,4,4,4,4], coherence: [3,3,2,3,2], mastery: [3,4,3,4,3] };
  const recs = [0,1,2,3,4].map(i => ({ id: crypto.randomUUID(), studentName: `VP-T${i+1}`, assessmentId: st.A001, assessmentTitle: "تقويم", createdAt: new Date().toISOString(), result: { relevanceScore: DS.relevance[i], toolsScore: DS.tools[i], coherenceScore: DS.coherence[i], masteryScore: DS.mastery[i], totalScore: DS.relevance[i]+DS.tools[i]+DS.coherence[i]+DS.mastery[i], feedback: "تغذية", improvements: [], strengths: [] } }));
  const l = await (await fetch(`${SB}/rest/v1/lessons?id=eq.${st.L001}&select=meta`, { headers: rh })).json();
  await fetch(`${SB}/rest/v1/lessons?id=eq.${st.L001}`, { method: "PATCH", headers: { ...rh, Prefer: "return=representation" }, body: JSON.stringify({ meta: { ...l[0].meta, corrections: recs } }) });
};
const freshSession = async () => {
  let jar = [];
  const li = await fetch(BASE + "/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: st.teacher.email, password: st.teacher.password }) });
  for (const sc of li.headers.getSetCookie?.() ?? []) jar.push(sc);
  return { H: { "Content-Type": "application/json", Cookie: jar.map(c=>c.split(";")[0]).join("; ") }, CK: jar.map(c=>c.split(";")[0]).join("; ") };
};
const runCase = async (weak) => {
  await setDataset(weak);
  const S = await freshSession();
  const rem = await (await fetch(BASE + "/api/generate/remediation", { method: "POST", headers: S.H, body: JSON.stringify({ lessonId: st.L001 }) })).json();
  const g = await fetch(BASE + "/api/generate/package", { method: "POST", headers: S.H, body: JSON.stringify({ meta: { country:"الجزائر", cycle:"التعليم المتوسط", level:"السنة الأولى متوسط", subject:"التربية المدنية", unit:"3", domain:"", sequence:"", title:"سلطات الدولة الجزائرية", durationMin:120, learnerCount:25, situationType:"learning" }, lazy:true }) });
  const t = await g.text();
  const L = [...t.matchAll(/"lessonId":"([^"]+)"/g)].pop()?.[1];
  await new Promise(r=>setTimeout(r,3000));
  const c = await (await fetch(BASE + `/api/lessons/${L}`, { headers: { Cookie: S.CK } })).json();
  const plan = c.resources.find(r=>r.type==="lesson_plan")?.content || {};
  const blob = JSON.stringify(plan);
  return { weak: rem.weakest, lesson: L, mentionsTools: blob.includes("أدوات المادة"), mentionsRelevance: blob.includes("الوجاهة"), objectives: JSON.stringify(plan.objectives).slice(0,200), strategy: plan.strategyProfile?.name };
};
const A = await runCase("tools");
const B = await runCase("relevance");
console.log("MUT2 حالة A: weakest:", JSON.stringify(A.weak), "| الحصة التالية تذكر أدوات المادة:", A.mentionsTools, "| تذكر الوجاهة:", A.mentionsRelevance, "| استراتيجية:", A.strategy);
console.log("MUT2 حالة B: weakest:", JSON.stringify(B.weak), "| الحصة التالية تذكر أدوات المادة:", B.mentionsTools, "| تذكر الوجاهة:", B.mentionsRelevance, "| استراتيجية:", B.strategy);
console.log("MUT2 حكم: تغير محتوى الحصة التالية تبعًا للمعيار الأضعف؟", (A.mentionsTools !== B.mentionsTools || A.mentionsRelevance !== B.mentionsRelevance) ? "نعم" : "لا — الحلقة REMEDIATION→NEXT LESSON غير موجودة سلوكيًا");
st.MUT2 = { A: { weak: A.weak, lesson: A.lesson, mentions: [A.mentionsTools, A.mentionsRelevance] }, B: { weak: B.weak, lesson: B.lesson, mentions: [B.mentionsTools, B.mentionsRelevance] } };
fs.writeFileSync("/home/user/.vp-state.json", JSON.stringify(st, null, 2));
