import { describe, expect, it, vi, beforeEach } from "vitest";
import JSZip from "jszip";
import { POST as inspectionPost } from "./route";
import { POST as zipPost } from "../zip/route";
import { generateReserveBatch } from "@/services/reserve";
import { SITUATIONS } from "@/data/situations";
import type { NextRequest } from "next/server";

/* ============================================================
 * ملف التفتيش — اختبار تكاملي: توليد مقطع ثم بناء الملف الرسمي
 * والتحقق من الغلاف والفهرس والمذكرات داخل DOCX.
 * ============================================================ */

function makeRepo() {
  const lessons: Record<string, unknown>[] = [];
  const resources: Record<string, unknown>[] = [];
  let seq = 0;
  const nid = () => `id-${++seq}`;
  return {
    lessons,
    resources,
    createLesson: async (_u: string, data: Record<string, unknown>) => {
      const lesson = { id: nid(), tags: [] as string[], status: "generating", ...data };
      lessons.push(lesson);
      return lesson;
    },
    listLessons: async () => lessons,
    updateLesson: async (_u: string, id: string, patch: Record<string, unknown>) => {
      const lesson = lessons.find((l) => l.id === id);
      if (lesson) Object.assign(lesson, patch);
      return lesson ?? null;
    },
    createResource: async (_u: string, data: Record<string, unknown>) => {
      const record = { id: nid(), version: 1, createdAt: "", updatedAt: "", ...data };
      resources.push(record);
      return record;
    },
    listResources: async (
      _u: string,
      filters?: { lessonId?: string; types?: string[] },
    ) =>
      resources.filter(
        (r) =>
          (!filters?.lessonId || r.lessonId === filters.lessonId) &&
          (!filters?.types || filters.types.includes(r.type as string)),
      ),
    getProfile: async () => ({
      id: "u1",
      fullName: "الأستاذ التجريبي",
      settings: { timetable: { slots: [], schoolName: "متوسطة نبراس" } },
    }),
    logGeneration: async () => undefined,
  };
}

const mocks = vi.hoisted(() => ({ repo: makeRepo() }));

vi.mock("@/lib/data", () => ({
  getRepository: async () => mocks.repo,
}));
vi.mock("@/lib/auth/session", () => ({
  requireUser: async () => ({ id: "u1", fullName: "الأستاذ التجريبي" }),
}));

beforeEach(() => {
  mocks.repo = makeRepo();
});

function makeRequest(body: unknown): NextRequest {
  return { json: async () => body, headers: new Headers() } as unknown as NextRequest;
}

async function docxXml(buffer: Buffer): Promise<string> {
  const zip = await JSZip.loadAsync(buffer);
  return zip.files["word/document.xml"]!.async("string");
}

describe("ملف التفتيش — الوثيقة الرسمية الواحدة", () => {
  it("يبني غلافًا + فهرسًا + المذكرات + سجل التقويم في DOCX سليم", async () => {
    const segment = Object.keys(SITUATIONS["2AM"]!["sub-geo"]!)[0]!;
    await generateReserveBatch("u1", {
      level: "2AM",
      subjectKey: "sub-geo",
      segments: [segment],
    });

    const response = await inspectionPost(makeRequest({ level: "2AM", subjectKey: "sub-geo" }));
    expect(response.status).toBe(200);
    expect(response.headers.get("x-inspection-lessons")).toBe("4");

    const buffer = Buffer.from(await response.arrayBuffer());
    expect(buffer.subarray(0, 2).toString()).toBe("PK");

    const xml = await docxXml(buffer);
    expect(xml).toContain("مذكرة التحضير السنوية");
    expect(xml).toContain("متوسطة نبراس");
    expect(xml).toContain("الأستاذ التجريبي");
    expect(xml).toContain("فهرس الوضعيات التعليمية");
    expect(xml).toContain("مسودة"); // المذكرات المحلية مسودات — صدق تربوي
    expect(xml).toContain("سجل التقويم والمعالجة");
    expect(xml).toContain("التقويم التحصيلي"); // من وثيقة الامتحان المرفقة
    expect(xml).toContain("تأشير المفتش");
  });

  it("يرفض بلطف عندما لا توجد مذكرات للاختيار", async () => {
    const response = await inspectionPost(makeRequest({ level: "1AM", subjectKey: "sub-civ" }));
    expect(response.status).toBe(400);
    const body = (await response.json()) as { error?: string };
    expect(body.error).toContain("لا توجد مذكرات");
  });

  it("خيار «المعتمدة فقط» يرفض الملف كله إذا كل المذكرات مسودات", async () => {
    const segment = Object.keys(SITUATIONS["4AM"]!["sub-hist"]!)[0]!;
    await generateReserveBatch("u1", {
      level: "4AM",
      subjectKey: "sub-hist",
      segments: [segment],
    });
    const response = await inspectionPost(
      makeRequest({ level: "4AM", subjectKey: "sub-hist", onlyApproved: true }),
    );
    expect(response.status).toBe(400);
    const body = (await response.json()) as { error?: string };
    expect(body.error).toContain("معتمدة");
  });
});

describe("ZIP الاحتياطي — صفحات التلاميذ", () => {
  it("يضيف صفحة تلميذ HTML لكل وضعية عند تفعيل الخيار", async () => {
    const segment = Object.keys(SITUATIONS["1AM"]!["sub-hist"]!)[0]!;
    await generateReserveBatch("u1", {
      level: "1AM",
      subjectKey: "sub-hist",
      segments: [segment],
    });

    const response = await zipPost(
      makeRequest({ level: "1AM", subjectKey: "sub-hist", includeStudentPages: true }),
    );
    expect(response.status).toBe(200);

    const zip = await JSZip.loadAsync(Buffer.from(await response.arrayBuffer()));
    const htmlFiles = Object.keys(zip.files).filter((n) => n.endsWith(".html"));
    expect(htmlFiles.length).toBe(4); // صفحة لكل وضعية

    const sample = await zip.files[htmlFiles[0]!]!.async("string");
    expect(sample).toContain("<!DOCTYPE html>");
    expect(sample).toContain("dir=\"rtl\"");
  });

  it("بدون الخيار لا تُضاف صفحات تلاميذ", async () => {
    const segment = Object.keys(SITUATIONS["1AM"]!["sub-hist"]!)[0]!;
    await generateReserveBatch("u1", {
      level: "1AM",
      subjectKey: "sub-hist",
      segments: [segment],
    });
    const response = await zipPost(makeRequest({ level: "1AM", subjectKey: "sub-hist" }));
    expect(response.status).toBe(200);
    const zip = await JSZip.loadAsync(Buffer.from(await response.arrayBuffer()));
    expect(Object.keys(zip.files).filter((n) => n.endsWith(".html")).length).toBe(0);
  });
});

describe("بوابة دورة الحياة في ملف التفتيش (F1)", () => {
  type PlanContentLike = {
    validation?: unknown;
    approval?: unknown;
    meta: { title: string };
    competency: { target: string };
  };

  async function seedMixed(allBlocked = false) {
    const segment = Object.keys(SITUATIONS["2AM"]!["sub-geo"]!)[0]!;
    await generateReserveBatch("u1", {
      level: "2AM",
      subjectKey: "sub-geo",
      segments: [segment],
    });
    const plans = mocks.repo.resources.filter((r) => r.type === "lesson_plan");
    const put = (i: number, validation: unknown, title: string, marker: string) => {
      const c = plans[i]!.content as PlanContentLike;
      c.validation = validation;
      c.approval = { status: "draft" };
      c.meta.title = title;
      c.competency.target = `${c.competency.target || ""} ${marker}`;
    };
    put(0, { state: "needs_review", checkedAt: "2026-01-01T00:00:00Z", issues: ["قضية حجب مميزة F1NRISSUE"], score: 50 }, "مذكرة محجوبة للتحقق F1NR", "F1BODYNR");
    put(1, { state: "draft", checkedAt: "2026-01-01T00:00:00Z", issues: [], score: 90 }, "مذكرة معدلة بعد التحقق F1ED", "F1BODYED");
    if (allBlocked) {
      put(2, { state: "needs_review", checkedAt: "2026-01-01T00:00:00Z", issues: ["قضية حجب"], score: 50 }, "مذكرة محجوبة إضافية F1NR2", "F1BODYNR2");
      put(3, { state: "needs_review", checkedAt: "2026-01-01T00:00:00Z", issues: ["قضية حجب"], score: 50 }, "مذكرة محجوبة إضافية F1NR3", "F1BODYNR3");
    }
  }

  it("النهائي يستبعد مذكرات NR والمعدلة بعد التحقق ويوثّق الاستبعاد دون تسريب أجسامها", async () => {
    await seedMixed();
    const response = await inspectionPost(makeRequest({ level: "2AM", subjectKey: "sub-geo" }));
    expect(response.status).toBe(200);
    expect(response.headers.get("x-inspection-lessons")).toBe("2");
    expect(response.headers.get("x-inspection-excluded")).toBe("2");

    const xml = await docxXml(Buffer.from(await response.arrayBuffer()));
    // أجسام المحجوبات وقضاياهما لا تتسربان إلى الملف النهائي
    expect(xml).not.toContain("F1BODYNR");
    expect(xml).not.toContain("F1BODYED");
    expect(xml).not.toContain("F1NRISSUE");
    // الاستبعاد شفاف بالعنوان وكود البوابة على الغلاف
    expect(xml).toContain("F1NR");
    expect(xml).toContain("F1ED");
    expect(xml).toContain("NEEDS_REVIEW_EXPORT_BLOCKED");
    expect(xml).toContain("EDITED_NOT_REVALIDATED");
  });

  it("طلب المسودة الصريح يضمّن المحجوبات موسومةً بوسم تصدير المسودة داخل كل مذكرة", async () => {
    await seedMixed();
    const response = await inspectionPost(makeRequest({ level: "2AM", subjectKey: "sub-geo", draft: true }));
    expect(response.status).toBe(200);
    expect(response.headers.get("x-inspection-lessons")).toBe("4");
    expect(response.headers.get("x-inspection-excluded")).toBe("0");

    const xml = await docxXml(Buffer.from(await response.arrayBuffer()));
    expect(xml).toContain("F1BODYNR");
    expect(xml).toContain("F1BODYED");
    expect(xml).toContain("تصدير مسودة تحتاج مراجعة");
  });

  it("إذا حُجبت كل المذكرات نهائياً يرفض الطلب دون أي محتوى مذكرة في الاستجابة", async () => {
    await seedMixed(true);
    const response = await inspectionPost(makeRequest({ level: "2AM", subjectKey: "sub-geo" }));
    expect(response.status).toBe(400);
    const body = (await response.json()) as { error?: string };
    expect(body.error).toContain("محجوبة");
    expect(JSON.stringify(body)).not.toContain("F1BODYNR");
  });
});

describe("بوابة سجل التقويم في ملف التفتيش (متابعة مراجعة PR #131)", () => {
  const NR = {
    state: "needs_review",
    checkedAt: "2026-01-01T00:00:00Z",
    issues: ["قضية حجب تقويم F1LOGISSUE"],
    score: 50,
  };

  async function seedValid() {
    const segment = Object.keys(SITUATIONS["2AM"]!["sub-geo"]!)[0]!;
    await generateReserveBatch("u1", {
      level: "2AM",
      subjectKey: "sub-geo",
      segments: [segment],
    });
  }

  /* يحجب أول وثيقة تقويم (NR) ويمنحها عنواناً وتاريخاً مميزين،
     ويضيف وثيقة تقويم سليمة مرافقة في الدرس نفسه للتحقق من بقاء السجل سليماً */
  async function blockFirstAssessment() {
    const logs = mocks.repo.resources.filter(
      (r) => r.type === "assessment" || r.type === "rubric",
    );
    const target = logs[0]!;
    target.title = "تقويم محجوب للتحقق F1LOGNR";
    target.createdAt = "2026-02-03T00:00:00Z";
    const c = target.content as Record<string, unknown>;
    c.validation = NR;
    c.approval = { status: "draft" };
    c.__f1logBodyMarker = "F1LOGBODY";
    const otherTitle = "تقويم سليم للتحقق F1LOGOK";
    await mocks.repo.createResource("u1", {
      lessonId: target.lessonId,
      type: "assessment",
      kind: "formative",
      title: otherTitle,
      content: { title: otherTitle },
      createdAt: "2026-02-04T00:00:00Z",
    });
    return { otherTitle };
  }

  it("النهائي: عنصر سجل تقويم محجوب لا يظهر في السجل ولا يتسرب محتواه — يُوثَّق على الغلاف فقط", async () => {
    await seedValid();
    const { otherTitle } = await blockFirstAssessment();
    const response = await inspectionPost(makeRequest({ level: "2AM", subjectKey: "sub-geo" }));
    expect(response.status).toBe(200);
    expect(response.headers.get("x-inspection-lessons")).toBe("4");
    expect(response.headers.get("x-inspection-excluded")).toBe("1");

    const xml = await docxXml(Buffer.from(await response.arrayBuffer()));
    // العنوان يظهر مرة واحدة فقط: توثيق الاستبعاد على الغلاف — لا في سجل التقويم
    expect(xml.split("F1LOGNR").length - 1).toBe(1);
    // عنوان قسم الاستبعاد محايد: يغطي المذكرات وعناصر سجل التقويم معاً
    expect(xml).toContain("وثيقة محجوبة نهائياً");
    expect(xml).toContain("NEEDS_REVIEW_EXPORT_BLOCKED");
    expect(xml).not.toContain("F1LOGBODY");
    expect(xml).not.toContain("F1LOGISSUE");
    // وثيقة تقويم سليمة أخرى تبقى في السجل كما هي
    expect(xml).toContain(otherTitle);
  });

  it("المسودة: عنصر السجل المحجوب يظهر بالعنوان والنوع فقط — تاريخه يُستبدل بوسم مسودة (حد أدنى للبيانات)", async () => {
    await seedValid();
    await blockFirstAssessment();
    const response = await inspectionPost(
      makeRequest({ level: "2AM", subjectKey: "sub-geo", draft: true }),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("x-inspection-excluded")).toBe("0");

    const xml = await docxXml(Buffer.from(await response.arrayBuffer()));
    expect(xml.split("F1LOGNR").length - 1).toBe(1); // في السجل فقط (لا استبعاد على الغلاف)
    expect(xml).not.toContain("F1LOGBODY"); // السجل لا يعرض أجسام الوثائق أصلاً
    const expectedDate = new Date("2026-02-03T00:00:00Z").toLocaleDateString("ar-DZ");
    expect(xml).not.toContain(expectedDate); // تاريخ العنصر المحجوب لا يُعرَض في وضع المسودة
  });

  it("مذكرة معتمدة من الأستاذ رغم NR تبقى في التصدير النهائي (أسبقية الاعتماد في البوابة)", async () => {
    await seedValid();
    const plan = mocks.repo.resources.find((r) => r.type === "lesson_plan")!;
    const c = plan.content as Record<string, unknown>;
    c.validation = NR;
    c.approval = { status: "approved" };
    const meta = c.meta as Record<string, unknown>;
    meta.title = "مذكرة معتمدة رغم NR F1APPR";
    const comp = c.competency as Record<string, unknown>;
    comp.target = `${comp.target ?? ""} F1APPBODY`;

    const response = await inspectionPost(
      makeRequest({ level: "2AM", subjectKey: "sub-geo", onlyApproved: true }),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("x-inspection-lessons")).toBe("1");
    expect(response.headers.get("x-inspection-excluded")).toBe("0");

    const xml = await docxXml(Buffer.from(await response.arrayBuffer()));
    expect(xml).toContain("F1APPBODY");
  });
});
