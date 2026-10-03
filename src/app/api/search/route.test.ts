import { describe, expect, it, vi, beforeEach } from "vitest";
import { GET as searchGet } from "./route";
import { normalizeArabic } from "@/lib/search";
import type { NextRequest } from "next/server";

/* ============================================================
 * البحث الشامل — التطبيع العربي والمجموعات الأربع
 * ============================================================ */

function makeRepo() {
  return {
    listLessons: async () => [
      {
        id: "l1",
        title: "دراسة نقدية لرسالة بولينياك",
        tags: ["احتياطي"],
        meta: { unit: "الوثائق التاريخية", subject: "التاريخ", level: "السنة الرابعة متوسط" },
      },
      {
        id: "l2",
        title: "موقع الجزائر وأهميته",
        tags: [] as string[],
        meta: { unit: "المجال الجغرافي", subject: "الجغرافيا", level: "السنة الرابعة متوسط" },
      },
    ],
    listResources: async () => [
      {
        id: "r1",
        userId: "u1",
        lessonId: "l1",
        lessonTitle: "دراسة نقدية لرسالة بولينياك",
        type: "lesson_plan",
        kind: null,
        title: "مذكرة: رسالة بولينياك",
        content: {},
        isFavorite: false,
        tags: [],
        version: 1,
        createdAt: "",
        updatedAt: "",
      },
      {
        id: "r2",
        userId: "u1",
        lessonId: "l2",
        lessonTitle: "موقع الجزائر وأهميته",
        type: "active_card",
        kind: null,
        title: "بطاقة تعلم نشط: موقع الجزائر",
        content: {},
        isFavorite: false,
        tags: [],
        version: 1,
        createdAt: "",
        updatedAt: "",
      },
    ],
    listGradebooks: async () => [
      {
        id: "g1",
        userId: "u1",
        className: "4AM-1",
        level: "السنة الرابعة متوسط",
        semester: 1,
        content: {
          students: [
            { id: "s1", name: "بن يوسف كريم" },
            { id: "s2", name: "حمدي سارة" },
          ],
        },
        createdAt: "",
        updatedAt: "",
      },
    ],
    listBankTexts: async () => [
      {
        id: "b1",
        userId: "u1",
        title: "نص: الحضارة الإسلامية في المغرب",
        level: "2AM",
        subject: "التاريخ",
        text: "نص طويل حول الحضارة…",
        source: "",
        createdAt: "",
      },
    ],
  };
}

const mocks = vi.hoisted(() => ({ repo: makeRepo() }));

vi.mock("@/lib/data", () => ({
  getRepository: async () => mocks.repo,
}));
vi.mock("@/lib/auth/session", () => ({
  requireUser: async () => ({ id: "u1", fullName: "تجريبي" }),
}));

beforeEach(() => {
  mocks.repo = makeRepo();
});

function makeRequest(q: string): NextRequest {
  return {
    url: `https://app/api/search?q=${encodeURIComponent(q)}`,
    headers: new Headers(),
  } as unknown as NextRequest;
}

describe("تطبيع البحث العربي", () => {
  it("يوحّد الهمزات والتاء المربوطة والى ويحذف التشكيل والتطويل", () => {
    expect(normalizeArabic("رسالة")).toBe(normalizeArabic("رساله"));
    expect(normalizeArabic("آمن")).toBe(normalizeArabic("امن"));
    expect(normalizeArabic("مستشفى")).toBe(normalizeArabic("مستشفي"));
    expect(normalizeArabic("مدرســـة")).toBe(normalizeArabic("مدرسه"));
  });
});

describe("البحث الشامل — المجموعات", () => {
  it("T1: يعثر على وضعية رسمية بعنوانها من الخريطة 144", async () => {
    const res = await searchGet(makeRequest("دراسة الآثار"));
    const body = await res.json();
    expect(body.situations.length).toBeGreaterThan(0);
    expect(body.situations[0]).toMatchObject({
      levelId: "1AM",
      subjectKey: "sub-hist",
      segment: "الوثائق التاريخية",
      title: "دراسة الآثار",
    });
    expect(body.total).toBeGreaterThanOrEqual(body.situations.length);
  });

  it("يعثر على درس بالعنوان مع تطبيع التاء المربوطة", async () => {
    const res = await searchGet(makeRequest("رساله"));
    const body = await res.json();
    expect(body.lessons.length).toBe(1);
    expect(body.lessons[0].id).toBe("l1");
  });

  it("يعثر على مورد بالعنوان وتلميذ بالاسم وسند بالنص", async () => {
    const res = await searchGet(makeRequest("كريم"));
    const body = await res.json();
    expect(body.students.length).toBe(1);
    expect(body.students[0].name).toBe("بن يوسف كريم");
    expect(body.students[0].gradebookId).toBe("g1");

    const res2 = await searchGet(makeRequest("بطاقة"));
    const body2 = await res2.json();
    expect(body2.resources.length).toBe(1);
    expect(body2.resources[0].id).toBe("r2");

    const res3 = await searchGet(makeRequest("الحضارة"));
    const body3 = await res3.json();
    expect(body3.bankTexts.length).toBe(1);
  });

  it("حرف واحد لا يستدعي البحث — والكليه يحدث بالوسم", async () => {
    const short = await searchGet(makeRequest("ب"));
    const shortBody = await short.json();
    expect(shortBody.total).toBe(0);

    const tagged = await searchGet(makeRequest("احتياطي"));
    const tagBody = await tagged.json();
    expect(tagBody.lessons[0].id).toBe("l1");
  });

  it("لا نتائج لكلمة غير موجودة", async () => {
    const res = await searchGet(makeRequest("زراعة"));
    const body = await res.json();
    expect(body.total).toBe(0);
  });
});
