import { randomUUID } from "crypto";
import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  CurriculumSnapshot,
  DashboardStats,
  DataRepository,
  LessonRecord,
  Profile,
  ResourceRecord,
  VersionRecord,
} from "../types";
import type { LessonMeta } from "@/schemas/lesson";
import type { ResourceType } from "@/schemas/common";
import type { GradebookContent } from "@/schemas/gradebook";
import { seedSystems, seedSubjects, seedUnits } from "@/data/curriculum";

/* ============================================================
 * مستودع Supabase — للإنتاج. جميع الاستعلامات تجري بهوية المستخدم
 * (RLS) عدا المناهج العامة.
 * ملاحظة تطبيع: مورد «الأنشطة» يُخزَّن صفًّا واحدًا يحمل المجموعة كاملة
 * داخل content، وتُملأ أعمدة type/difficulty من النشاط الأول — قابل
 * للتحويل لاحقًا إلى صف لكل نشاط دون تغيير الواجهة.
 * ============================================================ */

const TABLES: Record<ResourceType, string> = {
  lesson_plan: "lesson_plans",
  active_card: "active_learning_cards",
  mind_map: "mind_maps",
  activities: "activities",
  assessment: "assessments",
  rubric: "rubrics",
};

interface ResourceRow {
  id: string;
  lesson_id: string | null;
  user_id: string;
  kind: string | null;
  title: string;
  content: unknown;
  is_favorite: boolean;
  tags: string[];
  version: number;
  created_at: string;
  updated_at: string;
}

interface GradebookRow {
  id: string;
  user_id: string;
  class_name: string;
  level: string;
  semester: number;
  content: unknown;
  created_at: string;
  updated_at: string;
}

function toGradebook(row: GradebookRow): import("../types").GradebookRecord {
  return {
    id: row.id,
    userId: row.user_id,
    className: row.class_name ?? "",
    level: row.level ?? "4AM",
    semester: (row.semester === 2 || row.semester === 3 ? row.semester : 1) as 1 | 2 | 3,
    content: (row.content ?? { columns: [], students: [] }) as GradebookContent,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

interface BankTextRow {
  id: string;
  user_id: string;
  title: string;
  level: string;
  subject: string;
  text: string;
  source: string;
  created_at: string;
  updated_at: string;
}

function toBankText(row: BankTextRow): import("../types").BankTextRecord {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    level: row.level ?? "",
    subject: row.subject ?? "",
    text: row.text ?? "",
    source: row.source ?? "",
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function rowToResource(row: ResourceRow, type: ResourceType): ResourceRecord {
  return {
    id: row.id,
    lessonId: row.lesson_id,
    userId: row.user_id,
    type,
    kind: row.kind,
    title: row.title,
    content: row.content,
    isFavorite: row.is_favorite,
    tags: row.tags ?? [],
    version: row.version,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const now = () => new Date().toISOString();

export function createSupabaseRepository(client: SupabaseClient): DataRepository {
  return {
    kind: "supabase",

    /* --- المناهج (قراءة عامة — سياسات RLS تسمح بها) --- */
    async getCurriculum(): Promise<CurriculumSnapshot> {
      const [systemsRes, levelsRes, subjectsRes, unitsRes] = await Promise.all([
        client.from("educational_systems").select("*").order("name"),
        client.from("education_levels").select("*").order("order_index"),
        client.from("subjects").select("*").order("name"),
        client.from("curriculum_units").select("*").limit(2000),
      ]);
      const systems = systemsRes.data ?? [];
      const levels = levelsRes.data ?? [];
      const subjects = subjectsRes.data ?? [];
      return {
        systems: systems.map((sys) => ({
          id: sys.id,
          name: sys.name,
          country: sys.country,
          description: sys.description ?? "",
          isDemo: Boolean(sys.is_demo),
          cycles: [...new Set(levels.filter((l) => l.system_id === sys.id).map((l) => l.cycle))].map(
            (cycle) => ({
              id: `${sys.id}:${cycle}`,
              name: cycle,
              levels: levels
                .filter((l) => l.system_id === sys.id && l.cycle === cycle)
                .map((l) => ({ id: l.id, name: l.name, orderIndex: l.order_index })),
            }),
          ),
          subjects: subjects
            .filter((s) => s.system_id === sys.id)
            .map((s) => ({ id: s.id, name: s.name, code: s.code ?? "", cycle: s.cycle ?? "" })),
        })),
        units: (unitsRes.data ?? []).map((u) => ({
          id: u.id,
          systemId: u.system_id,
          levelId: u.level_id,
          subjectId: u.subject_id,
          title: u.title,
          description: u.description ?? "",
          isDemo: Boolean(u.is_demo),
        })),
      };
    },

    async importCurriculumBundle(bundle) {
      const result = {
        systemCreated: false,
        levelsCreated: 0,
        subjectsCreated: 0,
        unitsImported: 0,
        unitsSkipped: 0,
      };

      /* 1) النظام */
      const { data: existingSystem } = await client
        .from("educational_systems")
        .select("id")
        .eq("country", bundle.system.country)
        .eq("name", bundle.system.name)
        .maybeSingle();
      let systemId = existingSystem?.id as string | undefined;
      if (!systemId) {
        // الالتصاق بنظام الدولة إن وُجد (قاعدة v1: نظام لكل دولة)
        const { data: byCountry } = await client
          .from("educational_systems")
          .select("id")
          .eq("country", bundle.system.country)
          .limit(1);
        systemId = byCountry?.[0]?.id as string | undefined;
      }
      if (!systemId) {
        const { data: created, error } = await client
          .from("educational_systems")
          .insert({
            name: bundle.system.name,
            country: bundle.system.country,
            description: bundle.system.description ?? "",
            is_demo: false,
          })
          .select("id")
          .single();
        if (error) throw new Error(`تعذر إنشاء النظام: ${error.message}`);
        systemId = created!.id;
        result.systemCreated = true;
      }

      /* 2) المستويات */
      const { data: existingLevels } = await client
        .from("education_levels")
        .select("id, cycle, name")
        .eq("system_id", systemId);
      const levelIds = new Map<string, string>(
        (existingLevels ?? []).map((l) => [`${l.cycle}|${l.name}`, l.id]),
      );
      const ensureLevel = async (cycle: string, name: string, orderIndex?: number): Promise<string> => {
        const key = `${cycle}|${name}`;
        const existing = levelIds.get(key);
        if (existing) return existing;
        const { data, error } = await client
          .from("education_levels")
          .insert({ system_id: systemId!, cycle, name, order_index: orderIndex ?? levelIds.size + 1 })
          .select("id")
          .single();
        if (error) throw new Error(`تعذر إنشاء المستوى «${name}»: ${error.message}`);
        levelIds.set(key, data!.id);
        result.levelsCreated++;
        return data!.id;
      };
      for (const level of bundle.levels) {
        await ensureLevel(level.cycle, level.name, level.orderIndex);
      }

      /* 3) المواد */
      const { data: existingSubjects } = await client
        .from("subjects")
        .select("id, cycle, name")
        .eq("system_id", systemId);
      const subjectIds = new Map<string, string>(
        (existingSubjects ?? []).map((s) => [`${s.cycle}|${s.name}`, s.id]),
      );
      const ensureSubject = async (cycle: string, name: string, code?: string): Promise<string> => {
        const key = `${cycle}|${name}`;
        const existing = subjectIds.get(key);
        if (existing) return existing;
        const { data, error } = await client
          .from("subjects")
          .insert({ system_id: systemId!, cycle, name, code: code ?? null })
          .select("id")
          .single();
        if (error) throw new Error(`تعذر إنشاء المادة «${name}»: ${error.message}`);
        subjectIds.set(key, data!.id);
        result.subjectsCreated++;
        return data!.id;
      };
      for (const subject of bundle.subjects) {
        await ensureSubject(subject.cycle, subject.name, subject.code);
      }

      /* 4) الوحدات (تجاوز الموجود منها بالعنوان) */
      const { data: existingUnits } = await client
        .from("curriculum_units")
        .select("level_id, subject_id, title")
        .eq("system_id", systemId);
      const unitKeys = new Set(
        (existingUnits ?? []).map((u) => `${u.level_id}|${u.subject_id}|${u.title}`),
      );

      const rows: Record<string, unknown>[] = [];
      for (const unit of bundle.units) {
        const levelId = await ensureLevel(unit.cycle, unit.level);
        const subjectId = await ensureSubject(unit.cycle, unit.subject);
        const key = `${levelId}|${subjectId}|${unit.title}`;
        if (unitKeys.has(key)) {
          result.unitsSkipped++;
          continue;
        }
        unitKeys.add(key);
        rows.push({
          system_id: systemId,
          level_id: levelId,
          subject_id: subjectId,
          title: unit.title,
          description: unit.description ?? "",
          is_demo: false,
          metadata: { domain: unit.domain ?? null, sequence: unit.sequence ?? null },
        });
        result.unitsImported++;
      }
      if (rows.length > 0) {
        const { error } = await client.from("curriculum_units").insert(rows);
        if (error) throw new Error(`تعذر إدراج الوحدات: ${error.message}`);
      }
      return result;
    },

    /* --- الملف الشخصي --- */
    async listSharedProfiles(schoolName) {
      /* R4: قراءة خادمية بمفتاح الخدمة (RLS يمنع قراءة ملفات الغير بجلسة المستخدم).
         تُعاد أقل الحقول حاجة: المعرّف والاسم والجدول المشارك فقط. */
      const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
      if (!serviceKey) return [];
      const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, serviceKey, {
        auth: { persistSession: false },
      });
      const { data, error } = await admin
        .from("profiles")
        .select("id, full_name, settings")
        .filter("settings->timetable->>schoolName", "eq", schoolName)
        .filter("settings->timetable->>share", "eq", "true");
      if (error) throw new Error(error.message);
      return (data ?? []).map((r: { id: string; full_name: string | null; settings: Record<string, unknown> | null }) => {
        const settings = r.settings ?? {};
        return {
          id: r.id as string,
          fullName: (r.full_name as string | null) ?? null,
          settings: { timetable: settings.timetable },
        };
      });
    },
    async getProfile(userId) {
      const { data, error } = await client.from("profiles").select("*").eq("id", userId).maybeSingle();
      if (error) throw new Error(error.message);
      if (!data) return null;
      return {
        id: data.id,
        email: null,
        fullName: data.full_name ?? "",
        avatarUrl: data.avatar_url ?? null,
        country: data.country ?? "",
        language: (data.language ?? "ar") as Profile["language"],
        settings: (data.settings ?? {}) as Record<string, unknown>,
        createdAt: data.created_at ?? now(),
      } satisfies Profile;
    },

    async updateProfile(userId, patch) {
      const update: Record<string, unknown> = {};
      if (patch.fullName !== undefined) update.full_name = patch.fullName;
      if (patch.country !== undefined) update.country = patch.country;
      if (patch.language !== undefined) update.language = patch.language;
      if (patch.avatarUrl !== undefined) update.avatar_url = patch.avatarUrl;
      /* الإعدادات (الجدول وغيره) — عمود jsonb واحد */
      const patchWithSettings = patch as Profile & { settings?: Record<string, unknown> };
      if (patchWithSettings.settings !== undefined) update.settings = patchWithSettings.settings;
      /* لا حقول قياسية (مثل دخول المؤسسة: levels فقط في metadata) — لا تحديث فارغ */
      if (Object.keys(update).length === 0) {
        const { data: current } = await client.from("profiles").select("*").eq("id", userId).maybeSingle();
        if (!current) throw new Error("الملف الشخصي غير موجود.");
        return {
          id: current.id,
          email: null,
          fullName: current.full_name ?? "",
          avatarUrl: current.avatar_url ?? null,
          country: current.country ?? "",
          language: (current.language ?? "ar") as Profile["language"],
          createdAt: current.created_at ?? now(),
        } satisfies Profile;
      }
      const { data, error } = await client
        .from("profiles")
        .update(update)
        .eq("id", userId)
        .select()
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (!data) throw new Error("الملف الشخصي غير موجود.");
      return {
        id: data.id,
        email: null,
        fullName: data.full_name ?? "",
        avatarUrl: data.avatar_url ?? null,
        country: data.country ?? "",
        language: (data.language ?? "ar") as Profile["language"],
        createdAt: data.created_at ?? now(),
      } satisfies Profile;
    },

    /* --- الدروس --- */
    async createLesson(userId, input) {
      const { data, error } = await client
        .from("lessons")
        .insert({
          ...(input.id ? { id: input.id } : {}),
          user_id: userId,
          title: input.title,
          meta: input.meta,
          objectives: input.objectives ?? null,
          strategy: input.strategy ?? null,
          status: input.status ?? "draft",
          pending_resources: input.pendingResources ?? null,
        })
        .select()
        .single();
      if (error) throw new Error(error.message);
      return {
        id: data.id,
        userId: data.user_id,
        title: data.title,
        meta: data.meta as LessonMeta,
        objectives: (data.objectives as LessonRecord["objectives"]) ?? null,
        strategy: data.strategy,
        status: data.status,
        isFavorite: data.is_favorite ?? false,
        tags: data.tags ?? [],
        pendingResources: (data.pending_resources as string[] | null) ?? null,
        createdAt: data.created_at,
        updatedAt: data.updated_at,
      } satisfies LessonRecord;
    },

    async getLesson(userId, lessonId) {
      const { data, error } = await client
        .from("lessons")
        .select("*")
        .eq("id", lessonId)
        .eq("user_id", userId)
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (!data) return null;
      return {
        id: data.id,
        userId: data.user_id,
        title: data.title,
        meta: data.meta as LessonMeta,
        objectives: (data.objectives as LessonRecord["objectives"]) ?? null,
        strategy: data.strategy,
        status: data.status,
        isFavorite: data.is_favorite ?? false,
        tags: data.tags ?? [],
        pendingResources: (data.pending_resources as string[] | null) ?? null,
        createdAt: data.created_at,
        updatedAt: data.updated_at,
      } satisfies LessonRecord;
    },

    async listLessons(userId) {
      const { data, error } = await client
        .from("lessons")
        .select("*")
        .eq("user_id", userId)
        .order("updated_at", { ascending: false });
      if (error) throw new Error(error.message);
      return (data ?? []).map((d) => ({
        id: d.id,
        userId: d.user_id,
        title: d.title,
        meta: d.meta as LessonMeta,
        objectives: (d.objectives as LessonRecord["objectives"]) ?? null,
        strategy: d.strategy,
        status: d.status,
        isFavorite: d.is_favorite ?? false,
        tags: d.tags ?? [],
        pendingResources: (d.pending_resources as string[] | null) ?? null,
        createdAt: d.created_at,
        updatedAt: d.updated_at,
      }));
    },

    async updateLesson(userId, lessonId, patch) {
      const update: Record<string, unknown> = { updated_at: now() };
      if (patch.title !== undefined) update.title = patch.title;
      if (patch.meta !== undefined) update.meta = patch.meta;
      if (patch.objectives !== undefined) update.objectives = patch.objectives;
      if (patch.strategy !== undefined) update.strategy = patch.strategy;
      if (patch.status !== undefined) update.status = patch.status;
      if (patch.isFavorite !== undefined) update.is_favorite = patch.isFavorite;
      if (patch.tags !== undefined) update.tags = patch.tags;
      if (patch.pendingResources !== undefined)
        update.pending_resources = patch.pendingResources;
      const { data, error } = await client
        .from("lessons")
        .update(update)
        .eq("id", lessonId)
        .eq("user_id", userId)
        .select()
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (!data) return null;
      return {
        id: data.id,
        userId: data.user_id,
        title: data.title,
        meta: data.meta as LessonMeta,
        objectives: (data.objectives as LessonRecord["objectives"]) ?? null,
        strategy: data.strategy,
        status: data.status,
        isFavorite: data.is_favorite ?? false,
        tags: data.tags ?? [],
        pendingResources: (data.pending_resources as string[] | null) ?? null,
        createdAt: data.created_at,
        updatedAt: data.updated_at,
      } satisfies LessonRecord;
    },

    async deleteLesson(userId, lessonId) {
      const { error } = await client.from("lessons").delete().eq("id", lessonId).eq("user_id", userId);
      if (error) throw new Error(error.message);
      return true;
    },

    /* --- الموارد --- */
    async createResource(userId, resource) {
      const table = TABLES[resource.type];
      const row = await contentToRow(resource, userId);
      const { data, error } = await client.from(table).insert(row).select().single();
      if (error) throw new Error(error.message);
      return rowToResource(data as ResourceRow, resource.type);
    },

    async getResource(userId, type, resourceId) {
      const { data, error } = await client
        .from(TABLES[type])
        .select("*")
        .eq("id", resourceId)
        .eq("user_id", userId)
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (!data) return null;
      /* كيان التشخيص الداخلي (kind=diagnosis) ليس موردًا يُعرض ولا يُطبع —
         نفس قاعدة listResources. بدونه كانت صفحة الطباعة تُحلّل محتوى التشخيص
         بمخطط المذكرة فتنهار (500). */
      if ((data as ResourceRow).kind === "diagnosis") return null;
      return rowToResource(data as ResourceRow, type);
    },

    async listResources(userId, filters = {}) {
      // نستعلم كل جدول على حدة (أبسط وأكثر أمانًا مع RLS)
      const results: (ResourceRecord & { lessonTitle: string | null })[] = [];
      const types = filters.types ?? (Object.keys(TABLES) as ResourceType[]);
      const lessonsMap = new Map<string, string>();
      if (filters.lessonId || filters.search) {
        const lessons = await this.listLessons(userId);
        for (const l of lessons) lessonsMap.set(l.id, l.title);
      }
      for (const type of types) {
        let q = client.from(TABLES[type]).select("*").eq("user_id", userId);
        if (filters.lessonId) q = q.eq("lesson_id", filters.lessonId);
        if (filters.favoriteOnly) q = q.eq("is_favorite", true);
        const { data, error } = await q.order("updated_at", { ascending: false });
        if (error) throw new Error(error.message);
        for (const row of (data ?? []) as ResourceRow[]) {
          /* كيان التشخيص الداخلي (kind=diagnosis) ليس موردًا يُعرض — provenance خلفي فقط */
          if (row.kind === "diagnosis") continue;
          const rec = rowToResource(row, type);
          if (filters.search) {
            const q1 = filters.search.trim();
            const lessonTitle = rec.lessonId ? lessonsMap.get(rec.lessonId) : undefined;
            if (
              !rec.title.includes(q1) &&
              !(lessonTitle ?? "").includes(q1) &&
              !rec.tags.some((t) => t.includes(q1))
            ) {
              continue;
            }
          }
          results.push({
            ...rec,
            lessonTitle: rec.lessonId ? (lessonsMap.get(rec.lessonId) ?? null) : null,
          });
        }
      }
      const sort = filters.sort ?? "recent";
      results.sort((a, b) => {
        if (sort === "title") return a.title.localeCompare(b.title, "ar");
        if (sort === "oldest") return a.createdAt.localeCompare(b.createdAt);
        return b.updatedAt.localeCompare(a.updatedAt);
      });
      return filters.limit ? results.slice(0, filters.limit) : results;
    },

    /* صفوف أنواع خاصة (remediation/diagnosis) عبر الجداول — لاستمرارية القسم */
    async listKindRows(userId: string, kinds: string[]) {
      const out: (ResourceRecord & { lessonTitle: string | null })[] = [];
      for (const [type, table] of Object.entries(TABLES)) {
        if (type !== "lesson_plan") continue;
        const { data, error } = await client
          .from(table)
          .select("*")
          .eq("user_id", userId)
          .in("kind", kinds)
          .order("created_at", { ascending: false });
        if (error) throw new Error(error.message);
        for (const row of (data ?? []) as ResourceRow[]) out.push({ ...rowToResource(row, type as ResourceType), lessonTitle: null });
      }
      return out;
    },

    async updateResource(userId, type, resourceId, patch) {
      const update: Record<string, unknown> = { updated_at: now() };
      if (patch.title !== undefined) update.title = patch.title;
      if (patch.isFavorite !== undefined) update.is_favorite = patch.isFavorite;
      if (patch.tags !== undefined) update.tags = patch.tags;
      if (patch.kind !== undefined && (type === "assessment" || type === "lesson_plan")) {
        update.kind = patch.kind;
      }
      if (patch.content !== undefined) {
        const current = await this.getResource(userId, type, resourceId);
        if (current) {
          Object.assign(update, contentProjections({ ...current, content: patch.content }, type));
          update.content = patch.content;
          update.version = current.version + 1;
        }
      }
      const { data, error } = await client
        .from(TABLES[type])
        .update(update)
        .eq("id", resourceId)
        .eq("user_id", userId)
        .select()
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (!data) return null;
      return rowToResource(data as ResourceRow, type);
    },

    async deleteResource(userId, type, resourceId) {
      const { error } = await client
        .from(TABLES[type])
        .delete()
        .eq("id", resourceId)
        .eq("user_id", userId);
      if (error) throw new Error(error.message);
      await client.from("resource_versions").delete().eq("resource_id", resourceId).eq("user_id", userId);
      return true;
    },

    async duplicateResource(userId, type, resourceId) {
      const original = await this.getResource(userId, type, resourceId);
      if (!original) return null;
      const copy = await this.createResource(userId, {
        id: randomUUID(),
        lessonId: original.lessonId,
        userId,
        type: original.type,
        kind: original.kind,
        title: `${original.title} (نسخة)`,
        content: original.content,
        isFavorite: false,
        tags: [...original.tags],
      });
      return copy;
    },

    /* --- وثائق الدرس --- */
    async addLessonDocument(userId, lessonId, doc) {
      const { data, error } = await client
        .from("lesson_documents")
        .insert({
          lesson_id: lessonId,
          user_id: userId,
          file_name: doc.fileName,
          text: doc.text,
          pages: doc.pages ?? null,
        })
        .select()
        .single();
      if (error) throw new Error(error.message);
      return {
        id: data.id,
        lessonId: data.lesson_id,
        userId: data.user_id,
        fileName: data.file_name,
        text: data.text,
        pages: data.pages,
        createdAt: data.created_at,
      } satisfies import("../types").LessonDocument;
    },

    async listLessonDocuments(userId, lessonId) {
      const { data, error } = await client
        .from("lesson_documents")
        .select("*")
        .eq("user_id", userId)
        .eq("lesson_id", lessonId)
        .order("created_at", { ascending: false });
      if (error) throw new Error(error.message);
      return (data ?? []).map((d) => ({
        id: d.id,
        lessonId: d.lesson_id,
        userId: d.user_id,
        fileName: d.file_name,
        text: d.text,
        pages: d.pages,
        createdAt: d.created_at,
      }));
    },

    /* --- بنك نصوص السندات --- */
    async createBankText(userId, input) {
      const { data, error } = await client
        .from("document_bank")
        .insert({
          user_id: userId,
          title: input.title,
          level: input.level,
          subject: input.subject,
          text: input.text,
          source: input.source ?? "",
        })
        .select()
        .single();
      if (error) throw new Error(error.message);
      return toBankText(data);
    },

    async listBankTexts(userId) {
      const { data, error } = await client
        .from("document_bank")
        .select("*")
        .eq("user_id", userId)
        .order("updated_at", { ascending: false });
      if (error) throw new Error(error.message);
      return (data ?? []).map(toBankText);
    },

    async deleteBankText(userId, textId) {
      const { error } = await client
        .from("document_bank")
        .delete()
        .eq("id", textId)
        .eq("user_id", userId);
      if (error) throw new Error(error.message);
      return true;
    },

    /* --- دفتر التنقيط --- */
    async createGradebook(userId, input) {
      const { data, error } = await client
        .from("gradebooks")
        .insert({
          ...(input.id ? { id: input.id } : {}),
          user_id: userId,
          class_name: input.className,
          level: input.level,
          semester: input.semester,
          content: input.content ?? { columns: [], students: [] },
        })
        .select()
        .single();
      if (error) throw new Error(error.message);
      return toGradebook(data);
    },

    async listGradebooks(userId) {
      const { data, error } = await client
        .from("gradebooks")
        .select("*")
        .eq("user_id", userId)
        .order("updated_at", { ascending: false });
      if (error) throw new Error(error.message);
      return (data ?? []).map(toGradebook);
    },

    /* ── مرآة التصحيحات (P4.5) — best-effort: لا تُفشل التصحيح الأصلي ── */
    async addCorrection(userId, record) {
      const { error } = await client.from("corrections").upsert(
        {
          id: record.id,
          user_id: userId,
          lesson_id: record.lessonId,
          assessment_id: record.assessmentId,
          assessment_title: record.assessmentTitle,
          student_name: record.studentName,
          max_points: record.maxPoints,
          result: record.result,
          variant: record.variant ?? null,
          created_at: record.createdAt,
        },
        { onConflict: "id" },
      );
      return !error;
    },
    async listCorrections(userId, opts) {
      let query = client
        .from("corrections")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(opts?.limit ?? 2000);
      if (opts?.lessonId) query = query.eq("lesson_id", opts.lessonId);
      const { data, error } = await query;
      if (error) throw new Error(error.message);
      return (data ?? []).map((row) => ({
        id: String(row.id),
        lessonId: String(row.lesson_id),
        assessmentId: String(row.assessment_id ?? ""),
        assessmentTitle: String(row.assessment_title ?? ""),
        studentName: String(row.student_name ?? ""),
        maxPoints: Number(row.max_points ?? 20),
        result: (row.result ?? {}) as Record<string, unknown>,
        variant: (row.variant ?? null) as string | null,
        createdAt: String(row.created_at ?? ""),
      }));
    },

    async getGradebook(userId, gradebookId) {
      const { data, error } = await client
        .from("gradebooks")
        .select("*")
        .eq("id", gradebookId)
        .eq("user_id", userId)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return data ? toGradebook(data) : null;
    },

    async updateGradebook(userId, gradebookId, patch) {
      const update: Record<string, unknown> = { updated_at: now() };
      if (patch.className !== undefined) update.class_name = patch.className;
      if (patch.level !== undefined) update.level = patch.level;
      if (patch.semester !== undefined) update.semester = patch.semester;
      if (patch.content !== undefined) update.content = patch.content;
      const { data, error } = await client
        .from("gradebooks")
        .update(update)
        .eq("id", gradebookId)
        .eq("user_id", userId)
        .select()
        .maybeSingle();
      if (error) throw new Error(error.message);
      return data ? toGradebook(data) : null;
    },

    async deleteGradebook(userId, gradebookId) {
      const { error } = await client
        .from("gradebooks")
        .delete()
        .eq("id", gradebookId)
        .eq("user_id", userId);
      if (error) throw new Error(error.message);
      return true;
    },

    /* --- النسخ --- */
    async addVersion(userId, type, resourceId, snapshot) {
      const current = await this.getResource(userId, type, resourceId);
      if (!current) throw new Error("المورد غير موجود");
      const { data, error } = await client
        .from("resource_versions")
        .insert({
          resource_type: type,
          resource_id: resourceId,
          user_id: userId,
          version: current.version,
          snapshot,
        })
        .select()
        .single();
      if (error) throw new Error(error.message);
      return {
        id: data.id,
        resourceType: data.resource_type,
        resourceId: data.resource_id,
        userId: data.user_id,
        version: data.version,
        snapshot: data.snapshot,
        createdAt: data.created_at,
      } satisfies VersionRecord;
    },

    async listVersions(userId, type, resourceId) {
      const { data, error } = await client
        .from("resource_versions")
        .select("*")
        .eq("resource_id", resourceId)
        .eq("user_id", userId)
        .eq("resource_type", type)
        .order("version", { ascending: false });
      if (error) throw new Error(error.message);
      return (data ?? []).map((d) => ({
        id: d.id,
        resourceType: d.resource_type,
        resourceId: d.resource_id,
        userId: d.user_id,
        version: d.version,
        snapshot: d.snapshot,
        createdAt: d.created_at,
      }));
    },

    /* --- الذكاء الاصطناعي --- */
    async logGeneration(record) {
      const { error } = await client.from("ai_generations").insert({
        user_id: record.userId,
        task: record.task,
        provider: record.provider,
        model: record.model,
        prompt_version: record.promptVersion,
        input_tokens: record.inputTokens,
        output_tokens: record.outputTokens,
        duration_ms: record.durationMs,
        status: record.status,
        error_code: record.errorCode,
        error_message: record.errorMessage,
      });
      if (error) throw new Error(error.message);
    },

    async getStats(userId): Promise<DashboardStats> {
      const [lessonsRes, gensRes] = await Promise.all([
        client.from("lessons").select("*").eq("user_id", userId).order("updated_at", { ascending: false }),
        client.from("ai_generations").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(500),
      ]);
      const lessons = lessonsRes.data ?? [];
      const gens = gensRes.data ?? [];
      const lessonsMap = new Map(lessons.map((l) => [l.id as string, l.title as string]));
      const byType: Record<string, number> = {
        lesson_plan: 0,
        active_card: 0,
        mind_map: 0,
        activities: 0,
        assessment: 0,
        rubric: 0,
      };
      const recentResources: (ResourceRecord & { lessonTitle: string | null })[] = [];
      for (const type of Object.keys(TABLES) as ResourceType[]) {
        const { data } = await client
          .from(TABLES[type])
          .select("*")
          .eq("user_id", userId)
          .order("updated_at", { ascending: false })
          .limit(10);
        for (const row of (data ?? []) as ResourceRow[]) {
          byType[type] = (byType[type] ?? 0) + 1;
          if (recentResources.length < 6) {
            recentResources.push({
              ...rowToResource(row, type),
              lessonTitle: row.lesson_id ? (lessonsMap.get(row.lesson_id) ?? null) : null,
            });
          }
        }
      }
      recentResources.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      const dayAgo = Date.now() - 24 * 3600 * 1000;
      return {
        lessons: lessons.length,
        byType: byType as DashboardStats["byType"],
        recentResources: recentResources.slice(0, 6),
        recentLessons: lessons.slice(0, 5).map((l) => ({
          id: l.id,
          userId: l.user_id,
          title: l.title,
          meta: l.meta as LessonMeta,
          objectives: (l.objectives as LessonRecord["objectives"]) ?? null,
          strategy: l.strategy,
          status: l.status,
          isFavorite: l.is_favorite ?? false,
          tags: l.tags ?? [],
          createdAt: l.created_at,
          updatedAt: l.updated_at,
        })),
        aiUsage: {
          total: gens.length,
          tokens: gens.reduce((a, g) => a + (g.input_tokens ?? 0) + (g.output_tokens ?? 0), 0),
          errors: gens.filter((g) => g.status === "error").length,
          last24h: gens.filter((g) => new Date(g.created_at).getTime() > dayAgo).length,
        },
      };
    },
  };
}

/** تعبئة الأعمدة التفصيلية المطلوبة في المخطط من المحتوى الموحد */
function contentProjections(resource: ResourceRecord, type: ResourceType): Record<string, unknown> {
  const content = resource.content as Record<string, unknown> | null;
  if (!content || typeof content !== "object") return {};
  switch (type) {
    case "lesson_plan":
      return {
        objectives: content.objectives ?? null,
        competencies: content.competency ?? null,
        methodology: content.teachingMethods ?? null,
        phases: content.phases ?? null,
        assessment: content.assessment ?? null,
        metadata: {
          materials: content.materials,
          prerequisites: content.prerequisites,
          summary: content.summary,
          keyTerms: content.keyTerms,
          meta_info: content.meta_info,
          pedagogicalScore: content.pedagogicalScore,
        },
      };
    case "active_card":
      return {
        strategy: content.strategy ?? null,
        objective: content.objective ?? null,
        duration: content.durationMin ?? null,
        instructions: { teacher: content.teacherInstructions, learner: content.learnerInstructions },
        activities: content.steps ?? null,
        assessment: content.assessment ?? null,
      };
    case "mind_map":
      return {
        nodes: content.root ?? null,
        edges: content.branches ?? null,
        metadata: { meta_info: content.meta_info },
      };
    case "activities": {
      const items = (content.items as { type?: string; difficulty?: string }[]) ?? [];
      const first = items[0];
      return { type: first?.type ?? "set", difficulty: first?.difficulty ?? null };
    }
    case "assessment":
      return {
        kind: content.kind ?? null,
        questions: content.questions ?? null,
        total_points: content.totalPoints ?? null,
        duration: content.durationMin ?? null,
      };
    case "rubric":
      return {
        criteria: content.criteria ?? null,
        levels: ["excellent", "very_good", "good", "needs_improvement"],
      };
    default:
      return {};
  }
}

async function contentToRow(resource: Omit<ResourceRecord, "createdAt" | "updatedAt" | "version">, userId: string): Promise<Record<string, unknown>> {
  const base: Record<string, unknown> = {
    id: resource.id,
    lesson_id: resource.lessonId,
    user_id: userId,
    title: resource.title,
    content: resource.content,
    is_favorite: resource.isFavorite,
    tags: resource.tags,
  };
  /* عمود kind: في assessments (formative/exam) وفي lesson_plans منذ الهجرة 0004
     (kind=remediation لمذكرات المعالجة — P4.3 أصلح كتابته التي كانت تسقط) */
  if (resource.type === "assessment" || resource.type === "lesson_plan") {
    base.kind = resource.kind;
  }
  void seedSystems;
  void seedSubjects;
  void seedUnits;
  return { ...base, ...contentProjections(resource as ResourceRecord, resource.type) };
}

export const seedCurriculumSource = { seedSystems, seedSubjects, seedUnits };
