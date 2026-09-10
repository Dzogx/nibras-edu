import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { isSupabaseConfigured } from "@/lib/data/supabase/client";
import { createSupabaseRepository } from "@/lib/data/supabase/repository";
import { getRepository } from "@/lib/data";
import type { DataRepository } from "@/lib/data/types";
import {
  getSessionUserFromRequest,
  UnauthorizedError,
  type SessionUser,
} from "@/lib/auth/session";

/**
 * مصادقة تطبيق الهاتف — ترويسة Authorization: Bearer <رمز وصول Supabase>.
 *
 * تختلف عن جلسة المتصفح (كوكيز): هنا ننشئ عميل Supabase مربوطًا برمز
 * المستخدم نفسه، فتعمل سياسات RLS على هويته مباشرة في كل الاستعلامات.
 */

export interface BearerAuthContext {
  user: SessionUser;
  repo: DataRepository;
}

/** استخراج رمز الحامل من ترويسة الطلب — أو null. */
export function bearerTokenOf(request: Request): string | null {
  const authHeader = request.headers.get("authorization");
  return authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;
}

/** عميل Supabase مربوط برمز المستخدم (RLS بهويته). */
export function createUserClient(accessToken: string): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      global: { headers: { Authorization: `Bearer ${accessToken}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    },
  );
}

/**
 * يتحقق من رمز الحامل ويعيد المستخدم مع مستودع بياناته.
 * في الوضع المحلي (تطوير) يسلك مسار الجلسة العادي نفسه.
 */
export async function requireUserFromBearer(
  request: Request,
): Promise<BearerAuthContext> {
  const token = bearerTokenOf(request);
  if (!token) throw new UnauthorizedError();

  if (isSupabaseConfigured()) {
    const client = createUserClient(token);
    if (!client) throw new UnauthorizedError();
    const { data, error } = await client.auth.getUser();
    if (error || !data.user) throw new UnauthorizedError();

    const repo = createSupabaseRepository(client);
    let fullName =
      (data.user.user_metadata?.full_name as string | undefined) ?? "";
    try {
      const profile = await repo.getProfile(data.user.id);
      fullName = profile?.fullName || fullName;
    } catch {
      /* بلا ملف شخصي — نكتفى بما في البيانات الوصفية */
    }
    return {
      user: {
        id: data.user.id,
        email: data.user.email ?? null,
        fullName,
      },
      repo,
    };
  }

  // الوضع المحلي (تطوير): نفس مسار الجلسة العادي.
  const user = await getSessionUserFromRequest(request);
  if (!user) throw new UnauthorizedError();
  return { user, repo: await getRepository() };
}
