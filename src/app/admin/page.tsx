import Link from "next/link";
import type { Metadata } from "next";
import { getSessionUser } from "@/lib/auth/session";
import { getPlatformStats, isAdminEmail, type PlatformStats } from "@/services/platform-stats";
import { siteConfig } from "@/config/site";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "قمرة القيادة — الإدارة",
  robots: { index: false, follow: false },
};

const AR_MONTHS = ["جانفي","فيفري","مارس","أفريل","ماي","جوان","جويلية","أوت","سبتمبر","أكتوبر","نوفمبر","ديسمبر"];

/* بوابات خطة التربح — عدّاد التقدم الحي */
const GATES = [
  { label: "أسبوع ميداني + 30 مجرّبًا", target: 30, value: (s: PlatformStats) => s.activeMakers },
  { label: "البوابة 1: نمو — 200 نشط", target: 200, value: (s: PlatformStats) => s.activeUsers30d },
  { label: "البوابة 2: إطلاق Pro — 500 نشط", target: 500, value: (s: PlatformStats) => s.activeUsers30d },
];

function Stat({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="rounded-xl border border-sand-200 bg-white p-4">
      <p className="text-[11px] font-bold text-ink-500">{label}</p>
      <p className="mt-1 font-head text-2xl font-bold text-ink-900">{value}</p>
      {hint ? <p className="mt-0.5 text-[10px] text-ink-400">{hint}</p> : null}
    </div>
  );
}

export default async function AdminPage() {
  const user = await getSessionUser().catch(() => null);

  if (!isAdminEmail(user?.email)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-sand-50 p-6">
        <div className="max-w-md rounded-2xl border border-sand-200 bg-white p-8 text-center shadow-soft">
          <p className="text-2xl">🔒</p>
          <h1 className="mt-2 text-lg font-black text-ink-900">صفحة الإدارة</h1>
          <p className="mt-2 text-sm text-ink-500">
            هذه القمرة خاصة بمؤسس نبراس. للوصول: أضف بريد حسابك إلى متغير ADMIN_EMAILS.
          </p>
          <Link href="/dashboard" className="mt-4 inline-block text-sm font-bold text-brand-700 hover:underline">
            العودة إلى لوحة التحكم
          </Link>
        </div>
      </div>
    );
  }

  const stats = await getPlatformStats();
  const now = new Date();

  return (
    <div className="min-h-screen bg-sand-50 p-4 md:p-8">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-head text-3xl font-bold text-ink-900">قمرة القيادة</h1>
            <p className="mt-1 text-xs font-bold text-gold-600">
              {AR_MONTHS[now.getMonth()]} {now.getFullYear()} — عدّاد بوابات خطة التربح
            </p>
          </div>
          <Link href="/dashboard" className="text-sm font-bold text-brand-700 hover:underline">
            → لوحة التحكم
          </Link>
        </div>

        {!stats ? (
          <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm font-bold text-amber-800">
            تعذّر قراءة إحصائيات المنصة (المفاتيح الإدارية غير مضبوطة في هذه البيئة).
          </p>
        ) : (
          <>
            {/* البوابات */}
            <section className="rounded-2xl border border-brand-200 bg-brand-50/60 p-5">
              <h2 className="text-sm font-black text-brand-900">بوابات خطة التربح</h2>
              <div className="mt-3 space-y-3">
                {GATES.map((g) => {
                  const v = g.value(stats);
                  const pct = Math.min(100, Math.round((v / g.target) * 100));
                  return (
                    <div key={g.label}>
                      <div className="flex items-center justify-between text-[11px] font-bold">
                        <span className="text-ink-700">{g.label}</span>
                        <span className="text-brand-800">{v} / {g.target}</span>
                      </div>
                      <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-white">
                        <div className="h-full rounded-full bg-brand-600" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* الأرقام الحية */}
            <section className="grid grid-cols-2 gap-3 md:grid-cols-3">
              <Stat label="أساتذة أنتجوا دروسًا" value={stats.activeMakers} hint="منذ الانطلاق" />
              <Stat label="نشطون (30 يومًا)" value={stats.activeUsers30d} hint="البوابة الذهبية" />
              <Stat label="حزم هذا الأسبوع" value={stats.lessons7d} />
              <Stat label="حزم آخر 30 يومًا" value={stats.lessons30d} />
              <Stat label="نداءات ذكاء (30 يومًا)" value={stats.generations30d} />
              <Stat label="أخطاء الذكاء (30 يومًا)" value={stats.errors30d} hint={stats.generations30d ? `${Math.round((stats.errors30d / stats.generations30d) * 100)}% من النداءات` : undefined} />
            </section>

            {/* اتجاه 14 يومًا */}
            <section className="rounded-2xl border border-sand-200 bg-white p-5">
              <h2 className="text-sm font-black text-ink-900">حزم جديدة — آخر 14 يومًا</h2>
              <div className="mt-4 flex h-24 items-end gap-1">
                {stats.dailyLessons14d.map((d) => {
                  const max = Math.max(1, ...stats.dailyLessons14d.map((x) => x.count));
                  const h = Math.max(4, Math.round((d.count / max) * 96));
                  return (
                    <div key={d.date} className="flex flex-1 flex-col items-center gap-1" title={`${d.date}: ${d.count}`}>
                      <div className="w-full rounded-t bg-brand-600/80" style={{ height: h }} />
                    </div>
                  );
                })}
              </div>
              <p className="mt-2 text-[10px] text-ink-400">كل عمود يوم — مرّر المؤشر للتفاصيل</p>
            </section>

            {/* صحة مزوددي الذكاء */}
            <section className="rounded-2xl border border-sand-200 bg-white p-5">
              <h2 className="text-sm font-black text-ink-900">صحة مزوددي الذكاء (30 يومًا)</h2>
              {Object.keys(stats.byProvider30d).length === 0 ? (
                <p className="mt-2 text-xs text-ink-500">لا نداءات مسجلة بعد.</p>
              ) : (
                <table className="mt-3 w-full text-right text-xs">
                  <thead>
                    <tr className="border-b border-sand-200 text-[10px] text-ink-500">
                      <th className="pb-2">المزود</th>
                      <th className="pb-2">نجاح</th>
                      <th className="pb-2">خطأ</th>
                      <th className="pb-2">رموز</th>
                      <th className="pb-2">الصحة</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(stats.byProvider30d).map(([p, h]) => {
                      const total = h.success + h.error;
                      const rate = total ? Math.round((h.success / total) * 100) : 0;
                      return (
                        <tr key={p} className="border-b border-sand-100">
                          <td className="py-2 font-bold text-ink-900">{p}</td>
                          <td className="py-2 text-emerald-700">{h.success}</td>
                          <td className="py-2 text-red-600">{h.error}</td>
                          <td className="py-2 text-ink-500">{h.tokens.toLocaleString("en-US")}</td>
                          <td className="py-2">
                            <span className={`rounded-md px-2 py-0.5 text-[10px] font-black ${rate >= 90 ? "bg-emerald-100 text-emerald-800" : rate >= 60 ? "bg-amber-100 text-amber-800" : "bg-red-100 text-red-700"}`}>
                              {rate}%
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </section>
          </>
        )}

        <p className="text-center text-[10px] text-ink-400">
          {siteConfig.nameAr} — قمرة القيادة · تُقرأ مباشرة من قاعدة البيانات دون كاش
        </p>
      </div>
    </div>
  );
}
