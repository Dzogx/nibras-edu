import { describe, expect, it, vi, beforeEach } from "vitest";
import JSZip from "jszip";
import { POST as zipPost } from "./route";
import { generateReserveBatch } from "@/services/reserve";
import { SITUATIONS } from "@/data/situations";
import type { NextRequest } from "next/server";

/* ============================================================
 * تصدير ZIP — اختبار تكاملي: توليد دفعة ثم تصديرها وفكّ الضغط
 * ============================================================ */

/* مستودع وهمي كامل (دروس + موارد) */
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
    listResources: async (_u: string, filters?: { lessonId?: string }) =>
      resources.filter((r) => !filters?.lessonId || r.lessonId === filters.lessonId),
    logGeneration: async () => undefined,
  };
}

const mocks = vi.hoisted(() => ({ repo: makeRepo() }));

vi.mock("@/lib/data", () => ({
  getRepository: async () => mocks.repo,
}));
vi.mock("@/lib/auth/session", () => ({
  requireUser: async () => ({ id: "u1", email: "t@t.dz" }),
}));

beforeEach(() => {
  mocks.repo = makeRepo();
});

function makeRequest(body: unknown): NextRequest {
  return {
    json: async () => body,
    headers: new Headers(),
  } as unknown as NextRequest;
}

describe("تصدير ZIP — الاحتياطي التربوي", () => {
  it("يولّد مذكرة وبطاقة لكل وضعية ثم يصدّرهما ZIP سليمًا قابلًا للفك", async () => {
    /* 1) توليد مقطع كامل (4 وضعيات × مذكرة + بطاقة) */
    const segment = Object.keys(SITUATIONS["4AM"]!["sub-hist"]!)[0]!;
    const batch = await generateReserveBatch("u1", {
      level: "4AM",
      subjectKey: "sub-hist",
      segments: [segment],
    });
    expect(batch.created.length).toBe(4);

    /* 2) تصدير ZIP */
    const response = await zipPost(makeRequest({ level: "4AM", subjectKey: "sub-hist" }));
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/zip");
    const disposition = response.headers.get("content-disposition") ?? "";
    expect(disposition).toContain("attachment");

    /* 3) فك الضغط والتحقق من البنية */
    const buffer = Buffer.from(await response.arrayBuffer());
    expect(buffer.length).toBeGreaterThan(5000); // ليس ملفًا فارغًا

    const zip = await JSZip.loadAsync(buffer);
    const names = Object.keys(zip.files);
    expect(names.some((n) => n.includes("نبراس-الاحتياطي-التربوي"))).toBe(true);
    expect(names.some((n) => n.includes("اقرأني.txt"))).toBe(true);

    /* مجلد المقطع يحوي 9 ملفات DOCX (4 مذكرات + 4 بطاقات + التقويم التحصيلي) */
    const segmentFolder = names.find((n) => n.includes(segment))?.split("/")[1] ?? "";
    const docxInSegment = names.filter(
      (n) => n.includes(segmentFolder) && n.endsWith(".docx"),
    );
    expect(docxInSegment.length).toBe(9);
    expect(docxInSegment.some((n) => n.includes("تحصيلي"))).toBe(true);

    /* كل DOCX توقيع صحيح (PK) */
    for (const name of docxInSegment) {
      const file = await zip.files[name]!.async("nodebuffer");
      expect(file.subarray(0, 2).toString()).toBe("PK");
    }

    /* 4) الملفات موسومة بالترقيم 01..04 */
    const prefixes = new Set(docxInSegment.map((n) => n.split("/")[2]?.slice(0, 2)));
    for (const p of ["01", "02", "03", "04"]) expect(prefixes.has(p)).toBe(true);
  });

  it("يرفض بلطف عندما لا يوجد احتياطي مجهّز", async () => {
    const response = await zipPost(makeRequest({ level: "2AM", subjectKey: "sub-geo" }));
    expect(response.status).toBe(400);
    const body = (await response.json()) as { error?: string };
    expect(body.error).toContain("لا يوجد احتياطي");
  });
});
