"use client";

/* زر الطباعة — عميل صغير لأن onClick لا يمر عبر مكوّن خادم */
export function PrintButton({ label }: { label: string }) {
  return (
    <button
      onClick={() => window.print()}
      className="min-h-11 rounded-xl bg-brand-700 px-6 py-2.5 text-sm font-black text-white hover:bg-brand-800"
    >
      🖨 اطبع {label}
    </button>
  );
}
