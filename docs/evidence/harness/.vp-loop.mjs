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
const fresh = async () => {
  let jar = [];
  const li = await fetch(BASE + "/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: st.teacher.email, password: st.teacher.password }) });
  for (const sc of li.headers.getSetCookie?.() ?? []) jar.push(sc);
  return { H: { "Content-Type": "application/json", Cookie: jar.map(c=>c.split(";")[0]).join("; ") }, CK: jar.map(c=>c.split(";")[0]).join("; ") };
};
const runChain = async (weak) => {
  await setDataset(weak);
  const S1 = await fresh();
  const rem = await (await fetch(BASE + "/api/generate/remediation", { method: "POST", headers: S1.H, body: JSON.stringify({ lessonId: st.L001 }) })).json();
  const rows = await (await fetch(`${SB}/rest/v1/lesson_plans?lesson_id=eq.${st.L001}&kind=in.(remediation,diagnosis)&select=id,kind,content,created_at&order=created_at.desc&limit=4`, { headers: rh })).json();
  const R = rows.find(r => r.kind === "remediation");
  const D = rows.find(r => r.kind === "diagnosis");
  const S2 = await fresh(); // جلسة جديدة تمامًا للحصة التالية — بلا أي ذكر للتشخيص/المعالجة
  const g = await fetch(BASE + "/api/generate/package", { method: "POST", headers: S2.H, body: JSON.stringify({ meta: { country:"الجزائر", cycle:"التعليم المتوسط", level:"السنة الأولى متوسط", subject:"التربية المدنية", unit:"3", domain:"", sequence:"", title:"سلطات الدولة الجزائرية", durationMin:120, learnerCount:25, situationType:"learning" }, lazy:true }) });
  const t = await g.text();
  const L = [...t.matchAll(/"lessonId":"([^"]+)"/g)].pop()?.[1];
  await new Promise(r=>setTimeout(r,3000));
  const c = await (await fetch(BASE + `/api/lessons/${L}`, { headers: { Cookie: S2.CK } })).json();
  const plan = c.resources.find(r=>r.type==="lesson_plan")?.content || {};
  return { weak: rem.weakest, R: R?.id, D: D?.id, D_in_R: R?.content?.remediationMeta?.diagnosisId, A_in_D: D?.content?.assessmentId, L, cont: plan.continuity, skill: JSON.stringify(plan.objectives?.skill||[]), blob: JSON.stringify(plan) };
};
const A = await runChain("tools");
const B = await runChain("relevance");
console.log("== السلسلة A ==");
console.log("weakest:", JSON.stringify(A.weak), "| R:", A.R?.slice(0,8), "| D:", A.D?.slice(0,8), "| D داخل R:", (A.D_in_R||"").slice(0,8), "| A داخل D:", (A.A_in_D||"").slice(0,8));
console.log("continuity في الحصة التالية LN_A:", JSON.stringify(A.cont));
console.log("هدف التعزيز يذكر المعيار:", A.skill.includes(A.cont?.weakestCriterion || "@@"));
console.log("== السلسلة B ==");
console.log("weakest:", JSON.stringify(B.weak), "| R:", B.R?.slice(0,8), "| D:", B.D?.slice(0,8), "| continuity LN_B:", JSON.stringify(B.cont));
console.log("هدف التعزيز يذكر المعيار:", B.skill.includes(B.cont?.weakestCriterion || "@@"));
console.log("== Mutation 2: اختلاف جوهري قابل للإرجاع ==");
console.log("continuity.prevRemediationId مختلف:", A.cont?.prevRemediationId !== B.cont?.prevRemediationId);
console.log("معيار الهدف مختلف:", A.cont?.weakestCriterion !== B.cont?.weakestCriterion, "| LN_A يذكر معيار A:", A.skill.includes(A.cont?.weakestCriterion||"@@"), "| LN_B يذكر معيار B:", B.skill.includes(B.cont?.weakestCriterion||"@@"), "| LN_B لا يذكر معيار A:", !B.skill.includes(A.cont?.weakestCriterion||"@@" ));
st.LOOP = { A: { R: A.R, D: A.D, L: A.L, cont: A.cont }, B: { R: B.R, D: B.D, L: B.L, cont: B.cont } };
fs.writeFileSync("/home/user/.vp-state.json", JSON.stringify(st, null, 2));
