/**
 * W12 — تنظيف طارئ لمستخدمي اختبارات التكامل اليتامى.
 *
 * يُستعمل فقط عندما تفشل دورة حياة Vitest الطبيعية (مثلًا قُتل
 * العامل قبل `afterAll`). يعمل بنفس حارس البيئة
 * (`assertW12Environment`): بلا بوابة `W12_SUPABASE_INTEGRATION=1`
 * وبلا إثبات هوية المشروع المرحلي يرفض العمل قبل أي طلب شبكي.
 *
 * النطاق الصارم: عناوين تبدأ بـ`w12.integration.` فقط.
 * المخرج: عدّادات فقط (بلا عناوين ولا معرّفات في السجل).
 *
 * التشغيل (يدوي/CI):
 *   npx tsx --env-file=.env.local scripts/w12-cleanup-test-users.ts
 */
import { createClient } from "@supabase/supabase-js";
import { assertW12Environment } from "../src/lib/data/supabase/w12-integration/guard";

const EMAIL_PREFIX = "w12.integration.";

async function main(): Promise<void> {
  const config = assertW12Environment();
  const admin = createClient(config.url, config.serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  let deleted = 0;
  let failures = 0;
  let page = 1;
  const perPage = 100;

  for (;;) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage });
    if (error) throw new Error(`W12_CLEANUP_LIST_FAILED: ${error.message}`);
    const users = data.users ?? [];
    if (users.length === 0) break;

    for (const user of users) {
      if (!user.email?.startsWith(EMAIL_PREFIX)) continue;
      try {
        const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);
        if (deleteError) failures += 1;
        else deleted += 1;
      } catch {
        failures += 1;
      }
    }
    if (users.length < perPage) break;
    page += 1;
  }

  console.log(`W12 cleanup: deleted=${deleted} failures=${failures}`);
  if (failures > 0) process.exitCode = 1;
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : "W12 cleanup failed");
  process.exitCode = 1;
});
