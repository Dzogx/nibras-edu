import fs from "node:fs";
const BASE = "https://nibras-edu.vercel.app";
const SB = "https://csyxxkwtyfmlvufonqaj.supabase.co";
const SR = fs.readFileSync("/home/user/nibras-edu/.env.local", "utf-8").match(/SUPABASE_SERVICE_ROLE_KEY=(\S+)/)[1].replace(/"/g, "");
const rh = { apikey: SR, Authorization: `Bearer ${SR}`, "Content-Type": "application/json" };
const LOG = fs.existsSync("/home/user/.fv-log.json") ? JSON.parse(fs.readFileSync("/home/user/.fv-log.json", "utf-8")) : { teachers: {}, friction: [], failures: [] };
const PERSONAS = {
  TEACHER_A: { tag: "A", level: "السنة الأولى متوسط", levelShort: "1AM", subject: "التربية المدنية", unit: "3", s1: "سلطات الدولة الجزائرية", s2: "العلاقة بين الحاكم والمحكوم", style: "tools-weak" },
  TEACHER_B: { tag: "B", level: "السنة الثانية متوسط", levelShort: "2AM", subject: "التاريخ", unit: "2", s1: "الدويلات الإسلامية في الجزائر والمغرب الإسلامي", s2: "انعكاسات تراجع السيادة الإسلامية على الأندلس", style: "relevance-weak" },
  TEACHER_C: { tag: "C", level: "السنة الثالثة متوسط", levelShort: "3AM", subject: "الجغرافيا", unit: "1", s1: "الخصائص الطبيعية لأوقيانوسيا", s2: "تهيئة الإقليم في البيئة المحيطية", style: "coherence-weak" },
};
const mkTeacher = async (P) => {
  const email = `fv${P.tag}-${Date.now()}@nibras-edu.dz`;
  const cr = await fetch(`${SB}/auth/v1/admin/users`, { method: "POST", headers: rh, body: JSON.stringify({ email, password: "FieldProof!2026-X1", email_confirm: true, user_metadata: { full_name: `معلم محاكى ${P.tag}`, first_name: "معلم", last_name: P.tag, wilaya: ["باتنة","وهران","قسنطينة"][["A","B","C"].indexOf(P.tag)], school: `متوسطة ميدان ${P.tag}`, language: "ar", country: "الجزائر" } }) });
  const u = await cr.json();
  return { id: u.id, email };
};
const login = async (email) => {
  let jar = [];
  const li = await fetch(BASE + "/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password: "FieldProof!2026-X1" }) });
  for (const sc of li.headers.getSetCookie?.() ?? []) jar.push(sc);
  return { H: { "Content-Type": "application/json", Cookie: jar.map(c => c.split(";")[0]).join("; ") }, CK: jar.map(c => c.split(";")[0]).join("; ") };
};
const timed = async (name, fn) => { const t0 = Date.now(); const out = await fn(); return { ...out, task: name, duration_s: +((Date.now() - t0) / 1000).toFixed(1) }; };
for (const [name, P] of Object.entries(PERSONAS)) {
  const acc = await mkTeacher(P);
  const S = await login(acc.email);
  const fr = [];
  // T1: العثور على السياق عبر سطح الاسترجاع المنتج نفسه
  const t1 = await timed("T1_find_context", async () => {
    const q = await fetch(`${BASE}/api/curriculum?level=${encodeURIComponent(P.levelShort)}&subject=${encodeURIComponent(P.subject)}`, { headers: S.H });
    if (q.status !== 200) fr.push({ ep: "/api/curriculum", status: q.status, msg: (await q.text()).slice(0, 120) });
    const j = await q.json().catch(() => null);
    const found = JSON.stringify(j ?? {}).includes(P.s1);
    return { status: q.status, found_situation: found, reentry: 0 };
  });
  // T2: تحضير الحصة (اختيار السياق = meta رباعية عن قصد تصميمي؛ لا إعادة إدخال حالة مشتقة)
  const t2 = await timed("T2_prepare_lesson", async () => {
    const g = await fetch(BASE + "/api/generate/package", { method: "POST", headers: S.H, body: JSON.stringify({ meta: { country: "الجزائر", cycle: "التعليم المتوسط", level: P.level, subject: P.subject, unit: P.unit, domain: "", sequence: "", title: P.s1, durationMin: 120, learnerCount: 28, situationType: "learning" }, lazy: true }) });
    if (g.status !== 200) fr.push({ ep: "generate/package", status: g.status, msg: (await g.text()).slice(0, 140) });
    const L = [...(await g.text().catch(() => "")).matchAll(/"lessonId":"([^"]+)"/g)].pop()?.[1] ?? null;
    await new Promise(r => setTimeout(r, 2500));
    return { lesson_id: L, context_selection_fields: 4, derived_reentry: 0 };
  });
  // T3: التقويم — المنتج كسول: الأستاذ يطلبه صراحة (احتكاك مسجل)
  const t3 = await timed("T3_prepare_assessment", async () => {
    const r = await fetch(`${BASE}/api/lessons/${t2.lesson_id}/resource/assessment`, { method: "POST", headers: S.H, body: "{}" });
    if (r.status !== 200) fr.push({ ep: "resource/assessment", status: r.status, msg: (await r.text()).slice(0, 140) });
    const rows = await (await fetch(`${SB}/rest/v1/assessments?lesson_id=eq.${t2.lesson_id}&select=id`, { headers: rh })).json();
    return { assessment_id: rows[0]?.id ?? null, status: r.status, friction_note: "التقويم لا يُرفق تلقائيًا بالحزمة الكسولة — طلب صريح لازم" };
  });
  LOG.teachers[name] = { persona: P, account: acc, day1: [t1, t2, t3], friction: fr, sessions: 1 };
  LOG.friction.push(...fr.map(f => ({ teacher: name, day: 1, ...f })));
  console.log(name, "| T1:", t1.duration_s + "s found:", t1.found_situation, "| T2:", t2.duration_s + "s L:", t2.lesson_id?.slice(0, 8), "| T3:", t3.duration_s + "s A:", t3.assessment_id?.slice(0, 8), "| friction:", fr.length);
}
fs.writeFileSync("/home/user/.fv-log.json", JSON.stringify(LOG, null, 2));
console.log("part1 done");
