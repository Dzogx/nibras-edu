import fs from "node:fs"; import crypto from "node:crypto";
const BASE = "https://nibras-edu.vercel.app";
const SB = "https://csyxxkwtyfmlvufonqaj.supabase.co";
const st = JSON.parse(fs.readFileSync("/home/user/.vp-state.json", "utf-8"));
const SR = st.SR; const rh = { apikey: SR, Authorization: `Bearer ${SR}`, "Content-Type": "application/json" };
const email = `vpd-${Date.now()}@nibras-edu.dz`;
const cr = await fetch(`${SB}/auth/v1/admin/users`, { method: "POST", headers: rh, body: JSON.stringify({ email, password: "ValueProof!2026-X1", email_confirm: true, user_metadata: { full_name: "احتياطي", first_name: "احتياطي", last_name: "د", wilaya: "باتنة", school: "م د", language: "ar", country: "الجزائر" } }) });
const u = await cr.json();
const login = async () => { let jar = []; const li = await fetch(BASE + "/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password: "ValueProof!2026-X1" }) }); for (const sc of li.headers.getSetCookie?.() ?? []) jar.push(sc); return { H: { "Content-Type": "application/json", Cookie: jar.map(c=>c.split(";")[0]).join("; ") }, CK: jar.map(c=>c.split(";")[0]).join("; ") }; };
let S = await login();
// 1) حالة صغيرة: حصة + تقويم + تصحيحات + معالجة
const g = await fetch(BASE + "/api/generate/package", { method: "POST", headers: S.H, body: JSON.stringify({ meta: { country:"الجزائر", cycle:"التعليم المتوسط", level:"السنة الأولى متوسط", subject:"التربية المدنية", unit:"3", domain:"", sequence:"", title:"سلطات الدولة الجزائرية", durationMin:120, learnerCount:15, situationType:"learning" }, lazy:true }) });
const L = [...(await g.text()).matchAll(/"lessonId":"([^"]+)"/g)].pop()?.[1];
await new Promise(r=>setTimeout(r,2500));
const A = (await (await fetch(`${SB}/rest/v1/assessments?lesson_id=eq.${L}&select=id`, { headers: rh })).json())[0]?.id;
const DS = { relevance:[4,4,3,4,4], tools:[1,0,1,0,1], coherence:[3,3,2,3,2], mastery:[3,4,3,4,3] };
const recs = [0,1,2,3,4].map(i => ({ id: crypto.randomUUID(), studentName: `D${i+1}`, assessmentId: A, assessmentTitle: "تقويم", createdAt: new Date().toISOString(), result: { relevanceScore: DS.relevance[i], toolsScore: DS.tools[i], coherenceScore: DS.coherence[i], masteryScore: DS.mastery[i], totalScore: 12, feedback: "ت", improvements: [], strengths: [] } }));
const lrow = await (await fetch(`${SB}/rest/v1/lessons?id=eq.${L}&select=meta`, { headers: rh })).json();
await fetch(`${SB}/rest/v1/lessons?id=eq.${L}`, { method: "PATCH", headers: { ...rh, Prefer: "return=representation" }, body: JSON.stringify({ meta: { ...lrow[0].meta, corrections: recs } }) });
const rem = await (await fetch(BASE + "/api/generate/remediation", { method: "POST", headers: S.H, body: JSON.stringify({ lessonId: L }) })).json();
const kinds = await (await fetch(`${SB}/rest/v1/lesson_plans?lesson_id=eq.${L}&kind=in.(remediation,diagnosis)&select=id,kind`, { headers: rh })).json();
const R = kinds.find(k=>k.kind==="remediation")?.id, D = kinds.find(k=>k.kind==="diagnosis")?.id;
console.log("1) حالة: L", L?.slice(0,8), "R", R?.slice(0,8), "D", D?.slice(0,8), "| weakest:", JSON.stringify(rem.weakest));
// 2) نسخة احتياطية
const bk = await fetch(BASE + "/api/backup", { headers: { Cookie: S.CK } });
const payload = await bk.text();
fs.writeFileSync("/home/user/.vp-backup.json", payload);
console.log("2) نسخة احتياطية:", bk.status, payload.length + "B");
// 3) حذف
const del = await fetch(BASE + `/api/lessons/${L}`, { method: "DELETE", headers: { Cookie: S.CK } });
const gone = await fetch(BASE + `/api/lessons/${L}`, { headers: { Cookie: S.CK } });
console.log("3) حذف:", del.status, "| بعده GET:", gone.status, "(404 متوقع)");
// 4) استعادة
S = await login();
const rs = await fetch(BASE + "/api/backup/restore", { method: "POST", headers: { "Content-Type": "application/json", Cookie: S.CK }, body: payload });
console.log("4) استعادة:", rs.status, (await rs.text()).slice(0,120));
const back = await fetch(BASE + `/api/lessons/${L}`, { headers: { Cookie: S.CK } });
const bj = await back.json().catch(()=>null);
const metaCorr = bj?.lesson?.meta?.corrections?.length ?? 0;
const kinds2 = await (await fetch(`${SB}/rest/v1/lesson_plans?lesson_id=eq.${L}&kind=in.(remediation,diagnosis)&select=id,kind`, { headers: rh })).json();
console.log("5) بعد الاستعادة: حصة:", back.status, "| تصحيحات في meta:", metaCorr, "| صفوف remediation/diagnosis:", kinds2.length);
// 6) الحصة التالية تلتقط الاستمرارية من الحالة المستعادة
const S2 = await login();
const g2 = await fetch(BASE + "/api/generate/package", { method: "POST", headers: S2.H, body: JSON.stringify({ meta: { country:"الجزائر", cycle:"التعليم المتوسط", level:"السنة الأولى متوسط", subject:"التربية المدنية", unit:"3", domain:"", sequence:"", title:"العلاقة بين الحاكم والمحكوم", durationMin:60, learnerCount:15, situationType:"learning" }, lazy:true }) });
const LN = [...(await g2.text()).matchAll(/"lessonId":"([^"]+)"/g)].pop()?.[1];
await new Promise(r=>setTimeout(r,2500));
const c2 = await (await fetch(BASE + `/api/lessons/${LN}`, { headers: { Cookie: S2.CK } })).json();
const cont = c2.resources.find(r=>r.type==="lesson_plan")?.content?.continuity;
console.log("6) حصة تالية بعد الاستعادة: continuity.prevRemediationId == R المستعادة:", cont?.prevRemediationId === R, "| المعيار:", cont?.weakestCriterion);
st.RESTORE = { teacher: u.id, L, R, D, restored: back.status, continuityOk: cont?.prevRemediationId === R };
fs.writeFileSync("/home/user/.vp-state.json", JSON.stringify(st, null, 2));
