import { describe, expect, it, vi, beforeEach } from "vitest";
import type { NextRequest } from "next/server";

/* ============================================================
 * أدوات القسم اليومية — ذكّرني + الحضور + المقاعد + Excel
 * ============================================================ */

const mocks = vi.hoisted(() => ({
  getGradebook: vi.fn(),
  updateGradebook: vi.fn(),
}));

vi.mock("@/lib/data", () => ({
  getRepository: async () => ({
    getGradebook: mocks.getGradebook,
    updateGradebook: mocks.updateGradebook,
  }),
}));
vi.mock("@/lib/auth/session", () => ({
  requireUser: async () => ({ id: "u1", fullName: "تجريبي" }),
}));

import { gradebookContentSchema } from "@/schemas/gradebook";
import { POST as remindersPost } from "@/app/api/gradebooks/[id]/reminders/route";
import { GET as exportGet } from "@/app/api/gradebooks/[id]/export/route";

function gradebookFixture() {
  return {
    id: "g1",
    userId: "u1",
    className: "4/1",
    level: "4AM",
    semester: 1 as const,
    /* محتوى قديم بلا الحقول الجديدة — التوافق الخلفي */
    content: {
      columns: [{ id: "c1", kind: "discipline" as const, label: "الانضباط" }],
      students: [
        { id: "s1", name: "بن يوسف كريم", marks: { c1: 4 } },
        { id: "s2", name: "حمدي سارة", marks: {} },
      ],
      months: {},
    },
    createdAt: "",
    updatedAt: "",
  };
}

function makeRequest(body?: unknown): NextRequest {
  return {
    url: "https://app/api",
    headers: new Headers(),
    json: async () => body ?? {},
  } as unknown as NextRequest;
}

const PARAMS = Promise.resolve({ id: "g1" });

describe("التوافق الخلفي للمخطط", () => {
  it("المحتوى القديم بلا الحقول الجديدة يُحلَّل بالقيم الافتراضية", () => {
    const parsed = gradebookContentSchema.parse({
      columns: [],
      students: [],
      months: {},
    });
    expect(parsed.reminders).toEqual([]);
    expect(parsed.attendance).toEqual({});
    expect(parsed.seating).toEqual({ rows: 4, cols: 5, seats: {} });
  });

  it("المحتوى الكامل بالحقول الجديدة يُحلَّل كما هو", () => {
    const parsed = gradebookContentSchema.parse({
      columns: [],
      students: [],
      months: {},
      reminders: [{ id: "r1", studentId: "s1", note: "نسيان الأدوات", dueDate: "2026-09-10", status: "open" }],
      attendance: { "2026-09-09": { s1: "absent" } },
      seating: { rows: 3, cols: 4, seats: { "1-1": "s1" } },
    });
    expect(parsed.reminders).toHaveLength(1);
    expect(parsed.seating.rows).toBe(3);
  });
});

describe("مسار التذكيرات", () => {
  beforeEach(() => {
    mocks.getGradebook.mockReset().mockResolvedValue(gradebookFixture());
    mocks.updateGradebook.mockReset().mockResolvedValue(true);
  });

  it("إضافة تذكير على دفتر قديم البنية", async () => {
    const res = await remindersPost(makeRequest({
      action: "add", studentId: "s1", note: "عدم إنجاز الواجب", dueDate: "2026-09-10",
    }), { params: PARAMS });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.reminders).toHaveLength(1);
    expect(body.reminders[0].note).toContain("الواجب");
    /* حُفظ مع كل الحقول القديمة سليمة */
    const call = mocks.updateGradebook.mock.calls[0]!;
    const saved = (call[2] ?? call[1]) as { content: { students: unknown[]; columns: unknown[] } };
    const content = (saved as { content?: typeof saved }).content ?? saved;
    expect(content.students).toHaveLength(2);
    expect(content.columns).toHaveLength(1);
  });

  it("تبديل حالة تذكير (تم) وحذفه", async () => {
    const withReminder = gradebookFixture();
    (withReminder.content as { reminders?: unknown[] }).reminders = [
      { id: "r1", studentId: "s1", note: "اختبار", dueDate: "2026-09-10", status: "open" },
    ];
    mocks.getGradebook.mockResolvedValue(withReminder);

    const toggle = await remindersPost(makeRequest({ action: "toggle", reminderId: "r1" }), { params: PARAMS });
    expect(((await toggle.json()).reminders)[0].status).toBe("done");

    const del = await remindersPost(makeRequest({ action: "delete", reminderId: "r1" }), { params: PARAMS });
    expect((await del.json()).reminders).toHaveLength(0);
  });

  it("يرفض تذكيرًا بلا معرّف عند التبديل", async () => {
    const res = await remindersPost(makeRequest({ action: "toggle" }), { params: PARAMS });
    expect(res.status).toBe(400);
  });
});

describe("تصدير Excel", () => {
  it("يرجع ملف xlsx سليم (PK) بأوراق النقاط والاستيفائي", async () => {
    const gb = gradebookFixture();
    gb.content.months = {
      "2026-10": { entries: { s1: { discipline: 4, tools: 5, participation: 3, homework: 4 } } },
    };
    mocks.getGradebook.mockResolvedValue(gb);

    const res = await exportGet(makeRequest(), { params: PARAMS });
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("spreadsheetml");

    const buffer = Buffer.from(await res.arrayBuffer());
    expect(buffer.subarray(0, 2).toString()).toBe("PK");

    /* التحقق من المحتوى: فك الضغط والبحث في الأوراق */
    const XLSX = await import("xlsx");
    const wb = XLSX.read(buffer, { type: "buffer" });
    expect(wb.SheetNames).toContain("كشف النقاط");
    expect(wb.SheetNames).toContain("الاستيفائي الشهري");
    const sheet = wb.Sheets["كشف النقاط"]!;
    const text = XLSX.utils.sheet_to_csv(sheet);
    expect(text).toContain("بن يوسف كريم");
    expect(text).toContain("الانضباط");
  });
});
