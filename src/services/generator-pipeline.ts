import type { ZodType, ZodTypeDef } from "zod";
import { generateStructured } from "./ai";
import type { AITask } from "@/lib/ai/provider";
import type { PromptSpec } from "@/prompts/base";
import {
  buildTeacherContext,
  teacherContextPromptSection,
  levelShortFromName,
  subjectKeyFromName,
  teacherContextSchema,
  type TeacherContext,
  type Provenance,
} from "./teacher-context";
import {
  DOCUMENT_SPECS,
  specPromptSection,
  validateDocument,
  deterministicNormalize,
  type DocumentType,
  type ValidationResult,
  type ValidationExtra,
} from "./pedagogical-spec";
import { validationRecordSchema, type ValidationRecord } from "@/lib/document-lifecycle";
/* W2: ملاحظة الوضع التجريبي الرسمية — تُختم خادميًا على مخرجات المزود التجريبي */
import { DEMO_NOTE } from "@/lib/ai/demo-engine";
import { createTrace, logStep, finalizeTrace } from "@/graph/observability";

/* ============================================================
 * عقد التوليد الموحد — Generator Pipeline Contract
 *
 * كل مولد وثائق بيداغوجية في المنصة يمر من هنا حصرًا:
 *
 *   TeacherContext → PedagogicalSpec → Prompt → Provider
 *   → Schema → تطبيع حتمي → Validation → Provenance
 *
 * لا يجوز لأي مسار توليد وثيقة استدعاء المزود مباشرة متجاوزًا
 * هذا العقد (يفرضه اختبار pipeline-guard.test.ts معماريًا).
 *
 * المسارات المسموح لها بمناداة الذكاء خارج هذا العقد: مولدات
 * المدخلات المساعدة فقط (أهداف/استراتيجية/اقتراح) — لا تنتج وثائق.
 * ============================================================ */

/** مرتكز السياق البيداغوجي — أدنى ما يحتاجه العقد ليعمل */
export interface PedagogicalAnchor {
  level: string;
  subject: string;
  lessonTitle?: string;
  segment?: string;
}

export interface DocumentGeneratorOptions<T> {
  /** مهمة الذكاء الاصطناعي (للتسجيل والحصص) */
  task: AITask;
  /** نوع الوثيقة — يحدد المواصفة والتحقق (يجب أن يكون مفتاحًا في DOCUMENT_SPECS) */
  documentType: DocumentType;
  /** الموجّه الأساسي من طبقة القوالب — يُسبق بالسياق والمواصفة هنا */
  prompt: PromptSpec;
  /** مخطط المخرج — يتحقق منه المزود قبل أي معالجة */
  schema: ZodType<T, ZodTypeDef, unknown>;
  userId: string;
  input?: unknown;
  anchor: PedagogicalAnchor;
  temperature?: number;
  /** صور مرفقة (تصحيح الأوراق المصورة) */
  images?: string[];
  maxOutputTokens?: number;
  /**
   * معالجة لاحقة حتمية داخل العقد (قبل التطبيع والتحقق):
   * تعزيز بمحتوى المذكرات، ملء الحقول الغائبة... لا تستدعي AI.
   */
  postProcess?: (data: T, ctx: TeacherContext) => T;
  /**
   * تطبيع حتمي خاص يستبدل تطبيع النوع الافتراضي (نقاط/أزمنة)
   * — يعيد البيانات المصححة. الاستثناء الوحيد: تصحيح الوضعيات
   * الذي تختلف بنية معاييره عن المعايير الأربعة الرسمية.
   */
  normalize?: (data: T, ctx: TeacherContext) => T;
  /** تحقق خاص يستبدل تحقق المواصفة الافتراضي (نادر — مثل تصحيح الوضعيات) */
  validate?: (data: T, ctx: TeacherContext) => ValidationResult;
  /** معطيات التحقق الإضافية (مدة الحصة، النقاط المتوقعة، العلامة الكلية) */
  validationExtra?: ValidationExtra;
}

export interface DocumentGeneratorRun<T> {
  /** المحتوى النهائي بعد المعالجة والتطبيع الحتمي */
  data: T;
  validation: ValidationResult;
  provenance: Provenance;
  teacherContext: TeacherContext;
  /** الموجّه كما أُرسل فعلًا للمزود (للتدقيق والاختبارات) */
  promptUsed: PromptSpec;
  provider: string;
  model: string;
  /** W2: هل جاء هذا الناتج فعلًا من المزود التجريبي (محرك القوالب)؟ —
   * من نتيجة المزود نفسها (AIResult.isDemo)، لا من تسمية العقد أو بياناته */
  isDemo: boolean;
}

/**
 * بناء سياق الأستاذ بمرونة: يجرب السياق الكامل (ملف الأستاذ +
 * المستودع)، وإن تعذر (بيئة بلا قاعدة بيانات) يبني سياقًا هيكليًا
 * أدنى من المرتكز نفسه — فلا يسقط التوليد أبدًا بسبب السياق.
 */
export async function buildGeneratorContext(
  userId: string,
  anchor: PedagogicalAnchor,
): Promise<TeacherContext> {
  try {
    return await buildTeacherContext(userId, anchor);
  } catch {
    return teacherContextSchema.parse({
      userId,
      level: anchor.level,
      levelShort: levelShortFromName(anchor.level ?? ""),
      subject: anchor.subject,
      subjectKey: subjectKeyFromName(anchor.subject ?? ""),
      segment: anchor.segment ?? "",
      lessonTitle: anchor.lessonTitle ?? "",
      provenance: {
        sourceTitle: "",
        sourceFile: "",
        sourceLocation: "",
        matchingStatus: anchor.lessonTitle ? "unmatched" : "confirmed",
        confidence: 0.3,
        generatedAt: new Date().toISOString(),
      },
    });
  }
}

/**
 * العقد الكامل لتوليد وثيقة بيداغوجية.
 * يرفع خطأ عند فشل المزود أو خرق المخطط — المتصل يقرر البديل المحلي.
 */
export async function runDocumentGenerator<T>(
  options: DocumentGeneratorOptions<T>,
): Promise<DocumentGeneratorRun<T>> {
  const spec = DOCUMENT_SPECS[options.documentType];
  if (!spec) {
    throw new Error(
      `عقد التوليد: نوع وثيقة غير معروف «${String(options.documentType)}» — أضف مواصفته في DOCUMENT_SPECS أولًا.`,
    );
  }

  // Phase 6: Observability — Trace (لا يؤثر على السلوك)
  const trace = createTrace({
    scope: options.anchor,
    graph: { nodes: new Map(), edges: [] } as unknown as import("@/graph/types").Graph,
    blueprint: options.input as unknown as import("@/graph/assessment/blueprint").AssessmentBlueprint,
  });
  logStep(trace, { task: "TeacherContext", input: options.anchor });

  /* 1) السياق — مستنتج لا مُعاد الإدخال */
  const ctx = await buildGeneratorContext(options.userId, options.anchor);
  logStep(trace, { task: "TeacherContext", output: { levelShort: ctx.levelShort, matchingStatus: ctx.provenance?.matchingStatus }, decision: "success" });

  /* 2) المواصفة + السياق يُسبقان الموجّه — لا مولد يبني سياقه بنفسه */
  const promptUsed: PromptSpec = {
    ...options.prompt,
    version: options.prompt.version,
    user:
      teacherContextPromptSection(ctx) +
      specPromptSection(spec, ctx) +
      options.prompt.user,
  };

  /* 3) المزود عبر نقطة العبور الموحدة (تسجيل + حصص + مخطط) */
  const result = await generateStructured({
    task: options.task,
    prompt: promptUsed,
    schema: options.schema,
    input: options.input,
    userId: options.userId,
    temperature: options.temperature,
    images: options.images,
    maxOutputTokens: options.maxOutputTokens,
  });

  /* 4) معالجة لاحقة حتمية (سندات المذكرات، الملء الغائب) */
  let data = options.postProcess ? options.postProcess(result.data, ctx) : result.data;

  /* 5) التطبيع الحتمي للنقاط والأزمنة — لا جمع من النموذج.
     سياق النطاق (P2.2.1) يُدمج من الـanchor تلقائيًا — بلا تغيير
     في عقد المولدات: كل من يمرر anchor يحصل على فحص النطاق والقواعد
     المرتبطة بالمستوى دون أي تعديل على مواقع الاستدعاء. */
  const validationExtra = {
    level: options.anchor.level,
    subject: options.anchor.subject,
    lessonTitle: options.anchor.lessonTitle,
    segment: options.anchor.segment,
    ...options.validationExtra,
  };
  let normalized: { data: unknown; issues: string[] };
  if (options.normalize) {
    normalized = { data: options.normalize(data, ctx), issues: [] };
  } else {
    normalized = deterministicNormalize(options.documentType, data, validationExtra);
  }
  data = normalized.data as T;

  /* 6) التحقق البيداغوجي وفق مواصفة النوع — على المحتوى النهائي */
  const typeValidation = options.validate
    ? options.validate(data, ctx)
    : validateDocument(options.documentType, data, validationExtra);
  const validation: ValidationResult = normalized.issues.length > 0
    ? {
        ...typeValidation,
        passed: false,
        issues: [...normalized.issues, ...typeValidation.issues],
        score: Math.max(0, typeValidation.score - 10),
      }
    : typeValidation;

  /* لا نصلح المحتوى بعد التحقق: أي نقص في الوسوم/المحتوى يبقى ظاهرًا للمراجعة. */
  logStep(trace, { task: "Validation", validation: validation as unknown as never, decision: validation.passed ? "passed" : "failed" });

  /* 7) المصدر (Provenance) — يرافق الوثيقة أينما حُفظت */
  const provenance: Provenance = {
    sourceTitle: ctx.provenance?.sourceTitle || ctx.memoSource || "",
    sourceFile: ctx.provenance?.sourceFile ?? "",
    sourceLocation: ctx.provenance?.sourceLocation || (ctx.segment ? `المقطع: ${ctx.segment}` : ""),
    matchingStatus: ctx.provenance?.matchingStatus ?? "unmatched",
    confidence: ctx.provenance?.confidence ?? 0,
    generatedAt: new Date().toISOString(),
    generator: options.documentType,
    model: result.model,
  };
  finalizeTrace(trace, validation.passed ? "success" : "needs_review");

  return {
    data,
    validation,
    provenance,
    teacherContext: ctx,
    promptUsed,
    provider: result.provider,
    model: result.model,
    isDemo: result.isDemo === true,
  };
}

/**
 * بناء سجل التحقق المهيكل لدورة حياة الوثيقة (P2.1-B):
 * Validated = الاختبارات الآلية مرّت فقط — لا تساوي موافقة الأستاذ.
 */
export function buildValidationRecord(
  validation: ValidationResult,
  checkedBy = "generator-pipeline",
): ValidationRecord {
  return validationRecordSchema.parse({
    state: validation.passed ? "validated" : "needs_review",
    checkedAt: new Date().toISOString(),
    score: validation.score,
    issues: validation.issues,
    suggestions: validation.suggestions,
    bloomAudit: validation.bloomAudit,
    checkedBy,
  });
}

/**
 * إلحاق مخرجات العقد بالمحتوى قبل الحفظ:
 * المصدر دائمًا + سجل التحقق المهيكل + إشارة مراجعة عند الفشل
 * (المسودة ≠ المتحققة ≠ المعتمدة).
 */
export function applyPipelineMeta(
  data: object,
  run: {
    validation: ValidationResult;
    provenance: Provenance;
    /* W2: حقيقة المزود الفعلية — إن غابت (تشغيلات قديمة/وهمية) لا ختم */
    provider?: string;
    model?: string;
    isDemo?: boolean;
  },
): Record<string, unknown> {
  const out: Record<string, unknown> = {
    ...(data as Record<string, unknown>),
    provenance: run.provenance,
    validation: buildValidationRecord(run.validation),
  };
  /* W2: ختم المصدر خادميًا من نتيجة المزود الفعلية لا من بياناته —
     تجريبي ⇒ provider/model/ملاحظة الوضع التجريبي + paperSource=demo للامتحان؛
     حقيقي ⇒ provider/model الحقيقيان ويُجرَّد أي وسم demo زارع في بيانات المزود. */
  if (run.isDemo !== undefined) {
    const meta: Record<string, unknown> = {
      ...(((data as { meta_info?: Record<string, unknown> }).meta_info ?? {}) as Record<string, unknown>),
    };
    if (run.isDemo) {
      meta.provider = "demo";
      meta.model = run.model ?? (typeof meta.model === "string" ? meta.model : "template-engine-v1");
      meta.note = DEMO_NOTE;
    } else {
      if (run.provider) meta.provider = run.provider;
      if (run.model) meta.model = run.model;
      if (meta.provider === "demo" && !run.provider) delete meta.provider;
      if (typeof meta.note === "string" && meta.note.includes("الوضع التجريبي")) delete meta.note;
    }
    out.meta_info = meta;
    if (out.kind === "exam") {
      out.paperSource = run.isDemo
        ? "demo"
        : (data as { paperSource?: string }).paperSource === "detector"
          ? "detector"
          : "ai";
    }
  }
  if (!run.validation.passed) {
    /* توافق خلفي: الإشارات القديمة التي تقرأها الواجهات والاختبارات */
    out.needsReview = true;
    out.validationIssues = run.validation.issues;
    out.validationScore = run.validation.score;
  }
  return out;
}

/** مصدر للمولدات المحلية المؤرَّضة (بلا AI) — نفس بنية Provenance */
export function localProvenance(generator: string, input: {
  sourceTitle?: string;
  sourceLocation?: string;
  matchingStatus?: Provenance["matchingStatus"];
  confidence?: number;
}): Provenance {
  return {
    sourceTitle: input.sourceTitle ?? "",
    sourceFile: "",
    sourceLocation: input.sourceLocation ?? "",
    matchingStatus: input.matchingStatus ?? "probable_needs_review",
    confidence: input.confidence ?? 0.5,
    generatedAt: new Date().toISOString(),
    generator,
    model: "local_grounded",
  };
}
