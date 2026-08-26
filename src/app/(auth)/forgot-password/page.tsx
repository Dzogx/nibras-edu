"use client";

import * as React from "react";
import Link from "next/link";
import { KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { FieldError, Input, Label } from "@/components/ui/form-controls";
import { api, ApiClientError } from "@/lib/api-client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<{ message: string; resetToken?: string | null } | null>(null);
  const [loading, setLoading] = React.useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setResult(null);
    setLoading(true);
    try {
      const data = await api<{ message: string; resetToken?: string | null }>("/api/auth/forgot", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      setResult(data);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "تعذّر إرسال الطلب.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="w-full max-w-md">
      <CardContent className="p-8">
        <div className="mb-6 flex flex-col items-center gap-2 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
            <KeyRound className="size-7" aria-hidden />
          </span>
          <h1 className="text-2xl font-black text-ink-900">استعادة كلمة المرور</h1>
          <p className="text-sm text-ink-500">أدخل بريدك الإلكتروني وسنرسل لك رابط إعادة التعيين</p>
        </div>

        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div>
            <Label htmlFor="email" required>البريد الإلكتروني</Label>
            <Input
              id="email"
              type="email"
              dir="ltr"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <FieldError message={error ?? undefined} />
          </div>
          <Button type="submit" className="w-full" loading={loading}>
            إرسال رابط الاستعادة
          </Button>
        </form>

        {result ? (
          <div className="mt-4 space-y-3 rounded-xl border border-brand-200 bg-brand-50 p-4">
            <p className="text-sm font-semibold text-brand-900">{result.message}</p>
            {result.resetToken ? (
              <Link
                href={`/reset-password?token=${encodeURIComponent(result.resetToken)}`}
                className="block break-all rounded-lg bg-white p-2 text-xs font-bold text-brand-700 underline underline-offset-4"
              >
                رابط إعادة التعيين (وضع تجريبي): /reset-password?token=…
              </Link>
            ) : null}
          </div>
        ) : null}

        <p className="mt-6 text-center text-sm text-ink-500">
          <Link href="/login" className="font-semibold text-brand-700 hover:underline">
            العودة لتسجيل الدخول
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
