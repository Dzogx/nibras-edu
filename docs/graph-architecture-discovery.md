# اكتشاف البنية المعمارية — Nibras Graph-Native (المرحلة 0)

> تاريخ: 2026-09-23 — فحص مباشر للمستودع الحالي (main = 897f562) — بلا افتراضات
> الهدف: فهم البنية قبل أي تعديل Graph كما طُلب — 10 محاور

---

## 1. البنية العامة الحالية (Architecture)

**النمط:** Next.js 15 App Router + Supabase (Postgres) + عقد توليد موحّد (Generator Pipeline Contract)

```
src/app/(app)/*.tsx            → واجهات (dashboard, exam-builder, lessons, workspace, studio)
src/app/api/**/*.ts            → مسارات API (auth, generate, correct, lessons, resources, export)
src/services/generator-pipeline.ts → العقد الموحد: TeacherContext → PedagogicalSpec → Prompt → AI → Schema → Normalize → Validate → Provenance
src/services/generation.ts     → مولدات الحزمة/الموارد الفردية (تستدعي العقد)
src/lib/ai/*                   → مزودو AI + سلسلة التجاوز (Groq → Gemini → OpenRouter → demo)
src/prompts/*                  → قوالب المطالبات (lesson-plan, resources, semester-exam, remediation)
src/schemas/*                  → Zod مخططات المخرجات (lesson, assessment, activities, rubrics...)
src/data/*                     → المعرفة المهيكلة (situations, competencies, curriculum-content, bem-exams, verified-facts)
src/lib/data/*                 → مستودع البيانات (local/memory + supabase) + أنواع الجداول
src/lib/document-lifecycle.ts  → دورة الحياة: Generated → Validated → Needs Review → Approved → Exported
```

**التدفق الحالي:**
`Teacher → TeacherContext (buildTeacherContext) → PedagogicalSpec (DOCUMENT_SPECS) → Prompt (teacherContextPromptSection + specPromptSection + template) → AI (generateStructured) → Schema Parse → deterministicNormalize → validateDocument → Provenance → ValidationRecord → Resource (lesson_id) → Human Review (approve) → Export (docx/tex/pdf)`

**نقاط القوة للإعادة الاستخدام:**
- العقد الموحّد يضمن كل وثيقة تمر بـ 7 خطوات — قابل للتحويل إلى Task Graph دون كسر
- المخططات Zod صارمة — تصلح كـ Output Schema للـ Graph
- نظام التجاوز + demo engine — يضمن عدم فشل أمام الأستاذ

---

## 2. TeacherContext الحالي

**الملف:** `src/services/teacher-context.ts` (237 سطرًا + أنواع)

```ts
teacherContextSchema = {
  userId, teacherName, school, wilaya,
  level, levelShort (1AM..4AM), subject, subjectKey (history|geography|civics), segment, lessonTitle,
  competency, comprehensiveCompetency, officialSituations,
  isOfficialLesson, lessonsCreated, resourcesCreated, lastCorrections, weakestCriterion,
  memoAvailable, memoSource, keyConcepts, verifiedDates,
  provenance: { sourceTitle, sourceFile, sourceLocation, matchingStatus (confirmed|probable_needs_review|unmatched), confidence }
}
```

**البناء:** `buildTeacherContext(userId, {level, subject, lessonTitle?, segment?})` → يقرأ `repo.getProfile` + `findSegmentForSituation` + `getCompetencyData` + `SITUATIONS` + `buildKitFacts` → ينتج سياق مستنتج (لا يطلب من الأستاذ).

**الاستعمال:** يُحقن في كل مطالبة عبر `teacherContextPromptSection(ctx)` داخل `generator-pipeline.ts`.

**القابل لإعادة الاستخدام كـ Graph:**
- كل حقل هو عقدة أو علاقة: `Teacher → TEACHES → Subject → Grade → Unit → Lesson` موجود ضمنيًا في `level/subject/segment/lessonTitle`
- `isOfficialLesson` + `matchingStatus` + `confidence` هي بالفعل Provenance Graph مصغّر
- لا يحتاج استبدال — يحتاج **Adapter** يحوله إلى `TeacherGraph` دون تغيير الواجهة

---

## 3. PedagogicalSpec

**الملف:** `src/services/pedagogical-spec.ts` (1100+ سطر)

```ts
documentTypes = ["lesson_plan","formative","exam","semester_exam","correction","remediation",...]
DOCUMENT_SPECS: Record<DocumentType, DocumentSpec> = {
  constraints: string[], requiredFields, validationRules, pointsTotal, bloomTarget, subjectSpecific
}
specPromptSection(spec, ctx) // يحقن المواصفة في المطالبة
validateDocument(type, content, extra) → ValidationResult {passed, score, issues, suggestions, bloomAudit}
deterministicNormalize(type, content, extra)
validateAssessment(...) // قواعد خاصة: مجموع النقاط، أجوبة، بلوم، نطاق، زمن معقول، إدماج في غير محله
```

**المواصفات الحالية:**
- `exam`: لا إدماجية في 1AM-3AM، 4AM مسموح BEM
- `semester_exam`: جزءان لكل مادة، سندات وسؤال إدماجي إلزامي، ترتيب تاريخ ثم جغرافيا
- `formative`: لا إدماجية

**القابل للتحويل إلى Graph:**
- `LearningObjective → ASSESSED_BY → QuestionType → REQUIRES → BloomLevel → CONSTRAINED_BY → PedagogicalSpec` — المواصفات هي قيود Graph جاهزة
- `DOCUMENT_SPECS` يمكن تمثيلها كـ عقد `ConstraintNode` دون تغيير الواجهة

---

## 4. جميع Generators الحاليين

| Generator | الملف | Input | Output | العقد |
|-----------|-------|-------|--------|-------|
| LessonPlan | `src/services/generation.ts:446` | `LessonMeta, ObjectivesSet, Competency, Strategy` | `LessonPlanContent` | `runDocumentGenerator(documentType="lesson_plan")` |
| ActiveCard | `generation.ts:580` | `meta, strategy, objective` | `ActiveCardContent` | same |
| MindMap | `generation.ts:730` | `meta, objectives` | `MindMapContent` | same |
| Activities | `generation.ts:790` | `meta, objectives, options` | `ActivitiesContent` | same |
| Assessment (formative/exam) | `generation.ts:950` | `meta, options` | `AssessmentContent` | same |
| Rubric | `generation.ts:1020` | `RubricInput` | `RubricContent` | same |
| SemesterExam (التحصيلي) | `src/app/api/generate/semester-exam/route.ts:180` | `level, subject, semester, situations` | `AssessmentContent` | `semester_exam` |
| Correction | `src/app/api/correct/route.ts` | `lessonId, assessmentId, answerText` | `CorrectionResult` | `correction` |
| Remediation | `src/app/api/generate/remediation/route.ts` | `diagnosis` | `LessonPlan (remediation)` | `remediation` |
| Challenge | `src/app/api/generate/challenge/route.ts` | `lessonId` | `Challenge` | `challenge` |

**التسلسل الحالي (chaining):** `ChainActions` (`src/components/chain/chain-actions.tsx`) تُمرر `ChainContext` عبر `sessionStorage` → `SingleGenerator` يقرأه → `generation.ts` يستهلكه.

**للتحويل إلى Generator Graph:**
- كل سطر أعلاه هو `Node` في `TaskGraph` بعلاقات `CONSUMES / PRODUCES / DEPENDS_ON / VALIDATED_BY`
- `ChainContext` هو بالفعل حافة `PRODUCES → CONSUMES` — يحتاج فقط تسمية صريحة

---

## 5. Validators الحاليين

**الملفات:**
- `src/services/pedagogical-spec.ts:validateAssessment, validateLessonPlanDoc, validateDocument` (المحرك العام)
- `src/services/bloom-validator.ts:compareBloom, analyzeBloomText` (تدقيق بلوم مستقل)
- `src/services/scope-checker.ts:checkQuestionScope, prepareScopeCheck` (فحص النطاق)
- `src/services/pipeline-guard.test.ts` (حارس معماري)
- `src/services/benchmark/*` + `src/lib/ai/demo-engine` (شبكة أمان)

**التدفق:** `validateDocument` → فحص مجموع النقاط + أجوبة + عدد أسئلة + بلوم + نطاق (P2.2) + زمن معقول (heuristic) + إدماج في غير محله → `ValidationResult` → `buildValidationRecord` → `needsReview` / `validated`.

**للتحويل إلى Validator Graph:**
- كل `validate*` هو عقدة مستقلة: `BloomValidator, ScopeValidator, CoverageValidator, PedagogicalValidator, ProvenanceValidator, DuplicateValidator`
- `ValidationResult.issues` مع `code` (مثل `OUT_OF_LEVEL_INTEGRATION`) هي بالفعل حواف `FAILED_AT → REPAIR_TARGET`
- التجديد الحالي `maxRepairAttempts=2` (في `lib/ai/providers/demo.ts:validatedComplete`) — قابل للتحويل إلى `Validation → Failure → Targeted Repair → Revalidate` دون إعادة كاملة

---

## 6. Lifecycle الحالي

**الملف:** `src/lib/document-lifecycle.ts`

```ts
validationStateValues = ["draft","validated","needs_review","approved"]
lifecycleLabels, deriveValidationState, deriveDocumentStatus, checkExportGate, DRAFT_BANNER_TEXT
```

**الحالات:**
- `Generated` (عند `createResource` بعد `runDocumentGenerator`)
- `Validated` (تحقق آلي نجح)
- `Needs Review` (issues → `needsReview:true`)
- `Approved` (PATCH `approve:true` → `approval: {status:"approved"}`)
- `Exported` (بعد `checkExportGate` → `docx/tex/pdf`)

**القواعد:**
- `Generated → Validated` فقط إذا مرت validation gates
- `Validated → Approved` فقط بعد Human Gate (زر اعتماد)
- `Approved → Exported` بعد `checkExportGate` (يمنع تصدير `needs_review` إلا بـ `?draft=1`)
- التعديل بعد الاعتماد يعيد `draft` + `approvalHistory`

**للتحويل إلى Lifecycle Graph:**
- كل حالة عقدة، وكل انتقال حافة `TRANSITIONS` بشروط `graph constraints` — التمثيل الحالي جاهز كـ State Machine ويحتاج فقط تغليف `Graph`

---

## 7. Provenance / matchingStatus

**المواقع:**
- `src/services/teacher-context.ts:provenance: {sourceTitle, sourceFile, sourceLocation, matchingStatus, confidence, generatedAt, generator, model}`
- `src/services/generator-pipeline.ts:applyPipelineMeta` → يختم `provenance` + `validation` على كل وثيقة
- `src/lib/data/types.ts:ResourceRecord.content.provenance`
- `src/components/documents/document-status.tsx` + `src/components/export/*` يعرضانها

**القيم:** `confirmed (0.95) | probable_needs_review (0.7) | unmatched (0.3)` — تُحسب من `findSegmentForSituation` + `buildKitFacts` (هل وُجدت مذكرة مطابقة؟).

**للتحويل إلى Provenance Graph:**
- `Concept → DERIVED_FROM → Curriculum Document → page → section → curriculumVersion` — البنية موجودة في `CURRICULUM_CONTENT` (152 مذكرة، 683k حرف) + `REFERENCE_SITUATIONS` + `BEM_SITUATIONS` + `VERIFIED_FACTS`
- `matchingStatus` جزء من الحافة `DERIVED_FROM` وليس metadata مهملة — نحافظ عليه كـ حافة موزونة

---

## 8. Supabase Schema

**الملفات:** `supabase/migrations/0001_init.sql … 0008_corrections.sql`

```sql
lessons (id, user_id, title, meta jsonb, objectives jsonb, strategy text, status, is_favorite, tags, created_at, updated_at)
lesson_plans, active_learning_cards, mind_maps, activities, assessments, rubrics -- كلها (id, lesson_id, user_id, type, kind, title, content jsonb, is_favorite, tags, version, created_at, updated_at)
resource_versions (resource_type, resource_id, user_id, version, snapshot jsonb)
profiles (id, email, full_name, gender, wilaya, school, phone, levels[], subjects[], settings jsonb)
ai_generations (user_id, task, provider, model, prompt_version, input_tokens, output_tokens, duration_ms, status, error_code)
gradebooks (id, user_id, title, level, subject, content jsonb) -- students, columns, marks
corrections (id, user_id, lesson_id, assessment_id, assessment_title, student_name, answer_text, result jsonb, created_at)
lesson_documents (id, user_id, lesson_id, file_name, text, characters)
-- 0008: corrections mirror في meta.corrections (fallback حتى تُطبق الهجرة)
```

**الملاحظة المعمارية:**
- `content jsonb` يحتوي `provenance`, `validation`, `chain`, `linkedLessons`, `approval` — كلها حواف Graph مخزنة كـ JSON
- لا حاجة لـ Neo4j — Postgres قادر على تمثيل `nodes` + `edges` كـ جدولين، لكن **الحالي يمثل العلاقات بالفعل** عبر `lesson_id` + `linkedLessons` + `SITUATIONS` الثابتة
- أقل تعديل: لا جداول جديدة في المرحلة 1 — استخدام `content` كـ حافة مؤقتة، ثم إضافة `graph_nodes / graph_edges` فقط إذا لزم في مرحلة لاحقة

---

## 9. الاختبارات الحالية

**العدد:** 82 ملفًا | 812 اختبارًا | 1 متخطى (قبل المرحلة 1)
**الأنواع:**
- وحدة: `assessment-rules.test.ts, pedagogical-spec.test.ts, bloom-validator.test.ts, scope-checker.test.ts, generation.test.ts, kit-content.test.ts`
- تكامل: `generators-wiring.test.ts` (يتحقق أن كل مولد يمر بالعقد ويحمل provenance), `pipeline-guard.test.ts` (حارس معماري), `p4.*.test.ts` (workspace, remediation loop)
- تصدير: `docx.test.ts`, `latex.test.ts`, `student-page.test.ts`
- حماية: `selector-stability.test.ts`, `quota.test.ts`, `auth/guards.test.ts`

**القاعدة الذهبية:** لا يُكسر أي اختبار — كل `DocumentType` له `DOCUMENT_SPECS` و `schema` و `validateDocument` — سنحافظ عليها عبر Adapter.

---

## 10. تدفق البيانات الحالي (Data Flow)

```
Teacher (profile) ─┐
                   ├─→ buildTeacherContext() ─→ TeacherContext (+ provenance)
SITUATIONS ────────┤
COMPETENCIES ──────┤
CURRICULUM_CONTENT ┘
         │
         ▼
   TeacherContext + PedagogicalSpec (DOCUMENT_SPECS) + Prompt Template
         │
         ▼
   Prompt (system=user: teacherContextPromptSection + specPromptSection + template)
         │
         ▼
   resolveAIProvider() → chain (Groq→Gemini→OpenRouter→demo) → generateStructured(task, prompt, schema)
         │
         ▼
   Zod Parse → deterministicNormalize → validateDocument → provenance → validationRecord → applyPipelineMeta
         │
         ▼
   repo.createResource(content: { ...data, provenance, validation, chain, approval: {status:"draft"} }) + repo.createLesson
         │
         ▼
   LessonView (tabs) → ResourceToolbar → AssessmentEditor / LessonPlanEditor → PATCH /api/resources/[type]/[id] (addVersion, approvalHistory)
         │
         ▼
   Human Review (approve) → checkExportGate → Export (docx/tex/pdf/print)
```

**نقاط التدخل للـ Graph (بدون كسر):**
- `buildTeacherContext` → يُغلّف بـ `TeacherGraphAdapter`
- `DOCUMENT_SPECS` → يُغلّف بـ `PedagogicalGraph`
- `SITUATIONS` → `KnowledgeGraph` (in-memory)
- `lessons + resources` → `TeachingCoverageGraph` (view)
- `runDocumentGenerator` → يبقى العقد، لكن كل خطوة تصبح `TaskNode`
- `validateDocument` → كل `validate*` يصبح `ValidatorNode` مع `affectedNode`

---

## الخلاصة — ما يُعاد استخدامه وما يُبنى

**يُعاد استخدامه كما هو (Adapter فقط):**
- `TeacherContext` + `buildTeacherContext` + `teacherContextPromptSection`
- `DOCUMENT_SPECS` + `validateDocument` + `specPromptSection`
- `SITUATIONS` + `COMPETENCIES` + `CURRICULUM_CONTENT` + `BEM_SITUATIONS` + `VERIFIED_FACTS` + `buildKitFacts`
- `runDocumentGenerator` + `generateStructured` + `demoProvider`
- `LessonMeta`, `assessmentContentSchema`, وكل `schemas/*`
- `lifecycle` + `provenance` + `ScopeChecker` + `BloomValidator`

**يُبنى في المرحلة 1 (بدون كسر):**
- `src/graph/types.ts` — بدائيات Graph (Node, Edge, Relation)
- `src/graph/knowledge/index.ts` — Knowledge Graph كـ View فوق `SITUATIONS/COMPETENCIES` (لا جدول جديد)
- `src/graph/teacher/coverage.ts` — TeachingCoverage كـ View فوق `lessons` (taught/planned/skipped)
- `src/graph/task/types.ts` — Task Graph أنواع
- `src/graph/index.ts` — تصدير موحّد + `getNode/getRelatedNodes/resolveScope` كـ واجهة صغيرة

**لا يُبنى في المرحلة 1:**
- لا جداول Supabase جديدة
- لا Neo4j
- لا تغيير في `runDocumentGenerator` أو `api` أو `UI`
- لا تغيير في `DocumentType` أو `DOCUMENT_SPECS`

