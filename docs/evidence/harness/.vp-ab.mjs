import fs from "node:fs";
const BASE = "https://nibras-edu.vercel.app";
const SB = "https://csyxxkwtyfmlvufonqaj.supabase.co";
const st = JSON.parse(fs.readFileSync("/home/user/.vp-state.json", "utf-8"));
const SR = st.SR, H0 = { Cookie: st.jar.join("; ") };
const sql = async (q) => (await (await fetch(`${SB}/rest/v1/rpc/sql_exec`, { method: "POST", headers: { apikey: SR, Authorization: `Bearer ${SR}`, "Content-Type": "application/json" }, body: JSON.stringify({}) })).ok) ? null : null;
const rq = async (table, qs) => (await (await fetch(`${SB}/rest/v1/${table}?${qs}`, { headers: { apikey: SR, Authorization: `Bearer ${SR}` } })).json());
// S001 + S002 source rows
const sit = await rq("curriculum_situations", "level_code=eq.1AM&subject_code=eq.sub-civ&unit_number=eq.3&select=id,situation_number,situation_title,source_ref,verified_from&order=situation_number");
const S001 = sit.find(x => x.situation_number === 2), S002 = sit.find(x => x.situation_number === 3);
console.log("S001:", S001.id, S001.situation_title, "| source_ref:", (S001.source_ref||"").slice(0,60));
console.log("S002:", S002.id, S002.situation_title);
const gen = async (title) => {
  const g = await fetch(BASE + "/api/generate/package", { method: "POST", headers: { ...H0, "Content-Type": "application/json" }, body: JSON.stringify({ meta: { country: "الجزائر", cycle: "التعليم المتوسط", level: "السنة الأولى متوسط", subject: "التربية المدنية", unit: "3", domain: "", sequence: "", title, durationMin: 120, learnerCount: 25, situationType: "learning" }, lazy: true }) });
  const t = await g.text();
  return [...t.matchAll(/"lessonId":"([^"]+)"/g)].pop()?.[1];
};
const L001 = await gen(S001.situation_title);
const L002 = await gen(S002.situation_title);
const mkAss = async (L) => {
  const r = await fetch(BASE + `/api/lessons/${L}/resource/assessment`, { method: "POST", headers: { ...H0, "Content-Type": "application/json" }, body: "{}" });
  const j = await r.json();
  return j.resourceId || j.id;
};
const A001 = await mkAss(L001), A002 = await mkAss(L002);
// DB rows: lessons + resources (proof of stored relations)
const lrows = await rq("lessons", `id=in.(${L001},${L002})&select=id,user_id,meta`);
const rrows = await rq("resources", `id=in.(${A001},${A002})&select=id,lesson_id,type`);
console.log("LESSONS:", lrows.map(l => `${l.id.slice(0,8)} owner=${l.user_id.slice(0,8)} meta[${l.meta.level}|${l.meta.subject}|م${l.meta.unit}|${l.meta.title.slice(0,18)}]`).join(" // "));
console.log("RESOURCES:", rrows.map(r => `${r.id.slice(0,8)}→lesson ${r.lesson_id.slice(0,8)} (${r.type})`).join(" // "));
// content overlap negative test
const c1 = await (await fetch(BASE + `/api/lessons/${L001}`, { headers: H0 })).json();
const c2 = await (await fetch(BASE + `/api/lessons/${L002}`, { headers: H0 })).json();
const q1 = (c1.resources.find(r => r.id === A001)?.content?.sections?.flatMap(s => s.questions ?? []) ?? c1.resources.find(r => r.id === A001)?.content?.questions ?? []).map(q => q.text || q);
const q2 = (c2.resources.find(r => r.id === A002)?.content?.sections?.flatMap(s => s.questions ?? []) ?? c2.resources.find(r => r.id === A002)?.content?.questions ?? []).map(q => q.text || q);
const overlap = q1.filter(x => q2.includes(x)).length;
const blob1 = JSON.stringify(c1.resources.find(r => r.id === A001)?.content || {});
const blob2 = JSON.stringify(c2.resources.find(r => r.id === A002)?.content || {});
console.log("TEST B: أسئلة A001:", q1.length, "A002:", q2.length, "| تطابق حرفي متسرب:", overlap, "| A001 يذكر «السلطات»:", blob1.includes("السلطة"), "| A002 يذكر «الحاكم»:", blob2.includes("الحاكم"));
Object.assign(st, { S001, S002, L001, L002, A001, A002 });
fs.writeFileSync("/home/user/.vp-state.json", JSON.stringify(st, null, 2));
console.log("STATE saved: L001", L001?.slice(0,8), "L002", L002?.slice(0,8), "A001", A001?.slice(0,8), "A002", A002?.slice(0,8));
