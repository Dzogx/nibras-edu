import { z } from "zod";
import { handleRoute, ok, fail, parseBody } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { resourceTypeSchema } from "@/schemas/common";
import { assessmentContentSchema } from "@/schemas/assessment";
import { isRevalidatableExam, outstandingAfterEdit } from "@/services/exam-revalidation";
import { derivePaperSource, resolveAuthoritativeAssessmentKind, hasTrustedExamLineage, hasDemoGenerationMark, DEMO_PAPER_NOTICE } from "@/lib/document-lifecycle";

const restoreSchema = z.object({ version: z.number().int().min(1) });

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
    const versions = await repo.listVersions(user.id, parsedType.data, id);
    return ok({ versions });
  });
}

/** استرجاع نسخة سابقة */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ type: string; id: string }> },
) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const { type, id } = await params;
    const parsedType = resourceTypeSchema.safeParse(type);
    if (!parsedType.success) return ok({ error: "نوع مورد غير معروف." }, { status: 400 });
    const { version } = await parseBody(request, restoreSchema);
    const repo = await getRepository();
    const versions = await repo.listVersions(user.id, parsedType.data, id);
    const target = versions.find((v) => v.version === version);
    if (!target) return ok({ error: "النسخة غير موجودة." }, { status: 404 });
    const existing = await repo.getResource(user.id, parsedType.data, id);
    if (!existing) return ok({ error: "المورد غير موجود." }, { status: 404 });

    /* W11/C8: الاسترجاع يعبر تنقية PATCH الخادمية نفسها قبل أي كتابة —
       اللقطة التاريخية لا تملك اعتمادًا ولا حالة تحقق؛ الاعتماد لا
       يُستعاد أبدًا من نسخة. W11-RESTORE-LINEAGE-FINAL-01: قرار النسب
       والتصنيف يحمي المحتوى المسترجع نفسه أيضًا (انظر أدناه). */
    const snapshot = target.snapshot as Record<string, unknown> | null;
    if (!snapshot || typeof snapshot !== "object" || Array.isArray(snapshot)) {
      return fail("النسخة المسترجعة غير صالحة البنية — لم يُستعاد شيء.", "INVALID_CONTENT", 400);
    }
    const current = (existing.content ?? {}) as Record<string, unknown>;
    const restored: Record<string, unknown> = { ...snapshot };
    const now = new Date().toISOString();

    /* W11-RESTORE-LINEAGE-FINAL-01: نسبا الحالي واللقطة يُقرآن بالأداة
       الموحّدة نفسها — قرار الاسترجاع لا يعتمد على الحالي وحده. */
    const currentLineage = hasTrustedExamLineage(current);
    const snapshotLineage = hasTrustedExamLineage(snapshot);

    for (const provenanceKey of ["provenance", "paperSource", "chain", "remediationMeta"] as const) {
      if (current[provenanceKey] !== undefined) {
        restored[provenanceKey] = current[provenanceKey];
      } else if (
        snapshotLineage &&
        (provenanceKey === "provenance" || provenanceKey === "paperSource") &&
        snapshot[provenanceKey] !== undefined
      ) {
        /* الحالي بلا نسب واللقطة ذات نسب موثوق: يُحفظ نسب اللقطة نفسه على
           المحتوى المسترجع حتى لا يفقد دلالته — لا يُزرع نسب من عدم،
           وغياب القيمة لدى الطرفين يحذفها كما كان. */
        restored[provenanceKey] = snapshot[provenanceKey];
      } else {
        delete restored[provenanceKey];
      }
    }
    const derivedSource = derivePaperSource(current) ?? (snapshotLineage ? derivePaperSource(snapshot) : undefined);
    if (derivedSource) restored.paperSource = derivedSource;

    {
      const prevMeta = ((current.meta_info as Record<string, unknown> | undefined) ?? {}) as Record<string, unknown>;
      const snapMeta = restored.meta_info as Record<string, unknown> | undefined;
      const snapIsObject = !!snapMeta && typeof snapMeta === "object" && !Array.isArray(snapMeta);
      if (snapIsObject || Object.keys(prevMeta).length > 0 || hasDemoGenerationMark(current)) {
        const meta = { ...((snapIsObject ? snapMeta : {}) as Record<string, unknown>) };
        if (hasDemoGenerationMark(current)) {
          meta.provider = "demo";
          if (typeof prevMeta.model === "string") meta.model = prevMeta.model;
          meta.note =
            typeof prevMeta.note === "string" && prevMeta.note.includes("الوضع التجريبي")
              ? prevMeta.note
              : DEMO_PAPER_NOTICE;
        }
        for (const metaKey of ["provider", "model", "note"] as const) {
          if (typeof prevMeta[metaKey] === "string") meta[metaKey] = prevMeta[metaKey];
          else if (metaKey === "model" || !hasDemoGenerationMark(current)) delete meta[metaKey];
        }
        restored.meta_info = meta;
      }
    }

    /* W11-RESTORE-LINEAGE-FINAL-01: القرار التصنيفي يجمع الحالي واللقطة
       بالأداتين الموحّدتين نفسيهما — نسبٌ موثوق لدى أيٍّ منهما أو تصريح
       exam لدى أيٍّ منهما يفرض exam الصارم على المحتوى المسترجع؛ تعارض
       الحالي واللقطة يُحسم للأكثر تحفظًا ولا يُضعف الاسترجاع بوابةً. */
    const currentKind = resolveAuthoritativeAssessmentKind(existing.content, existing.kind);
    const snapshotKind = resolveAuthoritativeAssessmentKind(snapshot, undefined);
    const authoritativeKind =
      currentKind === "exam" || snapshotKind === "exam" ? "exam" : (currentKind ?? snapshotKind);
    const isStrictLineageRestore =
      parsedType.data === "assessment" &&
      authoritativeKind === "exam" &&
      (currentLineage || snapshotLineage);
    if (authoritativeKind !== undefined) restored.kind = authoritativeKind;
    else delete restored.kind;

    /* حالة التحقق تُعاد خادميًا من الحالي: مسودة بعد أي استرجاع، وقضايا
       الورقة الصارمة تُعاد حسابها على المحتوى المستعاد. */
    const currentValidation =
      current.validation && typeof current.validation === "object" && !Array.isArray(current.validation)
        ? (current.validation as Record<string, unknown>)
        : undefined;
    delete restored.needsReview;
    delete restored.validationIssues;
    delete restored.validationScore;
    if (isRevalidatableExam(existing.content) || isStrictLineageRestore) {
      const after = outstandingAfterEdit(existing.content, { ...restored, kind: restored.kind ?? current.kind });
      restored.validation = {
        ...(currentValidation ?? {}),
        state: "draft",
        checkedAt: now,
        checkedBy: "version-restore",
        score: after.score,
        issues: after.issues,
      };
      if (after.issues.length > 0) {
        restored.needsReview = true;
        restored.validationIssues = after.issues;
        restored.validationScore = after.score;
      }
    } else if (currentValidation) {
      restored.validation = { ...currentValidation, state: "draft", checkedAt: now, checkedBy: "version-restore" };
      if (!currentValidation.state) {
        const stringIssuesOf = (v: unknown): string[] =>
          Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
        const carried = [
          ...new Set([...stringIssuesOf(currentValidation.issues), ...stringIssuesOf(current.validationIssues)]),
        ];
        if (carried.length > 0) {
          restored.validationIssues = carried;
          restored.needsReview = true;
        }
      }
    } else {
      delete restored.validation;
    }

    /* الاعتماد لا يُستعاد أبدًا من لقطة: يُعاد مسودة، ويُحفظ سجل الحالي،
       ومع إشعار صريح في الاستجابة إن كانت اللقطة تحمل اعتمادًا. */
    const snapshotApproved =
      (snapshot.approval as { status?: string } | undefined)?.status === "approved";
    const currentApproval = current.approval as { status?: string; approvedAt?: string } | undefined;
    restored.approval = { status: "draft" };
    const currentHistory = Array.isArray(current.approvalHistory) ? [...current.approvalHistory] : [];
    if (currentApproval?.status === "approved") {
      restored.approvalHistory = [
        ...currentHistory,
        {
          status: "approved",
          approvedAt: currentApproval.approvedAt ?? null,
          invalidatedAt: now,
          reason: "version-restore",
        },
      ];
    } else if (currentHistory.length > 0) {
      restored.approvalHistory = currentHistory;
    } else {
      delete restored.approvalHistory;
    }

    /* تحقق بنيوي أخير قبل الكتابة: لقطة مشوّهة تُرفض 400 بلا أي أثر. */
    if (parsedType.data === "assessment") {
      const parsedRestored = assessmentContentSchema.safeParse(restored);
      if (!parsedRestored.success) {
        return fail(
          `بنية النسخة المسترجعة غير صالحة: ${parsedRestored.error.issues[0]?.message ?? "بيانات غير مطابقة للمخطط"}`,
          "INVALID_CONTENT",
          400,
        );
      }
    }

    // نحفظ الحالة الحالية أولًا ثم نسترجع القديمة
    await repo.addVersion(user.id, parsedType.data, id, existing.content);
    const resource = await repo.updateResource(user.id, parsedType.data, id, {
      content: restored,
    });
    /* الإشعار عند أي إبطال اعتماد: لقطة معتمدة لا يُستعاد اعتمادها،
       وحالي معتمد يُبطَل بالاسترجاع — لا إبطال صامتًا في الحالتين. */
    return ok({
      resource,
      ...(snapshotApproved || currentApproval?.status === "approved"
        ? {
            notice:
              "استُعيدت النسخة بحالة مسودة — الاعتماد لا ينتقل عبر الاسترجاع (لا من النسخة التاريخية ولا من الحالة الحالية)، ويتطلب اعتمادًا جديدًا بعد المراجعة.",
          }
        : {}),
    });
  });
}
