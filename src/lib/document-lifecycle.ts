import { z } from "zod";

/* ============================================================
 * دورة حياة الوثيقة البيداغوجية — Validation Gate (P2.1-B)
 *
 *   Draft → Generated → (Validating) → Validated / Needs Review
 *                                  → Teacher Approved → Exported
 *
 * قواعد صارمة:
 * - Validated تعني فقط أن الاختبارات الآلية مرّت — لا موافقة الأستاذ.
 * - Teacher Approved هي كلمة الأستاذ النهائية وحدها.
 * - Needs Review تُحفظ وتُعرض بوضوح، ولا تُصدَّر وثيقة نهائية.
 * - التعديل بعد التحقق يعيد الوثيقة مسودة (التحقق انتهى صلاحيته).
 *
 * مكتبة نقية (بلا خدمات خادم) — تستعملها المسارات والواجهة معًا.
 * ============================================================ */

/** حالة التحقق الآلي المخزنة داخل محتوى الوثيقة */
export const validationStateValues = [
  "draft",
  "generated",
  "validated",
  "needs_review",
] as const;
export type ValidationState = (typeof validationStateValues)[number];

export const validationRecordSchema = z.object({
  state: z.enum(validationStateValues),
  checkedAt: z.string(),
  score: z.number().min(0).max(100).optional(),
  issues: z.array(z.string()).default([]),
  suggestions: z.array(z.string()).default([]),
  /** تدقيق بلوم إن وُجد */
  bloomAudit: z
    .array(
      z.object({
        questionIndex: z.number(),
        verdict: z.enum(["match", "mismatch", "uncertain"]),
        ai: z.string(),
        heuristic: z.string().nullable(),
        note: z.string(),
      }),
    )
    .optional(),
  /** أداة التحقق: العقد الموحد أو تحقق يدوي */
  checkedBy: z.string().default("generator-pipeline"),
});
export type ValidationRecord = z.infer<typeof validationRecordSchema>;

export const lifecycleLabels: Record<ValidationState, string> = {
  draft: "مسودة",
  generated: "مولَّدة",
  validated: "متحققة آليًا",
  needs_review: "تحتاج مراجعة",
};

/** أقصى عدد قضايا يُعرض للأستاذ دفعة واحدة (المهمة فقط) */
export const MAX_VISIBLE_ISSUES = 3;

/* ═══════════ اشتقاق الحالة ═══════════ */

interface ContentShape {
  validation?: Partial<ValidationRecord>;
  needsReview?: boolean;
  validationIssues?: string[];
  validationScore?: number;
  approval?: { status?: string; approvedAt?: string };
  exportedAt?: string;
  paperSource?: string;
  provenance?: {
    sourceTitle?: string;
    matchingStatus?: "confirmed" | "probable_needs_review" | "unmatched";
    confidence?: number;
    model?: string;
    generator?: string;
  };
}

/**
 * الحالة الفعلية للوثيقة بعد التوليد/التعديل.
 * التوافق الخلفي: الوثائق القديمة التي عليها needsReview (P0/P1)
 * تُقرأ needs_review حتى دون كائن validation المهيكل.
 */
export function deriveValidationState(content: unknown): ValidationState {
  const c = (content ?? {}) as ContentShape;
  if (c.validation?.state && validationStateValues.includes(c.validation.state)) {
    return c.validation.state;
  }
  if (c.needsReview === true || (c.validationIssues?.length ?? 0) > 0) {
    return "needs_review";
  }
  return "draft";
}

/** ما إذا كانت الوثيقة مرَّت بالتحقق الآلي (بغض النظر عن النتيجة) */
export function wasMachineValidated(content: unknown): boolean {
  const c = (content ?? {}) as ContentShape;
  const state = deriveValidationState(content);
  return state === "validated" || state === "needs_review" || c.validation?.checkedAt !== undefined;
}

export function isTeacherApproved(content: unknown): boolean {
  return ((content ?? {}) as ContentShape).approval?.status === "approved";
}

/* ═══════════ عرض الحالة للواجهة ═══════════ */

export type DisplayStatus = "needs_review" | "approved" | "validated" | "awaiting";

export interface DocumentStatusView {
  status: DisplayStatus;
  /** أيقونة + نص جاهزان للعرض */
  label: string;
  hint: string;
  /** أهم القضايا (المهمة فقط — بحد أقصى) */
  issues: string[];
  moreIssues: number;
  validation?: ValidationRecord;
  provenance?: {
    label: string;
    tone: "confirmed" | "probable" | "unmatched" | "none";
    sourceTitle: string;
    confidence: number;
  };
  exportedAt?: string;
}

/**
 * اشتقاق عرض الحالة للأستاذ:
 * ⚠ يحتاج مراجعة > ✎ معتمد من الأستاذ > ✓ متحقق آليًا > بانتظار الاعتماد
 */
export function deriveDocumentStatus(content: unknown): DocumentStatusView {
  const c = (content ?? {}) as ContentShape;
  const state = deriveValidationState(content);
  const approved = isTeacherApproved(content);
  const allIssues =
    c.validation?.issues ??
    (c.validationIssues ?? []) ??
    [];
  const issues = allIssues
    .map((issue) => issue.replace(/\s*\[[A-Z0-9_]+\]/g, "").replace(/\s{2,}/g, " ").trim())
    .filter(Boolean)
    .slice(0, MAX_VISIBLE_ISSUES);
  const moreIssues = Math.max(0, allIssues.length - issues.length);

  let status: DisplayStatus;
  let label: string;
  let hint: string;

  if (approved) {
    /* اعتماد الأستاذ نقل الوثيقة للأمام (راجع ثم اعتمد) —
       وقضايا التحقق تبقى مرئية في التفاصيل للشفافية */
    status = "approved";
    label = "✓ معتمد من الأستاذ";
    hint = c.approval?.approvedAt
      ? `اعتمدت في ${new Date(c.approval.approvedAt).toLocaleDateString("ar-DZ")}`
      : "موافقة الأستاذ النهائية";
  } else if (state === "needs_review") {
    status = "needs_review";
    label = "⚠ يحتاج مراجعة";
    hint = "اكتشف التحقق الآلي إشكالات — راجعها قبل الاعتماد أو التصدير النهائي";
  } else if (state === "validated") {
    status = "validated";
    label = "✓ متحقق آليًا";
    hint = "اجتازت الاختبارات الآلية — بانتظار اعتماد الأستاذ (التحقق الآلي ليس موافقة)";
  } else {
    status = "awaiting";
    label = "✎ بانتظار اعتماد الأستاذ";
    hint =
      state === "draft"
        ? "مسودة بلا تحقق آلي بعد"
        : "مولَّدة بلا تحقق آلي بعد";
  }

  /* المصدر — لا تُعرض وثيقة unmatched كمستندة إلى مرجع رسمي */
  let provenance: DocumentStatusView["provenance"];
  const prov = c.provenance;
  if (prov && prov.matchingStatus) {
    if (prov.matchingStatus === "confirmed") {
      provenance = {
        label: `📚 مستندة إلى: ${prov.sourceTitle || "مصدر رسمي مطابق"}`,
        tone: "confirmed",
        sourceTitle: prov.sourceTitle ?? "",
        confidence: prov.confidence ?? 0,
      };
    } else if (prov.matchingStatus === "probable_needs_review") {
      provenance = {
        label: `📚 مرجع محتمل: ${prov.sourceTitle || "غير محدد"} — يُرجى التحقق`,
        tone: "probable",
        sourceTitle: prov.sourceTitle ?? "",
        confidence: prov.confidence ?? 0,
      };
    } else {
      provenance = {
        label: "⚠ غير مستندة إلى مرجع رسمي — راجع المحتوى قبل الاستعمال الصفي",
        tone: "unmatched",
        sourceTitle: "",
        confidence: prov.confidence ?? 0,
      };
    }
  }

  return {
    status,
    label,
    hint,
    issues,
    moreIssues,
    validation: c.validation as ValidationRecord | undefined,
    provenance,
    exportedAt: c.exportedAt,
  };
}

/* ═══════════ بوابة التصدير ═══════════ */

export interface ExportGateResult {
  /** هل يُسمح بالتصدير النهائي؟ */
  allowed: boolean;
  /** mode: final = وثيقة نهائية / draft = مسودة بوسم واضح / none = ممنوع */
  mode: "final" | "draft" | "none";
  /** سبب المنع (للعرض على الأستاذ) */
  reason?: string;
  issues: string[];
  httpStatus: number;
  code: string;
}

/**
 * بوابة التصدير — تُطبق على كل طرق تصدير الوثائق (PDF/Word/LaTeX/الطباعة).
 * - Needs Review → التصدير النهائي ممنوع؛ مسودة موسومة مسموحة للمراجعة الشخصية.
 * - Validated أو Teacher Approved → تصدير نهائي مسموح.
 * - الوثائق غير المولدة آليًا (دفاتر، جداول…) بلا حالة تحقق → تمر.
 */
export function checkExportGate(content: unknown, opts: { draftRequested?: boolean } = {}): ExportGateResult {
  const state = deriveValidationState(content);
  const status = deriveDocumentStatus(content);

  /* موافقة الأستاذ كلمته النهائية — تفتح التصدير النهائي حتى مع قضايا سابقة.
     استثناء F3: اعتماد أُبطل بتعديل لاحق (approval=draft) لا يفتح شيئًا. */
  if (isTeacherApproved(content)) {
    return { allowed: true, mode: "final", issues: status.issues, httpStatus: 200, code: "OK" };
  }
  const editedGate = editedNotRevalidatedGate(content, opts);
  if (editedGate) return editedGate;
  if (state !== "needs_review") {
    /* قرار D-1 (تدقيق 28 نوفمبر 2026): «متحقق آليًا» ليست موافقة الأستاذ — أوراق التحصيلي
       المولَّدة لا تُصدَّر نهائيًا قبل اعتماده؛ المسودة الموسومة تبقى متاحة. */
    if (requiresTeacherApprovalForFinal(content)) return approvalRequiredGate(opts);
    return { allowed: true, mode: "final", issues: [], httpStatus: 200, code: "OK" };
  }

  const issues = status.issues.length > 0 ? status.issues : ["قضايا تحقق لم تُعرض"];
  if (opts.draftRequested) {
    return {
      allowed: true,
      mode: "draft",
      issues,
      httpStatus: 200,
      code: "DRAFT_EXPORT",
    };
  }
  return {
    allowed: false,
    mode: "none",
    reason:
      `هذه الوثيقة تحتاج مراجعة ولا يمكن تصديرها كوثيقة نهائية.\n` +
      `القضايا المكتشفة:\n- ${issues.join("\n- ")}\n` +
      `راجعها ثم صدّرها، أو اطلب «تصدير مسودة» للمراجعة الشخصية.`,
    issues,
    httpStatus: 403,
    code: "NEEDS_REVIEW_EXPORT_BLOCKED",
  };
}

/**
 * ورقة مولّدة بمحرك الورقة الحتمي (detector).
 *
 * الصور المقبولة:
 * - الجديدة: provenance.generator = "detector" (يُختم عند الإنشاء، بلا أي
 *   مزوّد/نموذج ذكاء اصطناعي مختلق).
 * - القديمة المخزّنة قبل ختم provenance: paperSource = "detector" وحده.
 *
 * لا يكفي أن تكون الورقة نظيفة من قضايا التحقق؛ هذه العلامة هي ما يُدخلها
 * في شرط اعتماد الأستاذ وإعادة التحقق الصارمة.
 */
export function isDetectorExamPaper(content: unknown): boolean {
  const c = (content ?? {}) as { kind?: string; paperSource?: string; provenance?: { generator?: string } };
  return c.kind === "exam" && (c.paperSource === "detector" || c.provenance?.generator === "detector");
}

/* W11-FINAL-CORRECTION-02: النسب الخادمي الموثوق — provenance/paperSource
   المختومان عند التوليد في جهة الخادم — دليل مستقل على وجوب مسار
   الاعتماد الصارم، يعمل حتى عند غياب kind من المحتوى والعمود معًا.
   العميل لا يملك أيًّا من هذه القيم (تُفرض من النسخة المخزنة في المسارات). */
export function hasTrustedExamLineage(content: unknown): boolean {
  const c = (content ?? {}) as { paperSource?: unknown; provenance?: { generator?: unknown } };
  return (
    c.paperSource === "detector" ||
    c.provenance?.generator === "detector" ||
    c.provenance?.generator === "semester_exam"
  );
}

/**
 * التصنيف السلطوي الفعال لورقة تقويم — قرار واحد موحّد لكل مسارات الكتابة
 * (PATCH/اعتماد/استرجاع نسخ)، مدخلاته من النسخة المخزنة فقط:
 * النسب الموثوق أولًا (exam — الأكثر تحفظًا)، ثم أي تصريح صريح exam في
 * المحتوى أو العمود، ثم أول تصريح صريح متاح. أي تعارض تصنيفي يُحسم
 * نحو exam (المسار الصارم) ولا يهبط أبدًا إلى المسار العام.
 */
export function resolveAuthoritativeAssessmentKind(
  content: unknown,
  columnKind: unknown,
): "exam" | "formative" | undefined {
  if (hasTrustedExamLineage(content)) return "exam";
  const c = (content ?? {}) as { kind?: unknown };
  const fromContent = c.kind === "exam" || c.kind === "formative" ? c.kind : undefined;
  const fromColumn = columnKind === "exam" || columnKind === "formative" ? columnKind : undefined;
  if (fromContent === "exam" || fromColumn === "exam") return "exam";
  return fromContent ?? fromColumn;
}

/* ═══════════ W2 — مصدر الورقة الموحّد: detector / ai / demo ═══════════ */

/** مصدر ورقة الامتحان كما ختمته جهة التوليد الفعلية (لا كما يتمناه العميل) */
export type PaperSource = "detector" | "ai" | "demo";

/** نص إفصاح الورقة التجريبية الذي يظهر داخل الورقة نفسها (معاينة/طباعة/تصدير) */
export const DEMO_PAPER_NOTICE =
  "ورقة تجريبية توضيحية — مولّدة في الوضع التجريبي (محرك القوالب المحلي، بدون مزود ذكاء اصطناعي حقيقي). راجِعها وعدّلها قبل الاستعمال الصفي، ولا تُقدَّم على أنها ورقة مولّدة بمزود حقيقي.";

/**
 * علامة توليد تجريبي في أي محتوى (امتحان أو تقويم تكويني):
 * ختم `paperSource="demo"` الجديد، أو `meta_info.provider="demo"`،
 * أو ملاحظة الوضع التجريبي في `meta_info.note` (وثائق demo القديمة
 * قبل ختم paperSource — محرك القوالب يختمها بملاحظته DEMO_NOTE).
 */
export function hasDemoGenerationMark(content: unknown): boolean {
  const c = (content ?? {}) as {
    paperSource?: string;
    meta_info?: { provider?: string; note?: string };
  };
  if (c.paperSource === "demo") return true;
  if (c.meta_info?.provider === "demo") return true;
  return typeof c.meta_info?.note === "string" && c.meta_info.note.includes("الوضع التجريبي");
}

/**
 * مصدر ورقة الامتحان مشتقًا من الحقيقة المخزّنة — مرجع وحيد للخادم
 * والواجهة حتى لا يتباعد SSE عن المحتوى المحفوظ:
 * 1) detector أولًا (ختم provenance أو paperSource — W3).
 * 2) ثم أي علامة demo (لا تُخفى أبدًا خلف قيمة ai مزروعة في الكائن).
 * 3) ثم ai الصريحة أو نسب pipeline القديم (provenance.generator).
 * بلا أي علامة → null: ورقة يدوية/مجهولة المصدر، لا نختلق لها مصدرًا.
 * التراث: أوراق ai/demo القديمة بلا paperSource تُقرأ من meta/provenance.
 */
export function derivePaperSource(content: unknown): PaperSource | null {
  const c = (content ?? {}) as {
    kind?: string;
    paperSource?: string;
    provenance?: { generator?: string };
  };
  if (c.kind !== "exam") return null;
  if (c.paperSource === "detector" || c.provenance?.generator === "detector") return "detector";
  if (hasDemoGenerationMark(content)) return "demo";
  if (c.paperSource === "ai") return "ai";
  if (c.provenance?.generator === "semester_exam" || c.provenance?.generator === "exam") return "ai";
  return null;
}

/**
 * أوراق الاختبار الرسمية المولَّدة آليًا (kind=exam بنسب semester_exam/exam/detector):
 * التصدير النهائي مشروط باعتماد الأستاذ حتى لو اجتازت التحقق الآلي.
 * الوثائق الأخرى والأوراق القديمة بلا أي علامة نسب لا تتغير (لا كسر للتراث).
 */
export function requiresTeacherApprovalForFinal(content: unknown): boolean {
  const c = (content ?? {}) as { kind?: string; provenance?: { generator?: string } };
  return (
    c.kind === "exam" &&
    (c.provenance?.generator === "semester_exam" ||
      c.provenance?.generator === "exam" ||
      isDetectorExamPaper(c))
  );
}

export const UNAPPROVED_PRINT_MARK =
  "مسودة — لم يعتمدها الأستاذ بعد · لا تُعتمد صفيًّا قبل مراجعته واعتماده";

/**
 * وسم يُطبع على ورقة التحصيلي المولَّدة ما لم يعتمدها الأستاذ (قرار D-1).
 * الطباعة تبقى ممكنة لكنها موسومة بلا لبس؛ يزول الوسم باعتماد الأستاذ
 * (والاعتماد المُبطَل بتعديل لاحق لا يُزيله). الوثائق الأخرى لا تتأثر.
 */
export function printDraftMark(content: unknown): string | null {
  if (!requiresTeacherApprovalForFinal(content)) return null;
  return isTeacherApproved(content) ? null : UNAPPROVED_PRINT_MARK;
}

function approvalRequiredGate(opts: { draftRequested?: boolean }): ExportGateResult {
  if (opts.draftRequested) {
    return { allowed: true, mode: "draft", issues: [], httpStatus: 200, code: "DRAFT_EXPORT" };
  }
  return {
    allowed: false,
    mode: "none",
    reason:
      `لم تعتمد هذه الورقة بعد. «متحقق آليًا» لا تعني موافقة الأستاذ.\n` +
      `راجعها ثم اعتمدها من شريط الأدوات لفتح التصدير النهائي،\n` +
      `أو اطلب «تصدير مسودة» للمراجعة الشخصية.`,
    issues: ["بانتظار اعتماد الأستاذ"],
    httpStatus: 403,
    code: "APPROVAL_REQUIRED_FOR_FINAL_EXPORT",
  };
}

/**
 * دمج نتائج تدقيق التأصيل/المفتش في سجل التحقق القائم بدل استبداله (P0-2):
 * القضايا السابقة (علامات، بلوم، سلم…) والدرجة تبقى، وقضايا التأصيل تُضاف إليها.
 */
export function mergeFindingsIntoValidation(
  content: Record<string, unknown>,
  findings: string[],
  opts: { suggestion?: string; source: string },
): void {
  const prev = (content.validation ?? {}) as Partial<ValidationRecord>;
  const prevIssues = [
    ...(Array.isArray(prev.issues) ? prev.issues : []),
    ...(Array.isArray(content.validationIssues) ? (content.validationIssues as string[]) : []),
  ];
  const seen = new Set<string>();
  const issues: string[] = [];
  for (const raw of [...prevIssues, ...findings]) {
    const issue = String(raw ?? "").trim();
    if (!issue || seen.has(issue)) continue;
    seen.add(issue);
    issues.push(issue);
  }
  const suggestions = [...(Array.isArray(prev.suggestions) ? prev.suggestions : [])];
  if (opts.suggestion && !suggestions.includes(opts.suggestion)) suggestions.push(opts.suggestion);
  /* «الوثيقة مطابقة للمواصفات» لا تُقال عن ورقة صارت فيها قضايا */
  const cleanSuggestions = issues.length > 0
    ? suggestions.filter((s) => s !== "الوثيقة مطابقة للمواصفات البيداغوجية")
    : suggestions;
  const previousCheckedBy = typeof prev.checkedBy === "string" && prev.checkedBy ? prev.checkedBy : "generator-pipeline";
  content.needsReview = true;
  content.validationIssues = issues;
  content.validation = {
    ...prev,
    state: "needs_review",
    checkedAt: new Date().toISOString(),
    issues,
    suggestions: cleanSuggestions,
    checkedBy: previousCheckedBy.includes(opts.source) ? previousCheckedBy : `${previousCheckedBy}+${opts.source}`,
  };
}

/* ═══ F3 (P3.1): وثيقة خضعت للتحقق ثم عُدّلت — لا تصدير نهائي قبل
   إعادة التحقق والاعتماد. سجل التحقق موجود بحالة draft (أبطله
   التعديل) → يُحجب. الوثائق بلا سجل تحقق (قديمة/غير مولدة آليًا)
   لا تُحجب — لا كسر للتراث. ═══ */
function editedNotRevalidatedGate(
  content: unknown,
  opts: { draftRequested?: boolean },
): ExportGateResult | null {
  const validation = (content as { validation?: { state?: string } })?.validation;
  if (validation?.state !== "draft") return null;
  if (opts.draftRequested) {
    return { allowed: true, mode: "draft", issues: [], httpStatus: 200, code: "DRAFT_EXPORT" };
  }
  return {
    allowed: false,
    mode: "none",
    reason:
      `هذه الوثيقة عُدّلت بعد آخر تحقق آلي — لا يمكن تصديرها كوثيقة نهائية قبل إعادة التحقق.\n` +
      `أعد اعتمادها من شريط الأدوات (يعيد التحقق الآلي تلقائيًا) ثم صدّرها،\n` +
      `أو اطلب «تصدير مسودة» للمراجعة الشخصية.`,
    issues: ["تعديل بعد التحقق — إعادة التحقق مطلوبة"],
    httpStatus: 403,
    code: "EDITED_NOT_REVALIDATED",
  };
}

/* ═══════════ وسم الإخراج الموحد (جميع المنافذ) ═══════════ */

export interface ExportMarking {
  /** نتيجة البوابة نفسها: نهائي مسموح / مسودة موسومة / ممنوع */
  mode: "final" | "draft" | "none";
  /** هل يجب أن يحمل المخرج وسم المسودة الصريح؟ */
  showDraftBanner: boolean;
  issues: string[];
  code: string;
  reason?: string;
}

/**
 * وسم الإخراج الموحد — مصدر وحيد لدلالة «هل هذا المخرج مسودة موسومة؟»
 * تستعمله كل منافذ الإخراج (Word/TeX/ZIP/طباعة/صفحة التلميذ/الموبايل)
 * بدل إعادة اشتقاق الحالة في كل موضع. المنافذ التي تعرض الوثيقة نفسها
 * (صفحات الطباعة) تمرر draftRequested=true لأن فتحها للطباعة طلب إخراج
 * بحد ذاته: لا تُمنع، بل تُلزَم بالوسم. المنافذ التي تنزّل ملفاً تمرر
 * طلب المستخدم الصريح draft=1 فقط، وإلا كان المنع هو السلوك.
 */
export function exportMarkingFor(content: unknown, draftRequested = false): ExportMarking {
  const gate = checkExportGate(content, { draftRequested });
  return {
    mode: gate.mode,
    showDraftBanner: gate.mode === "draft",
    issues: gate.issues,
    code: gate.code,
    reason: gate.reason,
  };
}

/**
 * هل يحتاج رابط تصدير الواجهة إلى `?draft=1`؟
 * صحيح فقط عندما تحجب البوابة التصدير النهائي وتسمح بمسودة موسومة
 * (NR / معدّلة بعد التحقق / مولّدة تحصيلية بانتظار الاعتماد).
 * تستعمله روابط الواجهة (شريط الأدوات والمكتبة) حتى لا يصطدم المستخدم
 * بخطأ بوابة خام — بينما يبقى الإنفاذ خادمياً: البوابة نفسها تقرر عند الطلب،
 * والوثائق المسموحة نهائياً لا تحمل المعامل إطلاقاً.
 */
export function needsDraftExportParam(content: unknown): boolean {
  return checkExportGate(content, { draftRequested: true }).mode === "draft";
}

/** وسم واضح يُطبع على تصدير المسودة */
export const DRAFT_BANNER_TEXT =
  "⚠ مسودة تحتاج مراجعة — ليست وثيقة نهائية ولا تعتمد صفيًّا حتى مراجعة الأستاذ واعتماده";
