import { createServerClient, isSupabaseConfigured } from "@/lib/data/supabase/client";
import { createSupabaseRepository } from "@/lib/data/supabase/repository";
import { localRepository } from "@/lib/data/local/repository";
import { ensureSeed } from "@/lib/data/local/repository";
import type { DataRepository } from "./types";

/**
 * حل المستودع الحالي: Supabase عند توفر الإعدادات، وإلا المستودع المحلي.
 */
let localSeeded = false;

export async function getRepository(): Promise<DataRepository> {
  if (isSupabaseConfigured()) {
    const client = await createServerClient();
    if (client) return createSupabaseRepository(client);
  }
  if (!localSeeded) {
    await ensureSeed();
    localSeeded = true;
  }
  return localRepository;
}

export type { DataRepository } from "./types";
