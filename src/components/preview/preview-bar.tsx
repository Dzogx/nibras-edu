"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Eye, FlaskConical, LogOut, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api-client";
import { useToast } from "@/components/ui/toast";

/* ============================================================
 * P8 — شريط وضع المعاينة (خاص بصاحب المنصة)
 * - داخل المعاينة: شريط بارز + عودة إلى الحساب الحقيقي + إعادة تهيئة
 * - خارجه (الأدمن فقط): شريط رفيع لدخول المعاينة (قابل للإخفاء)
 * الحالة تُحسب خادميًا في layout (البريد من البيئة — لا تخمين عميل).
 * ============================================================ */

export function PreviewBar({ isPreview, isAdmin }: { isPreview: boolean; isAdmin: boolean }) {
  void useRouter;
  const { push } = useToast();
  const [busy, setBusy] = React.useState<"none" | "enter" | "exit" | "reset">("none");
  const [dismissed, setDismissed] = React.useState(true);

  React.useEffect(() => {
    setDismissed(localStorage.getItem("nibras_preview_hint_dismissed") === "1");
  }, []);

  async function enter() {
    if (busy !== "none") return;
    setBusy("enter");
    try {
      await api("/api/preview/enter", { method: "POST" });
      push({ tone: "success", title: "دخلت وضع المعاينة 👀", description: "كل البيانات هنا افتراضية — جرّب بحرية" });
      window.location.href = "/dashboard";
    } catch (e) {
      push({
        tone: "error",
        title: "تعذر دخول المعاينة",
        description: e instanceof Error ? e.message : "أعد المحاولة.",
      });
      setBusy("none");
    }
  }

  async function exit() {
    if (busy !== "none") return;
    setBusy("exit");
    try {
      await api("/api/preview/exit", { method: "POST" });
      push({ tone: "success", title: "عُدت إلى حسابك الحقيقي ✓" });
      window.location.href = "/dashboard";
    } catch (e) {
      push({
        tone: "error",
        title: "تعذر الخروج من المعاينة",
        description: e instanceof Error ? e.message : "سجّل دخولك الحقيقي من صفحة الدخول.",
      });
      setBusy("none");
    }
  }

  async function reset() {
    if (busy !== "none") return;
    if (!window.confirm("إعادة تهيئة المعاينة تمسح كل بياناتها الافتراضية وتعيد بذرها من جديد — متأكد؟")) return;
    setBusy("reset");
    try {
      const res = await api<{ message: string }>("/api/preview/reset", { method: "POST" });
      push({ tone: "success", title: "أُعيدت تهيئة المعاينة ♻", description: res.message });
      window.location.href = "/lessons";
    } catch (e) {
      push({
        tone: "error",
        title: "تعذرت إعادة التهيئة",
        description: e instanceof Error ? e.message : "أعد المحاولة.",
      });
      setBusy("none");
    }
  }

  /* داخل المعاينة: الشريط البارز */
  if (isPreview) {
    return (
      <div className="sticky top-0 z-40 border-b-2 border-amber-400 bg-amber-100/95 px-3 py-2 shadow-sm backdrop-blur dark:bg-amber-900/90">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-2 text-xs font-black text-amber-900 dark:text-amber-100">
            <Eye className="size-4 shrink-0" aria-hidden />
            وضع المعاينة — بيانات افتراضية للتجريب فقط، ولا تظهر في حسابك الحقيقي
          </p>
          <div className="flex items-center gap-1.5">
            <Button
              size="sm"
              variant="outline"
              className="h-8 border-amber-400 bg-white text-amber-900 hover:bg-amber-50"
              loading={busy === "reset"}
              disabled={busy !== "none"}
              onClick={() => void reset()}
            >
              <RotateCcw className="size-3.5" aria-hidden />
              إعادة التهيئة
            </Button>
            <Button
              size="sm"
              className="h-8 bg-amber-700 text-white hover:bg-amber-800"
              loading={busy === "exit"}
              disabled={busy !== "none"}
              onClick={() => void exit()}
            >
              <LogOut className="size-3.5" aria-hidden />
              العودة إلى حسابي
            </Button>
          </div>
        </div>
      </div>
    );
  }

  /* خارج المعاينة (الأدمن): شريط رفيع قابل للإخفاء */
  if (isAdmin && !dismissed) {
    return (
      <div className="border-b border-teal-200 bg-teal-50 px-3 py-1.5 dark:bg-teal-900/60">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-[11px] font-bold text-teal-800 dark:text-teal-200">
            <FlaskConical className="size-3.5 shrink-0" aria-hidden />
            جرّب المنصة بأمان في وضع المعاينة — بيانات افتراضية معزولة عن حسابك
          </p>
          <div className="flex items-center gap-1">
            <Button
              size="sm"
              className="h-7 bg-teal-700 px-2.5 text-[11px] text-white hover:bg-teal-800"
              loading={busy === "enter"}
              disabled={busy !== "none"}
              onClick={() => void enter()}
            >
              دخول المعاينة
            </Button>
            <button
              type="button"
              aria-label="إخفاء"
              className="rounded-md p-1 text-teal-600 hover:bg-teal-100"
              onClick={() => {
                localStorage.setItem("nibras_preview_hint_dismissed", "1");
                setDismissed(true);
              }}
            >
              ✕
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
