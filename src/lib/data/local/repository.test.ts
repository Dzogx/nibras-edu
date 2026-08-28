import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "fs";
import { tmpdir } from "os";
import path from "path";
import { getStore, JsonStore } from "../store";

/* ============================================================
 * اختبار المستودع المحلي — CRUD + عزل البيانات بين المستخدمين
 * (منطق الترخيص نفسه الذي تحميه سياسات RLS في Supabase)
 * ============================================================ */

const LESSON_META = {
  country: "الجزائر",
  cycle: "التعليم المتوسط",
  level: "السنة الثانية متوسط",
  subject: "الرياضيات",
  unit: "اختبار",
  sequence: "",
  domain: "",
  title: "درس الاختبار",
  durationMin: 55,
  learnerCount: 30,
};

describe.skipIf(process.env.RUN_SUPABASE_TESTS === "1")("المستودع المحلي", () => {
  let dir: string;
  const userA = "user-a";
  const userB = "user-b";

  beforeEach(() => {
    dir = mkdtempSync(path.join(tmpdir(), "nibras-test-"));
    const globalRef = globalThis as unknown as { __nibrasStore?: JsonStore };
    globalRef.__nibrasStore = new JsonStore(path.join(dir, "store.json"));
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
    const globalRef = globalThis as unknown as { __nibrasStore?: JsonStore };
    delete globalRef.__nibrasStore;
  });

  async function getRepo() {
    // استيراد ديناميكي بعد إعادة تعيين المخزن
    const mod = await import("./repository");
    return mod.localRepository;
  }

  it("ينشئ درسًا ويستعيده لمالكه فقط", async () => {
    const repo = await getRepo();
    const lesson = await repo.createLesson(userA, { title: LESSON_META.title, meta: LESSON_META });
    expect(lesson.title).toBe("درس الاختبار");

    const asOwner = await repo.getLesson(userA, lesson.id);
    expect(asOwner?.id).toBe(lesson.id);

    // مستخدم آخر لا يصل إلى الدرس — جوهر الترخيص
    const asIntruder = await repo.getLesson(userB, lesson.id);
    expect(asIntruder).toBeNull();
  });

  it("يعزل موارد المستخدمين عن بعضهم", async () => {
    const repo = await getRepo();
    const lessonA = await repo.createLesson(userA, { title: "درس أ", meta: LESSON_META });
    const resource = await repo.createResource(userA, {
      id: "res-1",
      lessonId: lessonA.id,
      userId: userA,
      type: "mind_map",
      kind: null,
      title: "خريطة أ",
      content: { root: "أ", branches: [{ title: "ب", children: [] }] },
      isFavorite: false,
      tags: [],
    });

    // المستخدم ب لا يرى المورد ولا يستطيع تعديله
    expect(await repo.getResource(userB, "mind_map", resource.id)).toBeNull();
    const patched = await repo.updateResource(userB, "mind_map", resource.id, { title: "اختراق" });
    expect(patched).toBeNull();
    expect((await repo.getResource(userA, "mind_map", resource.id))?.title).toBe("خريطة أ");

    // قائمة موارد ب لا تتضمن مورد أ
    const listB = await repo.listResources(userB);
    expect(listB).toHaveLength(0);
  });

  it("لا يستطيع مستخدم حذف مورد غيره", async () => {
    const repo = await getRepo();
    const lessonA = await repo.createLesson(userA, { title: "درس أ", meta: LESSON_META });
    const resource = await repo.createResource(userA, {
      id: "res-2",
      lessonId: lessonA.id,
      userId: userA,
      type: "rubric",
      kind: null,
      title: "شبكة",
      content: { criteria: [] },
      isFavorite: false,
      tags: [],
    });
    const deleted = await repo.deleteResource(userB, "rubric", resource.id);
    expect(deleted).toBe(false);
    expect(await repo.getResource(userA, "rubric", resource.id)).not.toBeNull();
  });

  it("يحفظ نسخة سابقة عند تعديل المحتوى ويرفع الإصدار", async () => {
    const repo = await getRepo();
    const lesson = await repo.createLesson(userA, { title: "درس", meta: LESSON_META });
    const resource = await repo.createResource(userA, {
      id: "res-3",
      lessonId: lesson.id,
      userId: userA,
      type: "active_card",
      kind: null,
      title: "بطاقة",
      content: { strategy: "تعاوني" },
      isFavorite: false,
      tags: [],
    });
    await repo.addVersion(userA, "active_card", resource.id, resource.content);
    const updated = await repo.updateResource(userA, "active_card", resource.id, {
      content: { strategy: "استقصاء" },
    });
    expect(updated?.version).toBe(2);
    const versions = await repo.listVersions(userA, "active_card", resource.id);
    expect(versions).toHaveLength(1);
    expect(versions[0]!.snapshot).toEqual({ strategy: "تعاوني" });
  });

  it("ينشئ نسخة مطابقة بمحتوى مختلف الهوية", async () => {
    const repo = await getRepo();
    const lesson = await repo.createLesson(userA, { title: "درس", meta: LESSON_META });
    const resource = await repo.createResource(userA, {
      id: "res-4",
      lessonId: lesson.id,
      userId: userA,
      type: "assessment",
      kind: "formative",
      title: "تقويم",
      content: { kind: "formative", questions: [] },
      isFavorite: false,
      tags: ["رياضيات"],
    });
    const copy = await repo.duplicateResource(userA, "assessment", resource.id);
    expect(copy).not.toBeNull();
    expect(copy!.id).not.toBe(resource.id);
    expect(copy!.title).toContain("نسخة");
    expect(copy!.content).toEqual(resource.content);
    expect(copy!.isFavorite).toBe(false);
  });

  it("يحسب الإحصائيات لمالكها فقط", async () => {
    const repo = await getRepo();
    const lesson = await repo.createLesson(userA, { title: "درس", meta: LESSON_META });
    await repo.createResource(userA, {
      id: "res-5",
      lessonId: lesson.id,
      userId: userA,
      type: "mind_map",
      kind: null,
      title: "خريطة",
      content: {},
      isFavorite: false,
      tags: [],
    });
    await repo.logGeneration({
      userId: userA,
      task: "mind_map",
      provider: "demo",
      model: "template-engine-v1",
      promptVersion: "mind-map-v1",
      inputTokens: 0,
      outputTokens: 0,
      durationMs: 5,
      status: "success",
      errorCode: null,
      errorMessage: null,
    });

    const statsA = await repo.getStats(userA);
    expect(statsA.lessons).toBe(1);
    expect(statsA.byType.mind_map).toBe(1);
    expect(statsA.aiUsage.total).toBe(1);

    const statsB = await repo.getStats(userB);
    expect(statsB.lessons).toBe(0);
    expect(statsB.aiUsage.total).toBe(0);
  });

  it("يعيد شجرة المناهج المركزة: اجتماعيات متوسط الجزائر", async () => {
    const repo = await getRepo();
    const curriculum = await repo.getCurriculum();
    const dz = curriculum.systems.find((s) => s.country === "الجزائر");
    expect(dz).toBeDefined();
    expect(dz!.cycles.length).toBe(1);
    expect(dz!.cycles[0]!.name).toBe("التعليم المتوسط");
    expect(dz!.cycles[0]!.levels.length).toBe(4);
    expect(dz!.subjects.map((s) => s.name)).toEqual(["التاريخ", "الجغرافيا", "التربية المدنية"]);
    expect(curriculum.units.length).toBe(36);
    const official = curriculum.units.filter((u) => !u.isDemo);
    expect(official.length).toBe(36);
  });
});

void getStore;
