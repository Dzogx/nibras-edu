import fs from "node:fs";
const BASE = "https://nibras-edu.vercel.app";
const SB = "https://csyxxkwtyfmlvufonqaj.supabase.co";
const SR = fs.readFileSync("/home/user/nibras-edu/.env.local", "utf-8").match(/SUPABASE_SERVICE_ROLE_KEY=(\S+)/)[1].replace(/"/g, "");
const rh = { apikey: SR, Authorization: `Bearer ${SR}`, "Content-Type": "application/json" };
const LOG = JSON.parse(fs.readFileSync("/home/user/.fv-log.json", "utf-8"));
const timed = async (name, fn) => { const t0 = Date.now(); const out = await fn(); return { ...out, task: name, duration_s: +((Date.now() - t0) / 1000).toFixed(1) }; };
const answersFor = (style) => {
  if (style === "tools-weak") return [
    "هناك عدة سلطات في الدولة تقوم بمهام مختلفة لضمان سير المؤسسات.",
    "الدولة تنظم شؤون المواطنين عبر مؤسسات متعددة ومتكاملة.",
    "توجد سلطات ثلاث تعمل معًا من أجل حماية حقوق الناس.",
    "المؤسسات الدستورية تتقاسم مسؤولية تسيير البلاد.",
    "سلطات الدولة تضمن الحقوق وتنظم الواجبات بين الجميع.",
  ];
  if (style === "relevance-weak") return [
    "الطقس في الجزائر متنوع بين الشمال والجنوب.",
    "أحب دراسة التاريخ لأن القصص ممتعة.",
    "الزراعة مهمة اقتصاديًا في كل البلدان.",
    "المدن الكبرى تشهد نموًا سكانيًا متسارعًا.",
    "الرياضة توحد الشعوب حول العالم.",
  ];
  return [
    "الجبال والسهول والوديان متوزعة بشكل متناقض وغير مرتب حيث توجد مرتفعات ثم منخفضات ثم هضاب بشكل عشوائي تقريبًا.",
    "المناخ متغير والمتساقطات كثيرة قليلة في آن واحد حسب المناطق المختلفة المتنوعة.",
    "الشبكة النهرية غنية فقيرة بسبب التبخر والتسرب والجريان الدائم الموسمي.",
    "الغطاء النباتي كثيف متدهور نتيجة الحرائق والرعي الجائر والمتكرر.",
    "التضاريس تؤثر تتأثر بالعوامل الطبيعية والبشرية معًا بشكل متبادل.",
  ];
};
for (const [name, T] of Object.entries(LOG.teachers)) {
  const P = T.persona;
  const S = await (async () => { let jar = []; const li = await fetch(BASE + "/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: T.account.email, password: "FieldProof!2026-X1" }) }); for (const sc of li.headers.getSetCookie?.() ?? []) jar.push(sc); return { H: { "Content-Type": "application/json", Cookie: jar.map(c => c.split(";")[0]).join("; ") }, CK: jar.map(c => c.split(";")[0]).join("; ") }; })();
  const L = T.day1[1].lesson_id, A = T.day1[2].assessment_id;
  const fr = [];
  // T4: إدخال نتائج 5 تلاميذ عبر مساعد التصحيح (مسار المنتج)
  const t4 = await timed("T4_enter_results", async () => {
    const ids = [];
    for (let i = 0; i < 5; i++) {
      const c = await fetch(BASE + "/api/correct", { method: "POST", headers: S.H, body: JSON.stringify({ lessonId: L, assessmentId: A, studentName: `تلميذ ${i + 1}`, answerText: answersFor(P.style)[i] }) });
      if (c.status !== 200) fr.push({ ep: "/api/correct", status: c.status, msg: (await c.text()).slice(0, 120) });
      else ids.push((await c.json()).correction?.id);
    }
    return { corrections: ids.length, derived_reentry: 0 };
  });
  // T5: التشخيص عبر سطح الرؤى المنتج
  const t5 = await timed("T5_get_diagnosis", async () => {
    const q = await fetch(`${BASE}/api/insights/trends?level=${encodeURIComponent(P.levelShort)}&subject=${encodeURIComponent(P.subject)}`, { headers: S.H });
    const body = await q.text();
    if (q.status !== 200) fr.push({ ep: "/api/insights/trends", status: q.status, msg: body.slice(0, 120) });
    return { status: q.status, surface: "insights/trends", shows_weakest: body.includes("أضعف") || body.includes("الضعف") };
  });
  // T6: المعالجة (تحمل التشخيص الكامل بالمعرفات)
  const t6 = await timed("T6_get_remediation", async () => {
    const r = await fetch(BASE + "/api/generate/remediation", { method: "POST", headers: S.H, body: JSON.stringify({ lessonId: L }) });
    if (r.status !== 200) fr.push({ ep: "generate/remediation", status: r.status, msg: (await r.text()).slice(0, 140) });
    const j = await r.json().catch(() => ({}));
    const rows = await (await fetch(`${SB}/rest/v1/lesson_plans?lesson_id=eq.${L}&kind=in.(remediation,diagnosis)&select=id,kind`, { headers: rh })).json();
    return { weakest: j.weakest ?? null, remediation_id: rows.find(x => x.kind === "remediation")?.id ?? null, diagnosis_id: rows.find(x => x.kind === "diagnosis")?.id ?? null, derived_reentry: 0 };
  });
  T.day2 = [t4, t5, t6];
  T.friction.push(...fr);
  LOG.friction.push(...fr.map(f => ({ teacher: name, day: 2, ...f })));
  T.sessions = 2;
  console.log(name, "| T4:", t4.duration_s + "s n=" + t4.corrections, "| T5:", t5.duration_s + "s weakestSurface:", t5.shows_weakest, "| T6:", t6.duration_s + "s weakest:", JSON.stringify(t6.weakest), "R:", t6.remediation_id?.slice(0, 8), "D:", t6.diagnosis_id?.slice(0, 8));
}
fs.writeFileSync("/home/user/.fv-log.json", JSON.stringify(LOG, null, 2));
console.log("part2 done");
