"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  CheckCircle2,
  GraduationCap,
  HeartHandshake,
  Landmark,
  Loader2,
  MapPin,
  Save,
  User,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/form-controls";
import { useToast } from "@/components/ui/toast";

/* ============================================================
 * الهوية المهنية — أول ما يملؤه الأستاذ عند التسجيل
 * يغذي كل الوثائق الرسمية تلقائيًا (تفتيش، جدول، توزيع…)
 * ============================================================ */

const WILAYAS = [
  "أدرار", "الشلف", "الأغواط", "أم البواقي", "باتنة", "بجاية", "بسكرة", "بشار",
  "البليدة", "البويرة", "تمنراست", "تبسة", "تلمسان", "تيارت", "تيزي وزو", "الجزائر",
  "الجلفة", "جيجل", "سطيف", "سعيدة", "سكيكدة", "سيدي بلعباس", "عنابة", "قالمة",
  "قسنطينة", "المدية", "مستغانم", "المسيلة", "معسكر", "ورقلة", "وهران", "البيض",
  "إليزي", "برج بوعريريج", "بومرداس", "الطارف", "تندوف", "تيسمسيلت", "الوادي", "خنشلة",
  "سوق أهراس", "تيبازة", "ميلة", "عين الدفلة", "النعامة", "عين تموشنت", "غرداية", "غليزان",
];

export function ProfessionalIdentity() {
  const { push } = useToast();
  const router = useRouter();
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [saved, setSaved] = React.useState(false);

  const [identity, setIdentity] = React.useState({
    fullName: "",
    schoolName: "",
    wilaya: "",
    directorate: "",
    subjects: ["التاريخ", "الجغرافيا", "التربية المدنية"],
    phone: "",
    greetingTitle: "auto" as "auto" | "m" | "f",
  });

  /* تحميل الهوية المحفوظة */
  React.useEffect(() => {
    /* تفضيل المناداة محفوظ محليًا */
    let savedTitle: "auto" | "m" | "f" = "auto";
    try {
      const raw = JSON.parse(localStorage.getItem("nibras_identity") ?? "{}");
      if (raw.greetingTitle === "m" || raw.greetingTitle === "f") savedTitle = raw.greetingTitle;
    } catch { /* لا شيء محفوظ */ }
    api<{ user: { fullName: string } | null }>("/api/auth/me")
      .then((me) => {
        const name = me.user?.fullName ?? "";
        setIdentity((prev) => ({ ...prev, greetingTitle: savedTitle }));
        api<{ timetable: { schoolName?: string } }>("/api/timetable")
          .then((tt) => {
            const school = tt.timetable?.schoolName ?? "";
            setIdentity((prev) => ({
              ...prev,
              fullName: name,
              schoolName: school,
            }));
          })
          .catch(() => setIdentity((prev) => ({ ...prev, fullName: name })))
          .finally(() => setLoading(false));
      })
      .catch(() => setLoading(false));
  }, []);

  function set<K extends keyof typeof identity>(key: K, value: (typeof identity)[K]) {
    setIdentity((prev) => ({ ...prev, [key]: value }));
    setSaved(false);
  }

  /* الديرورية تُستنتج من الولاية تلقائيًا */
  const directorateLabel = identity.wilaya
    ? `مديرية التربية لولاية ${identity.wilaya}`
    : "اختر الولاية أولاً";

  async function save() {
    if (identity.fullName.trim().length < 3) {
      push({ tone: "error", title: "الاسم الكامل مطلوب" });
      return;
    }
    setSaving(true);
    try {
      /* حفظ الاسم في الملف الشخصي */
      await api("/api/auth/profile", {
        method: "PATCH",
        body: JSON.stringify({
          fullName: identity.fullName.trim(),
          wilaya: identity.wilaya,
          directorate: identity.wilaya ? `مديرية التربية لولاية ${identity.wilaya}` : "",
        }),
      });

      /* حفظ المؤسسة في الجدول (فشله لا يوقف الحفظ) */
      if (identity.schoolName.trim()) {
        try {
          const tt = await api<{ timetable: { slots: unknown[]; schoolName: string } }>("/api/timetable");
          await api("/api/timetable", {
            method: "PUT",
            body: JSON.stringify({
              ...tt.timetable,
              schoolName: identity.schoolName.trim(),
            }),
          });
        } catch {
          /* الجدول غير مهيأ بعد — يُحفظ الاسم في الهوية المحلية */
        }
      }

      /* حفظ بقية البيانات في localStorage (بلا هجرة قاعدة) */
      const meta = {
        wilaya: identity.wilaya,
        directorate: identity.wilaya ? `مديرية التربية لولاية ${identity.wilaya}` : "",
        subjects: identity.subjects,
        phone: identity.phone,
        greetingTitle: identity.greetingTitle,
      };
      localStorage.setItem("nibras_identity", JSON.stringify(meta));

      setSaved(true);
      push({ tone: "success", title: "حُفظت هويتك المهنية ✓" });
      router.refresh();
    } catch (e) {
      push({ tone: "error", title: "تعذّر الحفظ", description: e instanceof Error ? e.message : undefined });
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-brand-700" aria-hidden />
      </div>
    );
  }

  const completion = [
    identity.fullName.trim().length > 2,
    identity.schoolName.trim().length > 2,
    Boolean(identity.wilaya),
    identity.subjects.length > 0,
  ].filter(Boolean).length;

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      {/* رأس الهوية — كوثيقة رسمية */}
      <Card className="border-2 border-brand-200">
        <CardContent className="p-6">
          {/* شريط الإكمال */}
          <div className="mb-5 flex items-center gap-3">
            <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-sand-200">
              <div
                className="h-full rounded-full bg-gradient-to-l from-brand-500 to-amber-500 transition-all duration-700"
                style={{ width: `${(completion / 4) * 100}%` }}
              />
            </div>
            <span className="text-xs font-black text-ink-600">{completion}/4</span>
            {saved && (
              <span className="flex items-center gap-1 text-xs font-bold text-brand-700">
                <CheckCircle2 className="size-4" aria-hidden />
                محفوظ
              </span>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {/* الاسم الكامل */}
            <div className="sm:col-span-2">
              <Label htmlFor="fullName">
                <User className="me-1 inline size-4" aria-hidden />
                الاسم واللقب (كما في الوثائق الرسمية)
              </Label>
              <Input
                id="fullName"
                value={identity.fullName}
                onChange={(e) => set("fullName", e.target.value)}
                placeholder="مثال: محمد بن عيسى"
                className="mt-1 border-2 focus:border-brand-500"
              />
            </div>

            {/* المناداة في التحية */}
            <div>
              <Label htmlFor="greetingTitle">
                <HeartHandshake className="me-1 inline size-4" aria-hidden />
                المناداة في التحية
              </Label>
              <Select
                id="greetingTitle"
                value={identity.greetingTitle}
                onChange={(e) => set("greetingTitle", e.target.value as "auto" | "m" | "f")}
                className="mt-1 border-2 focus:border-brand-500"
              >
                <option value="auto">تلقائي — حسب الاسم (أستاذ/أستاذة)</option>
                <option value="m">أستاذ</option>
                <option value="f">أستاذة</option>
              </Select>
              <p className="mt-1 text-[11px] text-ink-500">
                كيف يخاطبك نبراس في «السلام عليكم…»؟ الاختيار اليدوي يغلب الكشف التلقائي.
              </p>
            </div>

            {/* المؤسسة */}
            <div className="sm:col-span-2">
              <Label htmlFor="schoolName">
                <Building2 className="me-1 inline size-4" aria-hidden />
                المؤسسة (متوسطة / إكمالية)
              </Label>
              <Input
                id="schoolName"
                value={identity.schoolName}
                onChange={(e) => set("schoolName", e.target.value)}
                placeholder="مثال: متوسطة الأمير عبد القادر"
                className="mt-1 border-2 focus:border-brand-500"
              />
            </div>

            {/* الولاية */}
            <div>
              <Label htmlFor="wilaya">
                <MapPin className="me-1 inline size-4" aria-hidden />
                الولاية
              </Label>
              <Select
                id="wilaya"
                value={identity.wilaya}
                onChange={(e) => set("wilaya", e.target.value)}
                className="mt-1"
              >
                <option value="">— اختر الولاية —</option>
                {WILAYAS.map((w) => (
                  <option key={w} value={w}>{w}</option>
                ))}
              </Select>
            </div>

            {/* المديرية — تُستنتج تلقائيًا */}
            <div>
              <Label>
                <Landmark className="me-1 inline size-4" aria-hidden />
                الديرورية الفرعية
              </Label>
              <div className="mt-1 rounded-lg border-2 border-sand-200 bg-sand-50 px-3 py-2.5 text-sm font-bold text-ink-700">
                {directorateLabel}
              </div>
              <p className="mt-1 text-[10px] text-ink-400">تُستنتج تلقائيًا من الولاية</p>
            </div>

            {/* المادة — أستاذ الاجتماعيات يدرّس الثلاث (ثابت رسميًا) */}
            <div className="sm:col-span-2">
              <Label>
                <GraduationCap className="me-1 inline size-4" aria-hidden />
                التخصص
              </Label>
              <div className="mt-2 rounded-xl border-2 border-brand-200 bg-brand-50/60 px-4 py-3 text-center">
                <p className="text-sm font-black text-brand-800">
                  أستاذ(ة) الاجتماعيات
                </p>
                <p className="mt-1 text-xs font-semibold text-brand-600">
                  التاريخ · الجغرافيا · التربية المدنية
                </p>
              </div>
            </div>

            {/* الهاتف */}
            <div className="sm:col-span-2">
              <Label htmlFor="phone">رقم الهاتف (اختياري — للتواصل)</Label>
              <Input
                id="phone"
                value={identity.phone}
                onChange={(e) => set("phone", e.target.value)}
                placeholder="05XXXXXXXX"
                type="tel"
                className="mt-1"
              />
            </div>
          </div>

          {/* معاينة الوثيقة الرسمية */}
          {identity.fullName && identity.schoolName && identity.wilaya && (
            <div className="mt-6 rounded-xl border-2 border-dashed border-brand-300 bg-brand-50/50 p-4">
              <p className="mb-2 text-center text-[10px] font-black tracking-wider text-brand-700">
                معاينة — هكذا ستظهر هويتك في كل وثيقة رسمية
              </p>
              <div className="text-center">
                <p className="text-xs font-bold text-ink-600">الجمهورية الجزائرية الديمقراطية الشعبية</p>
                <p className="text-xs font-bold text-ink-600">{directorateLabel}</p>
                <p className="mt-1 text-sm font-black text-ink-900">{identity.schoolName}</p>
                <p className="mt-2 text-sm font-bold text-brand-800">الأستاذ(ة): {identity.fullName}</p>
                {identity.subjects.length > 0 && (
                  <p className="text-xs text-ink-500">مادة: {identity.subjects.join(" و")}</p>
                )}
              </div>
            </div>
          )}

          <Button onClick={() => void save()} disabled={saving} className="mt-6 w-full" size="lg">
            {saving ? (
              <>
                <Loader2 className="size-5 animate-spin" aria-hidden />
                جارٍ الحفظ…
              </>
            ) : (
              <>
                <Save className="size-5" aria-hidden />
                احفظ هويتي المهنية
              </>
            )}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
