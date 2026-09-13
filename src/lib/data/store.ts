import { promises as fs } from "fs";
import path from "path";
import { seedSystems, seedSubjects, seedUnits } from "@/data/curriculum";

/**
 * مخزن JSON على القرص للوضع المحلي (تطوير/تجربة بدون Supabase).
 * كتابة تسلسلية عبر قائمة وعود لتفادي التزامن. للإنتاج استعمل Supabase.
 */

export interface StoreUser {
  id: string;
  email: string;
  passwordHash: string;
  fullName: string;
  /** الهوية المهنية الموسعة (التسجيل الموسع) */
  firstName?: string;
  lastName?: string;
  gender?: "m" | "f";
  wilaya?: string;
  school?: string;
  phone?: string;
  avatarUrl: string | null;
  country: string;
  language: "ar" | "fr" | "en";
  createdAt: string;
}

export interface StoreSession {
  token: string;
  userId: string;
  expiresAt: string;
}

export interface StoreResetToken {
  token: string;
  userId: string;
  expiresAt: string;
}

export interface StoreData {
  users: StoreUser[];
  sessions: StoreSession[];
  resetTokens: StoreResetToken[];
  lessons: import("./types").LessonRecord[];
  lessonDocuments: import("./types").LessonDocument[];
  gradebooks: import("./types").GradebookRecord[];
  bankTexts: import("./types").BankTextRecord[];
  resources: import("./types").ResourceRecord[];
  versions: import("./types").VersionRecord[];
  aiGenerations: import("./types").AIGenerationRecord[];
  systems: typeof seedSystems;
  subjects: typeof seedSubjects;
  units: typeof seedUnits;
  seeded: boolean;
}

function initialData(): StoreData {
  return {
    users: [],
    sessions: [],
    resetTokens: [],
    lessons: [],
    lessonDocuments: [],
    gradebooks: [],
    bankTexts: [],
    resources: [],
    versions: [],
    aiGenerations: [],
    systems: seedSystems,
    subjects: seedSubjects,
    units: seedUnits,
    seeded: false,
  };
}

export class JsonStore {
  private data: StoreData;
  private file: string;
  private queue: Promise<unknown> = Promise.resolve();
  private loaded = false;

  constructor(file: string) {
    this.file = file;
    this.data = initialData();
  }

  private async ensureLoaded(): Promise<void> {
    if (this.loaded) return;
    try {
      const raw = await fs.readFile(this.file, "utf-8");
      const parsed = JSON.parse(raw) as Partial<StoreData>;
      this.data = { ...initialData(), ...parsed };
    } catch {
      this.data = initialData();
    }
    this.loaded = true;
  }

  /** قراءة (نسخة عميقة للكتابة الآمنة) */
  async read<T>(fn: (data: StoreData) => T): Promise<T> {
    await this.ensureLoaded();
    return fn(this.data);
  }

  /** تعديل ذري مع حفظ */
  async mutate<T>(fn: (data: StoreData) => T): Promise<T> {
    const run = async () => {
      await this.ensureLoaded();
      const result = fn(this.data);
      await fs.mkdir(path.dirname(this.file), { recursive: true });
      await fs.writeFile(this.file, JSON.stringify(this.data, null, 2), "utf-8");
      return result;
    };
    this.queue = this.queue.then(run, run);
    return this.queue as Promise<T>;
  }

  async reset(): Promise<void> {
    await this.mutate((data) => {
      Object.assign(data, initialData());
    });
  }
}

const globalRef = globalThis as unknown as { __nibrasStore?: JsonStore };

export function getStore(): JsonStore {
  if (!globalRef.__nibrasStore) {
    const dir = process.env.LOCAL_DATA_DIR || path.join(process.cwd(), ".data");
    globalRef.__nibrasStore = new JsonStore(path.join(dir, "store.json"));
  }
  return globalRef.__nibrasStore;
}
