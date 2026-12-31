import { describe, expect, it, vi, beforeEach } from "vitest";
import { POST } from "./route";

/* W11/C8 — استرجاع النسخ يعبر تنقية PATCH نفسها: لا اعتماد مزوّر
   ولا محتوى مشوّه من لقطة تاريخية، والاسترجاع المشروع يبقى يعمل. */

const state = vi.hoisted(() => ({
  resource: null as Record<string, unknown> | null,
  versions: [] as { version: number; snapshot: unknown }[],
  added: [] as unknown[],
  updates: 0,
}));

vi.mock("@/lib/data", () => ({
  getRepository: async () => ({
    getResource: async () => state.resource,
    listVersions: async () => state.versions,
    addVersion: async (_u: string, _t: string, _id: string, content: unknown) => {
      state.added.push(content);
    },
    updateResource: async (_u: string, _t: string, _id: string, patch: Record<string, unknown>) => {
      state.updates += 1;
      state.resource = { ...(state.resource as Record<string, unknown>), ...patch };
      return state.resource;
    },
  }),
}));

vi.mock("@/lib/auth/session", () => ({
  requireUser: async () => ({ id: "u1", fullName: "الأستاذ التجريبي" }),
}));

function restoreRequest() {
  return { json: async () => ({ version: 1 }), headers: new Headers() } as unknown as Request;
}

const ctx = { params: Promise.resolve({ type: "assessment", id: "exam-1" }) };

function currentContent(): Record<string, unknown> {
  return {
    kind: "exam",
    title: "اختبار حالي",
    instructions: "",
    questions: [{ type: "short", text: "سؤال حالي سليم", points: 2 }],
    totalPoints: 2,
    durationMin: 20,
    approval: { status: "draft" },
    paperSource: "detector",
    provenance: { generator: "detector", model: "engine-1" },
    meta_info: { provider: "detector", model: "engine-1" },
  };
}

function seed(snapshot: unknown) {
  state.resource = {
    id: "exam-1", userId: "u1", type: "assessment", kind: "exam",
    title: "اختبار", content: currentContent(), version: 3,
  };
  state.versions = [{ version: 1, snapshot }];
  state.added = [];
  state.updates = 0;
}

function savedContent(): Record<string, unknown> {
  return (state.resource as { content: Record<string, unknown> }).content;
}

beforeEach(() => {
  state.resource = null;
  state.versions = [];
  state.added = [];
  state.updates = 0;
});

describe("W11/C8 — استرجاع النسخ بعد التنقية الخادمية", () => {
  it("نسخة باعتماد مزوّر وحقول مسمومة → تُستعاد مسودةً بحقول الحالي السلطوية وإشعار واضح", async () => {
    seed({
      ...currentContent(),
      questions: [{ type: "short", text: "سؤال النسخة", points: 2 }],
      approval: { status: "approved", approvedAt: "2026-01-01T00:00:00Z" },
      provenance: { generator: "exam", model: "evil" },
      paperSource: "ai",
      kind: "formative",
      validation: { state: "validated", score: 100, issues: [] },
    });
    const res = await POST(restoreRequest(), ctx);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { notice?: string };
    const after = savedContent();
    expect((after.approval as { status: string }).status).toBe("draft");
    expect((after.validation as { state?: string } | undefined)?.state).not.toBe("validated");
    expect((after.provenance as { generator: string }).generator).toBe("detector");
    expect(after.paperSource).toBe("detector");
    expect(after.kind).toBe("exam");
    expect((after.questions as { text: string }[])[0]?.text).toBe("سؤال النسخة");
    expect(typeof body.notice).toBe("string");
    expect(body.notice!.length).toBeGreaterThan(0);
  });

  it("نسخة مشوّهة البنية (أسئلة فارغة) → 400 بلا كتابة ولا لقطة للحالة الحالية", async () => {
    seed({ ...currentContent(), questions: [] });
    const res = await POST(restoreRequest(), ctx);
    expect(res.status).toBe(400);
    expect(state.updates).toBe(0);
    expect(state.added).toHaveLength(0);
    expect((savedContent().questions as unknown[]).length).toBe(1);
  });

  it("استرجاع مشروع لنسخة أقدم سليمة مسودة → يعمل كما كان", async () => {
    seed({
      ...currentContent(),
      title: "عنوان أقدم",
      questions: [{ type: "short", text: "سؤال أقدم", points: 2 }],
      approval: { status: "draft" },
    });
    const res = await POST(restoreRequest(), ctx);
    expect(res.status).toBe(200);
    expect((savedContent().questions as { text: string }[])[0]?.text).toBe("سؤال أقدم");
    expect((savedContent().approval as { status: string }).status).toBe("draft");
    expect(state.added).toHaveLength(1);
  });
});
