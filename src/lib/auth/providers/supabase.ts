import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * مزود المصادقة عبر Supabase Auth — يُستعمل عندما تكون الإعدادات مضبوطة.
 */
export function createSupabaseAuthProvider(client: SupabaseClient) {
  return {
    kind: "supabase" as const,

    async register(input: {
      fullName: string;
      email: string;
      password: string;
      country: string;
      language: "ar" | "fr" | "en";
    }) {
      const { data, error } = await client.auth.signUp({
        email: input.email,
        password: input.password,
        options: {
          data: {
            full_name: input.fullName,
            country: input.country,
            language: input.language,
          },
        },
      });
      if (error) throw new Error(mapAuthError(error.message));
      if (!data.session && data.user) {
        throw new Error("تم إنشاء الحساب. أكِّد بريدك الإلكتروني ثم سجّل الدخول.");
      }
      return {
        id: data.user!.id,
        email: data.user!.email ?? input.email,
        fullName: input.fullName,
      };
    },

    async login(input: { email: string; password: string }) {
      const { data, error } = await client.auth.signInWithPassword({
        email: input.email,
        password: input.password,
      });
      if (error) throw new Error(mapAuthError(error.message));
      return {
        id: data.user!.id,
        email: data.user!.email ?? input.email,
        fullName: (data.user!.user_metadata?.full_name as string | undefined) ?? "",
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
  if (/already registered/i.test(message)) {
    return "هذا البريد الإلكتروني مسجَّل مسبقًا.";
  }
  if (/password/i.test(message) && /at least/i.test(message)) {
    return "كلمة المرور ضعيفة — اختر كلمة مرور أقوى.";
  }
  return `تعذّرت عملية المصادقة: ${message}`;
}
