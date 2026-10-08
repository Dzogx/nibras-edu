/* ============================================================
 * تجهيز حساب التدقيق الخارجي — لأدوات الاختبار السحابية (TestSprite وأمثالها)
 *
 * لماذا حساب خاص؟ لأن الأداة السحابية تزحف وتضغط وتجرّب كل زر:
 *   1) لا يجوز أن تلمس حساب عرض الخبير (يُقدَّم لخبير بشري نظيفًا).
 *   2) لا يجوز أن تلمس حساب الأستاذ الحقيقي.
 *   3) يجب أن تكون بياناتها قابلة للمسح دفعة واحدة بعد التجربة.
 *
 * ما يفعله السكربت (كله عبر الواجهات العامة + service_role للملف الشخصي):
 *   1. إنشاء الحساب (مؤكد البريد) أو إعادة تعيين كلمته المرور إن كان موجودًا
 *   2. دخول التطبيق → بناء صف الملف الشخصي
 *   3. تسمية الحساب ووسمه externalAudit (لا يغيّر أي سلوك في الواجهة)
 *   4. تحميل الجدول الأسبوعي للأستاذ (18 حصة) عبر PUT /api/timetable
 *   5. توليد حزمتَي درس بالمحرك المحلي (engine=local) → بلا استهلاك ذكاء اصطناعي
 *   6. قياس: /api/health + عدد الدروس + عدد الحصص + أول درس
 *
 * الاستعمال:
 *   node --experimental-strip-types scripts/seed-external-qa.mts \
 *     --email qa3.sprite@nibras-edu.dz --pass '...' [--timetable /home/user/جدول-الأستاذ-الأسبوعي.json]
 * ============================================================ */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const E: Record<string, string> = {};
for (const line of readFileSync(resolve(process.cwd(), ".env.local"), "utf8").split("\n")) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/);
  if (m) E[m[1]!] = m[2]!.trim().replace(/^"|"$/g, "");
}

const arg = (name: string, dflt = ""): string => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] ?? dflt : dflt;
};

const APP = (arg("app") || "https://nibras-edu.vercel.app").replace(/\/$/, "");
const EMAIL = arg("email");
const PASS = arg("pass");
const PACKAGES = Number(arg("packages", "2"));
const TIMETABLE_FILE = arg("timetable", "/home/user/جدول-الأستاذ-الأسبوعي.json");
const URL_BASE = E.NEXT_PUBLIC_SUPABASE_URL!;
const SERVICE = E.SUPABASE_SERVICE_ROLE_KEY!;

if (!EMAIL || !PASS || !URL_BASE || !SERVICE) {
  console.error("يلزم: --email --pass، ومتغيرات NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY في .env.local");
  process.exit(2);
}

const adminHeaders = { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, "Content-Type": "application/json" };
let failed = 0;
const check = (ok: boolean, label: string, extra = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "  ✓" : "  ✗"} ${label}${extra ? ` — ${extra}` : ""}`);
};

console.log(`\n=== تجهيز حساب التدقيق الخارجي: ${EMAIL} على ${APP} ===`);

/* 1) إنشاء الحساب أو إعادة تعيين كلمة المرور */
const created = await fetch(`${URL_BASE}/auth/v1/admin/users`, {
  method: "POST",
  headers: adminHeaders,
  body: JSON.stringify({ email: EMAIL, password: PASS, email_confirm: true }),
});
let userId = "";
if (created.status === 200 || created.status === 201) {
  const j = (await created.json()) as { id?: string };
  userId = j.id ?? "";
  check(true, "أُنشئ الحساب", userId);
} else if (created.status === 422) {
  const list = await fetch(`${URL_BASE}/auth/v1/admin/users?per_page=200`, { headers: adminHeaders });
  const j = (await list.json()) as { users?: { id: string; email?: string }[] };
  userId = (j.users ?? []).find((u) => (u.email ?? "").toLowerCase() === EMAIL.toLowerCase())?.id ?? "";
  const upd = await fetch(`${URL_BASE}/auth/v1/admin/users/${userId}`, {
    method: "PUT",
    headers: adminHeaders,
    body: JSON.stringify({ password: PASS, email_confirm: true }),
  });
  check(upd.status === 200, "الحساب موجود — أُعيد تعيين كلمة المرور", `HTTP ${upd.status}`);
} else {
  check(false, "إنشاء الحساب", `HTTP ${created.status} ${(await created.text()).slice(0, 140)}`);
}

/* 2) دخول التطبيق */
const login = await fetch(`${APP}/api/auth/login`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ email: EMAIL, password: PASS }),
});
const cookie = (login.headers.getSetCookie?.() ?? []).map((c) => c.split(";")[0]).join("; ");
check(login.status === 200, "دخول التطبيق", `HTTP ${login.status}`);
if (login.status !== 200) process.exit(1);
const H = { cookie, "Content-Type": "application/json" };

const me = (await (await fetch(`${APP}/api/auth/me`, { headers: H })).json()) as {
  user?: { id?: string };
  id?: string;
};
userId = me?.user?.id ?? me?.id ?? userId;
check(Boolean(userId), "معرّف المستخدم", userId);

/* 3) الاسم + الوسم (وسم وصفي فقط — لا يغيّر سلوك الواجهة) */
const prof = await fetch(`${APP}/api/auth/profile`, {
  method: "PATCH",
  headers: H,
  body: JSON.stringify({
    fullName: "حساب التدقيق الخارجي",
    school: "متوسطة الشهيد العربي بن مهدي - ورقلة",
    wilaya: "ورقلة",
    country: "الجزائر",
    levels: ["السنة الرابعة متوسط", "السنة الثانية متوسط"],
    subjects: ["التاريخ", "الجغرافيا", "التربية المدنية"],
  }),
});
check(prof.status === 200 || prof.status === 204, "تحديث الملف الشخصي", `HTTP ${prof.status}`);

const sel = await fetch(`${URL_BASE}/rest/v1/profiles?id=eq.${userId}&select=id,settings`, { headers: adminHeaders });
const rows = (await sel.json()) as { id: string; settings: Record<string, unknown> | null }[];
if (rows.length) {
  const settings = {
    ...(rows[0]!.settings ?? {}),
    externalAudit: { tool: "TestSprite", purpose: "تدقيق اختباري خارجي", since: new Date().toISOString().slice(0, 10) },
  };
  const patch = await fetch(`${URL_BASE}/rest/v1/profiles?id=eq.${userId}`, {
    method: "PATCH",
    headers: { ...adminHeaders, Prefer: "return=minimal" },
    body: JSON.stringify({ settings }),
  });
  check(patch.status === 204 || patch.status === 200, "وسم externalAudit", `HTTP ${patch.status}`);
} else {
  check(false, "صف الملف الشخصي غير موجود");
}

/* 4) الجدول الأسبوعي */
try {
  const tt = JSON.parse(readFileSync(TIMETABLE_FILE, "utf8"));
  const put = await fetch(`${APP}/api/timetable`, { method: "PUT", headers: H, body: JSON.stringify(tt) });
  check(put.status === 200, "حفظ الجدول الأسبوعي", `HTTP ${put.status} · ${tt.slots?.length ?? 0} حصة`);
  const got = (await (await fetch(`${APP}/api/timetable`, { headers: H })).json()) as {
    timetable?: { slots?: unknown[] };
  };
  check((got.timetable?.slots?.length ?? 0) === (tt.slots?.length ?? 0), "قراءة الجدول مطابقة", `${got.timetable?.slots?.length ?? 0} حصة`);
} catch (e) {
  check(false, "الجدول الأسبوعي", String(e).slice(0, 120));
}

/* 5) حزمتا درس بالمحرك المحلي (بلا ذكاء اصطناعي) */
const PACKS = [
  {
    meta: {
      country: "الجزائر", cycle: "التعليم المتوسط", level: "السنة الرابعة متوسط",
      subject: "التاريخ", unit: "التاريخ الوطني", title: "مراحل الثورة التحريرية",
      durationMin: 60, learnerCount: 32, region: "ورقلة",
    },
  },
  {
    meta: {
      country: "الجزائر", cycle: "التعليم المتوسط", level: "السنة الثانية متوسط",
      subject: "الجغرافيا", unit: "المجال الجغرافي", title: "موقع الجزائر وأهميته",
      durationMin: 60, learnerCount: 30, region: "ورقلة",
    },
  },
];
const lessonIds: string[] = [];
for (let i = 0; i < Math.min(PACKAGES, PACKS.length); i++) {
  const started = Date.now();
  const res = await fetch(`${APP}/api/generate/package`, {
    method: "POST",
    headers: H,
    body: JSON.stringify({ ...PACKS[i], engine: "local", lazy: true }),
  });
  const text = await res.text();
  const done = text.match(/"type":"done"[^\n]*?"lessonId":"([^"]+)"/) ?? text.match(/"lessonId":"([^"]+)"/);
  const id = done?.[1] ?? "";
  if (id) lessonIds.push(id);
  check(res.status === 200 && Boolean(id), `الحزمة ${i + 1} (محرك محلي)`, `HTTP ${res.status} · ${((Date.now() - started) / 1000).toFixed(1)}ث · ${id || "بلا معرّف"}`);
}

/* 6) القياس النهائي */
const health = (await (await fetch(`${APP}/api/health`)).json()) as { status?: string; database?: string };
check(health.status === "ok" && health.database === "ok", "صحة المنصة", `${health.status}/${health.database}`);
const lessons = (await (await fetch(`${APP}/api/lessons`, { headers: H })).json()) as
  | { lessons?: { id: string; title?: string }[] }
  | { id: string }[];
const list = Array.isArray(lessons) ? lessons : lessons.lessons ?? [];
check(list.length >= lessonIds.length, "دروسي", `${list.length} درس`);

console.log(`\n--- بطاقة الحساب (تُلصق في TestSprite) ---`);
console.log(`URL       : ${APP}/login`);
console.log(`البريد    : ${EMAIL}`);
console.log(`كلمة المرور: ${PASS}`);
console.log(`المعرّف   : ${userId}`);
console.log(`الدروس    : ${lessonIds.join(" , ") || "—"}`);
console.log(`\nالنتيجة: ${failed === 0 ? "نجح التجهيز كاملًا" : `${failed} إخفاق(ات)`}`);
process.exit(failed === 0 ? 0 : 1);
