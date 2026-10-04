/* ============================================================
 * استقبال فوج البيتا — إنشاء حساب مدعوّ ووسمه beta=true
 * الاستعمال:
 *   npx tsx scripts/beta-intake.ts --emails "a@x.dz,b@x.dz" --pass "كلمة-سر-موحدة"
 * يحتاج: SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY من .env.local
 * آمن لإعادة التشغيل: الحساب الموجود يُوسم دون إعادة إنشاء.
 * ============================================================ */
import { readFileSync } from "node:fs";

function env(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const src of [".env.local", "../.env.local"]) {
    try {
      for (const line of readFileSync(src, "utf8").split("\n")) {
        const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/);
        if (m) out[m[1]!] = m[2]!.trim().replace(/^"|"$/g, "");
      }
    } catch {
      /* ملف غير موجود — نكمل */
    }
  }
  return out;
}

const E = env();
const URL_BASE = E.SUPABASE_URL ?? E.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
const SERVICE = E.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
const APP = "https://nibras-edu.vercel.app";

function arg(name: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] ?? "" : "";
}

const emails = arg("emails").split(",").map((s) => s.trim()).filter(Boolean);
const password = arg("pass");
if (!emails.length || !password || !URL_BASE || !SERVICE) {
  console.error("يلزم: --emails + --pass، ومتغيرات SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY");
  process.exit(2);
}

const adminHeaders = {
  apikey: SERVICE,
  Authorization: `Bearer ${SERVICE}`,
  "Content-Type": "application/json",
};

for (const email of emails) {
  /* 1) إنشاء حساب مؤكد البريد (أو تجاهل إن موجود) */
  const created = await fetch(`${URL_BASE}/auth/v1/admin/users`, {
    method: "POST",
    headers: adminHeaders,
    body: JSON.stringify({ email, password, email_confirm: true }),
  });
  if (created.status === 200 || created.status === 201) {
    console.log(`✓ أُنشئ الحساب ${email}`);
  } else if (created.status === 422) {
    console.log(`· الحساب موجود أصلًا ${email}`);
  } else {
    console.error(`✗ إنشاء ${email}: HTTP ${created.status} ${(await created.text()).slice(0, 120)}`);
    continue;
  }

  /* 2) دخول التطبيق لبناء الملف الشخصي إن لم يوجد */
  const login = await fetch(`${APP}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (login.status !== 200) {
    console.error(`✗ دخول ${email}: HTTP ${login.status}`);
    continue;
  }
  const cookie = (login.headers.getSetCookie?.() ?? []).map((c) => c.split(";")[0]).join("; ");
  const me = await (await fetch(`${APP}/api/auth/me`, { headers: { cookie } })).json();
  const userId = me?.user?.id ?? me?.id;
  if (!userId) {
    console.error(`✗ معرّف المستخدم لـ${email} غير مقروء`);
    continue;
  }

  /* 3) وسم beta=true مع دمج الإعدادات القائمة */
  const sel = await fetch(`${URL_BASE}/rest/v1/profiles?id=eq.${userId}&select=id,settings`, {
    headers: adminHeaders,
  });
  const rows = (await sel.json()) as { id: string; settings: Record<string, unknown> | null }[];
  if (!rows.length) {
    console.error(`✗ لا صف ملف شخصي لـ${email}`);
    continue;
  }
  const settings = { ...(rows[0]!.settings ?? {}), beta: true };
  const patch = await fetch(`${URL_BASE}/rest/v1/profiles?id=eq.${userId}`, {
    method: "PATCH",
    headers: { ...adminHeaders, Prefer: "return=minimal" },
    body: JSON.stringify({ settings }),
  });
  console.log(patch.status === 204 ? `✓ وُسم ${email} بـ beta=true` : `✗ وسم ${email}: HTTP ${patch.status}`);
}
