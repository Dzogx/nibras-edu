import fs from "node:fs";
const BASE = "https://nibras-edu.vercel.app";
const SB = "https://csyxxkwtyfmlvufonqaj.supabase.co";
const SR = fs.readFileSync("/home/user/nibras-edu/.env.local", "utf-8").match(/SUPABASE_SERVICE_ROLE_KEY=(\S+)/)[1].replace(/"/g, "");
const rh = { apikey: SR, Authorization: `Bearer ${SR}` };
const LOG = JSON.parse(fs.readFileSync("/home/user/.fv-log.json", "utf-8"));
const timed = async (name, fn) => { const t0 = Date.now(); const out = await fn(); return { ...out, task: name, duration_s: +((Date.now() - t0) / 1000).toFixed(1) }; };
for (const [name, T] of Object.entries(LOG.teachers)) {
  const P = T.persona;
  const S = await (async () => { let jar = []; const li = await fetch(BASE + "/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: T.account.email, password: "FieldProof!2026-X1" }) }); for (const sc of li.headers.getSetCookie?.() ?? []) jar.push(sc); return { H: { "Content-Type": "application/json", Cookie: jar.map(c => c.split(";")[0]).join("; ") }, CK: jar.map(c => c.split(";")[0]).join("; ") }; })();
  const fr = [];
  // T7: الحصة التالية في جلسة جديدة — بلا أي ذكر للتشخيص/المعالجة/النتائج
  const t7 = await timed("T7_next_lesson", async () => {
    const g = await fetch(BASE + "/api/generate/package", { method: "POST", headers: S.H, body: JSON.stringify({ meta: { country: "الجزائر", cycle: "التعليم المتوسط", level: P.level, subject: P.subject, unit: P.unit, domain: "", sequence: "", title: P.s2, durationMin: 60, learnerCount: 28, situationType: "learning" }, lazy: true }) });
    if (g.status !== 200) fr.push({ ep: "generate/package(next)", status: g.status, msg: (await g.text()).slice(0, 140) });
    const LN = [...(await g.text().catch(() => "")).matchAll(/"lessonId":"([^"]+)"/g)].pop()?.[1] ?? null;
    await new Promise(r => setTimeout(r, 2500));
    const c = await (await fetch(BASE + `/api/lessons/${LN}`, { headers: { Cookie: S.CK } })).json();
    const plan = (c.resources || []).find(r => r.type === "lesson_plan")?.content || {};
    const cont = plan.continuity ?? null;
    return { next_lesson_id: LN, continuity: cont ? { prevRemediationId: cont.prevRemediationId, prevDiagnosisId: cont.prevDiagnosisId, weakestCriterion: cont.weakestCriterion } : null, auto_used_previous_state: !!cont, derived_reentry: 0 };
  });
  const prevR = T.day2[2].remediation_id;
  t7.continuity_matches_previous_remediation = t7.continuity?.prevRemediationId === prevR;
  // retention من الموجود فقط (جداول المنتج)
  const rows = await (await fetch(`${SB}/rest/v1/lessons?user_id=eq.${T.account.id}&select=created_at`, { headers: rh })).json();
  const corr = await (await fetch(`${SB}/rest/v1/corrections?user_id=eq.${T.account.id}&select=created_at`, { headers: rh })).json();
  const dates = new Set([...rows, ...corr].map(r => String(r.created_at).slice(0, 10)));
  T.day3 = [t7];
  T.retention = { sessions_harness: 3, simulated_days: 3, db_distinct_dates: dates.size, completed_cycles: t7.continuity_matches_previous_remediation ? 1 : 0, last_active_at: [...dates].sort().pop() };
  T.friction.push(...fr);
  LOG.friction.push(...fr.map(f => ({ teacher: name, day: 3, ...f })));
  console.log(name, "| T7:", t7.duration_s + "s | continuity:", !!t7.continuity, "| matches prev R:", t7.continuity_matches_previous_remediation, "| weakest:", t7.continuity?.weakestCriterion, "| db_dates:", T.retention.db_distinct_dates);
}
fs.writeFileSync("/home/user/.fv-log.json", JSON.stringify(LOG, null, 2));
console.log("part3 done");
