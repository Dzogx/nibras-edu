import fs from "node:fs"; import crypto from "node:crypto";
const BASE = "https://nibras-edu.vercel.app";
const SB = "https://csyxxkwtyfmlvufonqaj.supabase.co";
const st = JSON.parse(fs.readFileSync("/home/user/.vp-state.json", "utf-8"));
const SR = st.SR; const rh = { apikey: SR, Authorization: `Bearer ${SR}`, "Content-Type": "application/json" };
const mkTeacher = async (tag) => {
  const email = `vp${tag}-${Date.now()}@nibras-edu.dz`;
  /* أداة اختبار: إنشاء مستخدم مؤكد إداريًا (حارس تسجيل المنصة لكل عنوان/IP سليم ومقصود، لا يُلتف عليه عبر منتج) */
  const cr = await fetch(`${SB}/auth/v1/admin/users`, { method: "POST", headers: rh, body: JSON.stringify({ email, password: "ValueProof!2026-X1", email_confirm: true, user_metadata: { full_name: "عزل " + tag, first_name: "عزل", last_name: tag, wilaya: "باتنة", school: "متوسطة عزل " + tag, language: "ar", country: "الجزائر" } }) });
  const u = await cr.json();
  if (!u?.id) { console.log("admin create failed:", cr.status, JSON.stringify(u).slice(0,150)); process.exit(1); }
  let jar = [];
  const li = await fetch(BASE + "/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password: "ValueProof!2026-X1" }) });
  for (const sc of li.headers.getSetCookie?.() ?? []) jar.push(sc);
  return { id: u.id, email, H: { "Content-Type": "application/json", Cookie: jar.map(c => c.split(";")[0]).join("; ") }, cookie: jar.map(c => c.split(";")[0]).join("; ") };
};
const gen = async (T) => {
  const g = await fetch(BASE + "/api/generate/package", { method: "POST", headers: T.H, body: JSON.stringify({ meta: { country: "الجزائر", cycle: "التعليم المتوسط", level: "السنة الأولى متوسط", subject: "التربية المدنية", unit: "3", domain: "", sequence: "", title: "سلطات الدولة الجزائرية", durationMin: 120, learnerCount: 20, situationType: "learning" }, lazy: true }) });
  const t = await g.text();
  return [...t.matchAll(/"lessonId":"([^"]+)"/g)].pop()?.[1];
};
const seedCorr = async (L, A, weak) => {
  const DS = weak === "tools" ? { relevance: [4,4,4,4,4], tools: [1,0,1,0,1], coherence: [3,3,3,3,3], mastery: [3,3,3,3,3] } : { relevance: [1,0,1,0,1], tools: [4,4,4,4,4], coherence: [3,3,3,3,3], mastery: [3,3,3,3,3] };
  const recs = [0,1,2,3,4].map(i => ({ id: crypto.randomUUID(), studentName: `T${i+1}`, assessmentId: A, assessmentTitle: "تقويم", createdAt: new Date().toISOString(), result: { relevanceScore: DS.relevance[i], toolsScore: DS.tools[i], coherenceScore: DS.coherence[i], masteryScore: DS.mastery[i], totalScore: DS.relevance[i]+DS.tools[i]+DS.coherence[i]+DS.mastery[i], feedback: "تغذية", improvements: [], strengths: [] } }));
  const l = await (await fetch(`${SB}/rest/v1/lessons?id=eq.${L}&select=meta`, { headers: rh })).json();
  await fetch(`${SB}/rest/v1/lessons?id=eq.${L}`, { method: "PATCH", headers: { ...rh, Prefer: "return=representation" }, body: JSON.stringify({ meta: { ...l[0].meta, corrections: recs } }) });
};
const A = await mkTeacher("A"), B = await mkTeacher("B");
const LA = await gen(A), LB = await gen(B);
// assessment ids
const ass = async (L) => { const r = await (await fetch(`${SB}/rest/v1/assessments?lesson_id=eq.${L}&select=id`, { headers: rh })).json(); return r[0]?.id; };
const AA = await ass(LA), AB = await ass(LB);
await seedCorr(LA, AA, "tools"); await seedCorr(LB, AB, "relevance");
const rem = async (T, L) => { const r = await fetch(BASE + "/api/generate/remediation", { method: "POST", headers: T.H, body: JSON.stringify({ lessonId: L }) }); return r.json(); };
const rA = await rem(A, LA), rB = await rem(B, LB);
console.log("TEST H: weakest الأستاذ A:", JSON.stringify(rA.weakest), "| weakest الأستاذ B:", JSON.stringify(rB.weakest));
// RLS: A يقرأ درس B
const cross = await fetch(BASE + `/api/lessons/${LB}`, { headers: { Cookie: A.cookie } });
const crossJ = await cross.json().catch(() => ({}));
const listA = await (await fetch(BASE + "/api/lessons", { headers: { Cookie: A.cookie } })).json();
const listArr = Array.isArray(listA) ? listA : (listA.lessons || []);
console.log("RLS: A→درس B status:", cross.status, "| دروس A المرئية لـA:", listArr.length, "(يجب 1)", "| يحتوي درس B:", JSON.stringify(listArr).includes(LB.slice(0,8)));
Object.assign(st, { H: { A: { id: A.id, lesson: LA }, B: { id: B.id, lesson: LB }, weakestA: rA.weakest, weakestB: rB.weakest, crossStatus: cross.status } });
fs.writeFileSync("/home/user/.vp-state.json", JSON.stringify(st, null, 2));
