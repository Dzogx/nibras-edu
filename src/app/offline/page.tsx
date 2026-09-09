import type { Metadata } from "next";
import Link from "next/link";
import { WifiOff, FolderDown, Smartphone } from "lucide-react";
import { ReloadButton } from "./reload-button";

export const metadata: Metadata = {
  title: "دون اتصال — نبراس",
  robots: { index: false },
};

/**
 * صفحة «دون اتصال» — يخزنها عامل الخدمة مسبقًا ويقدمها عند فشل الشبكة.
 * خارج مجموعة (app) حتى لا تطلب تسجيل دخولًا: يجب أن تفتح فورًا.
 */
export default function OfflinePage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#fbfaf7] px-6 py-12">
      <div className="w-full max-w-lg text-center" dir="rtl">
        <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-teal-50">
          <WifiOff className="h-9 w-9 text-teal-700" aria-hidden />
        </div>

        <h1 className="text-2xl font-bold text-teal-900">لا يوجد اتصال بالأنترنت</h1>
        <p className="mt-3 leading-8 text-stone-600">
          لا تقلق — صندوق الأمان التربوي يعمل الآن. هذه خياراتك:
        </p>

        <ul className="mt-8 space-y-4 text-right">
          <li className="flex items-start gap-3 rounded-xl border border-sand-200 bg-white p-4 shadow-sm">
            <FolderDown className="mt-1 h-5 w-5 shrink-0 text-teal-700" aria-hidden />
            <div>
              <p className="font-semibold text-teal-900">ملفات ZIP المحمّلة</p>
              <p className="mt-1 text-sm text-stone-600">
                مذكرات وبطاقات التعلم النشط التي صدّرتها سابقًا تعمل دائمًا — افتحها من مجلد
                التنزيلات في هاتفك بأي معالج نصوص.
              </p>
            </div>
          </li>
          <li className="flex items-start gap-3 rounded-xl border border-sand-200 bg-white p-4 shadow-sm">
            <Smartphone className="mt-1 h-5 w-5 shrink-0 text-teal-700" aria-hidden />
            <div>
              <p className="font-semibold text-teal-900">الدروس المتصفحة سابقًا</p>
              <p className="mt-1 text-sm text-stone-600">
                ارجع لصفحة «دروسي» — الدروس التي فتحتها من قبل تُقرأ من النسخة المحفوظة في جهازك.
              </p>
            </div>
          </li>
        </ul>

        <div className="mt-8 flex items-center justify-center gap-3">
          <ReloadButton />
          <Link
            href="/lessons"
            className="inline-flex items-center gap-2 rounded-lg border border-teal-700 px-5 py-2.5 font-medium text-teal-800"
          >
            دروسي المحفوظة
          </Link>
        </div>

        <p className="mt-10 text-xs text-stone-400">
          نبراس — الاحتياطي التربوي يعمل حتى في أصعب الظروف 🌿
        </p>
      </div>
    </main>
  );
}
