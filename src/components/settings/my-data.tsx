"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Building2, HeartHandshake, MapPin, Phone, Save, User, Users } from "lucide-react";
import { api } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/form-controls";
import { useToast } from "@/components/ui/toast";
import { useAuthStore } from "@/stores/auth";
import { REGIONS } from "@/data/regions";

/* ============================================================
 * بياناتي — تحرير الهوية المهنية المسجلة عند إنشاء الحساب
 * (الاسم واللقب والمناداة والولاية والمؤسسة والهاتف)
 * بديل بسيط عن «البطاقة المهنية» السابقة: بياناتك وتحريرها فقط.
 * ============================================================ */

interface MeResponse {
  user: {
    fullName?: string;
    firstName?: string;
    lastName?: string;
    gender?: "m" | "f";
    wilaya?: string;
    school?: string;
    phone?: string;
  } | null;
}

export function MyData() {
  const { push } = useToast();
  const router = useRouter();
  const init = useAuthStore((s) => s.init);
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [form, setForm] = React.useState({
    firstName: "",
    lastName: "",
    gender: "" as "" | "m" | "f",
    wilaya: "",
    school: "",
    phone: "",
  });

  React.useEffect(() => {
    api<MeResponse>("/api/auth/me")
      .then(({ user }) => {
        let school = user?.school ?? "";
        let phone = user?.phone ?? "";
        let wilaya = user?.wilaya ?? "";
        /* حسابات أُنشئت قبل التسجيل الموسع — الهوية المحلية احتياط */
        try {
          const raw = JSON.parse(localStorage.getItem("nibras_identity") ?? "{}");
          if (!school && raw.schoolName) school = raw.schoolName;
          if (!phone && raw.phone) phone = raw.phone;
          if (!wilaya && raw.wilaya) wilaya = raw.wilaya;
        } catch {
          /* لا شيء */
        }
        setForm({
          firstName: user?.firstName ?? (user?.fullName ?? "").split(" ")[0] ?? "",
          lastName:
            user?.lastName ??
            (user?.fullName ?? "").trim().split(/\s+/).slice(1).join(" "),
          gender: user?.gender ?? "",
          wilaya,
          school,
          phone,
        });
      })
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, []);

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function save() {
    if (form.firstName.trim().length < 2 || form.lastName.trim().length < 2) {
      push({ tone: "error", title: "الاسم واللقب مطلوبان" });
      return;
    }
    if (!form.gender) {
      push({ tone: "error", title: "اختر المناداة: أستاذ أو أستاذة" });
      return;
    }
    setSaving(true);
    try {
      const fullName = `${form.firstName.trim()} ${form.lastName.trim()}`;
      await api("/api/auth/profile", {
        method: "PATCH",
        body: JSON.stringify({
          fullName,
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim(),
          gender: form.gender,
          ...(form.wilaya ? { wilaya: form.wilaya } : {}),
          ...(form.school.trim() ? { school: form.school.trim() } : {}),
          ...(form.phone.trim() ? { phone: form.phone.replace(/[\s-]/g, "") } : {}),
        }),
      });

      /* الهوية المحلية للمولدات (الولاية والمؤسسة والهاتف) */
      try {
        const raw = JSON.parse(localStorage.getItem("nibras_identity") ?? "{}");
        localStorage.setItem(
          "nibras_identity",
          JSON.stringify({
            ...raw,
            fullName,
            schoolName: form.school.trim() || raw.schoolName || "",
            wilaya: form.wilaya || raw.wilaya || "",
            directorate: form.wilaya ? `مديرية التربية لولاية ${form.wilaya}` : raw.directorate || "",
            phone: form.phone.replace(/[\s-]/g, "") || raw.phone || "",
            /* المناداة الآن صريحة في الحساب — نلغي التفضيل القديم */
            greetingTitle: "auto",
          }),
        );
      } catch {
        /* لا يوقف الحفظ */
      }

      await init();
      push({ tone: "success", title: "حُفظت بياناتك ✓" });
      router.refresh();
    } catch (e) {
      push({ tone: "error", title: "تعذّر الحفظ", description: e instanceof Error ? e.message : undefined });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardContent className="space-y-4 p-6">
        <div>
          <h2 className="text-base font-black text-ink-900">بياناتي</h2>
          <p className="mt-0.5 text-xs text-ink-500">
            كما سجّلتها عند إنشاء الحساب — عدّلها هنا متى شئت (نقل مؤسسة، تصحيح…)
          </p>
        </div>

        {loading ? (
          <p className="py-6 text-center text-sm text-ink-500">جارٍ تحميل بياناتك…</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="my-firstName">
                <User className="me-1 inline size-4" aria-hidden />
                الاسم
              </Label>
              <Input
                id="my-firstName"
                value={form.firstName}
                onChange={(e) => set("firstName", e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="my-lastName">
                <Users className="me-1 inline size-4" aria-hidden />
                اللقب
              </Label>
              <Input
                id="my-lastName"
                value={form.lastName}
                onChange={(e) => set("lastName", e.target.value)}
              />
            </div>

            <div className="sm:col-span-2">
              <Label>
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
                    className={`rounded-xl border-2 px-4 py-2 text-sm font-bold transition-colors ${
                      form.gender === opt.v
                        ? "border-brand-700 bg-brand-700 text-white"
                        : "border-sand-300 bg-white text-ink-700 hover:bg-sand-100"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <Label htmlFor="my-wilaya">
                <MapPin className="me-1 inline size-4" aria-hidden />
                الولاية
              </Label>
              <Select id="my-wilaya" value={form.wilaya} onChange={(e) => set("wilaya", e.target.value)}>
                <option value="">اختر الولاية…</option>
                {REGIONS.map((r) => (
                  <option key={r.code} value={r.name}>
                    {String(r.code).padStart(2, "0")} — {r.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="my-phone">
                <Phone className="me-1 inline size-4" aria-hidden />
                الهاتف
              </Label>
              <Input
                id="my-phone"
                type="tel"
                dir="ltr"
                inputMode="numeric"
                placeholder="0551234567"
                value={form.phone}
                onChange={(e) => set("phone", e.target.value)}
              />
            </div>

            <div className="sm:col-span-2">
              <Label htmlFor="my-school">
                <Building2 className="me-1 inline size-4" aria-hidden />
                المؤسسة
              </Label>
              <Input
                id="my-school"
                placeholder="مثال: متوسطة الأمير عبد القادر"
                value={form.school}
                onChange={(e) => set("school", e.target.value)}
              />
            </div>

            <div className="sm:col-span-2">
              <Button onClick={save} loading={saving} className="btn-shimmer">
                <Save className="size-4" aria-hidden />
                حفظ البيانات
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
