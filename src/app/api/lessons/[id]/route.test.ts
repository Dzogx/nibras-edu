import { describe, expect, it, vi, beforeEach } from "vitest";
import { PATCH } from "./route";

/* W11/C7 — meta الدرس تُتحقق بمخطط lessonMetaSchema بعد الدمج:
   الحمولة الجزئية المشروعة تعمل، وغير المطابقة تُرفض 400 قبل الكتابة. */

const state = vi.hoisted(() => ({
  lesson: null as Record<string, unknown> | null,
  updates: 0,
}));

vi.mock("@/lib/data", () => ({
  getRepository: async () => ({
    getLesson: async () => state.lesson,
    updateLesson: async (_u: string, _id: string, patch: Record<string, unknown>) => {
      state.updates += 1;
      state.lesson = { ...(state.lesson as Record<string, unknown>), ...patch };
      return state.lesson;
    },
  }),
}));

vi.mock("@/lib/auth/session", () => ({
  requireUser: async () => ({ id: "u1", fullName: "الأستاذ التجريبي" }),
}));

function patchRequest(body: unknown) {
  return { json: async () => body, headers: new Headers() } as unknown as Request;
}

const ctx = { params: Promise.resolve({ id: "lesson-1" }) };

function seedLesson() {
  state.lesson = {
    id: "lesson-1",
    userId: "u1",
    title: "الاستعمار الفرنسي",
    status: "complete",
    meta: {
      country: "الجزائر",
      cycle: "متوسط",
      level: "السنة الرابعة متوسط",
      subject: "التاريخ",
      unit: "الوحدة الأولى",
      sequence: "المقطع الأول",
      domain: "التاريخ الحديث",
      title: "درس الاستعمار",
      durationMin: 60,
    },
  };
  state.updates = 0;
}

beforeEach(() => {
  state.lesson = null;
  state.updates = 0;
});

describe("W11/C7 — التحقق من meta في PATCH الدرس", () => {
  it("meta نصية → 400 بلا كتابة", async () => {
    seedLesson();
    const res = await PATCH(patchRequest({ meta: "abc" }), ctx);
    expect(res.status).toBe(400);
    expect(state.updates).toBe(0);
  });

  it("حقل meta بنوع خاطئ (cycle عدد) → 400 بلا كتابة", async () => {
    seedLesson();
    const res = await PATCH(patchRequest({ meta: { cycle: 123 } }), ctx);
    expect(res.status).toBe(400);
    expect(state.updates).toBe(0);
    expect((state.lesson!.meta as { cycle: string }).cycle).toBe("متوسط");
  });

  it("meta جزئية مشروعة → تُدمج فوق الحالية وتحفظ الحقول الغائبة", async () => {
    seedLesson();
    const res = await PATCH(patchRequest({ meta: { domain: "جغرافيا" } }), ctx);
    expect(res.status).toBe(200);
    const meta = state.lesson!.meta as Record<string, unknown>;
    expect(meta.domain).toBe("جغرافيا");
    expect(meta.cycle).toBe("متوسط");
    expect(meta.sequence).toBe("المقطع الأول");
    expect(meta.title).toBe("درس الاستعمار");
  });
});
