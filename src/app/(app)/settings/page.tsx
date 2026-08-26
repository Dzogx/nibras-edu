"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Save, ShieldCheck, Sparkles, User } from "lucide-react";
import { api } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardContent, Progress } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/form-controls";
import { useToast } from "@/components/ui/toast";
import { useAuthStore } from "@/stores/auth";
import { localeNames, LOCALE_COOKIE, type Locale } from "@/i18n/config";
import type { DashboardStats } from "@/lib/data/types";

interface MeResponse {
  user: {
    id: string;
    email: string | null;
    fullName: string;
    country: string;
    language: string;
  } | null;
}

export default function SettingsPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { push } = useToast();
  const { user, init } = useAuthStore();
  const { data: meData } = useQuery({ queryKey: ["me"], queryFn: () => api<MeResponse>("/api/auth/me") });
  const { data: statsData } = useQuery({ queryKey: ["stats"], queryFn: () => api<{ stats: DashboardStats }>("/api/stats") });

  const [fullName, setFullName] = React.useState("");
  const [country, setCountry] = React.useState("الجزائر");
  const [language, setLanguage] = React.useState<Locale>("ar");
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (meData?.user) {
      setFullName(meData.user.fullName);
      setCountry(meData.user.country || "الجزائر");
      setLanguage((meData.user.language as Locale) || "ar");
    }
  }, [meData]);

  async function saveProfile() {
    setSaving(true);
    try {
      await api("/api/auth/profile", {
        method: "PATCH",
        body: JSON.stringify({ fullName, country, language }),
      });
      // تحديث كوكي اللغة ليقلب اتجاه الواجهة عند إعادة التحميل
      document.cookie = `${LOCALE_COOKIE}=${language}; path=/; max-age=${365 * 24 * 3600}`;
      await init();
      await queryClient.invalidateQueries();
      push({ tone: "success", title: "تم حفظ الإعدادات" });
      router.refresh();
    } catch {
      push({ tone: "error", title: "تعذّر حفظ الإعدادات" });
    } finally {
      setSaving(false);
    }
  }

  const usage = statsData?.stats.aiUsage;

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div>
        <h1 className="text-2xl font-black text-ink-900 md:text-3xl">الإعدادات</h1>
        <p className="mt-1 text-sm text-ink-500">ملفك الشخصي وتفضيلات اللغة ومتابعة الاستخدام</p>
      </div>

      {/* الملف الشخصي */}
      <Card>
        <CardContent className="space-y-4 p-6">
          <h2 className="flex items-center gap-2 text-base font-black text-ink-900">
            <User className="size-5 text-brand-700" aria-hidden />
            الملف الشخصي
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="fullName">الاسم الكامل</Label>
              <Input id="fullName" value={fullName} onChange={(e) => setFullName(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="email">البريد الإلكتروني</Label>
              <Input id="email" dir="ltr" value={user?.email ?? meData?.user?.email ?? ""} disabled />
            </div>
            <div>
              <Label htmlFor="country">الدولة</Label>
              <Input id="country" value={country} onChange={(e) => setCountry(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="language">لغة الواجهة</Label>
              <Select id="language" value={language} onChange={(e) => setLanguage(e.target.value as Locale)}>
                {(["ar", "fr", "en"] as Locale[]).map((l) => (
                  <option key={l} value={l}>{localeNames[l]}</option>
                ))}
              </Select>
              <p className="mt-1 text-[11px] text-ink-500">
                الترجمة الكاملة متوفرة للعربية؛ الفرنسية والإنجليزية تغطي الواجهة الأساسية وتكتمل تدريجيًا.
              </p>
            </div>
          </div>
          <div className="flex justify-end">
            <Button onClick={saveProfile} loading={saving}>
              <Save className="size-4" aria-hidden />
              حفظ الإعدادات
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* استخدام الذكاء الاصطناعي */}
      <Card>
        <CardContent className="space-y-4 p-6">
          <h2 className="flex items-center gap-2 text-base font-black text-ink-900">
            <Sparkles className="size-5 text-brand-700" aria-hidden />
            استخدام الذكاء الاصطناعي
          </h2>
          {usage ? (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  { label: "إجمالي العمليات", value: usage.total },
                  { label: "آخر 24 ساعة", value: usage.last24h },
                  { label: "إجمالي الرموز", value: usage.tokens },
                  { label: "أخطاء", value: usage.errors },
                ].map((item) => (
                  <div key={item.label} className="rounded-xl bg-sand-50 p-3 text-center">
                    <p className="text-xl font-black text-ink-900">{item.value}</p>
                    <p className="text-[10px] font-semibold text-ink-500">{item.label}</p>
                  </div>
                ))}
              </div>
              {usage.total > 0 ? (
                <div>
                  <div className="mb-1 flex justify-between text-xs font-semibold text-ink-500">
                    <span>نسبة النجاح</span>
                    <span>{Math.round(((usage.total - usage.errors) / usage.total) * 100)}%</span>
                  </div>
                  <Progress value={((usage.total - usage.errors) / usage.total) * 100} label="نسبة نجاح التوليد" />
                </div>
              ) : null}
              <p className="text-xs leading-relaxed text-ink-500">
                يُطبَّق حدّ استخدام لكل مستخدم (افتراضيًا {Number(process.env.NEXT_PUBLIC_AI_RATE_LIMIT ?? 30)} عملية/ساعة)
                لضمان جودة الخدمة. كل عملية تُسجَّل بالمزود والنموذج والرموز ومدة التوليد.
              </p>
            </>
          ) : (
            <p className="text-sm text-ink-500">جارٍ التحميل...</p>
          )}
        </CardContent>
      </Card>

      {/* الأمان والخصوصية */}
      <Card>
        <CardContent className="space-y-3 p-6">
          <h2 className="flex items-center gap-2 text-base font-black text-ink-900">
            <ShieldCheck className="size-5 text-brand-700" aria-hidden />
            الأمان والخصوصية
          </h2>
          <ul className="space-y-2 text-sm text-ink-700">
            <li className="flex items-start gap-2">
              <Badge tone="default">✓</Badge>
              مواردك محمية بسياسات RLS — لا يصل إليها غيرك أبدًا.
            </li>
            <li className="flex items-start gap-2">
              <Badge tone="default">✓</Badge>
              استدعاءات الذكاء الاصطناعي تجري على الخادم فقط؛ المفاتيح لا تظهر في المتصفح.
            </li>
            <li className="flex items-start gap-2">
              <Badge tone="default">✓</Badge>
              كل المدخلات تتحقق بـ Zod قبل معالجتها.
            </li>
            <li className="flex items-start gap-2">
              <Badge tone="sand">i</Badge>
              الوضع الحالي للمصادقة: {process.env.NEXT_PUBLIC_SUPABASE_URL ? "Supabase Auth" : "محلي (تطوير)"}.
            </li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
