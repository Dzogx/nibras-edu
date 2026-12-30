import { describe, expect, it, vi, beforeEach } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

/* ============================================================
 * اختبار انحدار صفحة الطباعة — الشريط الموحّد (RECOVERY-02 الحل 3 /
 * RECOVERY-03): وسم واحد فقط في كل حالة، عنوان P0 الدقيق عند انطباقه،
 * بلا print:hidden (يُطبع في الـPDF فعلاً)، وdata-print-draft-mark
 * محفوظة عند انطباق P0. المكونات الثقيلة مُخنقة (stub) لأن موضوع
 * الاختبار هو منطق الوسم في الصفحة نفسها لا رسم الورقة.
 * ============================================================ */

const repoMock = vi.hoisted(() => {
  const state = { resources: [] as Record<string, unknown>[] };
  const repo = {
    kind: "local" as const,
    getResource: async (userId: string, type: string, id: string) =>
      state.resources.find((r) => r.userId === userId && r.type === type && r.id === id) ?? null,
    getLesson: async () => null,
    getProfile: async () => ({ settings: {} }),
  };
  return { repo, state, reset: () => { state.resources = []; } };
});

vi.mock("@/lib/data", () => ({ getRepository: async () => repoMock.repo }));
vi.mock("@/lib/auth/session", () => ({
  getSessionUser: async () => ({ id: "teacher-1", firstName: "أستاذ", lastName: "اختبار", wilaya: "", school: "" }),
}));
vi.mock("next/navigation", () => ({
  notFound: () => { throw new Error("notFound"); },
  redirect: () => { throw new Error("redirect"); },
}));
vi.mock("next/font/google", () => ({
  Amiri: () => ({ variable: "amiri-mock", style: { fontFamily: "Amiri" } }),
}));
vi.mock("qrcode", () => ({ default: { toDataURL: async () => "" } }));
vi.mock("@/components/export/print-document", () => ({ PrintDocument: () => null }));
vi.mock("@/components/export/daily-sheet", () => ({ DailySheet: () => null }));
vi.mock("@/components/export/official-memo-sheet", () => ({ OfficialMemoSheet: () => null }));
vi.mock("@/components/export/prep-cards", () => ({ PrepCards: () => null }));
vi.mock("@/components/export/broken-doc-sheet", () => ({ BrokenDocSheet: () => null }));
vi.mock("@/components/export/print-trigger", () => ({ PrintTrigger: () => null }));
vi.mock("@/components/export/backup-variant-button", () => ({ BackupVariantButton: () => null }));
vi.mock("@/components/lesson/mini-icons", () => ({ SheetIcon: () => null, BookIcon: () => null }));

import PrintPage from "./page";
import { DRAFT_BANNER_TEXT, UNAPPROVED_PRINT_MARK } from "@/lib/document-lifecycle";

const genValidated = {
  kind: "exam",
  provenance: { generator: "semester_exam", matchingStatus: "confirmed", sourceTitle: "x", confidence: 1 },
  validation: { state: "validated", checkedAt: "2026-01-01T00:00:00Z", issues: [] as string[], score: 100 },
  approval: { status: "draft" },
};

const genNeedsReview = {
  ...genValidated,
  validation: {
    state: "needs_review",
    checkedAt: "2026-01-01T00:00:00Z",
    issues: ["مجموع النقاط 18 من 20 المطلوبة"],
    score: 55,
  },
};

const genApproved = {
  ...genValidated,
  approval: { status: "approved", approvedAt: "2026-01-02T00:00:00Z" },
};

/* ورقة اختبار بلا نسب توليد (تراثية): لا عنوان P0، لكن NR يستوجب وسم A1 */
const legacyNeedsReview = {
  kind: "exam",
  validation: {
    state: "needs_review",
    checkedAt: "2026-01-01T00:00:00Z",
    issues: ["سؤال بلا جواب"],
    score: 55,
  },
};

async function render(content: unknown): Promise<string> {
  repoMock.state.resources.push({
    id: "res-1", userId: "teacher-1", type: "assessment", kind: "exam",
    title: "ورقة اختبار", content, lessonId: null,
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  });
  const el = await PrintPage({
    params: Promise.resolve({ type: "assessment", id: "res-1" }),
    searchParams: Promise.resolve({}),
  });
  return renderToStaticMarkup(el);
}

const count = (html: string, needle: string) => html.split(needle).length - 1;

beforeEach(() => repoMock.reset());

describe("صفحة الطباعة — وسم موحّد واحد بلا تكرار", () => {
  it("مولّدة متحققة غير معتمدة: عنوان P0 مرة واحدة فقط، بلا نص A1، وبلا إخفاء طباعة", async () => {
    const html = await render(genValidated);
    expect(count(html, UNAPPROVED_PRINT_MARK)).toBe(1);
    expect(count(html, DRAFT_BANNER_TEXT)).toBe(0);
    expect(count(html, "data-print-draft-mark")).toBe(1);
    expect(html).not.toContain("print:hidden");
  });

  it("مولّدة NR غير معتمدة: عنوان P0 الواحد + قضايا NR، بلا شريط A1 ثانٍ وبلا إخفاء", async () => {
    const html = await render(genNeedsReview);
    expect(count(html, UNAPPROVED_PRINT_MARK)).toBe(1);
    expect(count(html, DRAFT_BANNER_TEXT)).toBe(0);
    expect(count(html, "data-print-draft-mark")).toBe(1);
    expect(html).toContain("مجموع النقاط 18 من 20 المطلوبة");
    expect(html).not.toContain("print:hidden");
  });

  it("معتمدة من الأستاذ: لا وسم إطلاقاً (لا حجب غير مستحق)", async () => {
    const html = await render(genApproved);
    expect(count(html, UNAPPROVED_PRINT_MARK)).toBe(0);
    expect(count(html, DRAFT_BANNER_TEXT)).toBe(0);
    expect(count(html, "data-print-draft-mark")).toBe(0);
  });

  it("تراثية NR بلا نسب: وسم A1 مرة واحدة مع القضية، بلا سمة P0 وبلا إخفاء طباعة", async () => {
    const html = await render(legacyNeedsReview);
    expect(count(html, DRAFT_BANNER_TEXT)).toBe(1);
    expect(count(html, UNAPPROVED_PRINT_MARK)).toBe(0);
    expect(count(html, "data-print-draft-mark")).toBe(0);
    expect(html).toContain("سؤال بلا جواب");
    expect(html).not.toContain("print:hidden");
  });

  it("W3 — detector نظيفة غير معتمدة (مختومة): عنوان عدم اعتماد واحد وبلا إخفاء طباعة", async () => {
    const content = {
      kind: "exam",
      paperSource: "detector",
      provenance: { generator: "detector", model: "semester-paper-engine", generatedAt: "2026-01-01T00:00:00Z" },
      approval: { status: "draft" },
      questions: [],
    };
    const html = await render(content);
    expect(count(html, UNAPPROVED_PRINT_MARK)).toBe(1);
    expect(count(html, DRAFT_BANNER_TEXT)).toBe(0);
    expect(count(html, "data-print-draft-mark")).toBe(1);
    expect(html).not.toContain("print:hidden");
  });

  it("W3 — detector قديمة بـpaperSource فقط غير معتمدة: عنوان عدم اعتماد واحد", async () => {
    const content = {
      kind: "exam",
      paperSource: "detector",
      approval: { status: "draft" },
      questions: [],
    };
    const html = await render(content);
    expect(count(html, UNAPPROVED_PRINT_MARK)).toBe(1);
    expect(count(html, "data-print-draft-mark")).toBe(1);
  });

  it("W3 — detector معتمدة: بلا عنوان عدم اعتماد", async () => {
    const content = {
      kind: "exam",
      paperSource: "detector",
      provenance: { generator: "detector", model: "semester-paper-engine", generatedAt: "2026-01-01T00:00:00Z" },
      approval: { status: "approved", approvedAt: "2026-01-02T00:00:00Z" },
      questions: [],
    };
    const html = await render(content);
    expect(count(html, UNAPPROVED_PRINT_MARK)).toBe(0);
    expect(count(html, "data-print-draft-mark")).toBe(0);
  });
});
