/**
 * بيانات استراتيجيات التدريس المدعومة — قابلة للتوسيع.
 */
export const teachingStrategies = [
  "cooperative_learning",
  "problem_solving",
  "brainstorming",
  "think_pair_share",
  "jigsaw",
  "case_study",
  "role_play",
  "project_based",
  "inquiry_based",
  "learning_stations",
  "flipped_classroom",
  "ai_choice",
] as const;
export type TeachingStrategy = (typeof teachingStrategies)[number];

export const strategyLabels: Record<TeachingStrategy, string> = {
  cooperative_learning: "التعلم التعاوني",
  problem_solving: "حل المشكلات",
  brainstorming: "العصف الذهني",
  think_pair_share: "فكّر–زاوج–شارك (Think-Pair-Share)",
  jigsaw: "جيكسو (Jigsaw)",
  case_study: "دراسة الحالة",
  role_play: "لعب الأدوار",
  project_based: "التعلم القائم على المشروع",
  inquiry_based: "التعلم بالاستقصاء",
  learning_stations: "المحطات التعليمية",
  flipped_classroom: "الصف المقلوب (Flipped Classroom)",
  ai_choice: "اقترح الذكاء الاصطناعي أفضل استراتيجية",
};

export const strategyDescriptions: Record<TeachingStrategy, string> = {
  cooperative_learning:
    "عمل المتعلمين في مجموعات صغيرة لتحقيق هدف مشترك، مع مسؤولية فردية داخل المجموعة.",
  problem_solving: "انطلاق من وضعية مشكلة دالة يبحث المتعلم عن حلول لها بخطوات علمية.",
  brainstorming: "توليد أكبر عدد من الأفكار حول موضوع الدرس بحرية قبل الفرز والمناقشة.",
  think_pair_share:
    "تفكير فردي في السؤال، ثم مناقشة ثنائية، ثم مشاركة النتائج مع القسم.",
  jigsaw:
    "توزيع أجزاء المحتوى على «مجموعات الخبراء» ثم إعادة تشكيل المجموعات لبناء المعرفة كاملة.",
  case_study: "تحليل حالة واقعية مرتبطة بالدرس واستخلاص المفاهيم والقواعد منها.",
  role_play: "تمثيل أدوار لمحاكاة وضعية تعليمية وتجسيد المفاهيم عمليًا.",
  project_based: "إنجاز مشروع متكامل يمتد على مدة، يتعلم المتعلم عبر إنتاجه.",
  inquiry_based: "طرح تساؤلات وبناء الفرضيات والتحقق منها تجريبيًا.",
  learning_stations: "تنظيم القسم في محطات متعددة تتنقل بينها المجموعات.",
  flipped_classroom: "اكتساب المعرفة قبل الحصة ثم تكريس وقت القسم للتطبيق والمعالجة.",
  ai_choice: "دع المحرك يختار الاستراتيجية الأنسب لموضوع الدرس ومستوى المتعلمين.",
};
