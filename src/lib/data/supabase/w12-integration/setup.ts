import { randomBytes, randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { createSupabaseRepository } from "../repository";
import type { DataRepository } from "../../types";
import { assertW12Environment, type W12Config } from "./guard";

/**
 * W12 — سياق اختبارات التكامل: مستخدما اختبار مستقلان حقيقيان
 * في Supabase المرحلية، بعميلَي JWT منفصلين (RLS يعمل فعليًا)،
 * ومستودع حقيقي (`createSupabaseRepository`) لكلٍّ منهما.
 *
 * الترتيب إلزامي: `assertW12Environment` يعمل **قبل** إنشاء أي
 * عميل وقبل أي كتابة؛ إن فشل الحارس لا يُرسَل أي طلب شبكي إطلاقًا.
 * كلمات المرور تُولَّد عشوائيًا لكل تشغيل ولا تُسجَّل ولا تُحفظ.
 * التنظيف يحذف مستخدمَي الاختبار كاملَين (FKs بحذف متسلسل تبعًا
 * لهما) ويُستدعى من `afterAll` حتى عند فشل الاختبارات.
 */
export interface W12UserContext {
  id: string;
  email: string;
  client: SupabaseClient;
  repo: DataRepository;
}

export interface W12CleanupResult {
  deleted: number;
  failures: number;
}

export interface W12Context {
  config: W12Config;
  runId: string;
  admin: SupabaseClient;
  userA: W12UserContext;
  userB: W12UserContext;
  anonClient: SupabaseClient;
  cleanup(): Promise<W12CleanupResult>;
}

function randomPassword(): string {
  return `W12!${randomBytes(18).toString("base64url")}`;
}

export async function createW12Context(): Promise<W12Context> {
  const config = assertW12Environment();

  const runId = `${Date.now().toString(36)}-${randomUUID().slice(0, 8)}`;
  const admin = createClient(config.url, config.serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const createdIds: string[] = [];

  async function cleanupCreated(): Promise<W12CleanupResult> {
    let deleted = 0;
    let failures = 0;
    for (const id of createdIds) {
      try {
        const { error } = await admin.auth.admin.deleteUser(id);
        if (error) failures += 1;
        else deleted += 1;
      } catch {
        failures += 1;
      }
    }
    return { deleted, failures };
  }

  async function makeUser(label: "a" | "b"): Promise<W12UserContext> {
    const email = `w12.integration.${label}.${runId}@example.com`;
    const password = randomPassword();
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: `W12 Integration ${label.toUpperCase()}`, w12_run_id: runId },
    });
    if (error || !data.user) {
      throw new Error(
        `W12_GUARD_USER_CREATE_FAILED (${label}): ${error?.message ?? "unknown error"}`
      );
    }
    createdIds.push(data.user.id);

    const client = createClient(config.url, config.anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: session, error: signInError } = await client.auth.signInWithPassword({
      email,
      password,
    });
    if (signInError || !session.user || session.user.id !== data.user.id) {
      throw new Error(
        `W12_GUARD_USER_SIGNIN_FAILED (${label}): ${signInError?.message ?? "identity mismatch"}`
      );
    }

    return {
      id: data.user.id,
      email,
      client,
      repo: createSupabaseRepository(client),
    };
  }

  let userA!: W12UserContext;
  let userB!: W12UserContext;
  try {
    userA = await makeUser("a");
    userB = await makeUser("b");
  } catch (e) {
    // فشل جزئي في الإنشاء: نظّف ما أُنشئ قبل إعادة الرمي — لا مستخدمين يتامى
    await cleanupCreated();
    throw e;
  }

  const anonClient = createClient(config.url, config.anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  return {
    config,
    runId,
    admin,
    userA,
    userB,
    anonClient,
    cleanup: cleanupCreated,
  };
}
