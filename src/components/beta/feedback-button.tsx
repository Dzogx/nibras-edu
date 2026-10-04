"use client";

import * as React from "react";
import { api } from "@/lib/api-client";
import { useToast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { MessageSquarePlus, Loader2 } from "lucide-react";

/* ============================================================
 * زر ملاحظات البيتا — يظهر لأعضاء الفوج فقط
 * ============================================================ */

export function BetaFeedbackButton() {
  const { push } = useToast();
  const [beta, setBeta] = React.useState(false);
  const [open, setOpen] = React.useState(false);
  const [message, setMessage] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    api<{ beta: boolean }>("/api/consent")
      .then((d) => setBeta(d.beta === true))
      .catch(() => setBeta(false));
  }, []);

  if (!beta) return null;

  async function send() {
    const text = message.trim();
    if (!text) return;
    setBusy(true);
    try {
      await api("/api/feedback", {
        method: "POST",
        body: JSON.stringify({ message: text, page: window.location.pathname }),
      });
      setMessage("");
      setOpen(false);
      push({ tone: "success", title: "وصلت ملاحظتك — شكرًا لك 🌿" });
    } catch (e) {
      push({ tone: "error", title: e instanceof Error ? e.message : "تعذّر إرسال الملاحظة." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-4 end-4 z-[90] flex items-center gap-2 rounded-full border-2 border-brand-300 bg-white px-4 py-2 text-sm font-black text-brand-800 shadow-soft transition-transform hover:scale-105"
      >
        <MessageSquarePlus className="size-4" aria-hidden />
        رأيك
      </button>
      {open && (
        <div className="fixed inset-0 z-[95] flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl border border-brand-200 bg-white p-5">
            <h2 className="text-base font-black text-ink-900">ملاحظتك لفريق الصيانة</h2>
            <p className="mt-1 text-xs text-ink-500">
              تُحفظ في حسابك مع تاريخها والصفحة التي أرسلتها منها — وتُقرأ قبل أي إصلاح.
            </p>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={5}
              maxLength={2000}
              placeholder="ما الذي عطّل عملك اليوم؟ ما الذي فاجأك؟ ما الذي تقترحه؟"
              className="mt-3 w-full rounded-xl border border-sand-300 p-3 text-sm focus:border-brand-400 focus:outline-none"
            />
            <div className="mt-3 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setOpen(false)}>
                إلغاء
              </Button>
              <Button disabled={busy || !message.trim()} onClick={() => void send()}>
                {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
                إرسال
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
