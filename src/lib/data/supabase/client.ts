import { cache } from "react";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

/**
 * عملاء Supabase — تُستعمل فقط عندما تكون متغيرات البيئة مضبوطة.
 * المفاتيح لا تظهر في الواجهة أبدًا.
 */
export function isSupabaseConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

/** عميل خادم يحمل كوكيز المستخدم (RLS يعمل على هويته) — مرة واحدة في الطلب */
export const createServerClient = cache(async (): Promise<SupabaseClient | null> => {
  if (!isSupabaseConfigured()) return null;
  const { createServerClient: createSSR } = await import("@supabase/ssr");
  const cookieStore = await cookies();
  return createSSR(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet: { name: string; value: string; options?: Record<string, unknown> }[]) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options as never);
            });
          } catch {
            // استدعاء من Server Component — لا يمكن ضبط الكوكيز هنا
          }
        },
      },
    },
  );
});

/** عميل إداري (service role) — للبذور والاستيراد فقط، لا يُمرَّر للمستخدم */
export function createAdminClient(): SupabaseClient | null {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) return null;
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
}
