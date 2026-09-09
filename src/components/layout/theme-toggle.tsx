"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

/**
 * مبدّل الوضع الداكن — من نظام التصميم v1.1.
 * يخزن الاختيار محليًا («nibras-theme») وينطبق فورًا على الوثيقة كلها.
 * الافتراضي (بلا اختيار): تبعية تفضيل النظام.
 */
export function ThemeToggle() {
  const [dark, setDark] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
    setReady(true);
  }, []);

  function toggle() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("nibras-theme", next ? "dark" : "light");
    } catch {
      /* تخزين محظور — الجلسة الحالية فقط */
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? "العودة إلى النمط الفاتح" : "التبديل إلى الوضع الداكن"}
      title={dark ? "النمط الفاتح" : "الوضع الداكن"}
      aria-pressed={dark}
      className="flex size-10 items-center justify-center rounded-xl text-ink-500 transition-colors hover:bg-sand-100 hover:text-brand-700"
    >
      {ready && dark ? (
        <Sun className="size-5" aria-hidden />
      ) : (
        <Moon className="size-5" aria-hidden />
      )}
    </button>
  );
}
