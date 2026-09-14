"use client";

import { useEffect, useState } from "react";
import { BookOpenText, Sparkles } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/* ============================================================
 * شخصية المنصة — «الدفتر» الافتراضية (دفء ورقي وزوايا رحبة)
 * مع العودة إلى «الكلاسيكي» بمفتاح واحد.
 * مظهر فقط: لا يمس أدوات ولا مسارات — والاختيار يُحفظ على الجهاز.
 * ============================================================ */

type Personality = "notebook" | "classic";

const OPTIONS: {
  id: Personality;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: "notebook",
    label: "الدفتر",
    desc: "دفء الورق الكريمي، زوايا رحبة، وحدود شبه ممحوة — الشخصية الافتراضية",
    icon: BookOpenText,
  },
  {
    id: "classic",
    label: "الكلاسيكي",
    desc: "الحزم الهادئة والحدود الواضحة — مظهر ما قبل الدفتر",
    icon: Sparkles,
  },
];

export function PersonalityToggle() {
  const [personality, setPersonality] = useState<Personality>("notebook");

  useEffect(() => {
    setPersonality(
      document.documentElement.dataset.personality === "classic" ? "classic" : "notebook",
    );
  }, []);

  function choose(next: Personality) {
    setPersonality(next);
    document.documentElement.dataset.personality = next;
    try {
      localStorage.setItem("nibras_personality", next);
    } catch {
      /* تخزين محظور — الجلسة الحالية فقط */
    }
  }

  return (
    <Card>
      <CardContent className="space-y-3 p-6">
        <h2 className="flex items-center gap-2 text-base font-black text-ink-900">
          <BookOpenText className="size-5 text-brand-700" aria-hidden />
          شخصية المنصة
        </h2>
        <p className="text-xs leading-relaxed text-ink-500">
          مظهر الواجهة فقط — كل أدواتك ودروسك كما هي. الاختيار يُحفظ على هذا الجهاز
          وينطبق فورًا.
        </p>
        <div className="grid gap-2 sm:grid-cols-2" role="group" aria-label="اختيار شخصية المنصة">
          {OPTIONS.map((option) => {
            const active = personality === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => choose(option.id)}
                aria-pressed={active}
                className={cn(
                  "flex items-center gap-3 rounded-2xl border p-3.5 text-start transition-colors",
                  active
                    ? "border-brand-600 bg-brand-50"
                    : "border-sand-200 bg-white hover:bg-sand-50",
                )}
              >
                <span
                  className={cn(
                    "flex size-10 shrink-0 items-center justify-center rounded-xl",
                    active ? "bg-brand-700 text-white" : "bg-sand-100 text-ink-700",
                  )}
                >
                  <option.icon className="size-5" aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-black text-ink-900">
                    {option.label}
                  </span>
                  <span className="block text-[11px] leading-snug text-ink-500">
                    {option.desc}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
