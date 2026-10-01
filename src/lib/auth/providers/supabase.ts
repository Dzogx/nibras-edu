import type { SupabaseClient } from "@supabase/supabase-js";
import { BadRequestError } from "@/lib/api-helpers";

/**
 * مزود المصادقة عبر Supabase Auth — يُستعمل عندما تكون الإعدادات مضبوطة.
 */
export function createSupabaseAuthProvider(client: SupabaseClient) {
  return {
    kind: "supabase" as const,

    async register(input: {
      firstName: string;
      lastName: string;
      gender: "m" | "f";
      wilaya: string;
      school: string;
      phone: string;
      email: string;
      password: string;
      country: string;
      language: "ar" | "fr" | "en";
    }) {
      const fullName = `${input.firstName} ${input.lastName}`.trim();
      const { data, error } = await client.auth.signUp({
        email: input.email,
        password: input.password,
        options: {
          data: {
            full_name: fullName,
            first_name: input.firstName,
            last_name: input.lastName,
            gender: input.gender,
            wilaya: input.wilaya,
            school: input.school,
            phone: input.phone,
            country: input.country,
            language: input.language,
          },
        },
      });
      if (error) throw new Error(mapAuthError(error.message));
      if (!data.session && data.user) {
        throw new BadRequestError("تم إنشاء الحساب. أكِّد بريدك الإلكتروني ثم سجّل الدخول.");
      }
      return {
        id: data.user!.id,
        email: data.user!.email ?? input.email,
        fullName,
        firstName: input.firstName,
        lastName: input.lastName,
        gender: input.gender,
        wilaya: input.wilaya,
        school: input.school,
        phone: input.phone,
      };
    },

    async login(input: { email: string; password: string }) {
      const { data, error } = await client.auth.signInWithPassword({
        email: input.email,
        password: input.password,
      });
      if (error) throw new Error(mapAuthError(error.message));
      const meta = data.user!.user_metadata as Record<string, unknown>;
      return {
        id: data.user!.id,
        email: data.user!.email ?? input.email,
        fullName: (meta.full_name as string | undefined) ?? "",
        firstName: (meta.first_name as string | undefined) ?? undefined,
        lastName: (meta.last_name as string | undefined) ?? undefined,
        gender: meta.gender === "f" ? "f" : meta.gender === "m" ? "m" : undefined,
        wilaya: (meta.wilaya as string | undefined) ?? undefined,
        school: (meta.school as string | undefined) ?? undefined,
        phone: (meta.phone as string | undefined) ?? undefined,
      };
    },

    async logout() {
      await client.auth.signOut();
    },

    async requestPasswordReset(email: string, redirectTo: string) {
      const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo });
      if (error) throw new Error(mapAuthError(error.message));
    },

    async updatePassword(newPassword: string) {
      const { error } = await client.auth.updateUser({ password: newPassword });
      if (error) throw new Error(mapAuthError(error.message));
    },

    /** تحديث بيانات user_metadata (الاسم واللقب والجنس والولاية والمؤسسة والهاتف) */
    async updateMetadata(data: {
      fullName?: string;
      firstName?: string;
      lastName?: string;
      gender?: "m" | "f";
      wilaya?: string;
      school?: string;
      phone?: string;
    }) {
      const payload: Record<string, unknown> = {};
      if (data.fullName !== undefined) payload.full_name = data.fullName;
      if (data.firstName !== undefined) payload.first_name = data.firstName;
      if (data.lastName !== undefined) payload.last_name = data.lastName;
      if (data.gender !== undefined) payload.gender = data.gender;
      if (data.wilaya !== undefined) payload.wilaya = data.wilaya;
      if (data.school !== undefined) payload.school = data.school;
      if (data.phone !== undefined) payload.phone = data.phone;
      const { error } = await client.auth.updateUser({ data: payload });
      if (error) throw new Error(mapAuthError(error.message));
    },

    /** PKCE: تبادل رمز البريد بجلسة (المتحقق في كوكي الطلب) ثم تعيين كلمة المرور */
    async exchangeCodeAndSetPassword(code: string, newPassword: string) {
      const { error: exchangeError } = await client.auth.exchangeCodeForSession(code);
      if (exchangeError) throw new Error(mapRecoveryError(exchangeError.message));
      const { error: updateError } = await client.auth.updateUser({ password: newPassword });
      if (updateError) throw new Error(mapAuthError(updateError.message));
    },
  };
}

function mapRecoveryError(message: string): string {
  if (/code verifier should be non-empty|invalid request: both auth/i.test(message)) {
    return "انتهت صلاحية الرابط أو فُتح من متصفح مختلف — اطلب رابطًا جديدًا من صفحة الاستعادة.";
  }
  if (/invalid grant|expired/i.test(message)) {
    return "انتهت صلاحية الرابط — اطلب رابطًا جديدًا من صفحة الاستعادة.";
  }
  return "تعذّر التحقق من رابط الاستعادة — اطلب رابطًا جديدًا.";
}

function mapAuthError(message: string): string {
  if (/invalid login credentials/i.test(message)) {
    return "البريد الإلكتروني أو كلمة المرور غير صحيحة.";
  }
  if (/email not confirmed/i.test(message)) {
    return "بريدك غير مؤكَّد بعد — افتح رابط التأكيد الوارد في بريدك ثم أعد تسجيل الدخول.";
  }
  if (/already registered/i.test(message)) {
    return "هذا البريد الإلكتروني مسجَّل مسبقًا.";
  }
  if (/rate limit/i.test(message)) {
    return "تم تجاوز حد رسائل التحقق مؤقتًا — انتظر دقائق ثم أعد المحاولة.";
  }
  if (/password/i.test(message) && /at least/i.test(message)) {
    return "كلمة المرور ضعيفة — اختر كلمة مرور أقوى.";
  }
  return `تعذّرت عملية المصادقة: ${message}`;
}
