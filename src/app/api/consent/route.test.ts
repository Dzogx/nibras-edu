import { describe, expect, it, beforeEach, vi } from "vitest";
import { GET as consentGet, POST as consentPost } from "./route";
import { POST as feedbackPost } from "../feedback/route";
import type { NextRequest } from "next/server";

/* ============================================================
 * موافقة البيتا وملاحظاتها: فوج موسوم فقط، وختمByVersion
 * ============================================================ */

let settings: Record<string, unknown> = {};

vi.mock("@/lib/data", () => ({
  getRepository: async () => ({
    getProfile: async () => ({ id: "u1", settings }),
    updateProfile: async (_id: string, patch: { settings?: Record<string, unknown> }) => {
      if (patch.settings) settings = patch.settings;
      return { id: "u1", settings };
    },
  }),
}));
vi.mock("@/lib/auth/session", () => ({
  requireUser: async () => ({ id: "u1", email: "beta@x.dz" }),
}));

function req(body?: unknown): NextRequest {
  return {
    url: "https://app/api/consent",
    headers: new Headers(),
    json: async () => body ?? null,
  } as unknown as NextRequest;
}

beforeEach(() => {
  settings = {};
});

describe("consent", () => {
  it("غير عضو الفوج: beta=false ولا قبول للموافقة (403)", async () => {
    const g = await consentGet(req());
    expect(g.status).toBe(200);
    const gd = await g.json();
    expect(gd.beta).toBe(false);
    expect(gd.consent).toBeNull();

    const p = await consentPost(req({ accepted: true }));
    expect(p.status).toBe(403);
  });

  it("عضو الفوج: الختم يحفظ النسخة والتاريخ", async () => {
    settings = { beta: true, timetable: { slots: [] } };
    const p = await consentPost(req({ accepted: true }));
    expect(p.status).toBe(200);
    const c = (settings.consent as { version: string; acceptedAt: string; accepted: boolean });
    expect(c.accepted).toBe(true);
    expect(c.version).toMatch(/^\d+\.\d+$/);
    expect(Date.parse(c.acceptedAt)).not.toBeNaN();
    /* الإعدادات القائمة تُمزج لا تُمحى */
    expect(settings.timetable).toEqual({ slots: [] });

    const g = await consentGet(req());
    const gd = await g.json();
    expect(gd.consent.accepted).toBe(true);
  });
});

describe("feedback", () => {
  it("غير عضو الفوج: 403", async () => {
    const r = await feedbackPost(req({ message: "ملاحظة" }));
    expect(r.status).toBe(403);
  });

  it("عضو الفوج: تُضاف الملاحظة والسقف 50", async () => {
    settings = { beta: true, feedback: Array.from({ length: 50 }, (_, i) => ({ at: `t${i}`, message: `ق${i}` })) };
    const r = await feedbackPost(req({ message: "الجديدة", page: "/dashboard" }));
    expect(r.status).toBe(200);
    const fb = settings.feedback as { message: string; page?: string }[];
    expect(fb).toHaveLength(50);
    expect(fb[49]!.message).toBe("الجديدة");
    expect(fb[49]!.page).toBe("/dashboard");
    expect(fb[0]!.message).toBe("ق1");
  });
});
