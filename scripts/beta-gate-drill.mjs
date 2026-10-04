/* تدريب بوابة البيتا: حجب SSR قبل الختم → ختم → فتح. يحتاج حسابًا موسومًا بلا ختم. */
const BASE = "https://nibras-edu.vercel.app";
const email = process.argv[2] ?? "qa2.sandbox@nibras-edu.dz";
const pass = process.argv[3] ?? "";
if (!pass) { console.error("يلزم: node scripts/beta-gate-drill.mjs <email> <pass>"); process.exit(2); }
const j = await fetch(BASE + "/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password: pass }) });
const H = { cookie: (j.headers.getSetCookie?.() ?? []).map((c) => c.split(";")[0]).join("; ") };
const g1 = await fetch(BASE + "/dashboard", { headers: H });
const t1 = await g1.text();
console.log("قبل الختم /dashboard:", g1.status, "| بوابة SSR:", t1.includes("موافقة فوج البيتا") ? "محجوب ✓" : "غير محجوب ✗");
const p = await fetch(BASE + "/api/consent", { method: "POST", headers: { ...H, "Content-Type": "application/json" }, body: JSON.stringify({ accepted: true }) });
console.log("ختم الموافقة:", p.status);
const g2 = await fetch(BASE + "/dashboard", { headers: H });
const t2 = await g2.text();
console.log("بعد الختم /dashboard:", g2.status, "| البوابة باقية؟", t2.includes("موافقة فوج البيتا") ? "نعم ✗" : "لا ✓");
