"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { NibrasLogo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { FieldError, Input, Label } from "@/components/ui/form-controls";
import { useToast } from "@/components/ui/toast";
import { useAuthStore, type AuthUser } from "@/stores/auth";
import { api, ApiClientError, setBearerToken } from "@/lib/api-client";

export default function LoginPage() {
  const router = useRouter();
  const { login, setUser } = useAuthStore();
  const [demoLoading, setDemoLoading] = React.useState(false);
  /* المسجّل الدخول لا يرى نموذج الدخول — لكن لا نزاحم تنقّل إرسال ناجح أبدًا */
  const user = useAuthStore((s) => s.user);
  const submitting = React.useRef(false);
  React.useEffect(() => {
    if (user && !submitting.current) router.replace("/today");
  }, [user, router]);
  const { push } = useToast();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);
  /* حارس الإماهة (كشفه تدقيق UX 2026-10-09): إرسال النموذج قبل اكتمال
     إماهة React يُرسل قيم الحالة الفارغة فترد الخادمة 400 «بريد غير صالح»
     برسالة مربكة. الزر معطّل في HTML الخادم حتى تُماهى الصفحة. */
  const [hydrated, setHydrated] = React.useState(false);
  React.useEffect(() => setHydrated(true), []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    submitting.current = true;
    setError(null);
    setLoading(true);
    try {
      await login(email, password);
      push({ tone: "success", title: "مرحبًا بعودتك!" });
      router.push("/today");
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "تعذّر تسجيل الدخول. حاول مرة أخرى.");
    } finally {
      setLoading(false);
    }
  }

  async function enterDemo() {
    submitting.current = true;
    setError(null);
    setDemoLoading(true);
    try {
      const data = await api<{ user: AuthUser; sessionToken?: string }>("/api/demo/login", { method: "POST" });
      if (data.sessionToken) setBearerToken(data.sessionToken);
      setUser(data.user);
      push({ tone: "success", title: "دخلت بحساب تجريبي", description: "بيانات وهمية معزولة — ليست قسمك الحقيقي." });
      router.push("/today");
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "تعذر فتح الحساب التجريبي.");
    } finally {
      setDemoLoading(false);
    }
  }

  return (
    <Card className="w-full max-w-md">
      <CardContent className="p-8">
        <div className="mb-6 flex flex-col items-center gap-3 text-center">
          <NibrasLogo height={46} />
          <h1 className="title-illumined text-3xl text-ink-900">تسجيل الدخول</h1>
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
          <Button type="submit" className="w-full" loading={loading} disabled={!hydrated || loading || demoLoading}>
            تسجيل الدخول
          </Button>
        </form>
        <Button
          type="button"
          variant="outline"
          className="mt-3 w-full"
          loading={demoLoading}
          disabled={!hydrated || loading || demoLoading}
          onClick={() => void enterDemo()}
        >
          دخول بحساب تجريبي
        </Button>
        <p className="mt-2 text-center text-[11px] leading-relaxed text-ink-500">
          حساب رملي ببيانات وهمية لتجربة المولّد والورقة والتصحيح — لا تضع فيه أسرار قسمك.
        </p>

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
