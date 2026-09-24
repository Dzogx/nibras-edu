# Nibras UX/UI Consolidation — Architecture Audit (Phase 1)

**Date:** 2026-09-24
**Scope:** Dzogx/nibras-edu — Professional Arabic RTL Teacher Workspace
**Principle:** Architecture is asset — UX makes it understandable without exposing Graph/Pipeline internals

---

## 1. Architecture is Strong — Preserve

```
Teacher → TeacherContext → GenerationWizard → GenerationAPI → GeneratorPipeline → AIService/Providers → PedagogicalValidation → ResourceSchemas → LessonEditor/MindMap → Assessment/Correction/Remediation → Repository (Local/Supabase) → Library/Community/Export
+ Classroom: Today / Schedule / Gradebook
```

- **TeacherContext** (`src/services/teacher-context.ts`) is single source of truth — consumed by prompts, workspace, chain
- **GeneratorPipeline** (`src/services/generator-pipeline.ts`) + Graph validator/observability are intact — not to be rewritten
- **Schemas** (`src/schemas/*`) are enforced via Zod — validation is differentiator
- **Repository** (`src/lib/data/*`) abstracts Local/Supabase — invisible to teacher

**Decision:** No rewrite of Next.js/Supabase/Auth/Graph/TeacherContext/PedagogicalSpec/Schemas/Pipeline/AI

---

## 2. Current UX Issues Found

### Navigation (app-shell.tsx, bottom-nav.tsx)
- **Flat 20+ links** across 6 sections (اليوم, القسم, الوثائق الرسمية, الأمان, المراجع والمكتبة, الحساب) — cognitive overload
- BottomNav mirrors flat list — 5 tabs but still ~20 destinations hidden in drawer
- Labels inconsistent: `اختبار الفصل` vs `التقويم التحصيلي`, `دروسي` vs `مكتبتي` vs `مكتبة المشاركة` overlap
- Technical terms leak: `/api/generate/*` not visible but mental model is "collection of generators"

### Dashboard (dashboard/page.tsx)
- Strong concept: “ماذا الآن؟” with Next Lesson card, but:
- Hero gradient + topographic + Maqam watermark + flame glow = 4 competing visuals — breaks calm academic target
- Recent work shows 4 resources but also duplicate stats → redundancy
- No clear “Current preparation status” → “Primary next action” hierarchy — teacher must infer

### Lesson Workspace (workspace/lesson/[id], lesson-workspace.tsx)
- Central model is correct (Context → Lesson → Strategy → Assessment → Correction → Remediation → Approval → Export)
- However: tabs/sections not visually sequenced — teacher wonders “أين التقويم؟”
- Status language is technical (draft/needs_review) without unified visual language (مولّد → متحقق → يحتاج مراجعة → معتمد → مُصدّر)
- Related resources are fetched but not presented as Graph tree — hidden in separate counts

### Generator (generate/*, studio, strategies-lab)
- Wizard exists but progressive disclosure missing — all fields shown at once
- Validation feedback is inline but not as unified lifecycle badge (✓ متوافق / ⚠ يحتاج مراجعة)

### Library / Community (library/page.tsx)
- Library mixes My resources / Shared / Reference without clear separation
- Filters are local-only, no visual distinction between resource layers

### Design System (components/ui)
- `src/components/ui` is source of truth but `DESIGN.md` tokens duplicated in multiple historical layers (brand-50..950, sand, ink, gold + emerald variants)
- Multiple shadows/gradients/glass layers — violates “calm, academic” target
- Focus states exist but not audited for keyboard RTL

### Mobile
- BottomNav is 5 items but pages reflow poorly at 360/390/430 — nested cards, giant heroes, tables not reflowed
- Touch targets for small badges (<44px) fail WCAG

---

## 3. Five Domains — Target IA

```
A. Teacher Workspace: Today / Dashboard / Schedule / Lesson Workspace
B. Pedagogical Authoring: Generation / Lessons / Strategies / Assessment / Correction / Remediation / Mind Maps
C. Classroom: Gradebook / Class records / Planning
D. Resources: Library / Curriculum / Community / Reference / Export
E. Platform: Inspection / Settings / Backup / Offline / Advanced
```

Primary nav (mental model):
```
الرئيسية
حضّر الحصة
دروسي
مكتبتي
المزيد
```

More drawer groups:
- القسم: دفتر التنقيط، الجدول، التحليلات
- الوثائق الرسمية: المناهج، التوزيع السنوي، التقويم، ملف التفتيش
- المراجع: بنك السندات، مكتبة المشاركة
- أدوات متقدمة: مختبر الاستراتيجيات، BEM، الأدوات
- النظام: الإعدادات، النسخ الاحتياطي، Offline

---

## 4. Decisions & Non-Goals

- **Do NOT** redesign from scratch — consolidate existing layers into tokens → ui → feature → pages
- **Do NOT** simplify into small dashboard — workspace remains center
- **Do NOT** expose Graph/Pipeline/Provider/Repository terms — expose relationships as “هذا الدرس → مذكرته / استراتيجيته / تقويمه …”
- **Do NOT** create AI-first interface — AI actions are contextual inside each document

---

## 5. Phase Plan (12 Phases)

1. Audit (this doc) ✓
2. Design tokens + shared UI consolidation
3. Navigation architecture (app-shell + bottom-nav)
4. Dashboard hierarchy
5. Lesson Workspace sequence & relationships
6. Lifecycle visual language
7. Generator progressive disclosure
8. Lessons/Assessment/Correction/Remediation polish
9. Library/Community/Curriculum layers
10. Classroom tools contextual links
11. Mobile + Accessibility (360/390/430, RTL, focus)
12. Consistency pass + final report

Preserve: Next.js, Supabase, Auth, Repository, Graph, TeacherContext, Schemas, Pipeline, AI, API contracts
Tests: TypeScript, Lint, Vitest 861, Playwright — never weaken to pass
