"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { FieldError, Input, Label } from "@/components/ui/form-controls";
import { useToast } from "@/components/ui/toast";
import { api, ApiClientError } from "@/lib/api-client";

export default function ResetPasswordPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { push } = useToast();
  const token = searchParams.get("token") ?? "";
  // Supabase PKCE: رابط البريد يصل بـ ?code= — لا بـ token
  const code = searchParams.get("code") ?? "";
  const hasValidLink = Boolean(token || code);
  const [password, setPassword] = React.useState("");
  const [confirm, setConfirm] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError("كلمة المرور 8 أحرف على الأقل.");
      return;
    }
    if (password !== confirm) {
      setError("كلمتا المرور غير متطابقتين.");
      return;
    }
    setLoading(true);
    try {
      await api("/api/auth/reset", {
        method: "POST",
        body: JSON.stringify({ token: token || undefined, code: code || undefined, password }),
      });
      push({ tone: "success", title: "تم تغيير كلمة المرور", description: "سجّل الدخول بكلمة المرور الجديدة." });
      router.push("/login");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "تعذّر تغيير كلمة المرور.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="w-full max-w-md">
      <CardContent className="p-8">
        <div className="mb-6 flex flex-col items-center gap-2 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
            <ShieldCheck className="size-7" aria-hidden />
          </span>
          <h1 className="text-2xl font-black text-ink-900">كلمة مرور جديدة</h1>
          <p className="text-sm text-ink-500">أدخل كلمة المرور الجديدة لحسابك</p>
        </div>

        {hasValidLink ? (
          <form onSubmit={onSubmit} className="space-y-4" noValidate>
            <div>
              <Label htmlFor="password" required>كلمة المرور الجديدة</Label>
              <Input
                id="password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="confirm" required>تأكيد كلمة المرور</Label>
              <Input
                id="confirm"
                type="password"
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                required
              />
              <FieldError message={error ?? undefined} />
            </div>
            <Button type="submit" className="w-full" loading={loading}>
              تغيير كلمة المرور
            </Button>
          </form>
        ) : (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <p className="font-semibold">رابط إعادة التعيين غير صالح.</p>
            <p className="mt-1 text-xs">
              في وضع Supabase يصل الرابط عبر بريدك الإلكتروني. في الوضع المحلي اطلب رابطًا جديدًا من صفحة الاستعادة.
            </p>
            <Link href="/forgot-password" className="mt-2 inline-block text-xs font-bold text-amber-800 underline">
              طلب رابط جديد
            </Link>
          </div>
        )}

        <p className="mt-6 text-center text-sm text-ink-500">
          <Link href="/login" className="font-semibold text-brand-700 hover:underline">
            العودة لتسجيل الدخول
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
