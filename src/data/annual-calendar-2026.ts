/** تدرج ورقلة المقاطعة الأولى — العلوم الاجتماعية 2026/2027 */
export type CalendarKind = "rentree" | "diag" | "launch" | "learn" | "integration" | "exam" | "holiday" | "remedial";
export interface CalendarCell { kind: CalendarKind; title: string; segment: string; }
export type SubjectCal = "hist" | "geo" | "civ";
export type LevelCal = "1AM" | "2AM" | "3AM" | "4AM";
export const ANNUAL_CALENDAR_2026: Record<LevelCal, Record<string, Record<SubjectCal, CalendarCell>>> = {
  "1AM": {
    "9.4": { hist: { kind: "rentree", title: "الدخول المدرسي", segment: "الوثائق التاريخية" }, geo: { kind: "rentree", title: "الدخول المدرسي", segment: "المجال الجغرافي" }, civ: { kind: "rentree", title: "الدخول المدرسي", segment: "الحياة الجماعية" } },
    "10.1": { hist: { kind: "remedial", title: "معالجة بيداغوجية لتقويم المكتسبات", segment: "الوثائق التاريخية" }, geo: { kind: "remedial", title: "معالجة بيداغوجية لتقويم المكتسبات", segment: "المجال الجغرافي" }, civ: { kind: "remedial", title: "معالجة بيداغوجية لتقويم المكتسبات", segment: "الحياة الجماعية" } },
    "10.2": { hist: { kind: "learn", title: "الخطوات المنهجية لدراسة الآثار", segment: "الوثائق التاريخية" }, geo: { kind: "learn", title: "الإحداثيات الجغرافية", segment: "المجال الجغرافي" }, civ: { kind: "learn", title: "التنوع الثقافي", segment: "الحياة الجماعية" } },
    "10.3": { hist: { kind: "learn", title: "الخطوات المنهجية لدراسة الآثار", segment: "الوثائق التاريخية" }, geo: { kind: "learn", title: "الإحداثيات الجغرافية", segment: "المجال الجغرافي" }, civ: { kind: "learn", title: "التنوع الثقافي", segment: "الحياة الجماعية" } },
    "10.4": { hist: { kind: "learn", title: "عصور الإنسان ما قبل التاريخ", segment: "الوثائق التاريخية" }, geo: { kind: "learn", title: "المجموعات الطبيعية الكبرى على سطح الأرض", segment: "المجال الجغرافي" }, civ: { kind: "learn", title: "تقبل الآخر", segment: "الحياة الجماعية" } },
    "11.1": { hist: { kind: "learn", title: "عصور الإنسان ما قبل التاريخ", segment: "الوثائق التاريخية" }, geo: { kind: "learn", title: "المجموعات الطبيعية الكبرى على سطح الأرض", segment: "المجال الجغرافي" }, civ: { kind: "learn", title: "تقبل الآخر", segment: "الحياة الجماعية" } },
    "11.2": { hist: { kind: "learn", title: "نمط معيشة إنسان ما قبل التاريخ", segment: "الوثائق التاريخية" }, geo: { kind: "learn", title: "تأقلم الإنسان مع البيئات الجغرافية", segment: "المجال الجغرافي" }, civ: { kind: "learn", title: "العنف والميز العنصري", segment: "الحياة الجماعية" } },
    "11.3": { hist: { kind: "integration", title: "وضعية تعلم إدماج الموارد", segment: "الوثائق التاريخية" }, geo: { kind: "learn", title: "تأقلم الإنسان مع البيئات الجغرافية", segment: "المجال الجغرافي" }, civ: { kind: "learn", title: "العنف والميز العنصري", segment: "الحياة الجماعية" } },
    "11.4": { hist: { kind: "launch", title: "تقويم تشخيصي — التاريخ الوطني", segment: "التاريخ الوطني" }, geo: { kind: "integration", title: "وضعية تعلم إدماج الموارد", segment: "المجال الجغرافي" }, civ: { kind: "integration", title: "وضعية تعلم إدماج الموارد", segment: "الحياة الجماعية" } },
    "12.1": { hist: { kind: "learn", title: "الممالك القديمة في شمال إفريقيا", segment: "التاريخ الوطني" }, geo: { kind: "remedial", title: "معالجة محتملة", segment: "المجال الجغرافي" }, civ: { kind: "remedial", title: "معالجة محتملة", segment: "الحياة الجماعية" } },
    "12.2": { hist: { kind: "exam", title: "التقويم التحصيلي الأول", segment: "التاريخ الوطني" }, geo: { kind: "exam", title: "التقويم التحصيلي الأول", segment: "المجال الجغرافي" }, civ: { kind: "exam", title: "التقويم التحصيلي الأول", segment: "الحياة الجماعية" } },
    "12.3": { hist: { kind: "learn", title: "الممالك القديمة في شمال إفريقيا", segment: "التاريخ الوطني" }, geo: { kind: "launch", title: "تقويم تشخيصي — السكان والتنمية", segment: "السكان والتنمية" }, civ: { kind: "launch", title: "تقويم تشخيصي — الحياة المدنية", segment: "الحياة المدنية" } },
    "12.4": { hist: { kind: "holiday", title: "عطلة الشتاء", segment: "" }, geo: { kind: "holiday", title: "عطلة الشتاء", segment: "" }, civ: { kind: "holiday", title: "عطلة الشتاء", segment: "" } },
    "1.1": { hist: { kind: "holiday", title: "عطلة الشتاء", segment: "" }, geo: { kind: "holiday", title: "عطلة الشتاء", segment: "" }, civ: { kind: "holiday", title: "عطلة الشتاء", segment: "" } },
    "1.2": { hist: { kind: "learn", title: "تطور الحضارة اللوبية والبونيّة", segment: "التاريخ الوطني" }, geo: { kind: "learn", title: "توزيع السكان في العالم", segment: "السكان والتنمية" }, civ: { kind: "learn", title: "النظام الداخلي للمؤسسة التعليمية", segment: "الحياة المدنية" } },
    "1.3": { hist: { kind: "learn", title: "تطور الحضارة اللوبية والبونيّة", segment: "التاريخ الوطني" }, geo: { kind: "learn", title: "توزيع السكان في العالم", segment: "السكان والتنمية" }, civ: { kind: "learn", title: "النظام الداخلي للمؤسسة التعليمية", segment: "الحياة المدنية" } },
    "1.4": { hist: { kind: "learn", title: "الاحتلال الثلاثي ومقاومته", segment: "التاريخ الوطني" }, geo: { kind: "learn", title: "التجمعات السكانية الكبرى في العالم", segment: "السكان والتنمية" }, civ: { kind: "learn", title: "النظام الداخلي للقسم", segment: "الحياة المدنية" } },
    "2.1": { hist: { kind: "learn", title: "الاحتلال الثلاثي ومقاومته", segment: "التاريخ الوطني" }, geo: { kind: "learn", title: "التجمعات السكانية الكبرى في العالم", segment: "السكان والتنمية" }, civ: { kind: "learn", title: "الانضباط المدرسي", segment: "الحياة المدنية" } },
    "2.2": { hist: { kind: "learn", title: "الاحتلال الثلاثي ومقاومته", segment: "التاريخ الوطني" }, geo: { kind: "learn", title: "مشاكل التنمية في البلدان المتقدمة", segment: "السكان والتنمية" }, civ: { kind: "learn", title: "الانضباط المدرسي", segment: "الحياة المدنية" } },
    "2.3": { hist: { kind: "integration", title: "وضعية تعلم إدماج الموارد", segment: "التاريخ الوطني" }, geo: { kind: "learn", title: "مشاكل التنمية في البلدان المتقدمة", segment: "السكان والتنمية" }, civ: { kind: "integration", title: "وضعية تعلم إدماج الموارد", segment: "الحياة المدنية" } },
    "2.4": { hist: { kind: "remedial", title: "معالجة محتملة", segment: "التاريخ الوطني" }, geo: { kind: "integration", title: "وضعية تعلم إدماج الموارد", segment: "السكان والتنمية" }, civ: { kind: "remedial", title: "معالجة محتملة", segment: "الحياة المدنية" } },
    "3.1": { hist: { kind: "launch", title: "تقويم تشخيصي — التاريخ العام", segment: "التاريخ العام" }, geo: { kind: "remedial", title: "معالجة محتملة", segment: "السكان والتنمية" }, civ: { kind: "launch", title: "تقويم تشخيصي — الحياة الديمقراطية", segment: "الحياة الديمقراطية ومؤسسات الجمهورية" } },
    "3.2": { hist: { kind: "exam", title: "التقويم التحصيلي الثاني", segment: "التاريخ العام" }, geo: { kind: "exam", title: "التقويم التحصيلي الثاني", segment: "السكان والتنمية" }, civ: { kind: "exam", title: "التقويم التحصيلي الثاني", segment: "الحياة الديمقراطية ومؤسسات الجمهورية" } },
    "3.3": { hist: { kind: "learn", title: "مواقع ومواطن الحضارات القديمة", segment: "التاريخ العام" }, geo: { kind: "launch", title: "تقويم تشخيصي — السكان والبيئة", segment: "السكان والبيئة" }, civ: { kind: "learn", title: "الدولة الجزائرية", segment: "الحياة الديمقراطية ومؤسسات الجمهورية" } },
    "3.4": { hist: { kind: "holiday", title: "عطلة الربيع", segment: "" }, geo: { kind: "holiday", title: "عطلة الربيع", segment: "" }, civ: { kind: "holiday", title: "عطلة الربيع", segment: "" } },
    "4.1": { hist: { kind: "holiday", title: "عطلة الربيع", segment: "" }, geo: { kind: "holiday", title: "عطلة الربيع", segment: "" }, civ: { kind: "holiday", title: "عطلة الربيع", segment: "" } },
    "4.2": { hist: { kind: "learn", title: "منجزات الحضارات القديمة", segment: "التاريخ العام" }, geo: { kind: "learn", title: "التدهور البيئي", segment: "السكان والبيئة" }, civ: { kind: "learn", title: "سلطات الدولة الجزائرية", segment: "الحياة الديمقراطية ومؤسسات الجمهورية" } },
    "4.3": { hist: { kind: "learn", title: "منجزات الحضارات القديمة", segment: "التاريخ العام" }, geo: { kind: "learn", title: "التهيئة الإقليمية", segment: "السكان والبيئة" }, civ: { kind: "learn", title: "سلطات الدولة الجزائرية", segment: "الحياة الديمقراطية ومؤسسات الجمهورية" } },
    "4.4": { hist: { kind: "learn", title: "عوامل التفاعل بين الحضارات القديمة", segment: "التاريخ العام" }, geo: { kind: "learn", title: "حل مشكل بيئي من محيطه", segment: "السكان والبيئة" }, civ: { kind: "learn", title: "العلاقة بين الحاكم والمحكوم", segment: "الحياة الديمقراطية ومؤسسات الجمهورية" } },
    "5.1": { hist: { kind: "integration", title: "وضعية تعلم إدماج الموارد", segment: "التاريخ العام" }, geo: { kind: "integration", title: "وضعية تعلم إدماج الموارد", segment: "السكان والبيئة" }, civ: { kind: "integration", title: "وضعية تعلم إدماج الموارد", segment: "الحياة الديمقراطية ومؤسسات الجمهورية" } },
    "5.2": { hist: { kind: "exam", title: "التقويم التحصيلي للفصل الثالث", segment: "التاريخ العام" }, geo: { kind: "exam", title: "التقويم التحصيلي للفصل الثالث", segment: "السكان والبيئة" }, civ: { kind: "exam", title: "التقويم التحصيلي للفصل الثالث", segment: "الحياة الديمقراطية ومؤسسات الجمهورية" } },
  },
  "2AM": {
    "9.4": { hist: { kind: "rentree", title: "الدخول المدرسي", segment: "الوثائق التاريخية" }, geo: { kind: "rentree", title: "الدخول المدرسي", segment: "المجال الجغرافي" }, civ: { kind: "rentree", title: "الدخول المدرسي", segment: "الحياة الجماعية" } },
    "10.1": { hist: { kind: "diag", title: "تقويم تشخيصي + وضعية الانطلاق", segment: "الوثائق التاريخية" }, geo: { kind: "diag", title: "تقويم تشخيصي + وضعية الانطلاق", segment: "المجال الجغرافي" }, civ: { kind: "diag", title: "تقويم تشخيصي + وضعية الانطلاق", segment: "الحياة الجماعية" } },
    "10.2": { hist: { kind: "learn", title: "دراسة الوثيقة التاريخية", segment: "الوثائق التاريخية" }, geo: { kind: "learn", title: "مظاهر السطح في قارة آسيا", segment: "المجال الجغرافي" }, civ: { kind: "learn", title: "الحوار", segment: "الحياة الجماعية" } },
    "10.3": { hist: { kind: "learn", title: "ميادين تحول المجتمع الإسلامي", segment: "الوثائق التاريخية" }, geo: { kind: "learn", title: "مظاهر السطح في قارة آسيا", segment: "المجال الجغرافي" }, civ: { kind: "learn", title: "الحوار وورشة التفكير التشاركي", segment: "الحياة الجماعية" } },
    "10.4": { hist: { kind: "learn", title: "ميادين تحول المجتمع الإسلامي", segment: "الوثائق التاريخية" }, geo: { kind: "learn", title: "التباين والتنوع المناخي في آسيا", segment: "المجال الجغرافي" }, civ: { kind: "learn", title: "التنظيمات الاجتماعية والثقافية والرياضية", segment: "الحياة الجماعية" } },
    "11.1": { hist: { kind: "learn", title: "التطور الحضاري للدولة الإسلامية", segment: "الوثائق التاريخية" }, geo: { kind: "learn", title: "التباين والتنوع المناخي في آسيا", segment: "المجال الجغرافي" }, civ: { kind: "learn", title: "التنظيمات الاجتماعية والثقافية والرياضية", segment: "الحياة الجماعية" } },
    "11.2": { hist: { kind: "learn", title: "التطور الحضاري للدولة الإسلامية", segment: "الوثائق التاريخية" }, geo: { kind: "learn", title: "أثر المناخ الموسمي وتأقلم الإنسان معه", segment: "المجال الجغرافي" }, civ: { kind: "learn", title: "التنظيمات الاجتماعية والثقافية والرياضية", segment: "الحياة الجماعية" } },
    "11.3": { hist: { kind: "learn", title: "التطور الحضاري للدولة الإسلامية", segment: "الوثائق التاريخية" }, geo: { kind: "learn", title: "أثر المناخ الموسمي وتأقلم الإنسان معه", segment: "المجال الجغرافي" }, civ: { kind: "integration", title: "وضعية تعلم إدماج الموارد", segment: "الحياة الجماعية" } },
    "11.4": { hist: { kind: "exam", title: "التقويم التحصيلي الأول", segment: "الوثائق التاريخية" }, geo: { kind: "integration", title: "وضعية تعلم إدماج الموارد", segment: "المجال الجغرافي" }, civ: { kind: "exam", title: "التقويم التحصيلي الأول", segment: "الحياة الجماعية" } },
    "12.1": { hist: { kind: "launch", title: "تقويم تشخيصي — التاريخ الوطني", segment: "التاريخ الوطني" }, geo: { kind: "launch", title: "تقويم تشخيصي — السكان والتنمية", segment: "السكان والتنمية" }, civ: { kind: "launch", title: "تقويم تشخيصي — الحياة المدنية", segment: "الحياة المدنية" } },
    "12.2": { hist: { kind: "exam", title: "التقويم التحصيلي الأول", segment: "التاريخ الوطني" }, geo: { kind: "exam", title: "التقويم التحصيلي الأول", segment: "السكان والتنمية" }, civ: { kind: "exam", title: "التقويم التحصيلي الأول", segment: "الحياة المدنية" } },
    "12.3": { hist: { kind: "learn", title: "الفتح الإسلامي لبلاد المغرب", segment: "التاريخ الوطني" }, geo: { kind: "learn", title: "الواقع الديمغرافي في الصين واليابان", segment: "السكان والتنمية" }, civ: { kind: "learn", title: "وسائل الإعلام", segment: "الحياة المدنية" } },
    "12.4": { hist: { kind: "holiday", title: "عطلة الشتاء", segment: "" }, geo: { kind: "holiday", title: "عطلة الشتاء", segment: "" }, civ: { kind: "holiday", title: "عطلة الشتاء", segment: "" } },
    "1.1": { hist: { kind: "holiday", title: "عطلة الشتاء", segment: "" }, geo: { kind: "holiday", title: "عطلة الشتاء", segment: "" }, civ: { kind: "holiday", title: "عطلة الشتاء", segment: "" } },
    "1.2": { hist: { kind: "learn", title: "الفتح الإسلامي لبلاد المغرب", segment: "التاريخ الوطني" }, geo: { kind: "learn", title: "الواقع الديمغرافي في الصين واليابان", segment: "السكان والتنمية" }, civ: { kind: "learn", title: "وسائل الإعلام", segment: "الحياة المدنية" } },
    "1.3": { hist: { kind: "learn", title: "الدويلات الإسلامية في الجزائر وبلاد المغرب الإسلامي", segment: "التاريخ الوطني" }, geo: { kind: "learn", title: "الموارد الطبيعية في الصين واليابان", segment: "السكان والتنمية" }, civ: { kind: "learn", title: "حرية التعبير واحترام الرأي الآخر", segment: "الحياة المدنية" } },
    "1.4": { hist: { kind: "learn", title: "الدويلات الإسلامية في الجزائر وبلاد المغرب الإسلامي", segment: "التاريخ الوطني" }, geo: { kind: "learn", title: "الموارد الطبيعية في الصين واليابان", segment: "السكان والتنمية" }, civ: { kind: "learn", title: "حرية التعبير واحترام الرأي الآخر", segment: "الحياة المدنية" } },
    "2.1": { hist: { kind: "learn", title: "انعكاسات تراجع السيادة الإسلامية على الأندلس", segment: "التاريخ الوطني" }, geo: { kind: "learn", title: "استراتيجية التنمية في الصين واليابان", segment: "السكان والتنمية" }, civ: { kind: "learn", title: "شبكات التواصل الاجتماعي", segment: "الحياة المدنية" } },
    "2.2": { hist: { kind: "learn", title: "انعكاسات تراجع السيادة الإسلامية على الأندلس", segment: "التاريخ الوطني" }, geo: { kind: "learn", title: "استراتيجية التنمية في الصين واليابان", segment: "السكان والتنمية" }, civ: { kind: "learn", title: "شبكات التواصل الاجتماعي", segment: "الحياة المدنية" } },
    "2.3": { hist: { kind: "integration", title: "وضعية تعلم إدماج الموارد", segment: "التاريخ الوطني" }, geo: { kind: "integration", title: "وضعية تعلم إدماج الموارد", segment: "السكان والتنمية" }, civ: { kind: "integration", title: "وضعية تعلم إدماج الموارد", segment: "الحياة المدنية" } },
    "2.4": { hist: { kind: "remedial", title: "معالجة محتملة", segment: "التاريخ الوطني" }, geo: { kind: "launch", title: "تقويم تشخيصي — السكان والبيئة", segment: "السكان والبيئة" }, civ: { kind: "remedial", title: "معالجة محتملة", segment: "الحياة المدنية" } },
    "3.1": { hist: { kind: "launch", title: "تقويم تشخيصي — التاريخ العام", segment: "التاريخ العام" }, geo: { kind: "learn", title: "التهيئة الإقليمية في البرازيل", segment: "السكان والبيئة" }, civ: { kind: "launch", title: "تقويم تشخيصي — الحياة الديمقراطية", segment: "الحياة الديمقراطية ومؤسسات الجمهورية" } },
    "3.2": { hist: { kind: "exam", title: "التقويم التحصيلي الثاني", segment: "التاريخ العام" }, geo: { kind: "exam", title: "التقويم التحصيلي الثاني", segment: "السكان والبيئة" }, civ: { kind: "exam", title: "التقويم التحصيلي الثاني", segment: "الحياة الديمقراطية ومؤسسات الجمهورية" } },
    "3.3": { hist: { kind: "learn", title: "انتشار الإسلام في الشرق والغرب", segment: "التاريخ العام" }, geo: { kind: "learn", title: "التهيئة الإقليمية في البرازيل", segment: "السكان والبيئة" }, civ: { kind: "learn", title: "الانتخابات", segment: "الحياة الديمقراطية ومؤسسات الجمهورية" } },
    "3.4": { hist: { kind: "holiday", title: "عطلة الربيع", segment: "" }, geo: { kind: "holiday", title: "عطلة الربيع", segment: "" }, civ: { kind: "holiday", title: "عطلة الربيع", segment: "" } },
    "4.1": { hist: { kind: "holiday", title: "عطلة الربيع", segment: "" }, geo: { kind: "holiday", title: "عطلة الربيع", segment: "" }, civ: { kind: "holiday", title: "عطلة الربيع", segment: "" } },
    "4.2": { hist: { kind: "learn", title: "انتشار الإسلام في الشرق والغرب", segment: "التاريخ العام" }, geo: { kind: "learn", title: "تناقضات تهيئة الإقليم في الأمازون", segment: "السكان والبيئة" }, civ: { kind: "learn", title: "المجالس المنتخبة ومهامها", segment: "الحياة الديمقراطية ومؤسسات الجمهورية" } },
    "4.3": { hist: { kind: "learn", title: "مظاهر الحضارة الإسلامية", segment: "التاريخ العام" }, geo: { kind: "learn", title: "تناقضات تهيئة الإقليم في الأمازون", segment: "السكان والبيئة" }, civ: { kind: "learn", title: "المجالس المنتخبة ومهامها", segment: "الحياة الديمقراطية ومؤسسات الجمهورية" } },
    "4.4": { hist: { kind: "learn", title: "مظاهر تأثير الحضارة الإسلامية في أوروبا والعالم", segment: "التاريخ العام" }, geo: { kind: "learn", title: "اقتراح حلول لتجاوز مشاكل البيئة في البرازيل", segment: "السكان والبيئة" }, civ: { kind: "learn", title: "المجالس المنتخبة وعلاقتها بالمواطن", segment: "الحياة الديمقراطية ومؤسسات الجمهورية" } },
    "5.1": { hist: { kind: "integration", title: "وضعية تعلم إدماج الموارد", segment: "التاريخ العام" }, geo: { kind: "integration", title: "وضعية تعلم إدماج الموارد", segment: "السكان والبيئة" }, civ: { kind: "integration", title: "وضعية تعلم إدماج الموارد", segment: "الحياة الديمقراطية ومؤسسات الجمهورية" } },
    "5.2": { hist: { kind: "exam", title: "التقويم التحصيلي للفصل الثالث", segment: "التاريخ العام" }, geo: { kind: "exam", title: "التقويم التحصيلي للفصل الثالث", segment: "السكان والبيئة" }, civ: { kind: "exam", title: "التقويم التحصيلي للفصل الثالث", segment: "الحياة الديمقراطية ومؤسسات الجمهورية" } },
  },
  "3AM": {
    "9.4": { hist: { kind: "rentree", title: "الدخول المدرسي", segment: "الوثائق التاريخية" }, geo: { kind: "rentree", title: "الدخول المدرسي", segment: "المجال الجغرافي" }, civ: { kind: "rentree", title: "الدخول المدرسي", segment: "الحياة الجماعية" } },
    "10.1": { hist: { kind: "diag", title: "تقويم تشخيصي + وضعية الانطلاق", segment: "الوثائق التاريخية" }, geo: { kind: "diag", title: "تقويم تشخيصي + وضعية الانطلاق", segment: "المجال الجغرافي" }, civ: { kind: "diag", title: "تقويم تشخيصي + وضعية الانطلاق", segment: "الحياة الجماعية" } },
    "10.2": { hist: { kind: "learn", title: "الخطوات المنهجية لدراسة الخريطة التاريخية", segment: "الوثائق التاريخية" }, geo: { kind: "learn", title: "الموقع والخصائص الطبيعية لأوقيانوسيا", segment: "المجال الجغرافي" }, civ: { kind: "learn", title: "التراث الثقافي الوطني والعالمي", segment: "الحياة الجماعية" } },
    "10.3": { hist: { kind: "learn", title: "نشأة الدولة العثمانية", segment: "الوثائق التاريخية" }, geo: { kind: "learn", title: "الموقع والخصائص الطبيعية لأوقيانوسيا", segment: "المجال الجغرافي" }, civ: { kind: "learn", title: "التراث الثقافي الوطني والعالمي", segment: "الحياة الجماعية" } },
    "10.4": { hist: { kind: "learn", title: "نشأة الدولة العثمانية", segment: "الوثائق التاريخية" }, geo: { kind: "learn", title: "تهيئة الإقليم في البيئة المحيطية", segment: "المجال الجغرافي" }, civ: { kind: "learn", title: "المحميات الوطنية", segment: "الحياة الجماعية" } },
    "11.1": { hist: { kind: "learn", title: "العلاقات الخارجية للدولة العثمانية", segment: "الوثائق التاريخية" }, geo: { kind: "learn", title: "حلول لمشاكل التنمية في أوقيانوسيا", segment: "المجال الجغرافي" }, civ: { kind: "learn", title: "المحميات الوطنية", segment: "الحياة الجماعية" } },
    "11.2": { hist: { kind: "learn", title: "العلاقات الخارجية للدولة العثمانية", segment: "الوثائق التاريخية" }, geo: { kind: "learn", title: "حلول لمشاكل التنمية في أوقيانوسيا", segment: "المجال الجغرافي" }, civ: { kind: "learn", title: "حماية التراث الوطني", segment: "الحياة الجماعية" } },
    "11.3": { hist: { kind: "integration", title: "وضعية تعلم إدماج الموارد", segment: "الوثائق التاريخية" }, geo: { kind: "integration", title: "وضعية تعلم إدماج الموارد", segment: "المجال الجغرافي" }, civ: { kind: "integration", title: "وضعية تعلم إدماج الموارد", segment: "الحياة الجماعية" } },
    "11.4": { hist: { kind: "launch", title: "تقويم تشخيصي", segment: "التاريخ الوطني" }, geo: { kind: "launch", title: "تقويم تشخيصي", segment: "السكان والتنمية" }, civ: { kind: "launch", title: "تقويم تشخيصي", segment: "الحياة المدنية" } },
    "12.1": { hist: { kind: "learn", title: "التنظيم السياسي والإداري للدولة الجزائرية الحديثة", segment: "التاريخ الوطني" }, geo: { kind: "learn", title: "قارة إفريقيا: الخصائص الطبيعية", segment: "السكان والتنمية" }, civ: { kind: "learn", title: "الهوية والجنسية", segment: "الحياة المدنية" } },
    "12.2": { hist: { kind: "exam", title: "التقويم التحصيلي الأول", segment: "التاريخ الوطني" }, geo: { kind: "exam", title: "التقويم التحصيلي الأول", segment: "السكان والتنمية" }, civ: { kind: "exam", title: "التقويم التحصيلي الأول", segment: "الحياة المدنية" } },
    "12.3": { hist: { kind: "learn", title: "التنظيم السياسي والإداري للدولة الجزائرية الحديثة", segment: "التاريخ الوطني" }, geo: { kind: "learn", title: "قارة إفريقيا: الخصائص الطبيعية", segment: "السكان والتنمية" }, civ: { kind: "learn", title: "الهوية والجنسية", segment: "الحياة المدنية" } },
    "12.4": { hist: { kind: "holiday", title: "عطلة الشتاء", segment: "" }, geo: { kind: "holiday", title: "عطلة الشتاء", segment: "" }, civ: { kind: "holiday", title: "عطلة الشتاء", segment: "" } },
    "1.1": { hist: { kind: "holiday", title: "عطلة الشتاء", segment: "" }, geo: { kind: "holiday", title: "عطلة الشتاء", segment: "" }, civ: { kind: "holiday", title: "عطلة الشتاء", segment: "" } },
    "1.2": { hist: { kind: "learn", title: "دور الأسطول والبحرية الجزائرية في البحر المتوسط", segment: "التاريخ الوطني" }, geo: { kind: "learn", title: "التنوع والتباين الجغرافيين في إفريقيا", segment: "السكان والتنمية" }, civ: { kind: "learn", title: "المسؤولية تجاه المحيط", segment: "الحياة المدنية" } },
    "1.3": { hist: { kind: "learn", title: "دور الأسطول والبحرية الجزائرية في البحر المتوسط", segment: "التاريخ الوطني" }, geo: { kind: "learn", title: "صعوبات التنمية في إفريقيا", segment: "السكان والتنمية" }, civ: { kind: "learn", title: "المسؤولية تجاه المحيط", segment: "الحياة المدنية" } },
    "1.4": { hist: { kind: "learn", title: "دور الأسطول والبحرية الجزائرية في البحر المتوسط", segment: "التاريخ الوطني" }, geo: { kind: "learn", title: "صعوبات التنمية في إفريقيا", segment: "السكان والتنمية" }, civ: { kind: "learn", title: "المساهمة في بناء حياة المجتمع (ممارسة المواطنة)", segment: "الحياة المدنية" } },
    "2.1": { hist: { kind: "learn", title: "مكانة الجزائر الدولية وعلاقاتها الخارجية", segment: "التاريخ الوطني" }, geo: { kind: "learn", title: "متناقضات التنمية في إفريقيا", segment: "السكان والتنمية" }, civ: { kind: "learn", title: "المساهمة في بناء حياة المجتمع (ممارسة المواطنة)", segment: "الحياة المدنية" } },
    "2.2": { hist: { kind: "learn", title: "مكانة الجزائر الدولية وعلاقاتها الخارجية", segment: "التاريخ الوطني" }, geo: { kind: "learn", title: "متناقضات التنمية في إفريقيا", segment: "السكان والتنمية" }, civ: { kind: "integration", title: "وضعية تعلم إدماج الموارد", segment: "الحياة المدنية" } },
    "2.3": { hist: { kind: "learn", title: "مكانة الجزائر الدولية وعلاقاتها الخارجية", segment: "التاريخ الوطني" }, geo: { kind: "learn", title: "إدماج: جنوب إفريقيا نموذج", segment: "السكان والتنمية" }, civ: { kind: "remedial", title: "معالجة محتملة", segment: "الحياة المدنية" } },
    "2.4": { hist: { kind: "integration", title: "وضعية تعلم إدماج الموارد", segment: "التاريخ الوطني" }, geo: { kind: "remedial", title: "معالجة محتملة", segment: "السكان والتنمية" }, civ: { kind: "launch", title: "تقويم تشخيصي", segment: "الحياة الديمقراطية ومؤسسات الجمهورية" } },
    "3.1": { hist: { kind: "launch", title: "تقويم تشخيصي — التاريخ العام", segment: "التاريخ العام" }, geo: { kind: "launch", title: "تقويم تشخيصي", segment: "السكان والبيئة" }, civ: { kind: "learn", title: "المنظمات الإقليمية والدولية", segment: "الحياة الديمقراطية ومؤسسات الجمهورية" } },
    "3.2": { hist: { kind: "exam", title: "التقويم التحصيلي الثاني", segment: "التاريخ العام" }, geo: { kind: "exam", title: "التقويم التحصيلي الثاني", segment: "السكان والبيئة" }, civ: { kind: "exam", title: "التقويم التحصيلي الثاني", segment: "الحياة الديمقراطية ومؤسسات الجمهورية" } },
    "3.3": { hist: { kind: "learn", title: "النهضة الأوروبية", segment: "التاريخ العام" }, geo: { kind: "learn", title: "التصنيع في قارة أوروبا", segment: "السكان والبيئة" }, civ: { kind: "learn", title: "المنظمات الإقليمية والدولية", segment: "الحياة الديمقراطية ومؤسسات الجمهورية" } },
    "3.4": { hist: { kind: "holiday", title: "عطلة الربيع", segment: "" }, geo: { kind: "holiday", title: "عطلة الربيع", segment: "" }, civ: { kind: "holiday", title: "عطلة الربيع", segment: "" } },
    "4.1": { hist: { kind: "holiday", title: "عطلة الربيع", segment: "" }, geo: { kind: "holiday", title: "عطلة الربيع", segment: "" }, civ: { kind: "holiday", title: "عطلة الربيع", segment: "" } },
    "4.2": { hist: { kind: "learn", title: "النهضة الأوروبية", segment: "التاريخ العام" }, geo: { kind: "learn", title: "انعكاسات التطور الصناعي على البيئة في أوروبا", segment: "السكان والبيئة" }, civ: { kind: "learn", title: "دور ومهام منظمة اليونيسف واليونيسكو", segment: "الحياة الديمقراطية ومؤسسات الجمهورية" } },
    "4.3": { hist: { kind: "learn", title: "أثر الحضارة الإسلامية في قيام النهضة الأوروبية", segment: "التاريخ العام" }, geo: { kind: "learn", title: "حلول لمشاكل التلوث في البحر الأبيض المتوسط", segment: "السكان والبيئة" }, civ: { kind: "learn", title: "الجزائر ومنظمة اليونيسف واليونيسكو", segment: "الحياة الديمقراطية ومؤسسات الجمهورية" } },
    "4.4": { hist: { kind: "learn", title: "اختلال التوازن بين الشرق الإسلامي والغرب المسيحي", segment: "التاريخ العام" }, geo: { kind: "integration", title: "وضعية تعلم إدماج الموارد", segment: "السكان والبيئة" }, civ: { kind: "integration", title: "وضعية تعلم إدماج الموارد", segment: "الحياة الديمقراطية ومؤسسات الجمهورية" } },
    "5.1": { hist: { kind: "integration", title: "وضعية تعلم إدماج الموارد", segment: "التاريخ العام" }, geo: { kind: "remedial", title: "معالجة محتملة", segment: "السكان والبيئة" }, civ: { kind: "remedial", title: "معالجة محتملة", segment: "الحياة الديمقراطية ومؤسسات الجمهورية" } },
    "5.2": { hist: { kind: "exam", title: "التقويم التحصيلي للفصل الثالث", segment: "التاريخ العام" }, geo: { kind: "exam", title: "التقويم التحصيلي للفصل الثالث", segment: "السكان والبيئة" }, civ: { kind: "exam", title: "التقويم التحصيلي للفصل الثالث", segment: "الحياة الديمقراطية ومؤسسات الجمهورية" } },
  },
  "4AM": {
    "9.4": { hist: { kind: "diag", title: "تقويم تشخيصي + وضعية الانطلاق", segment: "الوثائق التاريخية" }, geo: { kind: "rentree", title: "الدخول المدرسي", segment: "المجال الجغرافي" }, civ: { kind: "rentree", title: "الدخول المدرسي", segment: "الحياة الجماعية" } },
    "10.1": { hist: { kind: "learn", title: "خطوات دراسة الوثيقة التاريخية", segment: "الوثائق التاريخية" }, geo: { kind: "diag", title: "تقويم تشخيصي + وضعية الانطلاق", segment: "المجال الجغرافي" }, civ: { kind: "diag", title: "تقويم تشخيصي + وضعية الانطلاق", segment: "الحياة الجماعية" } },
    "10.2": { hist: { kind: "learn", title: "دراسة رسالة بولينياك", segment: "الوثائق التاريخية" }, geo: { kind: "learn", title: "موقع الجزائر وأهميته", segment: "المجال الجغرافي" }, civ: { kind: "learn", title: "الصلح والوساطة الاجتماعية", segment: "الحياة الجماعية" } },
    "10.3": { hist: { kind: "learn", title: "نداء أول نوفمبر واستنتاج دلالاته", segment: "الوثائق التاريخية" }, geo: { kind: "learn", title: "التنوع والتباين الإقليمي في الجزائر (مظاهر السطح)", segment: "المجال الجغرافي" }, civ: { kind: "learn", title: "الصلح والوساطة الاجتماعية", segment: "الحياة الجماعية" } },
    "10.4": { hist: { kind: "integration", title: "وضعية تعلم إدماج الموارد", segment: "الوثائق التاريخية" }, geo: { kind: "learn", title: "التنوع والتباين الإقليمي في الجزائر (مظاهر السطح)", segment: "المجال الجغرافي" }, civ: { kind: "learn", title: "مؤسسات القضاء في الجزائر", segment: "الحياة الجماعية" } },
    "11.1": { hist: { kind: "launch", title: "تقويم تشخيصي — الاحتلال والمقاومة", segment: "التاريخ الوطني" }, geo: { kind: "learn", title: "تنوع المناخ وتأثيره على الشبكة الهيدروغرافية والغطاء النباتي", segment: "المجال الجغرافي" }, civ: { kind: "learn", title: "مؤسسات القضاء في الجزائر", segment: "الحياة الجماعية" } },
    "11.2": { hist: { kind: "learn", title: "الاحتلال الفرنسي للجزائر والمقاومة 1830–1954", segment: "التاريخ الوطني" }, geo: { kind: "learn", title: "تنوع المناخ وتأثيره على الشبكة الهيدروغرافية والغطاء النباتي", segment: "المجال الجغرافي" }, civ: { kind: "learn", title: "تقرير عن جلسة صلح أو محاكمة", segment: "الحياة الجماعية" } },
    "11.3": { hist: { kind: "learn", title: "المقاومات الشعبية", segment: "التاريخ الوطني" }, geo: { kind: "integration", title: "وضعية تعلم إدماج الموارد", segment: "المجال الجغرافي" }, civ: { kind: "integration", title: "وضعية تعلم إدماج الموارد", segment: "الحياة الجماعية" } },
    "11.4": { hist: { kind: "learn", title: "المقاومات الشعبية", segment: "التاريخ الوطني" }, geo: { kind: "launch", title: "تقويم تشخيصي", segment: "السكان والتنمية" }, civ: { kind: "launch", title: "تقويم تشخيصي", segment: "الحياة المدنية" } },
    "12.1": { hist: { kind: "learn", title: "السياسة الاستعمارية", segment: "التاريخ الوطني" }, geo: { kind: "learn", title: "الواقع الديمغرافي في الجزائر (نمو السكان وتوزيعهم)", segment: "السكان والتنمية" }, civ: { kind: "learn", title: "حقوق الإنسان: الميثاق العالمي", segment: "الحياة المدنية" } },
    "12.2": { hist: { kind: "exam", title: "التقويم التحصيلي الأول", segment: "التاريخ الوطني" }, geo: { kind: "exam", title: "التقويم التحصيلي الأول", segment: "السكان والتنمية" }, civ: { kind: "exam", title: "التقويم التحصيلي الأول", segment: "الحياة المدنية" } },
    "12.3": { hist: { kind: "learn", title: "السياسة الاستعمارية", segment: "التاريخ الوطني" }, geo: { kind: "learn", title: "الواقع الديمغرافي في الجزائر (نمو السكان وتوزيعهم)", segment: "السكان والتنمية" }, civ: { kind: "learn", title: "حقوق الطفل وحقوق المرأة", segment: "الحياة المدنية" } },
    "12.4": { hist: { kind: "holiday", title: "عطلة الشتاء", segment: "" }, geo: { kind: "holiday", title: "عطلة الشتاء", segment: "" }, civ: { kind: "holiday", title: "عطلة الشتاء", segment: "" } },
    "1.1": { hist: { kind: "holiday", title: "عطلة الشتاء", segment: "" }, geo: { kind: "holiday", title: "عطلة الشتاء", segment: "" }, civ: { kind: "holiday", title: "عطلة الشتاء", segment: "" } },
    "1.2": { hist: { kind: "learn", title: "الحركة الوطنية واتجاهاتها 1919–1954", segment: "التاريخ الوطني" }, geo: { kind: "learn", title: "التنمية الاقتصادية في الجزائر", segment: "السكان والتنمية" }, civ: { kind: "learn", title: "المؤسسات الاجتماعية والسياسية: الأحزاب", segment: "الحياة المدنية" } },
    "1.3": { hist: { kind: "learn", title: "الحركة الوطنية واتجاهاتها 1919–1954", segment: "التاريخ الوطني" }, geo: { kind: "learn", title: "التنمية الاقتصادية في الجزائر", segment: "السكان والتنمية" }, civ: { kind: "learn", title: "النقابات", segment: "الحياة المدنية" } },
    "1.4": { hist: { kind: "learn", title: "ظروف وأسباب اندلاع الثورة التحريرية 1954", segment: "التاريخ الوطني" }, geo: { kind: "learn", title: "التنمية الاقتصادية في الجزائر", segment: "السكان والتنمية" }, civ: { kind: "learn", title: "الهلال الأحمر الجزائري", segment: "الحياة المدنية" } },
    "2.1": { hist: { kind: "learn", title: "مراحل الثورة التحريرية الكبرى — الانطلاق", segment: "التاريخ الوطني" }, geo: { kind: "learn", title: "جهود الدولة لتحقيق التنمية المستدامة", segment: "السكان والتنمية" }, civ: { kind: "learn", title: "المنظمة الأممية للاجئين", segment: "الحياة المدنية" } },
    "2.2": { hist: { kind: "learn", title: "مراحل الثورة التحريرية الكبرى — التنظيم", segment: "التاريخ الوطني" }, geo: { kind: "learn", title: "مشاكل التنمية الاقتصادية في الجزائر", segment: "السكان والتنمية" }, civ: { kind: "integration", title: "وضعية تعلم إدماج الموارد", segment: "الحياة المدنية" } },
    "2.3": { hist: { kind: "learn", title: "مراحل الثورة التحريرية الكبرى — الإبادة", segment: "التاريخ الوطني" }, geo: { kind: "learn", title: "مشاكل التنمية الاقتصادية في الجزائر", segment: "السكان والتنمية" }, civ: { kind: "launch", title: "تقويم تشخيصي", segment: "الحياة الديمقراطية ومؤسسات الجمهورية" } },
    "2.4": { hist: { kind: "learn", title: "المفاوضات واستعادة السيادة الوطنية", segment: "التاريخ الوطني" }, geo: { kind: "integration", title: "مشروع تنمية مستدامة في منطقته", segment: "السكان والتنمية" }, civ: { kind: "learn", title: "الدستور الجزائري", segment: "الحياة الديمقراطية ومؤسسات الجمهورية" } },
    "3.1": { hist: { kind: "integration", title: "وضعية تعلم إدماج الموارد", segment: "التاريخ الوطني" }, geo: { kind: "launch", title: "تقويم تشخيصي — السكان والبيئة", segment: "السكان والبيئة" }, civ: { kind: "learn", title: "الدستور الجزائري", segment: "الحياة الديمقراطية ومؤسسات الجمهورية" } },
    "3.2": { hist: { kind: "exam", title: "التقويم التحصيلي الثاني", segment: "التاريخ العام" }, geo: { kind: "exam", title: "التقويم التحصيلي الثاني", segment: "السكان والبيئة" }, civ: { kind: "exam", title: "التقويم التحصيلي الثاني", segment: "الحياة الديمقراطية ومؤسسات الجمهورية" } },
    "3.3": { hist: { kind: "launch", title: "تقويم تشخيصي — التاريخ العام", segment: "التاريخ العام" }, geo: { kind: "learn", title: "المخاطر الكبرى في الجزائر وآثارها على السكان", segment: "السكان والبيئة" }, civ: { kind: "learn", title: "علاقة الدستور بمؤسسات الجمهورية", segment: "الحياة الديمقراطية ومؤسسات الجمهورية" } },
    "3.4": { hist: { kind: "holiday", title: "عطلة الربيع", segment: "" }, geo: { kind: "holiday", title: "عطلة الربيع", segment: "" }, civ: { kind: "holiday", title: "عطلة الربيع", segment: "" } },
    "4.1": { hist: { kind: "holiday", title: "عطلة الربيع", segment: "" }, geo: { kind: "holiday", title: "عطلة الربيع", segment: "" }, civ: { kind: "holiday", title: "عطلة الربيع", segment: "" } },
    "4.2": { hist: { kind: "learn", title: "بؤر التوتر في العالم", segment: "التاريخ العام" }, geo: { kind: "learn", title: "الإجراءات الوقائية من المخاطر الكبرى", segment: "السكان والبيئة" }, civ: { kind: "learn", title: "علاقة الدستور بمؤسسات الجمهورية", segment: "الحياة الديمقراطية ومؤسسات الجمهورية" } },
    "4.3": { hist: { kind: "learn", title: "أبعاد الصراع في بؤر التوتر (القضية الفلسطينية)", segment: "التاريخ العام" }, geo: { kind: "learn", title: "خطة لتسيير أزمة ناتجة عن كارثة طبيعية", segment: "السكان والبيئة" }, civ: { kind: "learn", title: "القانون ومرتبته بين النصوص", segment: "الحياة الديمقراطية ومؤسسات الجمهورية" } },
    "4.4": { hist: { kind: "learn", title: "موقف الجزائر من القضايا العادلة", segment: "التاريخ العام" }, geo: { kind: "integration", title: "وضعية تعلم إدماج الموارد", segment: "السكان والبيئة" }, civ: { kind: "integration", title: "وضعية تعلم إدماج الموارد", segment: "الحياة الديمقراطية ومؤسسات الجمهورية" } },
    "5.1": { hist: { kind: "integration", title: "وضعية تعلم إدماج الموارد", segment: "التاريخ العام" }, geo: { kind: "remedial", title: "معالجة محتملة", segment: "السكان والبيئة" }, civ: { kind: "remedial", title: "معالجة محتملة", segment: "الحياة الديمقراطية ومؤسسات الجمهورية" } },
    "5.2": { hist: { kind: "exam", title: "التقويم التحصيلي للفصل الثالث", segment: "التاريخ العام" }, geo: { kind: "exam", title: "التقويم التحصيلي للفصل الثالث", segment: "السكان والبيئة" }, civ: { kind: "exam", title: "التقويم التحصيلي للفصل الثالث", segment: "الحياة الديمقراطية ومؤسسات الجمهورية" } },
  },
};

export function calendarKey(now = new Date()): string {
  const month = now.getMonth() + 1;
  const week = Math.min(4, Math.max(1, Math.ceil(now.getDate() / 7)));
  return `${month}.${week}`;
}

export function thisWeekCells(level: LevelCal, now = new Date()) {
  return ANNUAL_CALENDAR_2026[level]?.[calendarKey(now)] ?? null;
}

export function thisWeekForSubject(level: LevelCal, subject: SubjectCal, now = new Date()) {
  return thisWeekCells(level, now)?.[subject] ?? null;
}

function schoolYearWeekKeys(level: LevelCal): string[] {
  const keys = Object.keys(ANNUAL_CALENDAR_2026[level] ?? {});
  const rank = (k: string) => {
    const [m, w] = k.split(".").map(Number);
    const month = m ?? 0;
    const week = w ?? 0;
    const yearPart = month >= 9 ? month : month + 12;
    return yearPart * 10 + week;
  };
  return keys.sort((a, b) => rank(a) - rank(b));
}

const LEARN_KINDS = new Set<CalendarKind>(["learn", "integration"]);

/** تقدم التدرج حتى هذا الأسبوع: خانة اليوم + عدد عناوين التعلم المتراكمة + التالية. */
export function calendarProgress(level: LevelCal, subject: SubjectCal, now = new Date()) {
  const keys = schoolYearWeekKeys(level);
  const nowKey = calendarKey(now);
  let idx = keys.indexOf(nowKey);
  if (idx < 0) {
    idx = keys.findIndex((k) => k >= nowKey);
    if (idx < 0) idx = keys.length - 1;
  }
  const cell = ANNUAL_CALENDAR_2026[level]?.[nowKey]?.[subject] ?? null;
  const seen = new Set<string>();
  let nextTitle = "";
  let nextSegment = "";
  for (let i = 0; i < keys.length; i++) {
    const weekCell = ANNUAL_CALENDAR_2026[level]?.[keys[i]!]?.[subject];
    if (!weekCell || !LEARN_KINDS.has(weekCell.kind)) continue;
    if (i <= idx && !seen.has(weekCell.title)) seen.add(weekCell.title);
    if (i > idx && !nextTitle && weekCell.title !== cell?.title) {
      nextTitle = weekCell.title;
      nextSegment = weekCell.segment;
    }
  }
  /* التالية = أول تعلّم بعد هذا الأسبوع، لا تكرار عنوان اليوم */
  if (!nextTitle && cell && LEARN_KINDS.has(cell.kind)) {
    nextTitle = cell.title;
    nextSegment = cell.segment;
  }
  return {
    cell,
    expectedDone: seen.size,
    nextTitle,
    nextSegment,
    weekKey: nowKey,
  };
}
