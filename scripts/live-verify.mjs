#!/usr/bin/env node
/**
 * التحقق الحيّ الدائم لنبراس — بلا مكتبات خارجية (node ≥ 18).
 *
 * أمثلة:
 *   node scripts/live-verify.mjs --lesson <id>                      # إعادة استعمال درس قائم (بلا حصة)
 *   node scripts/live-verify.mjs --generate '<meta json>'           # توليد حزمة (يستهلك حصة المعلم!)
 *   node scripts/live-verify.mjs --lesson <id> --matrix             # + مصفوفة الصرف/التصدير الكاملة
 *
 * البيئة: NIBRAS_BASE (افتراضيًا https://nibras-edu.vercel.app)،
 *          NIBRAS_EMAIL / NIBRAS_PASS — أو --email/--pass.
 * لا أسرار داخل المستودع؛ الاعتمادات من المتغيرات فقط.
 */
import { execSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const arg = (name, dflt = undefined) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : dflt;
};
const BASE = (arg("base") || process.env.NIBRAS_BASE || "https://nibras-edu.vercel.app").replace(/\/$/, "");
const EMAIL = arg("email") || process.env.NIBRAS_EMAIL;
const PASS = arg("pass") || process.env.NIBRAS_PASS;
const LESSON = arg("lesson");
const GENERATE = arg("generate");
const MATRIX = process.argv.includes("--matrix");

let failed = 0;
const check = (ok, label, extra = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "  ✓" : "  ✗"} ${label}${extra ? ` — ${extra}` : ""}`);
};

if (!EMAIL || !PASS) {
  console.error("يلزم: NIBRAS_EMAIL/NIBRAS_PASS أو --email/--pass");
  process.exit(2);
}

let jar = [];
const ck = () => jar.map((c) => c.split(";")[0]).join("; ");
const login = await fetch(`${BASE}/api/auth/login`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ email: EMAIL, password: PASS }),
});
for (const sc of login.headers.getSetCookie?.() ?? []) jar.push(sc);
check(login.status === 200, `دخول ${EMAIL}`, `HTTP ${login.status}`);
if (login.status !== 200) process.exit(1);
const H = { Cookie: ck() };

let lessonId = LESSON;
if (GENERATE) {
  const g = await fetch(`${BASE}/api/generate/package`, {
    method: "POST",
    headers: { ...H, "Content-Type": "application/json" },
    body: JSON.stringify({ meta: JSON.parse(GENERATE), lazy: true, ...(arg("engine") ? { engine: arg("engine") } : {}) }),
  });
  const txt = await g.text();
  lessonId = [...txt.matchAll(/"lessonId":"([^"]+)"/g)].pop()?.[1];
  check(g.status === 200 && !!lessonId, "توليد حزمة (lazy)", `HTTP ${g.status} lesson=${lessonId ?? "-"}`);
  if (!lessonId) process.exit(1);
  await new Promise((r) => setTimeout(r, 3000));
}
if (!lessonId) {
  console.error("يلزم: --lesson <id> أو --generate '<meta>'");
  process.exit(2);
}

const l = await fetch(`${BASE}/api/lessons/${lessonId}`, { headers: H });
const lj = await l.json();
check(l.status === 200, `جلب الدرس ${lessonId.slice(0, 8)}`, `HTTP ${l.status}`);
const resLP = (lj.resources || []).find((r) => r.type === "lesson_plan");
const content = resLP?.content;
const dm = content?.dailyMemo;
check(!!dm, "dailyMemo موجود");

/* قاعدة PR-8: إن طُبعت الجزئية في خانة الانطلاق فلا قائمة جزئيات متسربة */
const entryHasPartial = (dm?.entrySituation || "").includes("الوضعية الجزئية:");
if (entryHasPartial)
  check((dm?.partialSituations ?? []).length === 0, "PR-8: بلا تسريب partialSituations مع جزئية KB", `len=${(dm?.partialSituations ?? []).length}`);

/* قاعدة PR-8 (كما في kb-memo.test.ts): لا تسريب قائمة «المفاهيم:» داخل التعريف */
const kt = content?.keyTerms || [];
const bad = kt.filter((t) => (t.definition || "").startsWith("المفاهيم:"));
check(bad.length === 0, `PR-8: تعريفات سليمة (${kt.length} مصطلحًا)`, bad.map((b) => b.term).join(", "));

/* تصدير DOCX: نهائي ثم مسودة عند البوابة التصميمية */
if (resLP?.id) {
  const tmp = path.join(os.tmpdir(), `nibras-verify-${Date.now()}.docx`);
  let d = await fetch(`${BASE}/api/export/docx/lesson_plan/${resLP.id}`, { headers: H });
  let mode = "نهائي";
  if (d.status === 403) {
    d = await fetch(`${BASE}/api/export/docx/lesson_plan/${resLP.id}?draft=1`, { headers: H });
    mode = "مسودة (بوابة تصميمية)";
  }
  check(d.status === 200, `تصدير DOCX (${mode})`, `HTTP ${d.status}`);
  if (d.status === 200) {
    fs.writeFileSync(tmp, Buffer.from(await d.arrayBuffer()));
    const xml = execSync(`unzip -p ${tmp} word/document.xml`).toString("utf8");
    /* التسريب = ازدواج: جزئية مطبوعة في الانطلاق + قائمة جزئيات في الوثيقة.
       بلا جزئية في الانطلاق القائمة هي الموضع الشرعي فلا تُعد تسريبًا. */
    if (entryHasPartial) {
      check(!xml.includes("الوضعيات المشكلة الجزئية"), "DOCX: بلا كتلة الوضعيات الجزئية المتسربة");
      check(xml.includes("الوضعية الجزئية"), "DOCX: الجزئية الحقيقية مطبوعة");
    } else {
      check(true, "DOCX: لا ازدواج (الانطلاق بلا جزئية KB والقائمة موضعها الشرعي)");
    }
    fs.rmSync(tmp, { force: true });
  }
}

if (MATRIX) {
  const TYPES = ["active_card", "mind_map", "activities", "assessment", "rubric"];
  for (const t of TYPES) {
    const r = await fetch(`${BASE}/api/lessons/${lessonId}/resource/${t}`, {
      method: "POST",
      headers: { ...H, "Content-Type": "application/json" },
      body: "{}",
    });
    check(r.status === 200, `صرف كسول ${t}`, `HTTP ${r.status}`);
  }
  const l2 = await fetch(`${BASE}/api/lessons/${lessonId}`, { headers: H });
  const ids = Object.fromEntries(((await l2.json()).resources || []).map((r) => [r.type, r.id]));
  for (const t of ["lesson_plan", ...TYPES]) {
    if (!ids[t]) { check(false, `تصدير ${t}`, "لا مورد"); continue; }
    let d = await fetch(`${BASE}/api/export/docx/${t}/${ids[t]}`, { headers: H });
    let mode = "نهائي";
    if (d.status === 403) {
      d = await fetch(`${BASE}/api/export/docx/${t}/${ids[t]}?draft=1`, { headers: H });
      mode = "مسودة";
    }
    check(d.status === 200, `تصدير DOCX ${t} (${mode})`, `HTTP ${d.status}`);
  }
  const z = await fetch(`${BASE}/api/export/zip`, {
    method: "POST",
    headers: { ...H, "Content-Type": "application/json" },
    body: JSON.stringify({ lessonIds: [lessonId] }),
  });
  check(z.status === 200, "تصدير ZIP", `HTTP ${z.status}`);
}

console.log(failed === 0 ? "\n✅ التحقق الحي: كل الفحوص ناجحة" : `\n❌ التحقق الحي: ${failed} فحصًا فاشلًا`);
process.exit(failed === 0 ? 0 : 1);
