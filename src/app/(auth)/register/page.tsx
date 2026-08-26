"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { FieldError, Input, Label, Select } from "@/components/ui/form-controls";
import { useToast } from "@/components/ui/toast";
import { useAuthStore } from "@/stores/auth";
import { ApiClientError } from "@/lib/api-client";

const countries = ["الجزائر", "المغرب", "تونس", "موريتانيا", "السعودية", "الإمارات", "مصر", "الأردن", "أخرى"];

export default function RegisterPage() {
  const router = useRouter();
  const { register } = useAuthStore();
  const { push } = useToast();
  const [form, setForm] = React.useState({
    fullName: "",
    email: "",
    password: "",
    country: "الجزائر",
  });
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [loading, setLoading] = React.useState(false);

  function validate(): boolean {
    const next: Record<string, string> = {};
    if (form.fullName.trim().length < 3) next.fullName = "الاسم الكامل مطلوب (3 أحرف على الأقل).";
    if (!/^\S+@\S+\.\S+$/.test(form.email)) next.email = "بريد إلكتروني غير صالح.";
    if (form.password.length < 8) next.password = "كلمة المرور 8 أحرف على الأقل.";
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    try {
      await register(form);
      push({ tone: "success", title: "تم إنشاء حسابك بنجاح 🎉", description: "لنبدأ بإعداد أول حزمة تعليمية." });
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setErrors({
        form: err instanceof ApiClientError ? err.message : "تعذّر إنشاء الحساب. حاول مرة أخرى.",
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="w-full max-w-md">
      <CardContent className="p-8">
        <div className="mb-6 flex flex-col items-center gap-2 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
            <Sparkles className="size-7" aria-hidden />
          </span>
          <h1 className="text-2xl font-black text-ink-900">إنشاء حساب جديد</h1>
          <p className="text-sm text-ink-500">ابدأ رحلتك في إعداد الحزم التعليمية</p>
        </div>

        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div>
            <Label htmlFor="fullName" required>الاسم الكامل</Label>
            <Input
              id="fullName"
              autoComplete="name"
              placeholder="مثال: الأستاذ محمد بن عمر"
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            />
            <FieldError message={errors.fullName} />
          </div>
          <div>
            <Label htmlFor="email" required>البريد الإلكتروني</Label>
            <Input
              id="email"
              type="email"
              dir="ltr"
              autoComplete="email"
              placeholder="teacher@example.com"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
            <FieldError message={errors.email} />
          </div>
          <div>
            <Label htmlFor="password" required>كلمة المرور</Label>
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              placeholder="8 أحرف على الأقل"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
            <FieldError message={errors.password} />
          </div>
          <div>
            <Label htmlFor="country">الدولة</Label>
            <Select
              id="country"
              value={form.country}
              onChange={(e) => setForm({ ...form, country: e.target.value })}
            >
              {countries.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </Select>
          </div>
          <FieldError message={errors.form} />
          <Button type="submit" className="w-full" loading={loading}>
            إنشاء الحساب
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-ink-500">
          لديك حساب بالفعل؟{" "}
          <Link href="/login" className="font-semibold text-brand-700 hover:underline">
            تسجيل الدخول
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
