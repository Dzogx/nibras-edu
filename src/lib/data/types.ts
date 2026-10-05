import type { ResourceType } from "@/schemas/common";
import type { LessonMeta, ObjectivesSet } from "@/schemas/lesson";
import type { GradebookContent } from "@/schemas/gradebook";

/* ============================================================
 * عقد طبقة البيانات (Repository Contract)
 * تنفيذه: LocalRepository (تطوير/تجربة) أو SupabaseRepository (إنتاج)
 * ============================================================ */

export interface Profile {
  id: string;
  email: string | null;
  fullName: string;
  avatarUrl: string | null;
  country: string;
  language: "ar" | "fr" | "en";
  settings?: Record<string, unknown>;
  createdAt: string;
}

export interface LessonRecord {
  id: string;
  userId: string;
  title: string;
  meta: LessonMeta;
  objectives: ObjectivesSet | null;
  strategy: string | null;
  status: "draft" | "generating" | "complete";
  isFavorite: boolean;
  tags: string[];
  /**
   * أنواع موارد طُلبت في الحزمة ولم تُولَّد بعد (التوليد الكسول).
   * اختياري: لا يكسر أي بناء قائم، وnull/undefined = لا شيء منتظر.
   */
  pendingResources?: string[] | null;
  createdAt: string;
  updatedAt: string;
}

export interface ResourceRecord {
  id: string;
  lessonId: string | null;
  userId: string;
  type: ResourceType;
  /** للتقويمات: formative | exam */
  kind: string | null;
  title: string;
  /** المحتوى المُتحقق منه — يُفكّ بأنواع Schemas عند الاستعمال */
  content: unknown;
  isFavorite: boolean;
  tags: string[];
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface VersionRecord {
  id: string;
  resourceType: ResourceType;
  resourceId: string;
  userId: string;
  version: number;
  snapshot: unknown;
  createdAt: string;
}

export interface AIGenerationRecord {
  id: string;
  userId: string;
  task: string;
  provider: string;
  model: string;
  promptVersion: string;
  inputTokens: number;
  outputTokens: number;
  durationMs: number;
  status: "success" | "error";
  errorCode: string | null;
  errorMessage: string | null;
  createdAt: string;
}

export interface CurriculumSnapshot {
  systems: {
    id: string;
    name: string;
    country: string;
    description: string;
    isDemo: boolean;
    cycles: { id: string; name: string; levels: { id: string; name: string; orderIndex: number }[] }[];
    subjects: { id: string; name: string; code: string; cycle?: string }[];
  }[];
  units: {
    id: string;
    systemId: string;
    levelId: string;
    subjectId: string;
    title: string;
    description: string;
    isDemo: boolean;
    domain?: string;
    sequence?: string;
  }[];
}

export interface DashboardStats {
  lessons: number;
  byType: Record<ResourceType, number>;
  recentResources: (ResourceRecord & { lessonTitle: string | null })[];
  recentLessons: LessonRecord[];
  aiUsage: { total: number; tokens: number; errors: number; last24h: number };
  /** حصة الحزم الشهرية — تُحسب في مسار الإحصائيات */
  quota?: { used: number; allowance: number; remaining: number; monthLabel: string };
}

export interface ResourceFilters {
  types?: ResourceType[];
  search?: string;
  favoriteOnly?: boolean;
  lessonId?: string;
  sort?: "recent" | "oldest" | "title";
  limit?: number;
}

export interface CurriculumBundleInput {
  system: { name: string; country: string; description?: string };
  levels: { cycle: string; name: string; orderIndex?: number }[];
  subjects: { name: string; cycle: string; code?: string }[];
  units: {
    cycle: string;
    level: string;
    subject: string;
    title: string;
    description?: string;
    domain?: string;
    sequence?: string;
  }[];
}

/** نص سند محفوظ في بنك النصوص (يُحقن تلقائيًا في التوليدات المتوافقة) */
export interface BankTextRecord {
  id: string;
  userId: string;
  title: string;
  level: string;
  subject: string;
  text: string;
  source: string;
  createdAt: string;
  updatedAt: string;
}

/** وثيقة مرجعية مرفقة بالدرس (أساس مسار RAG) */
export interface LessonDocument {
  id: string;
  lessonId: string;
  userId: string;
  fileName: string;
  text: string;
  pages?: number | null;
  createdAt: string;
}

/** دفتر تنقيط لقسم وفصل — نقاط الفروض والتقويم المستمر */
export interface GradebookRecord {
  id: string;
  userId: string;
  className: string;
  level: string;
  semester: 1 | 2 | 3;
  content: GradebookContent;
  createdAt: string;
  updatedAt: string;
}

export interface CurriculumImportResult {
  systemCreated: boolean;
  levelsCreated: number;
  subjectsCreated: number;
  unitsImported: number;
  unitsSkipped: number;
}

export interface DataRepository {
  readonly kind: "local" | "supabase";

  /* --- المناهج --- */
  getCurriculum(): Promise<CurriculumSnapshot>;
  /** استيراد حزمة مناهج كاملة (ينشئ النظام والمستويات والمواد عند الحاجة) */
  importCurriculumBundle(bundle: CurriculumBundleInput): Promise<CurriculumImportResult>;

  /* --- الملف الشخصي --- */
  /** R4: ملفات المشاركين في مؤسسة واحدة (جدول مشترك) */
  listSharedProfiles(schoolName: string): Promise<{ id: string; fullName: string | null; settings: Record<string, unknown> }[]>;
  getProfile(userId: string): Promise<Profile | null>;
  updateProfile(userId: string, patch: Partial<Omit<Profile, "id" | "createdAt">>): Promise<Profile>;

  /* --- الدروس --- */
  createLesson(userId: string, data: { id?: string; title: string; meta: LessonMeta; objectives?: ObjectivesSet | null; strategy?: string | null; status?: LessonRecord["status"];
    pendingResources?: string[] | null;
  }): Promise<LessonRecord>;
  getLesson(userId: string, lessonId: string): Promise<LessonRecord | null>;
  listLessons(userId: string): Promise<LessonRecord[]>;
  updateLesson(userId: string, lessonId: string, patch: Partial<Pick<LessonRecord, "title" | "meta" | "objectives" | "strategy" | "status" | "isFavorite" | "tags" | "pendingResources">>): Promise<LessonRecord | null>;
  deleteLesson(userId: string, lessonId: string): Promise<boolean>;

  /* --- الموارد --- */
  createResource(userId: string, resource: Omit<ResourceRecord, "createdAt" | "updatedAt" | "version">): Promise<ResourceRecord>;
  getResource(userId: string, type: ResourceType, resourceId: string): Promise<ResourceRecord | null>;
  listResources(userId: string, filters?: ResourceFilters): Promise<(ResourceRecord & { lessonTitle: string | null })[]>;
  listKindRows(
    userId: string,
    kinds: string[],
  ): Promise<(ResourceRecord & { lessonTitle: string | null })[]>;
  updateResource(userId: string, type: ResourceType, resourceId: string, patch: Partial<Pick<ResourceRecord, "title" | "content" | "isFavorite" | "tags" | "kind">>): Promise<ResourceRecord | null>;
  deleteResource(userId: string, type: ResourceType, resourceId: string): Promise<boolean>;
  duplicateResource(userId: string, type: ResourceType, resourceId: string): Promise<ResourceRecord | null>;

  /* --- وثائق الدرس المرجعية --- */
  addLessonDocument(userId: string, lessonId: string, doc: { fileName: string; text: string; pages?: number | null }): Promise<LessonDocument>;
  listLessonDocuments(userId: string, lessonId: string): Promise<LessonDocument[]>;

  /* --- بنك نصوص السندات --- */
  createBankText(userId: string, data: { title: string; level: string; subject: string; text: string; source?: string }): Promise<BankTextRecord>;
  listBankTexts(userId: string): Promise<BankTextRecord[]>;
  deleteBankText(userId: string, textId: string): Promise<boolean>;

  /* --- تصحيحات (مرآة استعلامية P4.5 — المصدر: lesson.meta.corrections) --- */
  /** إضافة تصحيح (upsert بالمعرف) — best-effort: فشلها لا يُفشل التصحيح الأصلي */
  addCorrection(userId: string, record: {
    id: string; lessonId: string; assessmentId: string; assessmentTitle: string;
    studentName: string; maxPoints: number; result: unknown; variant?: string | null;
    createdAt: string;
  }): Promise<boolean>;
  /** قراءة التصحيحات عبر الدروس (للاتجاهات) — مرتبة بالأحدث */
  listCorrections(userId: string, opts?: { lessonId?: string; limit?: number }): Promise<
    { id: string; lessonId: string; assessmentId: string; assessmentTitle: string;
      studentName: string; maxPoints: number; result: Record<string, unknown>;
      variant?: string | null; createdAt: string }[]
  >;

  /* --- دفتر التنقيط --- */
  createGradebook(userId: string, data: { id?: string; className: string; level: string; semester: 1 | 2 | 3; content?: GradebookContent }): Promise<GradebookRecord>;
  listGradebooks(userId: string): Promise<GradebookRecord[]>;
  getGradebook(userId: string, gradebookId: string): Promise<GradebookRecord | null>;
  updateGradebook(userId: string, gradebookId: string, patch: Partial<Pick<GradebookRecord, "className" | "level" | "semester" | "content">>): Promise<GradebookRecord | null>;
  deleteGradebook(userId: string, gradebookId: string): Promise<boolean>;

  /* --- تاريخ النسخ --- */
  addVersion(userId: string, type: ResourceType, resourceId: string, snapshot: unknown): Promise<VersionRecord>;
  listVersions(userId: string, type: ResourceType, resourceId: string): Promise<VersionRecord[]>;

  /* --- استعمال الذكاء الاصطناعي --- */
  logGeneration(record: Omit<AIGenerationRecord, "id" | "createdAt">): Promise<void>;
  getStats(userId: string): Promise<DashboardStats>;
}
