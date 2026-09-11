"use client";

import { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";

/**
 * مؤشر الاتصال — يظهر في أعلى الواجهة عند انقطاع الأنترنت:
 * «تعمل من النسخة المحفوظة» — طمأنة هادئة بدل مفاجأة الصفحات البيضاء.
 */
export function OfflineBadge() {
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    setOffline(!navigator.onLine);
    const on = () => setOffline(false);
    const off = () => setOffline(true);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  if (!offline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center justify-center gap-2 bg-amber-100 px-4 py-1.5 text-center text-sm font-medium text-amber-900"
    >
      <WifiOff className="h-4 w-4 shrink-0" aria-hidden />
      <span>دون اتصال — الدروس التي تصفحتها سابقًا وحزمة مضغوطة المحمّلة تعمل الآن.</span>
    </div>
  );
}
