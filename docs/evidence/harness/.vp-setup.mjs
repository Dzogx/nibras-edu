import fs from "node:fs";
const BASE = "https://nibras-edu.vercel.app";
const SB = "https://csyxxkwtyfmlvufonqaj.supabase.co";
const SVC = "sbp_fcd5e9d661a11dea84d5492ab2879373a85793e2"; // management فقط للإعداد؛ خدمة المنصة تستخدم service role من بيئتها
const SR = fs.readFileSync("/home/user/nibras-edu/.env.local", "utf-8").match(/SUPABASE_SERVICE_ROLE_KEY=(\S+)/)?.[1];
const email = `vp001-${Date.now()}@nibras-edu.dz`;
const log = { teacher: { email }, steps: [] };
// 1) تسجيل معلم اختباري جديد (لا تاريخ سابق)
const r = await fetch(BASE + "/api/auth/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ firstName: "برهان", lastName: "القيمة", gender: "m", wilaya: "باتنة", school: "متوسطة برهان القيمة", phone: "0555000021", email, password: "ValueProof!2026-X1" }) });
const rj = await r.json();
log.steps.push({ step: "register", status: r.status, note: rj.error || "created" });
// 2) تأكيد البريد إداريًا (أداة اختبار خارج المنتج — يُسجل صراحة)
const list = await fetch(`${SB}/auth/v1/admin/users?per_page=50`, { headers: { apikey: SR, Authorization: `Bearer ${SR}` } });
const lj = await list.json();
const u = (lj.users || []).find(x => x.email === email);
log.steps.push({ step: "admin-find-user", user_id: u?.id });
const conf = await fetch(`${SB}/auth/v1/admin/users/${u?.id}`, { method: "PUT", headers: { apikey: SR, Authorization: `Bearer ${SR}`, "Content-Type": "application/json" }, body: JSON.stringify({ email_confirm: true }) });
log.steps.push({ step: "admin-confirm", status: conf.status });
// 3) دخول جلسة جديدة وطباعة حالة TeacherContext الأولية (يجب أن تكون فارغة)
let jar = [];
const li = await fetch(BASE + "/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password: "ValueProof!2026-X1" }) });
for (const sc of li.headers.getSetCookie?.() ?? []) jar.push(sc);
const H = { Cookie: jar.map(c => c.split(";")[0]).join("; ") };
const lessons = await fetch(BASE + "/api/lessons", { headers: H });
const ljson = await lessons.json();
const mine = Array.isArray(ljson) ? ljson : (ljson.lessons || []);
log.teacher.user_id = u?.id;
log.teacher.baseline = { lessons: mine.length, jar_sessions: 1 };
// عزل: عدد صفوف التصحيحات/الدروس لهذا المعلم في القاعدة
const q = await fetch(`${SB}/rest/v1/lessons?user_id=eq.${u?.id}&select=id`, { headers: { apikey: SR, Authorization: `Bearer ${SR}` } });
log.teacher.baseline.db_lessons = (await q.json()).length;
fs.writeFileSync("/home/user/.vp-state.json", JSON.stringify({ ...log, jar: jar.map(c => c.split(";")[0]) }, null, 2));
console.log(JSON.stringify(log, null, 1));
