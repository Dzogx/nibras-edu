import { randomUUID } from "crypto";
import { getStore } from "../store";
import { hashPassword, generateToken } from "@/lib/auth/password";
import {
  lessonPlanDemo,
  activeCardDemo,
  mindMapDemo,
  activitiesDemo,
  assessmentDemo,
  rubricDemo,
  objectivesDemo,
  competencyDemo,
  pickStrategy,
} from "@/lib/ai/demo-engine";
import { safeValidateOrThrow } from "@/lib/ai/provider";
import { lessonPlanContentSchema } from "@/schemas/lesson";
import { activeCardContentSchema } from "@/schemas/active-learning";
import { mindMapContentSchema } from "@/schemas/mind-map";
import { activitiesContentSchema } from "@/schemas/activities";
import { assessmentContentSchema } from "@/schemas/assessment";
import { rubricContentSchema } from "@/schemas/rubric";
import type {
  AIGenerationRecord,
  CurriculumSnapshot,
  DashboardStats,
  DataRepository,
  LessonRecord,
  Profile,
  ResourceRecord,
  VersionRecord,
} from "../types";
import type { LessonMeta } from "@/schemas/lesson";

/* ============================================================
 * المستودع المحلي — ملف JSON واحد للتجربة والتطوير
 * ============================================================ */

const now = () => new Date().toISOString();

async function findLessons(userId: string) {
  const store = getStore();
  return store.read((data) => data.lessons.filter((l) => l.userId === userId));
}

export const localRepository: DataRepository = {
  kind: "local",

  /* --- المناهج --- */
  async getCurriculum(): Promise<CurriculumSnapshot> {
    const store = getStore();
    return store.read((data) => ({
      systems: data.systems.map((sys) => ({
        ...sys,
        subjects: data.subjects
          .filter((s) => s.systemId === sys.id)
          .map((s) => ({ id: s.id, name: s.name, code: s.code, cycle: s.cycleId })),
      })),
      units: data.units,
    }));
  },

  async importCurriculumBundle(bundle) {
    const store = getStore();
    return store.mutate((data) => {
      const result = {
        systemCreated: false,
        levelsCreated: 0,
        subjectsCreated: 0,
        unitsImported: 0,
        unitsSkipped: 0,
      };

      /* 1) النظام: تطابق تام، ثم نفس الدولة، وإلا إنشاء */
      let system =
        data.systems.find(
          (s) => s.country === bundle.system.country && s.name === bundle.system.name,
        ) ?? data.systems.find((s) => s.country === bundle.system.country);
      if (!system) {
        system = {
          id: `sys-${randomUUID().slice(0, 8)}`,
          name: bundle.system.name,
          country: bundle.system.country,
          description: bundle.system.description ?? "",
          isDemo: false,
          cycles: [],
        };
        data.systems.push(system);
        result.systemCreated = true;
      }

      const levelIds = new Map<string, string>(); // "cycle|name" -> id
      for (const cycle of system.cycles) {
        for (const level of cycle.levels) {
          levelIds.set(`${cycle.name}|${level.name}`, level.id);
        }
      }

      /* 2) المستويات */
      const ensureLevel = (cycle: string, name: string, orderIndex?: number): string => {
        const key = `${cycle}|${name}`;
        const existing = levelIds.get(key);
        if (existing) return existing;
        const id = `lv-${randomUUID().slice(0, 8)}`;
        // أضف إلى cycles داخل النظام
        const systemRef = data.systems.find((s) => s.id === system!.id)!;
        let cycleRef = systemRef.cycles.find((c) => c.name === cycle);
        if (!cycleRef) {
          cycleRef = { id: `cycle-${randomUUID().slice(0, 8)}`, name: cycle, levels: [] };
          systemRef.cycles.push(cycleRef);
        }
        cycleRef.levels.push({
          id,
          name,
          orderIndex: orderIndex ?? cycleRef.levels.length + 1,
        });
        levelIds.set(key, id);
        result.levelsCreated++;
        return id;
      };

      for (const level of bundle.levels) {
        ensureLevel(level.cycle, level.name, level.orderIndex);
      }

      /* 3) المواد (المفتاح موحد باسم الطور — بذور أو مستورد) */
      const cycleNameById = new Map<string, string>();
      for (const c of system.cycles) cycleNameById.set(c.id, c.name);
      const subjectIds = new Map<string, string>(); // "cycleName|name" -> id
      for (const s of data.subjects) {
        if (s.systemId === system.id) {
          const cycleName = cycleNameById.get(s.cycleId) ?? s.cycleId;
          subjectIds.set(`${cycleName}|${s.name}`, s.id);
        }
      }
      const ensureSubject = (cycle: string, name: string, code?: string): string => {
        const key = `${cycle}|${name}`;
        const existing = subjectIds.get(key);
        if (existing) return existing;
        const id = `sub-${randomUUID().slice(0, 8)}`;
        data.subjects.push({
          id,
          name,
          code: code ?? id,
          cycleId: cycle,
          systemId: system!.id,
        });
        subjectIds.set(key, id);
        result.subjectsCreated++;
        return id;
      };
      for (const subject of bundle.subjects) {
        ensureSubject(subject.cycle, subject.name, subject.code);
      }

      /* 4) الوحدات */
      for (const unit of bundle.units) {
        const levelId = ensureLevel(unit.cycle, unit.level);
        const subjectId = ensureSubject(unit.cycle, unit.subject);
        const exists = data.units.some(
          (u) => u.levelId === levelId && u.subjectId === subjectId && u.title === unit.title,
        );
        if (exists) {
          result.unitsSkipped++;
          continue;
        }
        data.units.push({
          id: `unit-${randomUUID().slice(0, 8)}`,
          systemId: system!.id,
          levelId,
          subjectId,
          title: unit.title,
          description: unit.description ?? "",
          isDemo: false,
          domain: unit.domain,
          sequence: unit.sequence,
        });
        result.unitsImported++;
      }

      return result;
    });
  },

  /* --- الملف الشخصي --- */
  async listSharedProfiles(_schoolName) {
    /* R4 طور1: التخزين المحلي بلا إعدادات مشتركة — الميزة على Supabase فقط */
    return [];
  },
  async getProfile(userId) {
    const store = getStore();
    const user = await store.read((data) => data.users.find((u) => u.id === userId));
    if (!user) return null;
    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      avatarUrl: user.avatarUrl,
      country: user.country,
      language: user.language,
      createdAt: user.createdAt,
    } satisfies Profile;
  },

  async updateProfile(userId, patch) {
    const store = getStore();
    return store.mutate((data) => {
      const user = data.users.find((u) => u.id === userId);
      if (!user) throw new Error("المستخدم غير موجود");
      Object.assign(user, patch);
      return {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        avatarUrl: user.avatarUrl,
        country: user.country,
        language: user.language,
        createdAt: user.createdAt,
      } satisfies Profile;
    });
  },

  /* --- الدروس --- */
  async createLesson(userId, input) {
    const store = getStore();
    return store.mutate((data) => {
      const record: LessonRecord = {
        id: input.id ?? randomUUID(),
        userId,
        title: input.title,
        meta: input.meta,
        objectives: input.objectives ?? null,
        strategy: input.strategy ?? null,
        status: input.status ?? "draft",
        isFavorite: false,
        tags: [],
        pendingResources: input.pendingResources ?? null,
        createdAt: now(),
        updatedAt: now(),
      };
      data.lessons.push(record);
      return record;
    });
  },

  async getLesson(userId, lessonId) {
    const store = getStore();
    return (
      (await store.read((data) => data.lessons.find((l) => l.id === lessonId && l.userId === userId))) ?? null
    );
  },

  async listLessons(userId) {
    const lessons = await findLessons(userId);
    return lessons.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async updateLesson(userId, lessonId, patch) {
    const store = getStore();
    return store.mutate((data) => {
      const lesson = data.lessons.find((l) => l.id === lessonId && l.userId === userId);
      if (!lesson) return null;
      Object.assign(lesson, patch, { updatedAt: now() });
      return { ...lesson };
    });
  },

  async deleteLesson(userId, lessonId) {
    const store = getStore();
    return store.mutate((data) => {
      const before = data.lessons.length;
      data.lessons = data.lessons.filter((l) => !(l.id === lessonId && l.userId === userId));
      data.resources = data.resources.filter(
        (r) => !(r.userId === userId && r.lessonId === lessonId),
      );
      return data.lessons.length < before;
    });
  },

  /* --- الموارد --- */
  async createResource(userId, resource) {
    const store = getStore();
    return store.mutate((data) => {
      const record: ResourceRecord = {
        ...resource,
        version: 1,
        createdAt: now(),
        updatedAt: now(),
      };
      data.resources.push(record);
      return { ...record };
    });
  },

  async getResource(userId, type, resourceId) {
    const store = getStore();
    return (
      (await store.read((data) =>
        data.resources.find((r) => r.id === resourceId && r.userId === userId && r.type === type),
      )) ?? null
    );
  },

  async listKindRows(userId: string, kinds: string[]) {
    const all = await this.listResources(userId);
    return all.filter((r) => r.kind && kinds.includes(r.kind));
  },

  async listResources(userId, filters = {}) {
    const store = getStore();
    return store.read((data) => {
      const lessons = new Map(data.lessons.map((l) => [l.id, l]));
      let items = data.resources.filter((r) => r.userId === userId);
      if (filters.types?.length) items = items.filter((r) => filters.types!.includes(r.type));
      if (filters.favoriteOnly) items = items.filter((r) => r.isFavorite);
      if (filters.lessonId) items = items.filter((r) => r.lessonId === filters.lessonId);
      if (filters.search) {
        const q = filters.search.trim();
        items = items.filter((r) => {
          const lesson = r.lessonId ? lessons.get(r.lessonId) : undefined;
          return (
            r.title.includes(q) ||
            (lesson?.title ?? "").includes(q) ||
            (r.tags ?? []).some((t) => t.includes(q))
          );
        });
      }
      const sort = filters.sort ?? "recent";
      items = [...items].sort((a, b) => {
        if (sort === "title") return a.title.localeCompare(b.title, "ar");
        if (sort === "oldest") return a.createdAt.localeCompare(b.createdAt);
        return b.createdAt.localeCompare(a.createdAt);
      });
      const result = items.map((r) => ({
        ...r,
        lessonTitle: r.lessonId ? (lessons.get(r.lessonId)?.title ?? null) : null,
      }));
      return filters.limit ? result.slice(0, filters.limit) : result;
    });
  },

  async updateResource(userId, type, resourceId, patch) {
    const store = getStore();
    return store.mutate((data) => {
      const resource = data.resources.find(
        (r) => r.id === resourceId && r.userId === userId && r.type === type,
      );
      if (!resource) return null;
      // تعديل المحتوى يرفع رقم الإصدار
      const bump = patch.content !== undefined ? 1 : 0;
      Object.assign(resource, patch, {
        updatedAt: now(),
        version: resource.version + bump,
      });
      return { ...resource };
    });
  },

  async deleteResource(userId, type, resourceId) {
    const store = getStore();
    return store.mutate((data) => {
      const before = data.resources.length;
      data.resources = data.resources.filter(
        (r) => !(r.id === resourceId && r.userId === userId && r.type === type),
      );
      data.versions = data.versions.filter(
        (v) => !(v.resourceId === resourceId && v.userId === userId),
      );
      return data.resources.length < before;
    });
  },

  async duplicateResource(userId, type, resourceId) {
    const store = getStore();
    return store.mutate((data) => {
      const original = data.resources.find(
        (r) => r.id === resourceId && r.userId === userId && r.type === type,
      );
      if (!original) return null;
      const copy: ResourceRecord = {
        ...original,
        id: randomUUID(),
        title: `${original.title} (نسخة)`,
        isFavorite: false,
        tags: [...original.tags],
        version: 1,
        createdAt: now(),
        updatedAt: now(),
      };
      data.resources.push(copy);
      return { ...copy };
    });
  },

  /* --- وثائق الدرس --- */
  async addLessonDocument(userId, lessonId, doc) {
    const store = getStore();
    return store.mutate((data) => {
      const record: import("../types").LessonDocument = {
        id: randomUUID(),
        lessonId,
        userId,
        fileName: doc.fileName,
        text: doc.text,
        pages: doc.pages ?? null,
        createdAt: now(),
      };
      data.lessonDocuments.push(record);
      return record;
    });
  },

  async listLessonDocuments(userId, lessonId) {
    const store = getStore();
    return store
      .read((data) => (data.lessonDocuments ?? []).filter((d) => d.userId === userId && d.lessonId === lessonId))
      .then((items) => items.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
  },

  /* --- بنك نصوص السندات --- */
  async createBankText(userId, input) {
    const store = getStore();
    return store.mutate((data) => {
      const record: import("../types").BankTextRecord = {
        id: randomUUID(),
        userId,
        title: input.title,
        level: input.level,
        subject: input.subject,
        text: input.text,
        source: input.source ?? "",
        createdAt: now(),
        updatedAt: now(),
      };
      data.bankTexts = data.bankTexts ?? [];
      data.bankTexts.push(record);
      return record;
    });
  },

  async listBankTexts(userId) {
    const store = getStore();
    return store
      .read((data) => (data.bankTexts ?? []).filter((t) => t.userId === userId))
      .then((items) => items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));
  },

  async deleteBankText(userId, textId) {
    const store = getStore();
    return store.mutate((data) => {
      const before = data.bankTexts?.length ?? 0;
      data.bankTexts = (data.bankTexts ?? []).filter(
        (t) => !(t.userId === userId && t.id === textId),
      );
      return (data.bankTexts?.length ?? 0) < before;
    });
  },

  /* --- دفتر التنقيط --- */
  async createGradebook(userId, input) {
    const store = getStore();
    return store.mutate((data) => {
      const record: import("../types").GradebookRecord = {
        id: input.id ?? randomUUID(),
        userId,
        className: input.className,
        level: input.level,
        semester: input.semester,
        content: input.content ?? { columns: [], students: [], months: {}, reminders: [], attendance: {}, seating: { rows: 4, cols: 5, seats: {} } },
        createdAt: now(),
        updatedAt: now(),
      };
      data.gradebooks.push(record);
      return record;
    });
  },

  /* مرآة التصحيحات (P4.5) — في المحلي: ذاكرة الدروس نفسها هي المصدر */
  async addCorrection(userId, record) {
    const store = getStore();
    return store.mutate((data) => {
      const lesson = data.lessons.find(
        (l) => l.userId === userId && l.id === record.lessonId,
      ) as { meta?: { corrections?: unknown[] } } | undefined;
      if (!lesson?.meta) return false;
      const list = Array.isArray(lesson.meta.corrections) ? lesson.meta.corrections : [];
      lesson.meta.corrections = [
        ...list.filter((c) => (c as { id?: string })?.id !== record.id),
        record as never,
      ];
      return true;
    });
  },
  async listCorrections(userId, opts) {
    const store = getStore();
    const lessons = await store.read(
      (data) => data.lessons.filter((l) => l.userId === userId) as unknown as {
        id: string; meta?: { corrections?: unknown[] };
      }[],
    );
    const out: Record<string, unknown>[] = [];
    for (const l of lessons) {
      if (opts?.lessonId && l.id !== opts.lessonId) continue;
      for (const c of l.meta?.corrections ?? []) {
        out.push({ ...(c as Record<string, unknown>), lessonId: l.id });
      }
    }
    return out
      .sort((a, b) => String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? "")))
      .slice(0, opts?.limit ?? 2000) as never;
  },

  async listGradebooks(userId) {
    const store = getStore();
    return store
      .read((data) => (data.gradebooks ?? []).filter((g) => g.userId === userId))
      .then((items) => items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));
  },

  async getGradebook(userId, gradebookId) {
    const store = getStore();
    return store.read(
      (data) => (data.gradebooks ?? []).find((g) => g.userId === userId && g.id === gradebookId) ?? null,
    );
  },

  async updateGradebook(userId, gradebookId, patch) {
    const store = getStore();
    return store.mutate((data) => {
      const record = (data.gradebooks ?? []).find((g) => g.userId === userId && g.id === gradebookId);
      if (!record) return null;
      if (patch.className !== undefined) record.className = patch.className;
      if (patch.level !== undefined) record.level = patch.level;
      if (patch.semester !== undefined) record.semester = patch.semester;
      if (patch.content !== undefined) record.content = patch.content;
      record.updatedAt = now();
      return { ...record };
    });
  },

  async deleteGradebook(userId, gradebookId) {
    const store = getStore();
    return store.mutate((data) => {
      const before = data.gradebooks?.length ?? 0;
      data.gradebooks = (data.gradebooks ?? []).filter(
        (g) => !(g.userId === userId && g.id === gradebookId),
      );
      return data.gradebooks.length < before;
    });
  },

  /* --- النسخ --- */
  async addVersion(userId, type, resourceId, snapshot) {
    const store = getStore();
    return store.mutate((data) => {
      const resource = data.resources.find(
        (r) => r.id === resourceId && r.userId === userId && r.type === type,
      );
      if (!resource) throw new Error("المورد غير موجود");
      const record: VersionRecord = {
        id: randomUUID(),
        resourceType: type,
        resourceId,
        userId,
        version: resource.version,
        snapshot,
        createdAt: now(),
      };
      data.versions.push(record);
      return record;
    });
  },

  async listVersions(userId, type, resourceId) {
    const store = getStore();
    return store
      .read((data) =>
        data.versions.filter((v) => v.resourceId === resourceId && v.userId === userId && v.resourceType === type),
      )
      .then((items) => items.sort((a, b) => b.version - a.version));
  },

  /* --- الذكاء الاصطناعي --- */
  async logGeneration(record) {
    const store = getStore();
    await store.mutate((data) => {
      const entry: AIGenerationRecord = {
        ...record,
        id: randomUUID(),
        createdAt: now(),
      };
      data.aiGenerations.push(entry);
      // نحتفظ بآخر 500 سجل لكل مخزن
      if (data.aiGenerations.length > 500) {
        data.aiGenerations = data.aiGenerations.slice(-500);
      }
    });
  },

  async getStats(userId): Promise<DashboardStats> {
    const store = getStore();
    return store.read((data) => {
      const lessons = data.lessons.filter((l) => l.userId === userId);
      const resources = data.resources.filter((r) => r.userId === userId);
      const byType: Record<string, number> = {
        lesson_plan: 0,
        active_card: 0,
        mind_map: 0,
        activities: 0,
        assessment: 0,
        rubric: 0,
      };
      for (const r of resources) byType[r.type] = (byType[r.type] ?? 0) + 1;
      const lessonTitles = new Map(lessons.map((l) => [l.id, l.title]));
      const recentResources = [...resources]
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, 6)
        .map((r) => ({ ...r, lessonTitle: r.lessonId ? (lessonTitles.get(r.lessonId) ?? null) : null }));
      const gens = data.aiGenerations.filter((g) => g.userId === userId);
      const dayAgo = Date.now() - 24 * 3600 * 1000;
      return {
        lessons: lessons.length,
        byType: byType as DashboardStats["byType"],
        recentResources,
        recentLessons: [...lessons].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 5),
        aiUsage: {
          total: gens.length,
          tokens: gens.reduce((a, g) => a + g.inputTokens + g.outputTokens, 0),
          errors: gens.filter((g) => g.status === "error").length,
          last24h: gens.filter((g) => new Date(g.createdAt).getTime() > dayAgo).length,
        },
      };
    });
  },
};

/* ============================================================
 * بذرة أولية: حساب تجريبي + درس كامل مولَّد فعليًا عبر المحرك
 * تُنفَّذ مرة واحدة عند أول تشغيل (إذا كان المخزن فارغًا).
 * ============================================================ */

export const DEMO_EMAIL = "demo@nibras-edu.local";
export const DEMO_PASSWORD = "Demo1234!";

export async function ensureSeed(): Promise<void> {
  const store = getStore();
  const seeded = await store.read((data) => data.seeded);
  if (seeded) return;

  await store.mutate((data) => {
    const demoId = "demo-user-0001";
    if (!data.users.some((u) => u.email === DEMO_EMAIL)) {
      data.users.push({
        id: demoId,
        email: DEMO_EMAIL,
        passwordHash: hashPassword(DEMO_PASSWORD),
        fullName: "الأستاذ تجريبي",
        avatarUrl: null,
        country: "الجزائر",
        language: "ar",
        createdAt: now(),
      });
    }

    /* درس تجريبي كامل عبر المحرك التجريبي نفسه (مسار حقيقي end-to-end) */
    const meta: LessonMeta = {
      country: "الجزائر",
      systemId: "sys-dz",
      cycle: "التعليم المتوسط",
      level: "السنة الثانية متوسط",
      subject: "التاريخ",
      unit: "المقطع الأول: الوثائق التاريخية (8 سا)",
      sequence: "الوضعية الأولى",
      domain: "3 وضعيات + إدماج كلي",
      title: "قراءة وثيقة تاريخية والتعرف على قيمتها",
      durationMin: 55,
      learnerCount: 32,
      situationType: "learning",
    };
    const strategy = pickStrategy(meta);
    const objectives = objectivesDemo(meta);
    const competency = competencyDemo(meta);
    const lessonId = "demo-lesson-0001";
    data.lessons.push({
      id: lessonId,
      userId: demoId,
      title: meta.title,
      meta,
      objectives,
      strategy,
      status: "complete",
      isFavorite: false,
      tags: ["Demo Data"],
      createdAt: now(),
      updatedAt: now(),
    });

    const push = (type: import("@/schemas/common").ResourceType, kind: string | null, title: string, content: unknown) => {
      data.resources.push({
        id: `demo-${type}-${kind ?? "x"}-0001`,
        lessonId,
        userId: demoId,
        type,
        kind,
        title,
        content,
        isFavorite: false,
        tags: ["Demo Data"],
        version: 1,
        createdAt: now(),
        updatedAt: now(),
      });
    };

    const plan = safeValidateOrThrow(
      lessonPlanContentSchema,
      lessonPlanDemo({ meta, objectives, competency, strategy }),
    );
    push("lesson_plan", null, `مذكرة: ${meta.title}`, plan);
    push(
      "active_card",
      null,
      `بطاقة تعلم نشط: ${meta.title}`,
      safeValidateOrThrow(
        activeCardContentSchema,
        activeCardDemo({ meta, strategy, objective: objectives.cognitive[0]?.text ?? "" }),
      ),
    );
    push("mind_map", null, `خريطة ذهنية: ${meta.title}`, safeValidateOrThrow(mindMapContentSchema, mindMapDemo({ meta, objectives })));
    push("activities", null, `أنشطة: ${meta.title}`, safeValidateOrThrow(activitiesContentSchema, activitiesDemo({ meta, objectives, options: { count: 4, difficulty: "medium" } as never })));
    push(
      "assessment",
      "formative",
      `تقويم تكويني: ${meta.title}`,
      safeValidateOrThrow(
        assessmentContentSchema,
        assessmentDemo({
          meta,
          objectives,
          options: {
            kind: "formative",
            questionCount: 5,
            totalPoints: 10,
            difficulty: "medium",
            durationMin: 15,
          } as never,
        }),
      ),
    );
    push(
      "assessment",
      "exam",
      `اختبار: ${meta.title}`,
      safeValidateOrThrow(
        assessmentContentSchema,
        assessmentDemo({
          meta,
          objectives,
          options: {
            kind: "exam",
            questionCount: 6,
            totalPoints: 20,
            difficulty: "medium",
            durationMin: 60,
          } as never,
        }),
      ),
    );
    push("rubric", null, `شبكة تقييم: ${meta.title}`, safeValidateOrThrow(rubricContentSchema, rubricDemo({ task: `إنجاز وضعية إدماجية حول ${meta.title}`, level: meta.level, competency: competency.target, criteriaCount: 4 })));

    data.seeded = true;
    void generateToken; // إبقاء الاستيراد مستعملًا دلاليًا
  });
}
