"use client";

import { useEffect } from "react";

/**
 * تسجيل عامل الخدمة — يفعّل الطبقة الرابعة من صندوق الأمان:
 * فتح الموقع وقراءة الدروس المتصفحة سابقًا حتى دون أنترنت.
 * التسجيل فقط في الإنتاج (التطوير يتغير باستمرار فيربك التخزين).
 */
export function PwaRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;

    const register = () => {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/" })
        .catch(() => {
          /* التسجيل فشل — الموقع يعمل عاديًا عبر الشبكة */
        });
    };

    if (document.readyState === "complete") {
      register();
    } else {
      window.addEventListener("load", register, { once: true });
      return () => window.removeEventListener("load", register);
    }
  }, []);

  return null;
}
