import { cache } from "react";
import { createServerClient, isSupabaseConfigured } from "@/lib/data/supabase/client";
import { createSupabaseRepository } from "@/lib/data/supabase/repository";
import { localRepository } from "@/lib/data/local/repository";
import { ensureSeed } from "@/lib/data/local/repository";
import type { DataRepository } from "./types";

/**
 * حل المستودع الحالي: Supabase عند توفر الإعدادات، وإلا المستودع المحلي.
 * cache() من React يوحّد الاستدعاء داخل الطلب نفسه (جلسة + بيانات بلا عميلين).
 */
let localSeeded = false;

export const getRepository = cache(async (): Promise<DataRepository> => {
  if (isSupabaseConfigured()) {
    const client = await createServerClient();
    if (client) return createSupabaseRepository(client);
  }
  if (!localSeeded) {
    await ensureSeed();
    localSeeded = true;
  }
  return localRepository;
});

export type { DataRepository } from "./types";
