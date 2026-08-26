"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { GraduationCap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { FieldError, Input, Label } from "@/components/ui/form-controls";
import { useToast } from "@/components/ui/toast";
import { useAuthStore } from "@/stores/auth";
import { ApiClientError } from "@/lib/api-client";

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuthStore();
  const { push } = useToast();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await login(email, password);
      push({ tone: "success", title: "مرحبًا بعودتك!" });
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "تعذّر تسجيل الدخول. حاول مرة أخرى.");
    } finally {
      setLoading(false);
    }
  }

  function demoLogin() {
    setEmail("demo@nibras-edu.local");
    setPassword("Demo1234!");
  }

  return (
    <Card className="w-full max-w-md">
      <CardContent className="p-8">
        <div className="mb-6 flex flex-col items-center gap-2 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
            <GraduationCap className="size-7" aria-hidden />
          </span>
          <h1 className="text-2xl font-black text-ink-900">تسجيل الدخول</h1>
          <p className="text-sm text-ink-500">مرحبًا بعودتك إلى نبراس</p>
        </div>

        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div>
            <Label htmlFor="email" required>البريد الإلكتروني</Label>
            <Input
              id="email"
              type="email"
              dir="ltr"
              autoComplete="email"
              placeholder="teacher@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="password" required>كلمة المرور</Label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <FieldError message={error ?? undefined} />
          </div>
          <Button type="submit" className="w-full" loading={loading}>
            تسجيل الدخول
          </Button>
        </form>

        <div className="mt-4 rounded-xl border border-dashed border-brand-300 bg-brand-50 p-3 text-center">
          <p className="text-xs font-semibold text-brand-800">
            للتجربة السريعة: حساب تجريبي جاهز
          </p>
          <button
            type="button"
            onClick={demoLogin}
            className="mt-1 text-xs font-bold text-brand-700 underline underline-offset-4 hover:text-brand-900"
          >
            demo@nibras-edu.local / Demo1234! — اضغط للتعبئة
          </button>
        </div>

        <div className="mt-6 flex items-center justify-between text-sm">
          <Link href="/forgot-password" className="font-semibold text-brand-700 hover:underline">
            نسيت كلمة المرور؟
          </Link>
          <span className="text-ink-500">
            ليس لديك حساب؟{" "}
            <Link href="/register" className="font-semibold text-brand-700 hover:underline">
              إنشاء حساب
            </Link>
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
