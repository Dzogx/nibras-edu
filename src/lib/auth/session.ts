import { cookies, headers } from "next/headers";
import { isSupabaseConfigured, createServerClient } from "@/lib/data/supabase/client";
import { localAuthProvider, SESSION_COOKIE } from "./providers/local";
import { createSupabaseAuthProvider } from "./providers/supabase";
import { getRepository } from "@/lib/data";

/**
 * طبقة المصادقة الموحدة — Supabase عند التهيئة، وإلا مصادقة محلية (تطوير).
 */

export interface SessionUser {
  id: string;
  email: string | null;
  fullName: string;
  /** الهوية المهنية من user_metadata (تُجمع عند التسجيل) */
  firstName?: string;
  lastName?: string;
  gender?: "m" | "f";
  wilaya?: string;
  school?: string;
  phone?: string;
  /** المستويات المسندة والمواد — من مسار دخول المؤسسة */
  levels?: string[];
  subjects?: string[];
}

export type AuthMode = "local" | "supabase";

export function currentAuthMode(): AuthMode {
  return isSupabaseConfigured() ? "supabase" : "local";
}

/**
 * جلب المستخدم الحالي — من كوكي الجلسة أو ترويسة Authorization
 * (الترويسة احتياط للبيئات المقيدة مثل المعاينة داخل إطارات sandbox).
 */
export async function getSessionUser(bearerToken?: string | null): Promise<SessionUser | null> {
  if (isSupabaseConfigured()) {
    const client = await createServerClient();
    if (!client) return null;
    const { data } = await client.auth.getUser();
    if (!data.user) return null;
    const repo = await getRepository();
    const profile = await repo.getProfile(data.user.id).catch(() => null);
    const meta = (data.user.user_metadata ?? {}) as Record<string, unknown>;
    return {
      id: data.user.id,
      email: data.user.email ?? null,
      fullName: profile?.fullName ?? (meta.full_name as string | undefined) ?? "",
      firstName: (meta.first_name as string | undefined) ?? undefined,
      lastName: (meta.last_name as string | undefined) ?? undefined,
      gender: meta.gender === "f" ? "f" : meta.gender === "m" ? "m" : undefined,
      wilaya: (meta.wilaya as string | undefined) ?? undefined,
      school: (meta.school as string | undefined) ?? undefined,
      phone: (meta.phone as string | undefined) ?? undefined,
      levels: Array.isArray(meta.levels) ? (meta.levels as string[]) : undefined,
      subjects: Array.isArray(meta.subjects) ? (meta.subjects as string[]) : undefined,
    };
  }

  let token: string | undefined = bearerToken ?? undefined;
  if (!token) {
    const cookieStore = await cookies();
    token = cookieStore.get(SESSION_COOKIE)?.value;
  }
  if (!token) return null;
  return localAuthProvider.getUserByToken(token);
}

/** نسخة لاستدعاءات API — تقرأ الترويسة من الطلب */
export async function getSessionUserFromRequest(request: Request): Promise<SessionUser | null> {
  const authHeader = request.headers.get("authorization");
  const bearer = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;
  return getSessionUser(bearer);
}

export class UnauthorizedError extends Error {
  constructor() {
    super("الجلسة منتهية — سجّل الدخول من جديد.");
    this.name = "UnauthorizedError";
  }
}

export async function requireUser(request?: Request): Promise<SessionUser> {
  const user = request ? await getSessionUserFromRequest(request) : await getSessionUser();
  if (!user) throw new UnauthorizedError();
  return user;
}

export const localAuth = localAuthProvider;

export async function getSupabaseAuth() {
  if (!isSupabaseConfigured()) return null;
  const client = await createServerClient();
  return client ? createSupabaseAuthProvider(client) : null;
}

/** أصل الطلب الحالي (لتوجيه روابط إعادة التعيين) */
export async function getOrigin(): Promise<string> {
  const headerList = await headers();
  const host = headerList.get("x-forwarded-host") ?? headerList.get("host") ?? "localhost:3000";
  const proto = headerList.get("x-forwarded-proto") ?? (host.includes("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}
