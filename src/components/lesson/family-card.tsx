import type * as React from "react";
import { FamilyIcon } from "./family-icons";

/* ============================================================
 * النظام اللوني الدلالي للملف التحضيري والمحرر (تفويض الأستاذ 2026-10-05):
 * ست عائلات وظيفية — اللون تابع للوظيفة التربوية لا للذوق:
 *  الهوية/الوضعيات/المنهج/الفعل/الكراس/الإغلاق.
 * اللون إشارة ثانوية (أمان لعمى الألوان): الأيقونة والترتيب أساس.
 * المذكرة اليومية الرسمية تبقى أحادية اللون (وثيقة تُسلَّم).
 * ============================================================ */

export const FAMILIES = {
  identity: { color: "#0f766e", bg: "#f0fdfa", icon: "🪪", label: "الهوية والكفاءات" },
  situation: { color: "#92400e", bg: "#fffbeb", icon: "🧩", label: "الوضعيات" },
  method: { color: "#3730a3", bg: "#eef2ff", icon: "🧭", label: "المنهج والأهداف" },
  action: { color: "#155e75", bg: "#ecfeff", icon: "🧾", label: "سير الحصة والتعليمات" },
  notebook: { color: "#065f46", bg: "#ecfdf5", icon: "📓", label: "المفاهيم والمنتوج الكتابي" },
  closure: { color: "#9f1239", bg: "#fff1f2", icon: "✅", label: "التقويم والقيم" },
} as const;

export type FamilyKey = keyof typeof FAMILIES;

export function FamilyLegend() {
  return (
    <div className="flex flex-wrap gap-1.5">
      {(Object.keys(FAMILIES) as FamilyKey[]).map((k) => (
        <span
          key={k}
          className="rounded-full border px-2 py-0.5 text-[9.5px] font-black"
          style={{ borderColor: FAMILIES[k].color, color: FAMILIES[k].color, background: FAMILIES[k].bg }}
        >
          <FamilyIcon family={k} className="inline size-3.5" /> {FAMILIES[k].label}
        </span>
      ))}
    </div>
  );
}

export function familyCardStyle(k: FamilyKey): React.CSSProperties {
  return {
    border: `0.6mm solid ${FAMILIES[k].color}`,
    borderRadius: "4mm",
    background: "#ffffff",
    breakInside: "avoid",
    marginBottom: "3mm",
    overflow: "hidden",
  };
}
export function familyHeadStyle(k: FamilyKey): React.CSSProperties {
  return {
    background: FAMILIES[k].bg,
    color: FAMILIES[k].color,
    padding: "1.5mm 3mm",
    fontSize: "10.5pt",
    fontWeight: 900,
    borderBottom: `0.4mm solid ${FAMILIES[k].color}`,
  };
}
