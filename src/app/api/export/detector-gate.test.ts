import { describe, expect, it, vi, beforeEach } from "vitest";
import JSZip from "jszip";
import { GET as docxGet } from "./docx/[type]/[id]/route";
import { GET as pdfGet } from "./pdf/[type]/[id]/route";
import { GET as texGet } from "./tex/[type]/[id]/route";
import { DRAFT_BANNER_TEXT } from "@/lib/document-lifecycle";

/* ============================================================
 * W3 — منافذ التصدير ترفض النهائي لورقة detector غير المعتمدة
 * (جديدة مختومة وقديمة بـpaperSource)، وتسمح بمسودة موسومة
 * بطلب صريح، وتسمح بالنهائي بعد الاعتماد.
 * ============================================================ */

const state = vi.hoisted(() => ({
  resources: new Map<string, Record<string, unknown>>(),
}));

vi.mock("@/lib/data", () => ({
  getRepository: async () => ({
    getResource: async (_u: string, _t: string, id: string) => state.resources.get(id) ?? null,
    getLesson: async () => null,
    updateResource: async (_u: string, _t: string, id: string, patch: Record<string, unknown>) => {
      const current = state.resources.get(id) as Record<string, unknown>;
      const next = { ...current, ...patch };
      state.resources.set(id, next);
      return next;
    },
  }),
}));

vi.mock("@/lib/auth/session", () => ({
  requireUser: async () => ({ id: "u1", fullName: "الأستاذ التجريبي" }),
}));

const question = (id: string, text: string, points: number) => ({
  id,
  type: "short",
  text,
  points,
  answer: "إجابة نموذجية",
  bloom: "understand",
  difficulty: "medium",
});

function examContent(extra: Record<string, unknown>) {
  return {
    kind: "exam",
    title: "اختبار الفصل الأول",
    instructions: "أجب عن كل الأسئلة",
    questions: [question("q1", "عرّف مفهوم الحضارة", 10), question("q2", "اذكر أسباب الحدث", 10)],
    totalPoints: 20,
    durationMin: 90,
    meta_info: {},
    ...extra,
  };
}

const stampedUnapproved = examContent({
  paperSource: "detector",
  provenance: { generator: "detector", model: "semester-paper-engine", generatedAt: "2026-01-01T00:00:00Z" },
  approval: { status: "draft" },
});
const oldUnapproved = examContent({
  paperSource: "detector",
  approval: { status: "draft" },
});
const stampedApproved = examContent({
  paperSource: "detector",
  provenance: { generator: "detector", model: "semester-paper-engine", generatedAt: "2026-01-01T00:00:00Z" },
  approval: { status: "approved", approvedAt: "2026-01-02T00:00:00Z" },
});

function seed() {
  state.resources.clear();
  for (const [id, content] of [
    ["det-new", stampedUnapproved],
    ["det-old", oldUnapproved],
    ["det-approved", stampedApproved],
  ] as const) {
    state.resources.set(id, {
      id, userId: "u1", type: "assessment", kind: "exam",
      title: "اختبار الفصل الأول", content, lessonId: null,
      version: 1, createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z",
    });
  }
}

beforeEach(seed);

const ctxFor = (id: string) => ({ params: Promise.resolve({ type: "assessment", id }) });
const reqFor = (path: string) =>
  ({ url: `http://localhost${path}`, headers: new Headers() }) as unknown as Request;

describe("W3 — DOCX", () => {
  it("detector نظيفة غير معتمدة بلا draft → 403 APPROVAL_REQUIRED", async () => {
    const res = await docxGet(reqFor("/api/export/docx/assessment/det-new"), ctxFor("det-new"));
    expect(res.status).toBe(403);
    const body = JSON.parse(await res.text()) as { code?: string };
    expect(body.code).toBe("APPROVAL_REQUIRED_FOR_FINAL_EXPORT");
  });

  it("قديمة بلا provenance بلا draft → 403 أيضًا", async () => {
    const res = await docxGet(reqFor("/api/export/docx/assessment/det-old"), ctxFor("det-old"));
    expect(res.status).toBe(403);
  });

  it("بطلب مسودة صريح → 200 وملف DOCX يحمل وسم المسودة", async () => {
    const res = await docxGet(reqFor("/api/export/docx/assessment/det-new?draft=1"), ctxFor("det-new"));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("wordprocessingml");
    const zip = await JSZip.loadAsync(Buffer.from(await res.arrayBuffer()));
    const xml = await zip.file("word/document.xml")?.async("string");
    expect(xml).toContain("مسودة");
  });

  it("معتمدة → 200 نهائي بلا draft", async () => {
    const res = await docxGet(reqFor("/api/export/docx/assessment/det-approved"), ctxFor("det-approved"));
    expect(res.status).toBe(200);
  });
});

describe("W3 — PDF (إعادة توجيه للطباعة)", () => {
  it("غير معتمدة بلا draft → 403 لا توجيه", async () => {
    const res = await pdfGet(reqFor("/api/export/pdf/assessment/det-new"), ctxFor("det-new"));
    expect(res.status).toBe(403);
    const body = JSON.parse(await res.text()) as { code?: string };
    expect(body.code).toBe("APPROVAL_REQUIRED_FOR_FINAL_EXPORT");
  });

  it("بطلب مسودة → توجيه لصفحة الطباعة مع draft=1 محفوظ", async () => {
    const res = await pdfGet(reqFor("/api/export/pdf/assessment/det-new?draft=1"), ctxFor("det-new"));
    expect(res.status).toBe(302);
    const location = res.headers.get("location") ?? "";
    expect(location).toContain("/print/assessment/det-new");
    expect(location).toContain("draft=1");
  });

  it("معتمدة → توجيه بلا معامل مسودة", async () => {
    const res = await pdfGet(reqFor("/api/export/pdf/assessment/det-approved"), ctxFor("det-approved"));
    expect(res.status).toBe(302);
    expect(res.headers.get("location") ?? "").not.toContain("draft=1");
  });
});

describe("W3 — TeX", () => {
  it("غير معتمدة بلا draft → 403", async () => {
    const res = await texGet(reqFor("/api/export/tex/assessment/det-old"), ctxFor("det-old"));
    expect(res.status).toBe(403);
  });

  it("بطلب مسودة → 200 والنص يحمل شريط المسودة", async () => {
    const res = await texGet(reqFor("/api/export/tex/assessment/det-new?draft=1"), ctxFor("det-new"));
    expect(res.status).toBe(200);
    expect(await res.text()).toContain(DRAFT_BANNER_TEXT);
  });

  it("معتمدة → 200 بلا شريط مسودة", async () => {
    const res = await texGet(reqFor("/api/export/tex/assessment/det-approved"), ctxFor("det-approved"));
    expect(res.status).toBe(200);
    expect(await res.text()).not.toContain(DRAFT_BANNER_TEXT);
  });
});
