/* ============================================================
 * جدول الثيم الداكن — المصدر الوحيد للحقيقة
 * ------------------------------------------------------------
 * الطبقة الداكنة في globals.css تُولَّد من هذا الجدول عبر
 * scripts/gen-dark-theme.mjs — لا تُحرَّر يدويًا هناك.
 *
 * الفلسفة: عائلتا sand وink تنقلبان تلقائيًا عبر متغيرات --nb-*
 * (سطح/حبر/خطوط). هذه الطبقة تغطّي العائلات الملوّنة فقط
 * (brand/amber/emerald/red/teal/gold/stone) بثلاث فئات:
 *   1) أسطح مشبّعة شفافة فوق الخلفية الداكنة (بدل الفاتح)
 *   2) نصوص مُضاءة إلى درجات مقروءة على الداكن (WCAG AA)
 *   3) حدود مُعتمة تحفظ التسلسل البصري دون وهج
 * أي صنف جديد يكشفه الحارس scripts/theme-guard.mts في بوابة الإصدار.
 * ============================================================ */

/** أسطح: مفتاح = عائلة-مستوى (كما في Tailwind) ← قيمة داكنة */
export const DARK_BG: Record<string, string> = {
  "brand-50": "rgb(45 212 191 / 0.10)",
  "brand-100": "rgb(45 212 191 / 0.16)",
  "brand-200": "rgb(45 212 191 / 0.22)",
  "brand-300": "rgb(45 212 191 / 0.28)",
  "amber-50": "rgb(245 158 11 / 0.12)",
  "amber-100": "rgb(245 158 11 / 0.18)",
  "emerald-50": "rgb(45 212 191 / 0.12)",
  "emerald-100": "rgb(45 212 191 / 0.18)",
  "red-50": "rgb(248 113 113 / 0.12)",
  "red-100": "rgb(248 113 113 / 0.18)",
  "teal-50": "rgb(45 212 191 / 0.10)",
  "teal-100": "rgb(45 212 191 / 0.16)",
  "gold-50": "rgb(201 162 39 / 0.12)",
  "gold-100": "rgb(201 162 39 / 0.18)",
  "violet-50": "rgb(167 139 250 / 0.12)",
  "violet-100": "rgb(167 139 250 / 0.18)",
  "violet-200": "rgb(167 139 250 / 0.24)",
  "purple-50": "rgb(192 132 252 / 0.12)",
  "purple-100": "rgb(192 132 252 / 0.18)",
  "sky-50": "rgb(56 189 248 / 0.10)",
  "blue-50": "rgb(96 165 250 / 0.12)",
  "rose-50": "rgb(251 113 133 / 0.12)",
  "lime-100": "rgb(163 230 53 / 0.16)",
  "gray-50": "#14332c",
  "gray-100": "#17382f",
  "gray-200": "#1b3d36",
  "gray-300": "#234a42",
  "orange-50": "rgb(249 115 22 / 0.12)",
};

/** أسطح عند المرور (hover/focus) — إشباع أعلى قليلًا */
export const DARK_BG_HOVER: Record<string, string> = {
  "brand-50": "rgb(45 212 191 / 0.16)",
  "brand-100": "rgb(45 212 191 / 0.22)",
  "amber-50": "rgb(245 158 11 / 0.18)",
  "amber-100": "rgb(245 158 11 / 0.24)",
  "emerald-50": "rgb(45 212 191 / 0.18)",
  "emerald-100": "rgb(45 212 191 / 0.24)",
  "red-50": "rgb(248 113 113 / 0.18)",
  "teal-50": "rgb(45 212 191 / 0.16)",
  "teal-100": "rgb(45 212 191 / 0.22)",
  "violet-100": "rgb(167 139 250 / 0.24)",
  "violet-50": "rgb(167 139 250 / 0.18)",
  "violet-200": "rgb(167 139 250 / 0.30)",
  "purple-50": "rgb(192 132 252 / 0.18)",
  "gold-100": "rgb(201 162 39 / 0.24)",
};


/** نصوص: درجات مُضاءة مقروءة على الأسطح الداكنة */
export const DARK_TEXT: Record<string, string> = {
  "brand-400": "#5eead4",
  "brand-500": "#2dd4bf",
  "brand-600": "#2dd4bf",
  "brand-700": "#2dd4bf",
  "brand-800": "#5eead4",
  "brand-900": "#99f6e4",
  "amber-500": "#fbbf24",
  "amber-600": "#fbbf24",
  "amber-700": "#fcd34d",
  "amber-800": "#fbbf24",
  "amber-900": "#fcd34d",
  "emerald-600": "#34d399",
  "emerald-700": "#34d399",
  "emerald-800": "#6ee7b7",
  "emerald-900": "#a7f3d0",
  "red-400": "#fca5a5",
  "red-500": "#f87171",
  "red-600": "#fca5a5",
  "red-700": "#fca5a5",
  "red-800": "#fecaca",
  "red-900": "#fecaca",
  "teal-600": "#2dd4bf",
  "teal-700": "#2dd4bf",
  "teal-800": "#5eead4",
  "teal-900": "#99f6e4",
  "stone-400": "#d6d3d1",
  "stone-500": "#b8b3ad",
  "stone-600": "#c8c4bd",
  "violet-500": "#a78bfa",
  "violet-600": "#c4b5fd",
  "violet-700": "#c4b5fd",
  "violet-800": "#ddd6fe",
  "violet-900": "#ede9fe",
  "purple-700": "#d8b4fe",
  "purple-800": "#e9d5ff",
  "sky-700": "#7dd3fc",
  "sky-800": "#7dd3fc",
  "sky-900": "#bae6fd",
  "blue-700": "#93c5fd",
  "blue-800": "#bfdbfe",
  "rose-800": "#fda4af",
  "rose-900": "#fecdd3",
  "lime-800": "#bef264",
  "gray-50": "#1f2937",
  "gray-300": "#d1d5db",
  "gray-400": "#9ca3af",
  "gray-500": "#b1b6bb",
  "gray-600": "#c8cdd2",
  "gray-700": "#d1d5db",
  "gray-900": "#e5e7eb",
  "gold-600": "#e9d28a",
  "gold-700": "#f3e4b6",
  "gold-800": "#faf3dd",
  "gold-900": "#fdf6e3",
};

/** حدود عند المرور */
export const DARK_BORDER_HOVER: Record<string, string> = {
  "emerald-50": "#2a6e64",
  "brand-50": "#2a6e64",
  "brand-400": "#2a6e64",
  "brand-600": "#2a6e64",
  "brand-300": "#2a6e64",
  "violet-400": "#6d5ab8",
  "amber-50": "#92661a",
};

/** حدود: تُعتَم لت حفظ التسلسل بلا وهج */
export const DARK_BORDER: Record<string, string> = {
  "brand-50": "#1d5e56",
  "brand-100": "#1d5e56",
  "brand-200": "#1d5e56",
  "brand-300": "#2a6e64",
  "brand-400": "#2a6e64",
  "brand-600": "#2a6e64",
  "brand-700": "#2a6e64",
  "amber-50": "#6b4a12",
  "amber-200": "#6b4a12",
  "amber-300": "#92661a",
  "amber-400": "#92661a",
  "amber-800": "#92661a",
  "emerald-200": "#1d5e56",
  "emerald-300": "#2a6e64",
  "emerald-400": "#2a6e64",
  /* وهج منطقة الإفلات في وضع اللعب (سحب البطاقة) — زمردي مقروء على الداكن بلا صراخ */
  "emerald-600": "#3aa586",
  "red-50": "#7f1d1d",
  "red-200": "#7f1d1d",
  "red-300": "#991b1b",
  "red-400": "#b91c1c",
  "teal-200": "#1d5e56",
  "teal-300": "#2a6e64",
  "teal-700": "#2a6e64",
  "teal-800": "#2a6e64",
  "violet-200": "#4a3d7a",
  "violet-300": "#5b4a99",
  "violet-400": "#6d5ab8",
  "purple-200": "#5b4a99",
  "sky-200": "#164e63",
  "sky-300": "#0e7490",
  "blue-200": "#35507a",
  "blue-300": "#3b6296",
  "rose-200": "#881337",
  "gray-200": "#2a544c",
  "gray-300": "#33605a",
  "gray-400": "#3a6b64",
  "gray-800": "#0f2b25",
  "gold-300": "#6e5210",
  "gold-400": "#8a6915",
};

/** حالات خاصة لا تدخل في نمط العائلات (مولّد/مركّب) */
export const DARK_SPECIAL: [selector: string, decl: string][] = [
  ["html.dark .bg-white", "background-color: #12302b;"],
  /* بطاقة أجراس المدرسة: شفافية الأبيض تبقى فاتحة في الداكن فتحرق التباين */
  ["html.dark .bg-white\\/70", "background-color: rgb(18 48 43 / 0.72);"],
  ["html.dark .hover\\:bg-white:hover", "background-color: #17382f;"],
  ["html.dark .focus\\:bg-white:focus", "background-color: #17382f;"],
  [
    "html.dark .from-brand-50.to-sand-50,\nhtml.dark .to-sand-50.from-brand-50",
    "background-image: linear-gradient(210deg, #16352e, #0f2b25);",
  ],
];

/**
 * مسموحات صريحة: أصناف لا تحتاج بديلًا داكنًا عن قصد.
 * - شفافية الأبيض فوق أسطح داكنة أصلًا (بطاقات الهيرو)
 * - نص/حدود بيضاء فوق داكن مقصود
 * - ملفات الطباعة (P9 مقفل أحادي اللون)
 */
export const DARK_ALLOWLIST_PATTERNS: RegExp[] = [
  /* نصوص فاتحة فوق أسطح داكنة أصلًا (هيرو/بطاقات ملونة) — تبقى فاتحة في الوضعين */
  /^text-(brand|amber|emerald|red|teal|gold|stone|violet|purple|sky|blue|rose)-(50|100|200|300)(\/\d+)?$/,
  /^hover:text-(brand|amber|emerald|red|teal|gold)-(50|100|200|300|400|500)(\/\d+)?$/,
  /* نص داكن مخفّف في الفاتح = نص فاتح مخفّف في الداكن بعد القلب — مقروء في الوضعين */
  /^text-(brand|amber|emerald|red|teal|gold|stone)-(600|700|800|900)\/\d+$/,
  /* أزرار وأسطح صلبة داكنة أصلًا بنص فاتح — لا تحتاج قلبًا */
  /^bg-(brand|teal)-(400|500|600|700|800|900)(\/\d+)?$/,
  /^bg-emerald-(400|500|600|700|800)(\/\d+)?$/,
  /^hover:bg-emerald-(500|600|700|800)$/,
  /^hover:bg-(brand|teal)-(500|600|700|800)$/,
  /^bg-(brand|teal)-(600|700|800|900)$/,
  /^hover:bg-(brand)-(700|800|900)$/,
  /^focus-visible:bg-(brand)-(700|800|900)$/,
  /* تعبئات وسطى مشبّعة بنص داكن — مقروءة في الوضعين */
  /^bg-(amber|red|teal|gold)-(400|500)(\/\d+)?$/,
  /^hover:bg-(amber|red|teal|gold)-(400|500|600)$/,
  /^border-(amber|red|teal|gold)-(400|500)$/,
  /* أسطح/حدود عميقة شبه شفافة (بطاقات دفتر التنقيط) — تعمل في الوضعين */
  /^bg-(amber|red|brand|emerald|teal|gold)-(600|700|800|900)\/\d+$/,
  /^border-(amber|red|brand|emerald|teal|gold)-(600|700|800|900)\/\d+$/,
  /^bg-red-(600|700|800)$/,
  /^hover:bg-red-(700|800)$/,
  /^bg-amber-(600|700|800)$/,
  /^hover:bg-amber-(700|800|900)$/,
  /* تعبئات عميقة مشبّعة بنص فاتح — مقروءة في الوضعين */
  /^bg-(violet|purple|rose|blue|orange|lime|sky)-(400|500|600|700|800)(\/\d+)?$/,
  /^hover:bg-(violet|purple|rose|blue|orange|lime|sky)-(500|600|700|800|900)$/,
  /^text-(violet|purple|rose|blue)-(100|200|300)$/,
  /^border-gray-(700|800|900)$/,


  /^bg-white\/\d+$/,
  /^border-white(\/\d+)?$/,
  /^text-white(\/\d+)?$/,
  /^ring-white(\/\d+)?$/,
  /^from-white(\/\d+)?$/,
  /^to-white(\/\d+)?$/,
  /^divide-white(\/\d+)?$/,
];
