/**
 * فحص تنويع الورقة عند التوليد — لا عند الأرشفة.
 *
 * ═══ لماذا هنا ولماذا الآن (2026-10-17) ═══
 * الورقة `31095332` خرجت من مولّد الاجتماعيات بسبعة أسئلة كلامية:
 * صفر جدول تصنيف، صفر موقف قيمي، وسؤال تحليلي بنقطة واحدة — ثم حُفظت
 * `validation.state = "validated"` و`score = 100`. أي أن المنصة قالت
 * للأستاذ: «ورقتك سليمة تمامًا» وهي ليست اختبار اجتماعيات أصلًا.
 *
 * وُضع الفحص أولًا داخل `auditPaperQuality` (المدقّق) فأسقط أوراقًا
 * أرشيفية قديمة سليمة بنيويًا بحسب معيار ذلك الزمن — وهذا خلط بين
 * «ورقة قديمة محفوظة» و«ورقة تُولَّد الآن». فالتنويع واجب **لحظة الإنتاج**
 * فقط، والأرشيف يُقاس بمعياره الذي كُتب به.
 *
 * ═══ ما يقيسه (بنية، لا ذوق) ═══
 *  (أ) الجزء الأول في ورقة اجتماعيات يحمل جدول تصنيف حقيقيًا واحدًا على الأقل
 *      (type = matching بأزواج ≥ 2). «صنِّف في جدول» ركن في نمط BEM.
 *  (ب) تاريخ السنة الرابعة يحمل دورًا قيميًا (bloom = evaluate) في الجزء الأول.
 *  (ج) وضعية بسيطة بوزن رمزي (≤ 1ن) تُعلَّم: تُهمَل في القسم وفي التصحيح.
 * (أ) و(ب) عيب جوهري يرفع المراجعة. (ج) ملاحظة تُعرض ولا تمنع.
 */

export interface VarietyQuestion {
  subject?: string;
  part?: number;
  type?: string;
  bloom?: string;
  points?: number;
  text?: string;
  instruction?: string;
  pairs?: unknown[] | null;
}

export interface VarietyIssue {
  kind: "missing-table" | "empty-table" | "missing-values" | "token-weight";
  severity: "high" | "medium";
  message: string;
  evidence: string;
}

const SOCIAL = /(تاريخ|جغراف|مدني|اجتماع)/;

/**
 * @param questions أسئلة الورقة المولَّدة (بعد التحقق من schema)
 * @param level مستوى الطلب — به يُعرف هل التاريخ 4م (فيه دور قيمي) أم لا
 */
export function auditPaperVariety(
  questions: VarietyQuestion[],
  level: string,
  /** مادة الطلب — ورقة الاجتماعيات المركّبة تُقاس بالنمط الكامل */
  requestedSubject = "التاريخ والجغرافيا",
): { issues: VarietyIssue[]; notes: string[]; passes: boolean } {
  const social = questions.filter((q) => SOCIAL.test(q.subject ?? ""));
  if (!social.length) return { issues: [], notes: ["ليست ورقة اجتماعيات — لا فحص تنويع"], passes: true };

  const issues: VarietyIssue[] = [];
  const notes: string[] = [];
  const simple = social.filter((q) => (q.part ?? 1) === 1);

  /* (أ) جدول تصنيف حقيقي */
  const realTable = simple.some(
    (q) => q.type === "matching" && Array.isArray(q.pairs) && q.pairs.length >= 2,
  );
  if (!realTable) {
    const claimedEmpty = simple.some((q) => q.type === "matching");
    issues.push({
      kind: claimedEmpty ? "empty-table" : "missing-table",
      severity: "high",
      message: claimedEmpty
        ? "سؤال تصنيف معلن بلا أزواج («pairs» فارغة) — الجدول غير موجود فعلًا"
        : "لا سؤال تصنيف في جدول واحد في الجزء الأول — الورقة أسئلة كلامية متشابهة، وليست نمط اختبار الاجتماعيات",
      evidence: `أنواع الجزء الأول = [${simple.map((q) => q.type ?? "—").join(", ")}] · أزواج = [${simple.map((q) => String(q.pairs?.length ?? 0)).join(", ")}]`,
    });
  }

  /* (ب) الدور القيمي في تاريخ السنة الرابعة */
  const isBem = /الرابعة|4AM/.test(level);
  const history = simple.filter((q) => /تاريخ/.test(q.subject ?? ""));
  if (isBem && history.length && !history.some((q) => q.bloom === "evaluate")) {
    issues.push({
      kind: "missing-values",
      severity: "high",
      message: "تاريخ السنة الرابعة بلا وضعية قيمية (موقف معلَّل) — الركن الثالث في نمط الاختبار غائب",
      evidence: `بلوم التاريخ في الجزء الأول = [${history.map((q) => q.bloom ?? "—").join(", ")}]`,
    });
  }

  /* (ج) الوزن الرمزي — في الورقة المركّبة فقط (تاريخ 9 + جغرافيا 4 = 13):
     هنا نقطة واحدة شاذة. أما مادة واحدة بـ20 فسؤال بنقطة مشروع،
     ونسبة 60/40 تفرض حتمًا أدوارًا صغيرة. فلا نُنبّه حينها. */
  const isCombined = /التاريخ والجغرافيا|اجتماع/.test(requestedSubject);
  const token = isCombined ? simple.filter((q) => (q.points ?? 0) > 0 && (q.points ?? 0) <= 1) : [];
  if (token.length) {
    issues.push({
      kind: "token-weight",
      severity: "medium",
      message: `${token.length} وضعية بسيطة بوزن رمزي (≤ 1ن) — سؤال بهذا الوزن يُهمَل في القسم ويُهمَل في التصحيح`,
      evidence: token.map((q) => `${q.points}ن: ${(q.instruction ?? q.text ?? "").slice(0, 60)}`).join(" | "),
    });
  }

  if (!issues.length) notes.push("تنويع الورقة سليم: جدول تصنيف حاضر" + (isBem && history.length ? " · دور قيمي حاضر" : ""));
  const passes = !issues.some((i) => i.severity === "high");
  return { issues, notes, passes };
}

/** الرسائل الجاهزة للدمج في `validationIssues` — بنفس صيغة بقية أعطال التوليد */
export function varietyFindingsForReview(
  questions: VarietyQuestion[],
  level: string,
  requestedSubject = "التاريخ والجغرافيا",
): string[] {
  return auditPaperVariety(questions, level, requestedSubject)
    .issues.filter((i) => i.severity === "high")
    .map((i) => `VE-13: ${i.message}`);
}

/**
 * الرسائل النصية لأي مستوى خطورة (tgm155).
 *
 * كان الاستدعاء في مسار التوليد فيلتقط `high` وحدها، فتشكو ورقة الاختبار
 * من غياب الجدول ولا تقول شيئًا عن **موقف قيمي بصيغة «اذكر»** أو عن
 * **جدول تصنيف تُنتزع إجابته من ترتيب الصفوف** — وهي عيوب متوسطة الحدة
 * في `auditPaperVariety` وتضيع قبل وصولها إلى الأستاذ. الآن يختار المسار
 * ما يريد إظهاره، والافتراضي يبقى كما كان.
 */
export function varietyMessagesForReview(
  questions: VarietyQuestion[],
  level: string,
  requestedSubject = "التاريخ والجغرافيا",
  severities: ("high" | "medium" | "low")[] = ["high"],
): string[] {
  return auditPaperVariety(questions, level, requestedSubject)
    .issues.filter((i) => severities.includes(i.severity))
    .map((i) => `VE-13: ${i.message}`);
}
