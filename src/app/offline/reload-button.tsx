"use client";

import { RefreshCw } from "lucide-react";

/** إعادة تحميل الصفحة — محاولة جديدة للاتصال */
export function ReloadButton() {
  return (
    <button
      type="button"
      onClick={() => window.location.reload()}
      className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 font-medium text-white transition-colors hover:bg-teal-800"
    >
      <RefreshCw className="h-4 w-4" aria-hidden />
      أعد المحاولة
    </button>
  );
}
