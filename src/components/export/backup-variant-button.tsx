"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

/* ============================================================
 * زر «إنشاء نسخة احتياطية (ب)» — ورقة أ/ب
 *
 * فكرة مقتبسة من تجربة DIHEM PRO («نسخة احتياطية بضغطة زر»)،
 * منفَّذة بمسار نبراس الرسمي: تدوير حقائق من بنك موثّق داخل نفس
 * المقطع، بلا اختلاق ولا نسخ أعمى.
 * ============================================================ */

export function BackupVariantButton({ resourceId, disabled }: { resourceId: string; disabled?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function create() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/resources/assessment/${resourceId}/backup`, { method: "POST" });
      const data = (await res.json().catch(() => ({}))) as {
        resource?: { id?: string };
        message?: string;
        error?: string;
        issues?: string[];
      };
      if (!res.ok || !data.resource?.id) {
        setError(data.error ?? "تعذّر إنشاء النسخة الاحتياطية.");
        return;
      }
      router.push(`/print/assessment/${data.resource.id}`);
    } catch {
      setError("تعذّر الاتصال بالخادم.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="inline-flex flex-col items-center gap-1">
      <button
        type="button"
        onClick={create}
        disabled={busy || disabled}
        className="rounded-lg border border-brand-300 bg-white px-3 py-1 text-sm font-bold text-brand-800 underline-offset-2 hover:bg-brand-50 disabled:opacity-50"
      >
        {busy ? "يجري إنشاء النسخة ب…" : "إنشاء نسخة احتياطية (ب)"}
      </button>
      {error ? <span className="text-xs font-normal text-red-700">{error}</span> : null}
    </span>
  );
}
