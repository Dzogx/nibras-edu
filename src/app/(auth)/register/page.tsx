"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Building2, GraduationCap, HeartHandshake, MapPin, Phone, User, Users } from "lucide-react";
import { NibrasLogo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { FieldError, Input, Label, Select } from "@/components/ui/form-controls";
import { useToast } from "@/components/ui/toast";
import { useAuthStore } from "@/stores/auth";
import { ApiClientError } from "@/lib/api-client";
import { REGIONS } from "@/data/regions";

/* ============================================================
 * التسجيل الموسع — الهوية المهنية كاملة من البداية:
 * الاسم واللقب والجنس والولاية والمؤسسة والهاتف.
 * الجنس صريح (لا كشفًا) → التحية صحيحة من أول دخول،
 * والولاية تُوظَّف فورًا في الوضعيات المحلية للدروس.
 * ============================================================ */

export default function RegisterPage() {
  const router = useRouter();
  /* المسجّل الدخول لا يرى نموذج التسجيل — بلا مزاحمة تنقّل الإرسال الناجح */
  const user = useAuthStore((s) => s.user);
  const submitting = React.useRef(false);
  React.useEffect(() => {
    if (user && !submitting.current) router.replace("/dashboard");
  }, [user, router]);
  const { register } = useAuthStore();
  const { push } = useToast();
  const [form, setForm] = React.useState({
    firstName: "",
    lastName: "",
    gender: "" as "" | "m" | "f",
    wilaya: "",
    school: "",
    phone: "",
    email: "",
    password: "",
    country: "الجزائر",
  });
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [loading, setLoading] = React.useState(false);

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function validate(): boolean {
    const next: Record<string, string> = {};
    if (form.firstName.trim().length < 2) next.firstName = "الاسم (الشخصي) مطلوب.";
    if (form.lastName.trim().length < 2) next.lastName = "اللقب مطلوب.";
    if (!form.gender) next.gender = "اختر المناداة: أستاذ أو أستاذة.";
    if (!form.wilaya) next.wilaya = "الولاية مطلوبة.";
    if (form.school.trim().length < 3) next.school = "المؤسسة مطلوبة (مثال: متوسطة الأمير عبد القادر).";
    const phone = form.phone.replace(/[\s-]/g, "");
    if (!/^0\d{9}$/.test(phone)) next.phone = "رقم هاتف جزائري صحيح (10 أرقام يبدأ بـ 0).";
    if (!/^\S+@\S+\.\S+$/.test(form.email)) next.email = "بريد إلكتروني غير صالح.";
    if (form.password.length < 8) next.password = "كلمة المرور 8 أحرف على الأقل.";
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;
    submitting.current = true;
    setLoading(true);
    try {
      await register({
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        gender: form.gender as "m" | "f",
        wilaya: form.wilaya,
        school: form.school.trim(),
        phone: form.phone.replace(/[\s-]/g, ""),
        email: form.email.trim(),
        password: form.password,
        country: form.country,
      });
      push({
        tone: "success",
        title: "تم إنشاء حسابك بنجاح 🎉",
        description: "خطوة أخيرة: دخول المؤسسة — بطاقتك وجدولك ومستوياتك.",
      });
      router.push("/onboarding");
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
    <Card className="w-full max-w-lg">
      <CardContent className="p-8">
        <div className="mb-6 flex flex-col items-center gap-3 text-center">
          <NibrasLogo height={46} />
          <h1 className="title-illumined text-3xl text-ink-900">إنشاء حساب جديد</h1>
          <p className="text-sm text-ink-500">
            هويتك المهنية كاملة من البداية — الاسم، الجنس، الولاية، المؤسسة
          </p>
        </div>

        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          {/* الاسم واللقب */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="firstName" required>
                <User className="me-1 inline size-4" aria-hidden />
                الاسم
              </Label>
              <Input
                id="firstName"
                autoComplete="given-name"
                placeholder="مثال: محمد"
                value={form.firstName}
                onChange={(e) => set("firstName", e.target.value)}
              />
              <FieldError message={errors.firstName} />
            </div>
            <div>
              <Label htmlFor="lastName" required>
                <Users className="me-1 inline size-4" aria-hidden />
                اللقب
              </Label>
              <Input
                id="lastName"
                autoComplete="family-name"
                placeholder="مثال: بن عيسى"
                value={form.lastName}
                onChange={(e) => set("lastName", e.target.value)}
              />
              <FieldError message={errors.lastName} />
            </div>
          </div>

          {/* الجنس — المناداة */}
          <div>
            <Label required>
              <HeartHandshake className="me-1 inline size-4" aria-hidden />
              المناداة
            </Label>
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="المناداة">
              {([
                { v: "m", label: "أستاذ" },
                { v: "f", label: "أستاذة" },
              ] as const).map((opt) => (
                <button
                  key={opt.v}
                  type="button"
                  role="radio"
                  aria-checked={form.gender === opt.v}
                  onClick={() => set("gender", opt.v)}
                  className={`rounded-xl border-2 px-4 py-2.5 text-sm font-bold transition-colors ${
                    form.gender === opt.v
                      ? "border-brand-700 bg-brand-700 text-white shadow-soft"
                      : "border-sand-300 bg-white text-ink-700 hover:bg-sand-100"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <FieldError message={errors.gender} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {/* الولاية */}
            <div>
              <Label htmlFor="wilaya" required>
                <MapPin className="me-1 inline size-4" aria-hidden />
                الولاية
              </Label>
              <Select
                id="wilaya"
                value={form.wilaya}
                onChange={(e) => set("wilaya", e.target.value)}
              >
                <option value="">اختر الولاية…</option>
                {REGIONS.map((r) => (
                  <option key={r.code} value={r.name}>
                    {String(r.code).padStart(2, "0")} — {r.name}
                  </option>
                ))}
              </Select>
              <FieldError message={errors.wilaya} />
            </div>

            {/* الهاتف */}
            <div>
              <Label htmlFor="phone" required>
                <Phone className="me-1 inline size-4" aria-hidden />
                رقم الهاتف
              </Label>
              <Input
                id="phone"
                type="tel"
                dir="ltr"
                inputMode="numeric"
                autoComplete="tel"
                placeholder="0551234567"
                value={form.phone}
                onChange={(e) => set("phone", e.target.value)}
              />
              <FieldError message={errors.phone} />
            </div>
          </div>

          {/* المؤسسة */}
          <div>
            <Label htmlFor="school" required>
              <Building2 className="me-1 inline size-4" aria-hidden />
              المؤسسة (متوسطة / إكمالية)
            </Label>
            <Input
              id="school"
              autoComplete="organization"
              placeholder="مثال: متوسطة الأمير عبد القادر"
              value={form.school}
              onChange={(e) => set("school", e.target.value)}
            />
            <FieldError message={errors.school} />
          </div>

          {/* البريد */}
          <div>
            <Label htmlFor="email" required>
              <GraduationCap className="me-1 inline size-4" aria-hidden />
              البريد الإلكتروني
            </Label>
            <Input
              id="email"
              type="email"
              dir="ltr"
              autoComplete="email"
              placeholder="teacher@example.com"
              value={form.email}
              onChange={(e) => set("email", e.target.value)}
            />
            <FieldError message={errors.email} />
          </div>

          {/* كلمة المرور */}
          <div>
            <Label htmlFor="password" required>كلمة المرور</Label>
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              placeholder="8 أحرف على الأقل"
              value={form.password}
              onChange={(e) => set("password", e.target.value)}
            />
            <FieldError message={errors.password} />
          </div>

          <FieldError message={errors.form} />
          <Button type="submit" className="btn-shimmer w-full" loading={loading}>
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
