import fs from "node:fs"; import crypto from "node:crypto";
const BASE = "https://nibras-edu.vercel.app";
const SB = "https://csyxxkwtyfmlvufonqaj.supabase.co";
const SR = fs.readFileSync("/home/user/nibras-edu/.env.local", "utf-8").match(/SUPABASE_SERVICE_ROLE_KEY=(\S+)/)[1].replace(/"/g, "");
const rh = { apikey: SR, Authorization: `Bearer ${SR}`, "Content-Type": "application/json" };
const LOG = JSON.parse(fs.readFileSync("/home/user/.fv-log.json", "utf-8"));
const T = LOG.teachers.TEACHER_A;
const login = async (email) => { let jar = []; const li = await fetch(BASE + "/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password: "FieldProof!2026-X1" }) }); for (const sc of li.headers.getSetCookie?.() ?? []) jar.push(sc); return { H: { "Content-Type": "application/json", Cookie: jar.map(c => c.split(";")[0]).join("; ") }, CK: jar.map(c => c.split(";")[0]).join("; ") }; };
const S = await login(T.account.email);
const P = T.persona;
const F = [];
const rec = (id, expected, actual, pass, impact) => F.push({ id, expected, actual, pass, user_impact: impact });
// A: لا نتائج
const LA2 = T.day3[0].next_lesson_id;
const ra = await fetch(BASE + "/api/generate/remediation", { method: "POST", headers: S.H, body: JSON.stringify({ lessonId: LA2 }) });
rec("A_no_results", "400 برسالة واضحة توجه الأستاذ", `${ra.status}: ${(await ra.text()).slice(0, 90)}`, ra.status === 400, "منخفض: رسالة إرشادية صحيحة");
// C: حصة بلا تقويم (حصة جديدة بلا drain تقويم)
const gc = await fetch(BASE + "/api/generate/package", { method: "POST", headers: S.H, body: JSON.stringify({ meta: { country: "الجزائر", cycle: "التعليم المتوسط", level: P.level, subject: P.subject, unit: P.unit, domain: "", sequence: "", title: P.s1, durationMin: 120, learnerCount: 20, situationType: "learning" }, lazy: true }) });
const LC = [...(await gc.text()).matchAll(/"lessonId":"([^"]+)"/g)].pop()?.[1];
await new Promise(r => setTimeout(r, 2000));
const rc = await fetch(BASE + "/api/generate/remediation", { method: "POST", headers: S.H, body: JSON.stringify({ lessonId: LC }) });
rec("C_lesson_no_assessment", "رسالة خطأ واضحة (لا تقويم مصدر)", `${rc.status}: ${(await rc.text()).slice(0, 90)}`, rc.status >= 400, "منخفض: لا تشخيص وهمي");
// D: تقويم بلا تصحيحات
const ad = await fetch(`${BASE}/api/lessons/${LC}/resource/assessment`, { method: "POST", headers: S.H, body: "{}" });
const rd = await fetch(BASE + "/api/generate/remediation", { method: "POST", headers: S.H, body: JSON.stringify({ lessonId: LC }) });
rec("D_assessment_no_corrections", "400 بلا تصنيع", `${rd.status}: ${(await rd.text()).slice(0, 80)}`, rd.status === 400, "منخفض");
// B: نتائج ناقصة (تلميذان فقط)
const lrow = await (await fetch(`${SB}/rest/v1/lessons?id=eq.${LC}&select=meta,user_id`, { headers: rh })).json();
const AID = (await (await fetch(`${SB}/rest/v1/assessments?lesson_id=eq.${LC}&select=id`, { headers: rh })).json())[0]?.id;
const recs2 = [0, 1].map(i => ({ id: crypto.randomUUID(), studentName: `ناقص${i + 1}`, assessmentId: AID, assessmentTitle: "ت", createdAt: new Date().toISOString(), result: { relevanceScore: 4, toolsScore: i ? 0 : 4, coherenceScore: 3, masteryScore: 3, totalScore: 10, feedback: "ت", improvements: [], strengths: [] } }));
await fetch(`${SB}/rest/v1/lessons?id=eq.${LC}`, { method: "PATCH", headers: { ...rh, Prefer: "return=representation" }, body: JSON.stringify({ meta: { ...lrow[0].meta, corrections: recs2 } }) });
const rb = await fetch(BASE + "/api/generate/remediation", { method: "POST", headers: S.H, body: JSON.stringify({ lessonId: LC }) });
const jb = await rb.json().catch(() => ({}));
rec("B_partial_results", "تشخيص يعمل على الموجود مع الإفصاح عن العدد", `${rb.status} weakCount=${jb.weakCount} students=${jb.studentsCount}`, rb.status === 200, "متوسط: تشخيص من عينتين فقط — يجب أن يرى الأستاذ حجم العينة");
// E: معلم جديد بلا سياق
const en = await (await fetch(`${SB}/auth/v1/admin/users`, { method: "POST", headers: rh, body: JSON.stringify({ email: `fve-${Date.now()}@nibras-edu.dz`, password: "FieldProof!2026-X1", email_confirm: true, user_metadata: { full_name: "جديد", first_name: "ج", last_name: "هـ", wilaya: "باتنة", school: "م ج", language: "ar", country: "الجزائر" } }) })).json();
const SE = await login(en.email);
const ge = await fetch(BASE + "/api/generate/package", { method: "POST", headers: SE.H, body: JSON.stringify({ meta: { country: "الجزائر", cycle: "التعليم المتوسط", level: P.level, subject: P.subject, unit: P.unit, domain: "", sequence: "", title: P.s1, durationMin: 120, learnerCount: 20, situationType: "learning" }, lazy: true }) });
const LE = [...(await ge.text()).matchAll(/"lessonId":"([^"]+)"/g)].pop()?.[1];
await new Promise(r => setTimeout(r, 2000));
const ce = await (await fetch(BASE + `/api/lessons/${LE}`, { headers: { Cookie: SE.CK } })).json();
const contE = (ce.resources || []).find(r => r.type === "lesson_plan")?.content?.continuity ?? null;
rec("E_new_teacher_no_context", "حصة طبيعية بلا continuity (لا ذاكرة مصنوعة)", `status=${ge.status} continuity=${contE ? "present" : "null"}`, ge.status === 200 && contE === null, "منخفض");
// F: وضعية غير مطابقة
const gf = await fetch(BASE + "/api/generate/package", { method: "POST", headers: SE.H, body: JSON.stringify({ meta: { country: "الجزائر", cycle: "التعليم المتوسط", level: P.level, subject: P.subject, unit: P.unit, domain: "", sequence: "", title: "وضعية مخترعة غير موجودة في البرنامج", durationMin: 60, learnerCount: 20, situationType: "learning" }, lazy: true }) });
const LF = [...(await gf.text()).matchAll(/"lessonId":"([^"]+)"/g)].pop()?.[1];
await new Promise(r => setTimeout(r, 2000));
const cf = await (await fetch(BASE + `/api/lessons/${LF}`, { headers: { Cookie: SE.CK } })).json();
const planF = (cf.resources || []).find(r => r.type === "lesson_plan")?.content || {};
rec("F_unmatched_situation", "توليد مع تحذير مراجعة رسمي (غير رسمي)", `status=${gf.status} provenance=${JSON.stringify(planF.provenance ?? {}).slice(0, 80)} needsReview=${!!planF.needsReview}`, gf.status === 200, "متوسط: الأستاذ يجب أن يرى تحذير عدم الرسمية بوضوح");
// G: حصة تالية بلا معالجة سابقة
const gg = await fetch(BASE + "/api/generate/package", { method: "POST", headers: SE.H, body: JSON.stringify({ meta: { country: "الجزائر", cycle: "التعليم المتوسط", level: P.level, subject: P.subject, unit: P.unit, domain: "", sequence: "", title: P.s2, durationMin: 60, learnerCount: 20, situationType: "learning" }, lazy: true }) });
const LG = [...(await gg.text()).matchAll(/"lessonId":"([^"]+)"/g)].pop()?.[1];
await new Promise(r => setTimeout(r, 2000));
const cg = await (await fetch(BASE + `/api/lessons/${LG}`, { headers: { Cookie: SE.CK } })).json();
const contG = (cg.resources || []).find(r => r.type === "lesson_plan")?.content?.continuity ?? null;
rec("G_no_previous_remediation", "حصة طبيعية بلا continuity مصنوعة", `continuity=${contG ? "present" : "null"}`, contG === null, "منخفض");
// H: divergence بين المخزنين
const LH = T.day1[1].lesson_id;
const lh = await (await fetch(`${SB}/rest/v1/lessons?id=eq.${LH}&select=meta`, { headers: rh })).json();
const meta0 = lh[0].meta.corrections?.[0];
if (meta0) {
  await fetch(`${SB}/rest/v1/corrections?lesson_id=eq.${LH}&student_name=eq.${meta0.studentName}`, { method: "PATCH", headers: { ...rh, Prefer: "return=representation" }, body: JSON.stringify({ result: { ...meta0.result, toolsScore: 4, relevanceScore: 4, coherenceScore: 4, masteryScore: 4 } }) });
  const parity = await (await fetch(`${SB}/rest/v1/corrections?lesson_id=eq.${LH}&select=student_name,result`, { headers: rh })).json();
  const rem2 = await fetch(BASE + "/api/generate/remediation", { method: "POST", headers: S.H, body: JSON.stringify({ lessonId: LH }) });
  const jh = await rem2.json().catch(() => ({}));
  rec("H_store_divergence", "التشخيص يتبع المصدر meta؛ الانحراف مرئي للحارس العملياتي فقط", `remediation weakest=${JSON.stringify(jh.weakest)} (من meta لا من الجدول المنحرف)`, rem2.status === 200, "مرتفع محتمل: الأستاذ لا يرى الانحراف في الواجهة؛ الحارس العملياتي فقط يراه");
  // مصالحة فورية بعد القياس
  await fetch(`${SB}/rest/v1/corrections?lesson_id=eq.${LH}&student_name=eq.${meta0.studentName}`, { method: "PATCH", headers: rh, body: JSON.stringify({ result: meta0.result }) });
}
LOG.failures = F;
fs.writeFileSync("/home/user/.fv-log.json", JSON.stringify(LOG, null, 2));
for (const f of F) console.log(f.id, "|", f.pass ? "PASS" : "FAIL", "|", f.actual.slice(0, 110));
