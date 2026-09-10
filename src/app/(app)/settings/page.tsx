"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Database, Download, RotateCcw, Save, ShieldCheck, Sparkles, User } from "lucide-react";
import { api } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardContent, Progress } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/form-controls";
import { useToast } from "@/components/ui/toast";
import { useAuthStore } from "@/stores/auth";
import { ProfessionalIdentity } from "@/components/settings/professional-identity";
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

interface AIProviderStatusInfo {
  id: string;
  label: string;
  model: string;
  configured: boolean;
  envVar: string;
  setupUrl: string;
  order: number;
}

interface AIStatusResponse {
  status: {
    mode: "live" | "demo";
    primary: string | null;
    chain: AIProviderStatusInfo[];
    supported: AIProviderStatusInfo[];
    providerSetting: string;
  };
}

interface AIPingResult {
  ok: boolean;
  provider?: string;
  model?: string;
  isDemo?: boolean;
  durationMs?: number;
  note?: string;
  error?: string;
}

/* ============================================================
 * بطاقة البيانات والنسخ الاحتياطي — تصدير كامل بضغطة واستعادة
 * ============================================================ */

const LAST_BACKUP_KEY = "nibras_last_backup";

function BackupCard() {
  const { push } = useToast();
  const [restoring, setRestoring] = React.useState(false);
  const [lastBackup, setLastBackup] = React.useState<string | null>(null);

  React.useEffect(() => {
    try {
      setLastBackup(localStorage.getItem(LAST_BACKUP_KEY));
    } catch {
      /* بيئة مقيدة */
    }
  }, []);

  function download() {
    try {
      localStorage.setItem(LAST_BACKUP_KEY, new Date().toISOString());
    } catch {
      /* تجاهل */
    }
    window.location.href = "/api/backup";
    push({
      tone: "success",
      title: "بدأ تنزيل النسخة الاحتياطية ✓",
      description: "احفظ الملف في مكان آمن (ذاكرة الهاتف أو البريد) — وكرر الأمر شهريًا",
    });
    setTimeout(() => setLastBackup(new Date().toISOString()), 1500);
  }

  async function restore(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!window.confirm("استعادة النسخة تضيف محتواها إلى حسابك الحالي (بلا حذف ولا تعديل لبياناتك). أكمل؟")) {
      e.target.value = "";
      return;
    }
    setRestoring(true);
    try {
      const text = await file.text();
      const res = await api<{ message: string }>("/api/backup/restore", {
        method: "POST",
        body: text,
      });
      push({ tone: "success", title: "استُعيدت النسخة ✓", description: res.message });
    } catch (err) {
      push({
        tone: "error",
        title: "تعذّرت الاستعادة",
        description: err instanceof Error ? err.message : "تأكد من الملف وأعد المحاولة",
      });
    } finally {
      setRestoring(false);
      e.target.value = "";
    }
  }

  const daysSince = lastBackup
    ? Math.floor((Date.now() - new Date(lastBackup).getTime()) / 86_400_000)
    : null;

  return (
    <div className="space-y-6">
      {/* ═══ الهوية المهنية — أول ما يُملأ ═══ */}
      <ProfessionalIdentity />

      {/* ═══ بقية الإعدادات ═══ */}
      <Card className="border-emerald-200">
      <CardContent className="space-y-4 p-6">
        <h2 className="flex items-center gap-2 text-base font-black text-ink-900">
          <Database className="size-5 text-emerald-700" aria-hidden />
          البيانات والنسخ الاحتياطي
        </h2>
        <p className="text-sm leading-relaxed text-ink-600">
          كل عملك (المذكرات والتصحيحات ودفاتر التنقيط والوثائق) يُحفظ في قاعدة بياناتك —
          والخطة المجانية <b>بلا نسخ تلقائية مضمونة</b>. خذ نسختك بنفسك: ملف واحد فيه كل شيء،
          تنزّله وتحفظه في مكان آمن (ذاكرة الهاتف، بريدك الإلكتروني، أو مجلد في حاسوبك).
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <Button variant="default" className="bg-emerald-700 hover:bg-emerald-800" onClick={download}>
            <Download className="size-4" aria-hidden />
            تنزيل نسخة احتياطية كاملة
          </Button>
          <label className="cursor-pointer">
            <input type="file" accept="application/json,.json" className="hidden" onChange={restore} />
            <span className="inline-flex h-10 items-center gap-2 rounded-xl border border-emerald-300 bg-white px-4 py-2 text-sm font-bold text-emerald-800 hover:bg-emerald-50">
              <RotateCcw className="size-4" aria-hidden />
              {restoring ? "جارٍ الاستعادة…" : "استعادة من ملف"}
            </span>
          </label>
        </div>

        <div className="rounded-xl bg-emerald-50 p-3 text-xs leading-relaxed text-emerald-900">
          {daysSince === null ? (
            <>🔐 <b>لم تأخذ نسخة احتياطية بعد</b> — أنشئها الآن، فلن تستغرق سوى ثوانٍ.</>
          ) : daysSince === 0 ? (
            <>✓ نسختك الأخيرة <b>اليوم</b> — عمل ممتاز.</>
          ) : daysSince < 30 ? (
            <>✓ نسختك الأخيرة قبل <b>{daysSince} يومًا</b> — يُنصح بنسخة كل شهر.</>
          ) : (
            <>⚠️ نسختك الأخيرة قبل <b>{daysSince} يومًا</b> — مضى شهر فأكثر، خذ نسخة الآن.</>
          )}
        </div>

        <p className="text-[11px] leading-relaxed text-ink-400">
          تشمل النسخة: الدروس بمذكراتها وتصحيحاتها، الموارد بأنواعها السبعة، دفاتر التنقيط
          بالاستيفائي الشهري، والوثائق المرجعية. لا تشمل سجل استخدام الذكاء الاصطناعي وتاريخ
          النسخ (لتخفيف الحجم). الاستعادة آمنة للتكرار: ما موجود لا يُمسّ، وما ناقص يُضاف.
        </p>
      </CardContent>
    </Card>
    </div>
  );
}

/* ============================================================
 * بطاقة مزوددي الذكاء الاصطناعي — سلسلة التجاوز التلقائي
 * ============================================================ */
function AIProvidersCard() {
  const { push } = useToast();
  const { data, isLoading } = useQuery({
    queryKey: ["ai-status"],
    queryFn: () => api<AIStatusResponse>("/api/ai/status"),
  });
  const [testing, setTesting] = React.useState(false);
  const [result, setResult] = React.useState<AIPingResult | null>(null);

  const status = data?.status;

  async function testConnection() {
    setTesting(true);
    setResult(null);
    try {
      const res = await api<AIPingResult>("/api/ai/status", { method: "POST" });
      setResult(res);
      if (res.ok && !res.isDemo) {
        push({
          tone: "success",
          title: `الاتصال ناجح عبر ${res.provider}`,
          description: `${res.model} — ${res.durationMs} ملّي ثانية`,
        });
      } else if (res.ok) {
        push({ tone: "info", title: "الوضع التجريبي", description: res.note ?? "" });
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "تعذّر الاختبار";
      setResult({ ok: false, error: message });
      push({ tone: "error", title: "فشل اختبار الاتصال", description: message });
    } finally {
      setTesting(false);
    }
  }

  return (
    <Card>
      <CardContent className="space-y-4 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-black text-ink-900">
            <Sparkles className="size-5 text-brand-700" aria-hidden />
            مزوّدو الذكاء الاصطناعي
          </h2>
          <Button variant="secondary" size="sm" loading={testing} onClick={testConnection}>
            اختبر الاتصال
          </Button>
        </div>

        {isLoading ? (
          <p className="text-sm text-ink-500">جارٍ التحميل...</p>
        ) : status ? (
          <>
            {status.mode === "live" ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                <p className="text-sm font-bold text-emerald-900">
                  ✅ التوليد الحقيقي مفعّل — سلسلة من {status.chain.length} مزود
                </p>
                <p className="mt-1 text-xs leading-relaxed text-emerald-800">
                  الترتيب: {status.chain.map((p) => p.label).join(" ← ")} ← المحرك التجريبي (شبكة أمان).
                  عند فشل أي مزود ينتقل التوليد تلقائيًا إلى التالي.
                </p>
              </div>
            ) : (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-3">
                <p className="text-sm font-bold text-amber-900">⚠️ الوضع التجريبي (محرك القوالب المحلي)</p>
                <p className="mt-1 text-xs leading-relaxed text-amber-800">
                  التوليد بنيويًا سليم لكنه قوالب عامة. لتفعيل التوليد الحقيقي أضف مفتاحًا واحدًا على الأقل
                  (مجاني بلا بطاقة) من متغيرات البيئة في Vercel — الدليل: ملف docs/AI-SETUP-AR.md.
                </p>
              </div>
            )}

            <div className="grid gap-2 sm:grid-cols-2">
              {status.supported.map((p) => (
                <div
                  key={p.id}
                  className={`rounded-xl border p-3 ${
                    p.configured ? "border-brand-200 bg-brand-50/60" : "border-sand-200 bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-ink-900">
                      {p.configured ? "✓" : "○"} {p.label}
                    </p>
                    {p.id === status.primary ? (
                      <Badge tone="default">الأساسي الآن</Badge>
                    ) : p.configured ? (
                      <Badge tone="blue">احتياط {p.order}</Badge>
                    ) : null}
                  </div>
                  <p className="mt-0.5 text-[11px] text-ink-500" dir="ltr">
                    {p.model}
                  </p>
                  <p className="mt-1 text-[11px] text-ink-500">
                    {p.configured ? (
                      "مفعّل"
                    ) : (
                      <>
                        غير مفعّل — أضف{" "}
                        <code className="rounded bg-sand-100 px-1" dir="ltr">
                          {p.envVar}
                        </code>{" "}
                        من{" "}
                        <a
                          href={p.setupUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-bold text-brand-700 hover:underline"
                        >
                          هنا (مجاني)
                        </a>
                      </>
                    )}
                  </p>
                </div>
              ))}
            </div>

            {result ? (
              <div
                className={`rounded-xl border p-3 text-xs leading-relaxed ${
                  result.ok
                    ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                    : "border-red-200 bg-red-50 text-red-800"
                }`}
              >
                {result.ok ? (
                  <>
                    <span className="font-bold">نتيجة الاختبار:</span> أجاب «{result.provider}»
                    {result.model ? ` (النموذج ${result.model})` : ""} في {result.durationMs} ملّي ثانية
                    {result.isDemo ? " — وضع تجريبي" : ""}
                    {result.note ? ` — ${result.note}` : ""}
                  </>
                ) : (
                  <>
                    <span className="font-bold">فشل الاختبار:</span> {result.error ?? "خطأ غير معروف"}
                    <br />
                    جرّب لاحقًا أو تحقق من صلاحية المفاتيح — المنصة ستعمل بالوضع التجريبي رغم ذلك.
                  </>
                )}
              </div>
            ) : null}
          </>
        ) : (
          <p className="text-sm text-ink-500">تعذّر تحميل حالة المزوددين.</p>
        )}
      </CardContent>
    </Card>
  );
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

      {/* مزودو الذكاء الاصطناعي — السلسلة والحالة */}
      <AIProvidersCard />

      {/* البيانات والنسخ الاحتياطي */}
      <BackupCard />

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
