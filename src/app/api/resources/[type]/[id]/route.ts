import { z } from "zod";
import { handleRoute, ok, fail, parseBody } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { resourceTypeSchema } from "@/schemas/common";
import { assessmentContentSchema } from "@/schemas/assessment";
import { auditExamGrounding } from "@/services/exam-grounding";
import {
  isRevalidatableExam,
  outstandingAfterEdit,
  outstandingForApproval,
  unacknowledgedIssues,
} from "@/services/exam-revalidation";
/* W2: اشتقاق مصدر الورقة من النسخة المخزّنة — العميل لا يزرع ولا يمحو demo */
import { derivePaperSource, isDetectorExamPaper, hasDemoGenerationMark, DEMO_PAPER_NOTICE } from "@/lib/document-lifecycle";

const patchSchema = z.object({
  title: z.string().min(1).optional(),
  content: z.record(z.string(), z.unknown()).optional(),
  isFavorite: z.boolean().optional(),
  tags: z.array(z.string()).optional(),
  kind: z.string().nullable().optional(),
  /** اعتماد المورد تربويًا أو إرجاعه مسودة */
  approve: z.boolean().optional(),
  /** الأستاذ يقرّ أنه راجع قضايا الاستناد يدويًا (أنواع التقويم القديمة) */
  acknowledgeGrounding: z.boolean().optional(),
  /** P0-1: نصوص القضايا التي أقرّ الأستاذ بمراجعتها واحدةً واحدة (أوراق التحصيلي) */
  acknowledgedIssues: z.array(z.string()).optional(),
});

export async function GET(
  request: Request,
  { params }: { params: Promise<{ type: string; id: string }> },
) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const { type, id } = await params;
    const parsedType = resourceTypeSchema.safeParse(type);
    if (!parsedType.success) return ok({ error: "نوع مورد غير معروف." }, { status: 400 });
    const repo = await getRepository();
    const resource = await repo.getResource(user.id, parsedType.data, id);
    if (!resource) return ok({ error: "المورد غير موجود." }, { status: 404 });
    const versions = await repo.listVersions(user.id, parsedType.data, id);
    return ok({ resource, versions });
  });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ type: string; id: string }> },
) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const { type, id } = await params;
    const parsedType = resourceTypeSchema.safeParse(type);
    if (!parsedType.success) return ok({ error: "نوع مورد غير معروف." }, { status: 400 });
    const patch = await parseBody(request, patchSchema);
    const repo = await getRepository();
    const existing = await repo.getResource(user.id, parsedType.data, id);
    if (!existing) return ok({ error: "المورد غير موجود." }, { status: 404 });

    /* B1: العمود الخارجي kind في التقويم إسقاطٌ من content.kind — تصنيفٌ خادميّ
       لا يملكه العميل. قيمة مخالفة للتصنيف المخزّن تُرفض قبل أي نسخة أو تحديث
       (وإلا أمكن إخراج ورقة detector من قواعدها بتغيير التصنيف وحده).
       القيمة الموافقة تمرّ كما هي (لا عميل شرعي يرسل kind خارجيًا أصلًا). */
    if (patch.kind !== undefined && parsedType.data === "assessment") {
      const prevContentKind = (existing.content as { kind?: unknown } | null)?.kind;
      const authoritativeKind = typeof prevContentKind === "string" ? prevContentKind : existing.kind;
      if (patch.kind !== authoritativeKind) {
        return fail(
          "تصنيف التقويم محفوظ خادميًا ولا يتغيّر عبر PATCH. أعد تحميل المورد ثم حاول مجددًا.",
          "KIND_MISMATCH",
          409,
        );
      }
    }

    /* W11/C4+C2: التصنيف والنسب السلطويان من النسخة المخزنة — لا من العميل */
    const storedAny = (existing.content ?? {}) as {
      kind?: unknown;
      paperSource?: unknown;
      provenance?: { generator?: unknown };
    };
    const authoritativeKind =
      typeof storedAny.kind === "string" && storedAny.kind
        ? storedAny.kind
        : typeof existing.kind === "string" && existing.kind
          ? existing.kind
          : undefined;
    const isStrictStoredLineage =
      parsedType.data === "assessment" &&
      authoritativeKind === "exam" &&
      (storedAny.provenance?.generator === "semester_exam" ||
        storedAny.provenance?.generator === "detector" ||
        storedAny.paperSource === "detector" ||
        isDetectorExamPaper(existing.content));

    // تعديل المحتوى = نسخة جديدة في تاريخ النسخ + رفع الإصدار
    // W11: اللقطة تُؤخذ فقط عند الكتابة الفعلية — أي رفض لاحق (بنيوي/اعتماد)
    // لا يترك نسخة يتيمة ولا أثرًا في السجل.
    let contentEdited = false;
    if (patch.content !== undefined) {
      contentEdited = true;
      /* دورة الحياة (P2.1-B): التعديل يُبطل التحقق السابق — المحتوى الجديد
         لم يخضع للاختبارات الآلية، ويعود مسودة بانتظار إعادة التحقق/الاعتماد */
      const next = patch.content as Record<string, unknown>;
      const prev = existing.content as {
        approval?: { status?: string; approvedAt?: string };
        validation?: { state?: string };
        approvalHistory?: unknown[];
        /* حقول النسب (P4.3) وتصنيف المحتوى — سلطتها للخادم من النسخة المخزّنة */
        kind?: unknown;
        provenance?: unknown;
        paperSource?: unknown;
        chain?: unknown;
        remediationMeta?: unknown;
      };
      /* P4.3/W3/B1: provenance / paperSource / chain / remediationMeta حقول نظام
         لا يحررها الأستاذ — تُفرض من النسخة المخزّنة دائمًا: الغياب لا يُسقطها
         والقيمة المستبدَلة لا تُبقي تغيير العميل (وإلا ضاع نسب تقويم التحقق
         ولقطة المعالجة، أو سقط/تغيّر وسم detector فتفلت الورقة من إعادة التحقق
         الصارمة وبوابة الاعتماد). ما لم تحمله النسخة المخزّنة يُحذف من الحمولة. */
      for (const provenanceKey of ["provenance", "paperSource", "chain", "remediationMeta"] as const) {
        if (prev[provenanceKey] !== undefined) {
          next[provenanceKey] = prev[provenanceKey];
        } else {
          delete next[provenanceKey];
        }
      }
      /* W2: مصدر الورقة المشتق من النسخة المخزّنة سلطته للخادم أيضًا —
         ورقة demo قديمة بلا paperSource صريح (meta_info فقط) تُختم demo
         اشتقاقًا فلا يقلبها تعديلٌ عاديّ ai، وعلامة meta_info التجريبية
         تُستعاد كما زُرعت؛ وبالمقابل لا تُقبل علامة demo يزرعها العميل
         على ورقة ai مخزّنة (تُجرَّد وتُستعاد قيم المخزّن). */
      const derivedSource = derivePaperSource(prev);
      if (derivedSource) next.paperSource = derivedSource;
      {
        const prevMeta = ((prev as { meta_info?: Record<string, unknown> }).meta_info ?? {}) as Record<string, unknown>;
        const nextMeta = next.meta_info as Record<string, unknown> | undefined;
        const nextHasDemoMark =
          nextMeta?.provider === "demo" ||
          (typeof nextMeta?.note === "string" && nextMeta.note.includes("الوضع التجريبي"));
        if (hasDemoGenerationMark(prev)) {
          const meta = { ...(nextMeta ?? {}) };
          meta.provider = "demo";
          if (typeof prevMeta.model === "string") meta.model = prevMeta.model;
          meta.note =
            typeof prevMeta.note === "string" && prevMeta.note.includes("الوضع التجريبي")
              ? prevMeta.note
              : DEMO_PAPER_NOTICE;
          next.meta_info = meta;
        } else if (nextMeta && nextHasDemoMark) {
          const meta = { ...nextMeta };
          if (typeof prevMeta.provider === "string") meta.provider = prevMeta.provider;
          else delete meta.provider;
          if (typeof prevMeta.note === "string" && !prevMeta.note.includes("الوضع التجريبي")) meta.note = prevMeta.note;
          else delete meta.note;
          next.meta_info = meta;
        }
      }
      /* W11/C6: provider/model/note في meta_info سلطتها للمخزّن متى وُجدت،
         وتُجرَّد مما لا يملكه المخزّن — إسناد المصدر لا يصنعه العميل */
      {
        const prevMetaW11 = ((prev as { meta_info?: Record<string, unknown> }).meta_info ?? {}) as Record<string, unknown>;
        const nextMetaW11 = next.meta_info as Record<string, unknown> | undefined;
        const nextMetaIsObject = !!nextMetaW11 && typeof nextMetaW11 === "object" && !Array.isArray(nextMetaW11);
        if (nextMetaIsObject || Object.keys(prevMetaW11).length > 0) {
          const meta = { ...((nextMetaW11 ?? {}) as Record<string, unknown>) };
          for (const metaKey of ["provider", "model", "note"] as const) {
            if (typeof prevMetaW11[metaKey] === "string") meta[metaKey] = prevMetaW11[metaKey];
            else delete meta[metaKey];
          }
          next.meta_info = meta;
        }
      }
      /* B1: kind داخل المحتوى جزء من التصنيف الخادمي — يُستعاد من المخزّن متى
         وُجد، فلا يغيّر تعديلٌ عاديّ تصنيف ورقة (exam ← formative) لتفلت من
         بوابة الاعتماد وإعادة التحقق، ولا يُسقطه غيابُه من حمولة المحرر. */
      if (authoritativeKind !== undefined) {
        next.kind = authoritativeKind;
      } else {
        delete next.kind;
      }
      /* W11/C3: كائن validation ملك خادمي دائمًا ويُبنى من المخزّن فقط —
         غياب state مخزّنة لا يقبل زرع العميل: بلا كائن مخزّن يُحذف كائن
         العميل، ومع كائن بلا state تُستعاد قضاياه المخزنة (داخله أو في
         validationIssues) ولا تزرع حالة validated زائفة أبدًا. */
      const prevRaw = (existing.content ?? {}) as Record<string, unknown>;
      const prevValidationRaw = prevRaw.validation;
      const prevValidation =
        prevValidationRaw && typeof prevValidationRaw === "object" && !Array.isArray(prevValidationRaw)
          ? (prevValidationRaw as Record<string, unknown>)
          : undefined;
      const stringIssuesOf = (v: unknown): string[] =>
        Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
      const carriedValidationIssues = [
        ...new Set([...stringIssuesOf(prevValidation?.issues), ...stringIssuesOf(prevRaw.validationIssues)]),
      ];
      if (prevValidation) {
        next.validation = { ...prevValidation, state: "draft", checkedAt: new Date().toISOString(), checkedBy: "teacher-edit" };
      } else {
        delete next.validation;
      }
      delete next.needsReview;
      delete next.validationIssues;
      delete next.validationScore;
      if (!prevValidation?.state && carriedValidationIssues.length > 0) {
        next.validationIssues = carriedValidationIssues;
        next.needsReview = true;
      }
      /* P0-3: التعديل لا يمحو قضية — أوراق التحصيلي تُعاد لها القواعد الحتمية على المحتوى
         الجديد وتُحمل قضايا التأصيل السابقة؛ وحدها إعادة تحقق تثبت الزوال تمحوها */
      if (isRevalidatableExam(prev)) {
        const examNext = { ...next, kind: next.kind ?? (prev as { kind?: string }).kind };
        const after = outstandingAfterEdit(prev, examNext);
        next.validation = {
          ...(next.validation as Record<string, unknown> | undefined),
          state: "draft",
          checkedAt: new Date().toISOString(),
          checkedBy: "teacher-edit",
          score: after.score,
          issues: after.issues,
        };
        if (after.issues.length > 0) {
          next.needsReview = true;
          next.validationIssues = after.issues;
          next.validationScore = after.score;
        } else {
          delete next.needsReview;
          delete next.validationIssues;
          delete next.validationScore;
        }
      }
      // أي تعديل بعد الاعتماد يعيد المورد مسودة (مراجعة جديدة)
      if (prev.approval?.status === "approved") {
        next.approval = { status: "draft" };
        /* F3 (P3.1): لا يُحذف تاريخ الاعتماد — يُحفظ في سجل تدقيق */
        next.approvalHistory = [
          ...(Array.isArray(prev.approvalHistory) ? prev.approvalHistory : []),
          {
            status: "approved",
            approvedAt: prev.approval.approvedAt ?? null,
            invalidatedAt: new Date().toISOString(),
            reason: "content-edit",
          },
        ];
      } else {
        /* B1: الاعتماد وسجلّه خادميان في تعديل المحتوى — approvalHistory تُستعاد
           من المخزّن (أو تُحذف إن لم توجد)، ولا يُعتمد موردٌ أبدًا لأن العميل
           أرسل approval={status:"approved"}: الاعتماد النهائي يمرّ حصرًا عبر
           مسار approve الصريح أدناه (إعادة تحقق خادمية + إقرار حيث يلزم). */
        if (prev.approvalHistory !== undefined) {
          next.approvalHistory = prev.approvalHistory;
        } else {
          delete next.approvalHistory;
        }
        if ((next.approval as { status?: string } | undefined)?.status === "approved") {
          next.approval = { status: "draft" };
        }
      }
      patch.content = next;
      /* W11/C1: تحقق بنيوي قبل أي كتابة/نسخة — المحتوى النهائي (بعد فرض
         الحقول السلطوية) يطابق مخطط assessment أو يُرفض 400. البوابة
         تتحقق فقط ولا تستبدل الكائن (حقول إضافية مشروعة تبقى كما هي). */
      if (parsedType.data === "assessment") {
        const parsedContent = assessmentContentSchema.safeParse(next);
        if (!parsedContent.success) {
          return fail(
            `بنية محتوى التقويم غير صالحة: ${parsedContent.error.issues[0]?.message ?? "بيانات غير مطابقة للمخطط"}`,
            "INVALID_CONTENT",
            400,
          );
        }
      }
    }
    // اعتماد المورد أو إرجاعه مسودة
    if (patch.approve !== undefined) {
      const base = { ...((patch.content ?? existing.content) as Record<string, unknown>) };
      /* W11: التصنيف السلطوي يُفرض على أساس الاعتماد أيضًا — اعتماد على
         مخزون قديم بلا kind داخلي لا يبقى بلا تصنيف. */
      if (authoritativeKind !== undefined) base.kind = authoritativeKind;
      /* W11/C2: لا اعتماد لتقويم بلا أسئلة صالحة، ولا تسقط ورقة صارمة
         النسب إلى المسار العام بحذف أسئلتها أو إفراغها — التصنيف من
         المخزّن (isStrictStoredLineage) لا من حمولة العميل. */
      if (patch.approve && parsedType.data === "assessment") {
        if (!Array.isArray(base.questions) || base.questions.length === 0) {
          return fail(
            "لا يمكن اعتماد تقويم بلا أسئلة صالحة — أكمل محتوى المورد أولًا ثم اعتمده.",
            "INVALID_CONTENT",
            400,
          );
        }
      }
      if (patch.approve && parsedType.data === "assessment" && isStrictStoredLineage) {
        /* P0-1: الاعتماد يعيد التحقق الحتمي على الخادم، ولا يُعتمد ما فيه قضية إلا بإقرار
           صريح بنصّها. (الإقرار العام acknowledgeGrounding لا يكفي لورقة التحصيلي.) */
        const outstanding = outstandingForApproval(base);
        const missing = unacknowledgedIssues(outstanding.issues, patch.acknowledgedIssues);
        if (missing.length > 0) {
          return fail(
            `لا يُعتمد التقويم قبل إقرارك بكل قضية (${missing.length} بلا إقرار). أولها: ${missing[0]}`,
            "NEEDS_REVIEW_ACK",
            409,
            { issues: outstanding.issues, missing },
          );
        }
        const now = new Date().toISOString();
        const prevValidation = (base.validation ?? {}) as Record<string, unknown>;
        const clean = outstanding.issues.length === 0;
        const approvedContent: Record<string, unknown> = {
          ...base,
          validation: {
            ...prevValidation,
            state: clean ? "validated" : "needs_review",
            checkedAt: now,
            checkedBy: "approval-revalidation",
            score: outstanding.score,
            issues: outstanding.issues,
          },
          approval: {
            status: "approved",
            approvedAt: now,
            ...(clean ? {} : { acknowledgedIssues: outstanding.issues }),
          },
        };
        if (clean) {
          delete approvedContent.needsReview;
          delete approvedContent.validationIssues;
          delete approvedContent.validationScore;
        } else {
          approvedContent.needsReview = true;
          approvedContent.validationIssues = outstanding.issues;
        }
        patch.content = approvedContent;
        delete patch.approve;
        delete patch.acknowledgeGrounding;
        delete patch.acknowledgedIssues;
        if (contentEdited) await repo.addVersion(user.id, parsedType.data, id, existing.content);
        const resource = await repo.updateResource(user.id, parsedType.data, id, patch);
        return ok({ resource });
      }
      if (patch.approve && parsedType.data === "assessment") {
        const qs = (base.questions ?? []) as { text?: string }[];
        const grounding = auditExamGrounding(qs as never, "");
        const stored = Array.isArray(base.validationIssues) ? (base.validationIssues as string[]) : [];
        const blocking = grounding.length ? grounding : stored.filter((x) => /سند|تاريخ|أصل/.test(x));
        if (blocking.length && !patch.acknowledgeGrounding) {
          return fail(
            `لا يُعتمد التقويم وفيه سند أو تاريخ بلا أصل. راجع: ${blocking[0]}`,
            "NEEDS_GROUNDING",
            409,
          );
        }
      }
      patch.content = {
        ...base,
        approval: patch.approve
          ? { status: "approved", approvedAt: new Date().toISOString() }
          : { status: "draft" },
      };
      delete patch.approve;
      delete patch.acknowledgeGrounding;
      delete patch.acknowledgedIssues;
    }
    if (contentEdited) await repo.addVersion(user.id, parsedType.data, id, existing.content);
    const resource = await repo.updateResource(user.id, parsedType.data, id, patch);
    return ok({ resource });
  });
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ type: string; id: string }> },
) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const { type, id } = await params;
    const parsedType = resourceTypeSchema.safeParse(type);
    if (!parsedType.success) return ok({ error: "نوع مورد غير معروف." }, { status: 400 });
    const repo = await getRepository();
    const deleted = await repo.deleteResource(user.id, parsedType.data, id);
    if (!deleted) return ok({ error: "المورد غير موجود." }, { status: 404 });
    return ok({ success: true });
  });
}
