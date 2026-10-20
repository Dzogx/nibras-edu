/**
 * شبكة بناء التقويم التحصيلي في الاجتماعيات — معيار المرافقة/المفتش كما اعتمده الأستاذ.
 * نسبة بلوم 60٪ دنيا / 40٪ عليا شبكة عمل لهذه المنصة، وليست نص دليل أكتوبر 2018
 * (ذلك الدليل يفرّق تقويم الموارد عن تقويم الكفاءات، وهو شيء آخر).
 */

export const BLOOM_LOWER = ["remember", "understand", "apply"] as const;
export const BLOOM_HIGHER = ["analyze", "evaluate", "synthesize"] as const;

export const BLOOM_POINT_MODEL: { bloom: string; label: string; points: number; band: "lower" | "higher" }[] = [
  { bloom: "remember", label: "التذكر", points: 4, band: "lower" },
  { bloom: "understand", label: "الفهم", points: 5, band: "lower" },
  { bloom: "apply", label: "التطبيق", points: 3, band: "lower" },
  { bloom: "analyze", label: "التحليل", points: 4, band: "higher" },
  { bloom: "evaluate", label: "التقويم", points: 2, band: "higher" },
  { bloom: "synthesize", label: "الإبداع/التركيب", points: 2, band: "higher" },
];

export const INSPECTOR_CHECKLIST: { id: string; label: string }[] = [
  { id: "taught", label: "ارتباط الأسئلة بالتعلّمات المقررة والكفاءة المستهدفة" },
  { id: "bloom", label: "توزيع العلامات وفق المستويات المعرفية (بلوم)" },
  { id: "ratio", label: "نسبة 60٪ دنيا و40٪ عليا على مجموع 20 (شبكة العمل المعتمدة هنا)" },
  { id: "variety", label: "تنويع الأسئلة بين استرجاع وفهم وتطبيق وتحليل واستنتاج" },
  { id: "docs", label: "توظيف سندات مناسبة للمادة والمستوى في الإدماج" },
  { id: "clarity", label: "وضوح التعليمة واستقلال كل مطلب" },
  { id: "time", label: "مراعاة الزمن وحجم الإجابة" },
  { id: "diff", label: "فرص لمتفاوتي التحصيل دون إخلال بالكفاءة" },
  { id: "key", label: "سلم تنقيط وعناصر إجابة تقبل الصياغات الصحيحة المتنوعة" },
  { id: "form", label: "مراجعة اللغة والمعلومات والجداول قبل الطباعة" },
];
