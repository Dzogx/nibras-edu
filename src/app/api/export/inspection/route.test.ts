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
