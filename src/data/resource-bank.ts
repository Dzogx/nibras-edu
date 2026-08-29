/**
 * ═══════════════════════════════════════════════════════════
 * بنك سندات الاجتماعيات — روابط لمصادر مجتمعية عامة
 * مجهود جمعه أساتذة ومفتشون عبر السنوات (أكثر من 4533 ملفًا وسندًا)
 * التصميم: روابط مباشرة إلى الأصول (Drive/YouTube) دون نسخ —
 * احترامًا لمجهود أصحابها وحقوقهم.
 * ═══════════════════════════════════════════════════════════
 */

export type BankCategory =
  | "maps"
  | "photos"
  | "videos"
  | "texts"
  | "exams"
  | "curriculum"
  | "guides"
  | "books"
  | "audio"
  | "channel";

export type BankLevel = "1AM" | "2AM" | "3AM" | "4AM";
export type BankSubject = "history" | "geography" | "civics";

export interface BankResource {
  id: string;
  title: string;
  description: string;
  url: string;
  category: BankCategory;
  levels: BankLevel[];
  subjects: BankSubject[];
  /** كلمات دالة لاقتراح السند حسب عنوان الوضعية */
  keywords?: string[];
}

export const bankCategoryLabels: Record<BankCategory, { label: string; icon: string }> = {
  maps: { label: "خرائط ورسومات", icon: "🗺️" },
  photos: { label: "صور تاريخية", icon: "🖼️" },
  videos: { label: "فيديوهات", icon: "🎬" },
  texts: { label: "نصوص ووثائق", icon: "📜" },
  exams: { label: "امتحانات واختبارات", icon: "📝" },
  curriculum: { label: "مناهج ومخططات", icon: "📋" },
  guides: { label: "أدلة وتوجيهات", icon: "🧭" },
  books: { label: "كتب ومراجع", icon: "📚" },
  audio: { label: "صوتيات", icon: "🎧" },
  channel: { label: "قنوات تعليمية", icon: "▶️" },
};

const D = "https://drive.google.com/drive/folders/";

export const RESOURCE_BANK: BankResource[] = [
  /* ═══════════ السنة الأولى متوسط ═══════════ */
  { id: "m-hist-1", title: "خرائط وصور تاريخية — السنة 1 متوسط", description: "سندات بصرية لمقاطع السنة الأولى (الوثائق التاريخية، التاريخ الوطني، التاريخ العام)", url: D + "1ufNXAXraC9n1dYKbAX5iBGegdHd8Byvi", category: "maps", levels: ["1AM"], subjects: ["history"], keywords: ["آثار", "حضارة", "ممالك", "تاريخ"] },
  { id: "m-geo-1", title: "خرائط وصور جغرافية — السنة 1 متوسط", description: "خرائط المجال الجغرافي والسكان والبيئة للسنة الأولى", url: D + "1x9lXO32gv1y_vdNtVJm6S7Y7NyA8e-f5", category: "maps", levels: ["1AM"], subjects: ["geography"], keywords: ["الأرض", "الفضاء", "المجموعات", "السكان", "التنمية", "البيئة", "التدهور", "التهيئة"] },
  { id: "v-1", title: "فيديوهات — السنة 1 متوسط", description: "مقاطع تعليمية لوضعيات السنة الأولى", url: D + "10kcObOI6dB3lVq6mMYTZ6oj-S2Bls0Mc", category: "videos", levels: ["1AM"], subjects: ["history", "geography", "civics"] },

  /* ═══════════ السنة الثانية متوسط ═══════════ */
  { id: "m-hist-2", title: "خرائط وصور تاريخية — السنة 2 متوسط", description: "سندات التاريخ الإسلامي (الوثائق، الدويلات، الحضارة الإسلامية)", url: D + "1YRStUUg5irRJg1_JyMEncyofw8bHlgf2", category: "maps", levels: ["2AM"], subjects: ["history"], keywords: ["الإسلام", "الفتوحات", "الدويلات", "الحضارة", "الأندلس", "الوثيقة"] },
  { id: "m-asia-2", title: "خرائط وصور قارة آسيا — السنة 2 متوسط", description: "خرائط آسيا الطبيعية والاقتصادية والبشرية", url: D + "1oYsMs5fUgEowvtCQ-E_Prlobkq18neAX", category: "maps", levels: ["2AM"], subjects: ["geography"], keywords: ["آسيا", "الموسمية", "الصين", "اليابان", "الهند"] },
  { id: "m-amer-2", title: "خرائط وصور قارة أمريكا — السنة 2 متوسط", description: "خرائط قارتي أمريكا الشمالية والجنوبية", url: D + "1QKVUarNCLOS-oPOQ8agj0vDf7AgA_AMb", category: "maps", levels: ["2AM"], subjects: ["geography"], keywords: ["أمريكا", "البرازيل", "الولايات", "الأمازون"] },
  { id: "v-2", title: "فيديوهات — السنة 2 متوسط", description: "مقاطع تعليمية لوضعيات السنة الثانية", url: D + "16IDbbfnatpF7QYEtXI7B7tfzo3ELia9E", category: "videos", levels: ["2AM"], subjects: ["history", "geography", "civics"] },

  /* ═══════════ السنة الثالثة متوسط ═══════════ */
  { id: "m-ottoman-dz-3", title: "خرائط الجزائر العثمانية وأوروبا — السنة 3 متوسط", description: "خرائط الدولة الجزائرية في العهد العثماني وعلاقاتها بأوروبا", url: D + "1JWwfldGx3fsjE7mfiTUcXf8ooKsseatI", category: "maps", levels: ["3AM"], subjects: ["history"], keywords: ["العثمان", "الأسطول", "البحرية", "الجزائر", "أوروبا", "مكانة"] },
  { id: "m-ottoman-3", title: "خرائط الدولة العثمانية — السنة 3 متوسط", description: "خرائط توسّع الدولة العثمانية وعلاقاتها الخارجية", url: D + "10g3_A-xa51fLq2Zwd_uQEpyq398fk9-T", category: "maps", levels: ["3AM"], subjects: ["history"], keywords: ["العثمان", "الخريطة التاريخية", "العلاقات"] },
  { id: "m-africa-3", title: "خرائط وصور قارة إفريقيا — السنة 3 متوسط", description: "خرائط إفريقيا الطبيعية والبشرية والاقتصادية", url: D + "11ZbqRwAItLsLCR8oDgQwtTFclWWa9aOO", category: "maps", levels: ["3AM"], subjects: ["geography"], keywords: ["إفريقيا", "الساحل", "التصحر", "الأمن الغذائي", "السكان"] },
  { id: "m-europe-3", title: "خرائط وصور قارة أوروبا — السنة 3 متوسط", description: "خرائط أوروبا الطبيعية والاقتصادية والبشرية", url: D + "1JiZmeiihaBqmBaTXf394AAGtTzZc_B4K", category: "maps", levels: ["3AM"], subjects: ["geography"], keywords: ["أوروبا", "الاتحاد الأوروبي"] },
  { id: "m-oceania-3", title: "خرائط وصور قارة أوقيانوسيا — السنة 3 متوسط", description: "خرائط أوقيانوسيا وأستراليا", url: D + "1Bi6GREwMvIsd2oP4TRiPnNnnlHephvbo", category: "maps", levels: ["3AM"], subjects: ["geography"], keywords: ["أوقيانوسيا", "أستراليا", "المحيط"] },
  { id: "m-civ-3", title: "خرائط وصور التربية المدنية — السنة 3 متوسط", description: "سندات مدنية: مؤسسات، رموز الدولة، الحياة الديمقراطية", url: D + "1ZvtbyT4pp-psdk6yDWHSAaC-A6YYHBSh", category: "maps", levels: ["3AM"], subjects: ["civics"] },
  { id: "v-3", title: "فيديوهات — السنة 3 متوسط", description: "مقاطع تعليمية لوضعيات السنة الثالثة", url: D + "1udh7syKn7nY2iZYOPGXSYjMIEJy-JUAd", category: "videos", levels: ["3AM"], subjects: ["history", "geography", "civics"] },

  /* ═══════════ السنة الرابعة متوسط ═══════════ */
  { id: "m-hist-4", title: "خرائط تاريخية — السنة 4 متوسط", description: "خرائط الحربين والمقاومات والثورة التحريرية", url: D + "1ZYSZV1QaYcf6Tnkd3weev_ZL4KPCDTI0", category: "maps", levels: ["4AM"], subjects: ["history"], keywords: ["الحرب", "الثورة", "المقاومة", "الاستعمار", "المؤتمرات"] },
  { id: "p-hist-4", title: "صور تاريخية — السنة 4 متوسط", description: "صور وثائقية لأحداث القرن 20 والثورة التحريرية", url: D + "1eJlIUtRgY8AL80BxrFSwpMHqPHsh5DLi", category: "photos", levels: ["4AM"], subjects: ["history"], keywords: ["الثورة", "الاستقلال", "الجزائر", "جبهة", "جيش"] },
  { id: "t-hist-4", title: "نصوص تاريخية — السنة 4 متوسط", description: "نصوص ووثائق: بيانات، معاهدات، خطابات، مذكرات", url: D + "1RYUm3ufRgT2N8lsbBUZiifMBKoNsHMki", category: "texts", levels: ["4AM"], subjects: ["history"], keywords: ["الثورة", "بيان", "نص", "وثيقة", "معاهدة", "مؤتمر", "الصحوة", "الاستقلال"] },
  { id: "m-geo-nat-4", title: "خرائط طبيعية خاصة بالجزائر — السنة 4 متوسط", description: "التضاريس، المناخ، الغطاء النباتي، الشبكة المائية", url: D + "1G9WfucB2UihKsF3VlPOmu-7C_F3m8SFm", category: "maps", levels: ["4AM"], subjects: ["geography"], keywords: ["الموقع", "التضاريس", "المناخ", "طبيعية", "المساحة", "الشريط", "الأطلس", "الصحراء"] },
  { id: "m-geo-eco-4", title: "خرائط اقتصادية خاصة بالجزائر — السنة 4 متوسط", description: "الموارد، الطاقة، الصناعة، التجارة، التنمية", url: D + "1LxkzF6NSqx8L-AbCSDN7c7DxkYeD6gq3", category: "maps", levels: ["4AM"], subjects: ["geography"], keywords: ["الموارد", "الطاقة", "الغاز", "البترول", "الصناعة", "الاقتصاد", "التنمية", "السياحة", "التجارة"] },
  { id: "m-geo-hum-4", title: "خرائط بشرية خاصة بالجزائر — السنة 4 متوسط", description: "توزيع السكان، الكثافة، المدن، الهجرة", url: D + "1JOym_lyNyTPXIr_NLl4rJs5z6HyU0nv7", category: "maps", levels: ["4AM"], subjects: ["geography"], keywords: ["السكان", "النمو", "الكثافة", "المدن", "الهجرة", "الحضر", "الأعمار"] },
  { id: "m-pyramid-4", title: "تغير هرم الأعمار بالجزائر", description: "أهرام أعمار تفصيلية توضح التحول الديمغرافي", url: D + "1SnswxizDryjhlMyyZBM1CZQudD4Kg_MN", category: "maps", levels: ["4AM"], subjects: ["geography"], keywords: ["الأعمار", "الهرم", "الديمغرافي", "السكان", "الشيخوخة", "النمو"] },
  { id: "m-geo-blank-4", title: "خرائط صماء خاصة بالجزائر — السنة 4 متوسط", description: "خرائط فارغة للتدريب والتقويم", url: D + "1zjgHCNmKdwlN9wNBrqRUnJmCLjk-NsER", category: "maps", levels: ["4AM"], subjects: ["geography"], keywords: ["صماء", "تدريب", "تلوين"] },
  { id: "m-geo-mind-4", title: "خرائط ذهنية خاصة بالجزائر — السنة 4 متوسط", description: "خطاطات جاهزة لمجال الجزائر", url: D + "1-zV1SE9eq1L2syi59kHQqQAR_jf_VBSm", category: "maps", levels: ["4AM"], subjects: ["geography"], keywords: ["ذهنية", "خطاطة", "ملخص"] },
  { id: "m-civ-4", title: "التربية المدنية — السنة 4 متوسط", description: "سندات: المواطنة، الديمقراطية، حقوق الإنسان، المنظمات", url: D + "1-32qM7WMQYCd1XccFkNkNxDVsDegLptP", category: "maps", levels: ["4AM"], subjects: ["civics"] },
  { id: "v-4", title: "فيديوهات — السنة 4 متوسط", description: "مقاطع تعليمية لوضعيات السنة الرابعة + مراجعات BEM", url: D + "1M8MRyx6LBudUp2ftGuPeY8-8yljxytpw", category: "videos", levels: ["4AM"], subjects: ["history", "geography", "civics"] },

  /* ═══════════ المناهج والمخططات ═══════════ */
  { id: "curr-hist", title: "منهاج التاريخ — التعليم المتوسط 2016 (Word)", description: "المنهاج الرسمي كاملًا بصيغة قابلة للتحرير", url: "https://docs.google.com/document/d/1HFVfx7xKpps7dvgTxM2rHDvnUZ7K4WDc/edit", category: "curriculum", levels: ["1AM", "2AM", "3AM", "4AM"], subjects: ["history"] },
  { id: "curr-geo", title: "منهاج الجغرافيا — التعليم المتوسط 2016 (Word)", description: "المنهاج الرسمي كاملًا بصيغة قابلة للتحرير", url: "https://docs.google.com/document/d/1912SBOP0xwsD0rsnFjWy3cbgDT8DbU6F/edit", category: "curriculum", levels: ["1AM", "2AM", "3AM", "4AM"], subjects: ["geography"] },
  { id: "curr-civ", title: "منهاج التربية المدنية — التعليم المتوسط 2016 (Word)", description: "المنهاج الرسمي كاملًا بصيغة قابلة للتحرير", url: "https://docs.google.com/document/d/1OJ5Zzc5VHUnTG8xBkp693YVuY_Nra2qg/edit", category: "curriculum", levels: ["1AM", "2AM", "3AM", "4AM"], subjects: ["civics"] },
  { id: "curr-plans", title: "المخططات السنوية (الاجتماعيات المتوسط) 2022-2023", description: "الوثائق الرسمية التي بُنيت عليها المنصة", url: D + "1jJ_cNq2jmzzHmlhk-gjmsZ54H8s1xLg6", category: "curriculum", levels: ["1AM", "2AM", "3AM", "4AM"], subjects: ["history", "geography", "civics"] },
  { id: "g-adapt", title: "تكييف الكتب مع المناهج", description: "جداول مواءة كتب الجيل الثاني مع منهاج 2016", url: D + "1-397FDQuEmCXKHWqHPrVd4p1d7UumtIz", category: "guides", levels: ["1AM", "2AM", "3AM", "4AM"], subjects: ["history", "geography", "civics"] },
  { id: "g-trainee", title: "دليل مرافقة الأستاذ المتربص", description: "مرجع الأساتذة الجدد في التربص", url: D + "1jRyLK3LFcaQ9DS1kmPPTGcXUmAakqWlQ", category: "guides", levels: ["1AM", "2AM", "3AM", "4AM"], subjects: ["history", "geography", "civics"] },
  { id: "g-ppt", title: "بوربوينت متنوع", description: "عروض جاهزة لوضعيات متعددة", url: D + "1JgKJgkWOk4v1R6VR0cgTSqyPeOZL_gAJ", category: "guides", levels: ["1AM", "2AM", "3AM", "4AM"], subjects: ["history", "geography", "civics"] },
  { id: "g-khelifa", title: "توجيهات المفتش خليفة ياسين (بسكرة)", description: "توجيهات بيداغوجية رسمية من مفتش المادة", url: D + "1evFZzi0yrI-Qpwd55UnllWeBuCDapk7u", category: "guides", levels: ["1AM", "2AM", "3AM", "4AM"], subjects: ["history", "geography", "civics"] },
  { id: "g-beginner", title: "إرشادات مهنية للمدرسين المبتدئين", description: "نصائح عملية لبداية سليمة", url: D + "1myZPHdckM_I_T_UWZg2E-QPtoAOf6LTv", category: "guides", levels: ["1AM", "2AM", "3AM", "4AM"], subjects: ["history", "geography", "civics"] },
  { id: "g-aymen", title: "سندات الأستاذ أيمن", description: "سندات جاهزة مصنفة لوضعيات المنهاج", url: D + "1PPCSA1Rzn9ffUGpG-G8FxaZry5WmmOz2", category: "guides", levels: ["1AM", "2AM", "3AM", "4AM"], subjects: ["history", "geography", "civics"] },
  { id: "g-road", title: "التربية المرورية", description: "سندات ومقاطع التربية المرورية", url: D + "1iBd3VU8GTNYLrPEUlqT672GDTG-wwQB_", category: "guides", levels: ["1AM", "2AM", "3AM", "4AM"], subjects: ["civics"] },

  /* ═══════════ كتب ومراجع ═══════════ */
  { id: "b-gen2", title: "كتب الاجتماعيات المدرسية — الجيل الثاني (المتوسط)", description: "الكتب المدرسية الرسمية لكل المستويات", url: D + "1yeABntz6GCiGlJwHCiI1yfL0CXUxfmuz", category: "books", levels: ["1AM", "2AM", "3AM", "4AM"], subjects: ["history", "geography", "civics"], keywords: ["الكتاب", "المدرسي"] },
  { id: "b-guides", title: "أدلة كتب الاجتماعيات (المتوسط)", description: "أدلة الأستاذ الرسمية المرافقة للكتب", url: D + "1LPFOmXUPQQdMgSI28KY3_HdoT3DsMqc_", category: "books", levels: ["1AM", "2AM", "3AM", "4AM"], subjects: ["history", "geography", "civics"] },
  { id: "b-old-hist", title: "كتب دراسية جزائرية قديمة (تاريخ)", description: "أرشيف الكتب السابقة للتوثيق والمقارنة", url: D + "1sQ4D0Pt_EpPI2MU2u7DCQFZzh_qShIBw", category: "books", levels: ["1AM", "2AM", "3AM", "4AM"], subjects: ["history"] },
  { id: "b-old-geo", title: "كتب دراسية جزائرية قديمة (جغرافيا)", description: "أرشيف للتوثيق والمقارنة", url: D + "1SN7ePl6hHa_f5qTWqVVQCeZ9WfNkkib1", category: "books", levels: ["1AM", "2AM", "3AM", "4AM"], subjects: ["geography"] },
  { id: "b-old-civ", title: "كتب دراسية جزائرية قديمة (تربية مدنية)", description: "أرشيف للتوثيق والمقارنة", url: D + "1wCZRzOn32P_VsDLb1mwEvdCmrohZ4-Gv", category: "books", levels: ["1AM", "2AM", "3AM", "4AM"], subjects: ["civics"] },
  { id: "b-saadallah", title: "كتب الدكتور أبو القاسم سعد الله رحمه الله", description: "سلسلة تاريخ الجزائر الثقافي — مرجع تاريخي أساسي", url: D + "1XwJQFA9LGn2w9jOJrQQQdXURWXmhpZ33", category: "books", levels: ["3AM", "4AM"], subjects: ["history"] },
  { id: "b-jihad", title: "كتب جهاد الشعب الجزائري (بسام العسلي)", description: "مرجع موثق عن المقاومات الشعبية والثورة", url: D + "1J6oQoDxzq4n9aYqGStuZk0wg9exJaIVL", category: "books", levels: ["3AM", "4AM"], subjects: ["history"], keywords: ["المقاومة", "الثورة", "الجهاد"] },
  { id: "b-dz-hist", title: "كتب تاريخ الجزائر (تخدم المادة)", description: "مراجع تاريخية تخدم مقاطع التاريخ الوطني", url: D + "1lSixsoQu3AetEAwBoA42-Gpf55FpQ60X", category: "books", levels: ["3AM", "4AM"], subjects: ["history"] },
  { id: "b-geo", title: "كتب جغرافيا", description: "مراجع جغرافية عامة وجزائرية", url: D + "1HB9H-w4eX0oODRwrYb3WwOow8PCNHIQE", category: "books", levels: ["3AM", "4AM"], subjects: ["geography"] },
  { id: "b-atlas", title: "الأطالس", description: "أطالس تاريخية وجغرافية عالية الجودة", url: D + "1LpIk_osegik8PSdYE6C2wv7tFVFObBTt", category: "books", levels: ["1AM", "2AM", "3AM", "4AM"], subjects: ["history", "geography"] },
  { id: "b-masadir", title: "مجلات المصادر", description: "مجلات سندات دورية للمادة", url: D + "1GPObEkg5_qIvhSrW3Rwz3plScxKbmf6a", category: "books", levels: ["1AM", "2AM", "3AM", "4AM"], subjects: ["history", "geography", "civics"] },
  { id: "b-kan", title: "مجلات كان التاريخية", description: "عدد تاريخية موثقة غنية بالسندات", url: D + "1iq6ZnC3MOzHUBFfEpe0VNBDORYkkY4tN", category: "books", levels: ["1AM", "2AM", "3AM", "4AM"], subjects: ["history"] },
  { id: "b-thesis", title: "أطروحات جامعية", description: "أطروحات في التاريخ والجغرافيا تخدم التعميق", url: D + "1bZO4HcM8eU4e7N4d3sCaofJ5sFxLtKxz", category: "books", levels: ["4AM"], subjects: ["history", "geography"] },

  /* ═══════════ امتحانات ═══════════ */
  { id: "e-bem-hg", title: "امتحانات BEM — تاريخ وجغرافيا مع الحلول (2007-2024)", description: "18 سنة من مواضيع شهادة التعليم المتوسط محلولة — ذهب للاستعداد", url: "https://drive.google.com/file/d/16Ie4nGvyDoEJOyNMCXq3d5rjkr89QMg7/view", category: "exams", levels: ["4AM"], subjects: ["history", "geography"], keywords: ["امتحان", "اختبار", "شهادة", "وضعية إدماجية", "تقويم"] },
  { id: "e-bem-civ", title: "امتحانات BEM — تربية مدنية مع الحلول (2007-2024)", description: "18 سنة من مواضيع الشهادة محلولة", url: "https://drive.google.com/file/d/1yuqUqgkEYz_Ce7sSkX9GhpeUS475nLoZ/view", category: "exams", levels: ["4AM"], subjects: ["civics"], keywords: ["امتحان", "اختبار", "شهادة", "وضعية إدماجية", "تقويم"] },
  { id: "e-sites", title: "امتحانات مواقع التواصل (قدار الجيلالي)", description: "مواضيع مجمعة من مواقع الأساتذة", url: D + "1FdwmClgcp39Qnk-9eS56DWHml9JEy8Bn", category: "exams", levels: ["1AM", "2AM", "3AM", "4AM"], subjects: ["history", "geography", "civics"], keywords: ["امتحان", "اختبار", "تقويم"] },

  /* ═══════════ صوتيات ═══════════ */
  { id: "a-aswar", title: "أسوار التاريخ — بشير مديني", description: "سلسلة صوتية موثقة في تاريخ الجزائر", url: D + "1bCtbGUV09xAZYF79X6B1Hm3u1XljhfR4", category: "audio", levels: ["3AM", "4AM"], subjects: ["history"] },
  { id: "a-zbiri", title: "صوتيات — الطاهر الزبيري", description: "شهادات وتحليلات تاريخية", url: D + "1jXLTbM8tMXGEHKfyD7K6Hz9dAhKEUaPB", category: "audio", levels: ["3AM", "4AM"], subjects: ["history"] },
  { id: "a-revolution", title: "حصص خاصة بالثورة الجزائرية", description: "تسجيلات إذاعية ووثائقية عن الثورة", url: D + "10-rpvKDdZrKPItXKahJYjF01nHQYrwtt", category: "audio", levels: ["4AM"], subjects: ["history"], keywords: ["الثورة", "التحريرية"] },
  { id: "a-pages", title: "صفحات من التاريخ — حورية مفتوح", description: "سلسلة صوتية تعليمية", url: D + "1jyBFuTvECoJoOOiUMFCtGlntbtTYnlc7", category: "audio", levels: ["1AM", "2AM", "3AM", "4AM"], subjects: ["history"] },

  /* ═══════════ قنوات تعليمية ═══════════ */
  { id: "ch-belloucif", title: "نادي الأستاذ بلوصيف", description: "دروس وسندات في الاجتماعيات", url: "https://www.youtube.com/@user-in6rp1eu9f/videos", category: "channel", levels: ["1AM", "2AM", "3AM", "4AM"], subjects: ["history", "geography", "civics"] },
  { id: "ch-abderrahim", title: "الأستاذ عبد الرحيم", description: "دروس الاجتماعيات للشهادة والمستويات", url: "https://www.youtube.com/@prof_abderrahim/featured", category: "channel", levels: ["1AM", "2AM", "3AM", "4AM"], subjects: ["history", "geography", "civics"] },
  { id: "ch-noui", title: "الأستاذ مختار نوي", description: "دروس ومراجعات", url: "https://www.youtube.com/@MOKHTARNOUI", category: "channel", levels: ["1AM", "2AM", "3AM", "4AM"], subjects: ["history", "geography", "civics"] },
  { id: "ch-benchérif", title: "الأستاذ عبد القادر بن شريف", description: "دروس ووضعيات", url: "https://www.youtube.com/@user-hq7ej3nb9p/featured", category: "channel", levels: ["1AM", "2AM", "3AM", "4AM"], subjects: ["history", "geography", "civics"] },
  { id: "ch-tamaris", title: "تماريس Tamaris", description: "محتوى اجتماعيات تعليمي", url: "https://www.youtube.com/@tamaris-DZ/featured", category: "channel", levels: ["1AM", "2AM", "3AM", "4AM"], subjects: ["history", "geography", "civics"] },
  { id: "ch-bellhareth", title: "بلهواري جيلالي", description: "دروس ومراجعات", url: "https://www.youtube.com/@azer0358", category: "channel", levels: ["1AM", "2AM", "3AM", "4AM"], subjects: ["history", "geography", "civics"] },
  { id: "ch-khouja", title: "الأستاذ منصور خوجة", description: "دروس الاجتماعيات", url: "https://www.youtube.com/@bestteach2you476/featured", category: "channel", levels: ["1AM", "2AM", "3AM", "4AM"], subjects: ["history", "geography", "civics"] },
  { id: "ch-azzouzi", title: "عمار عزوزي", description: "دروس ومراجعات", url: "https://www.youtube.com/@AZZOUZIAMMAR", category: "channel", levels: ["1AM", "2AM", "3AM", "4AM"], subjects: ["history", "geography", "civics"] },
  { id: "ch-khelfa", title: "الأستاذ خلفة Khelfa", description: "دروس وسندات", url: "https://www.youtube.com/@khelfa19/featured", category: "channel", levels: ["1AM", "2AM", "3AM", "4AM"], subjects: ["history", "geography", "civics"] },
  { id: "ch-mahmoud", title: "الأستاذ محمود محمد", description: "دروس الاجتماعيات", url: "https://www.youtube.com/@prf_mahmoud/featured", category: "channel", levels: ["1AM", "2AM", "3AM", "4AM"], subjects: ["history", "geography", "civics"] },
  { id: "ch-guenni", title: "الأستاذة قني للاجتماعيات", description: "دروس ومراجعات", url: "https://www.youtube.com/@prof_guenni/featured", category: "channel", levels: ["1AM", "2AM", "3AM", "4AM"], subjects: ["history", "geography", "civics"] },
  { id: "ch-douroussi", title: "منصة دروسي التعليمية", description: "قوائم تشغيل مصنفة", url: "https://www.youtube.com/@Douroussi/playlists", category: "channel", levels: ["1AM", "2AM", "3AM", "4AM"], subjects: ["history", "geography", "civics"] },
  { id: "ch-khelifa", title: "الأستاذ ياسين خليفة", description: "دروس ومراجعات BEM", url: "https://www.youtube.com/@yacinekhelifa3211", category: "channel", levels: ["4AM"], subjects: ["history", "geography", "civics"] },
  { id: "ch-atlas", title: "خرائط زمنية Atlas", description: "خرائط تاريخية متحركة", url: "https://www.youtube.com/@faycalmuhammad", category: "channel", levels: ["1AM", "2AM", "3AM", "4AM"], subjects: ["history"] },
  { id: "ch-mansour", title: "المنصور للعلوم الاجتماعية", description: "محتوى تخصصي", url: "https://www.youtube.com/@mansoursalah-hp5lu/videos", category: "channel", levels: ["1AM", "2AM", "3AM", "4AM"], subjects: ["history", "geography", "civics"] },
  { id: "ch-gueddari", title: "قدار الجيلالي", description: "امتحانات ودروس", url: "https://www.youtube.com/@user-zt8dv2wi3x", category: "channel", levels: ["1AM", "2AM", "3AM", "4AM"], subjects: ["history", "geography", "civics"] },
];

/* ═══════════ أدوات المطابقة ═══════════ */

export function bankLevelFromName(level: string | undefined | null): BankLevel | null {
  if (!level) return null;
  if (/الأولى|الاولى|1/.test(level) && /متوسط/.test(level)) return "1AM";
  if (/الثانية|2/.test(level) && /متوسط/.test(level)) return "2AM";
  if (/الثالثة|3/.test(level) && /متوسط/.test(level)) return "3AM";
  if (/الرابعة|4/.test(level) && /متوسط/.test(level)) return "4AM";
  return null;
}

export function bankSubjectFromName(subject: string | undefined | null): BankSubject | null {
  if (!subject) return null;
  if (/تاريخ/.test(subject)) return "history";
  if (/جغراف/.test(subject)) return "geography";
  if (/مدني/.test(subject)) return "civics";
  return null;
}

/**
 * سندات مقترحة لوضعية بعينها:
 * أساس المستوى+المادة + كلمات عنوان الوضعية + BEM للسنة الرابعة.
 */
export function suggestedBankResources(input: {
  level?: string;
  subject?: string;
  title?: string;
  count?: number;
}): BankResource[] {
  const level = bankLevelFromName(input.level);
  const subject = bankSubjectFromName(input.subject);
  if (!level || !subject) return [];

  const title = (input.title ?? "").trim();
  const count = input.count ?? 6;

  const scored = RESOURCE_BANK.filter(
    (r) => r.levels.includes(level) && r.subjects.includes(subject),
  ).map((r) => {
    let score = 1;
    const kw = r.keywords ?? [];
    const hits = kw.filter((k) => title.includes(k)).length;
    if (hits > 0) score += hits * 3;
    if (r.category === "maps" || r.category === "photos" || r.category === "texts") score += 1;
    if (r.id === "e-bem-hg" || r.id === "e-bem-civ") score += 1;
    return { r, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, count).map((s) => s.r);
}
