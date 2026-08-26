import { AlertTriangle, Database } from "lucide-react";

/**
 * تحذير يظهر فقط عند النشر الفعلي (production) دون ضبط Supabase —
 * التخزين المحلي مؤقت على الاستضافة السحابية ولا يحفظ البيانات.
 */
export function SetupWarning() {
  const isProduction = process.env.NODE_ENV === "production";
  const hasSupabase = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
  if (!isProduction || hasSupabase) return null;

  return (
    <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 sm:flex-row sm:items-center">
      <AlertTriangle className="size-8 shrink-0 text-amber-500" aria-hidden />
      <div className="flex-1">
        <p className="text-sm font-black text-amber-900">
          الموقع يعمل حاليًا بوضع التخزين المؤقت — البيانات لن تُحفَظ بعد إعادة التشغيل
        </p>
        <p className="mt-1 text-xs leading-relaxed text-amber-800">
          للنشر الفعلي: أنشئ مشروع Supabase مجانيًا ونفّذ ملفات الهجرات الثلاثة، ثم أضف
          <code className="mx-1 rounded bg-white px-1 font-mono">NEXT_PUBLIC_SUPABASE_URL</code>
          و
          <code className="mx-1 rounded bg-white px-1 font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>
          في إعدادات الموقع. الدليل الكامل خطوة بخطوة:
          <code className="ms-1 rounded bg-white px-1 font-mono">docs/DEPLOYMENT.md</code>
        </p>
      </div>
      <a
        href="https://supabase.com/dashboard"
        target="_blank"
        rel="noopener noreferrer"
        className="flex shrink-0 items-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-amber-600"
      >
        <Database className="size-4" aria-hidden />
        إنشاء Supabase مجانًا
      </a>
    </div>
  );
}
