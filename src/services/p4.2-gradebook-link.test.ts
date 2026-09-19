import { describe, expect, it, vi, beforeEach } from "vitest";

/* ============================================================
 * P4.2 — اختبارات سلوكية: ربط دفتر التنقيط بالتقويم المصدر
 * العمود يعرف من أي تقويم جاءت نتائجه (assessmentId) —
 * للأعمدة ذات المصدر الواحد فقط (فرض/اختبار فصلي).
 * ============================================================ */

const repoMock = vi.hoisted(() => {
  const state = { gradebooks: [] as Record<string, unknown>[] };
  const repo = {
    kind: "local" as const,
    getGradebook: async (userId: string, id: string) =>
      state.gradebooks.find((g) => g.userId === userId && g.id === id) ?? null,
    updateGradebook: async (userId: string, id: string, patch: Record<string, unknown>) => {
      const g = state.gradebooks.find((x) => x.userId === userId && x.id === id);
      if (!g) return null;
      Object.assign(g, patch);
      return g;
    },
  };
  return { repo, state, reset: () => { state.gradebooks = []; } };
});

vi.mock("@/lib/data", () => ({ getRepository: async () => repoMock.repo }));
vi.mock("@/lib/auth/session", () => ({
  requireUser: async () => ({ id: "gb-user", fullName: "أستاذ" }),
  UnauthorizedError: class extends Error {},
}));

import { POST as bulkPOST } from "@/app/api/gradebooks/[id]/bulk/route";
import {
  markColumnSchema,
  normalizeGradebookContent,
  defaultColumns,
  type GradebookContent,
} from "@/schemas/gradebook";

function seedGradebook(content?: Partial<GradebookContent>) {
  const gradebook = {
    id: "gb-1",
    userId: "gb-user",
    className: "4/1",
    level: "4AM",
    semester: 1,
    content: content ?? undefined,
    updatedAt: new Date().toISOString(),
  };
  repoMock.state.gradebooks.push(gradebook);
  return gradebook;
}

function makeBody(body: Record<string, unknown>): Request {
  return new Request("https://app/api/gradebooks/gb-1/bulk", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

async function post(body: Record<string, unknown>) {
  const res = await bulkPOST(makeBody(body), { params: Promise.resolve({ id: "gb-1" }) } as never);
  return { status: res.status, body: (await res.json()) as Record<string, unknown> };
}

function columns(): GradebookContent["columns"] {
  return (repoMock.state.gradebooks[0]!.content as GradebookContent).columns;
}

/** عمود الدفعة = آخر عمود من الصنف (normalize يستكمل الأعمدة الرسمية افتراضيًا) */
function lastColumnOf(kind: string): GradebookContent["columns"][number] {
  const list = columns().filter((c) => c.kind === kind);
  return list[list.length - 1]!;
}

function devoirEntries() {
  return [
    { studentName: "أحمد بن يوسف", score: 14 },
    { studentName: "سارة عمراني", score: 16 },
  ];
}

describe("P4.2 — ربط العمود بالتقويم المصدر (bulk route)", () => {
  beforeEach(() => repoMock.reset());

  it("1. فرض + assessmentId ← عمود فرض جديد مرتبط بالتقويم", async () => {
    seedGradebook();
    const { status, body } = await post({
      kind: "devoir",
      label: "الفرض الأول — الثورة",
      assessmentId: "asmt-99",
      entries: devoirEntries(),
    });
    expect(status).toBe(200);
    expect(body.linkedToAssessment).toBe(true);
    const col = lastColumnOf("devoir");
    expect(col.assessmentId).toBe("asmt-99");
    expect(col.label).toBe("الفرض الأول — الثورة");
  });

  it("2. فرض بلا assessmentId (توافق خلفي) ← عمود بلا رابط وسلوك التسجيل سليم", async () => {
    seedGradebook();
    const { status, body } = await post({
      kind: "devoir",
      entries: devoirEntries(),
    });
    expect(status).toBe(200);
    expect(body.linkedToAssessment).toBe(false);
    expect(body.recorded).toBe(2);
    const col = lastColumnOf("devoir");
    expect(col.assessmentId).toBeUndefined();
    expect(col.label).toBe("فرض 2");
  });

  it("3. النقاط ما تزال تُسجل كما قبل (لا انحدار في التسجيل)", async () => {
    seedGradebook();
    await post({ kind: "devoir", assessmentId: "asmt-1", entries: devoirEntries() });
    const content = repoMock.state.gradebooks[0]!.content as GradebookContent;
    const col = lastColumnOf("devoir");
    const ahmed = content.students.find((s) => s.name === "أحمد بن يوسف");
    expect(ahmed!.marks[col.id]).toBe(14);
  });

  it("4. عمود تجميعي (الواجبات) لا يُربط بتقويم واحد — مصدره متعدد", async () => {
    seedGradebook();
    const { body } = await post({
      kind: "homework",
      assessmentId: "asmt-77",
      entries: [
        { studentName: "أحمد بن يوسف", score: 4 },
        { studentName: "سارة عمراني", score: 5 },
      ],
    });
    expect(body.linkedToAssessment).toBe(false);
    const col = columns().find((c) => c.kind === "homework")!;
    expect(col.assessmentId).toBeUndefined();
  });

  it("5. عمود الاختبار الفصلي الموجود يُعاد ربطه بآخر تقويم تحصيلي", async () => {
    seedGradebook();
    const first = await post({
      kind: "assessment",
      assessmentId: "exam-1",
      entries: devoirEntries(),
    });
    expect(first.body.linkedToAssessment).toBe(true);
    let col = columns().find((c) => c.kind === "assessment")!;
    expect(col.assessmentId).toBe("exam-1");
    /* الفصل نفسه — تقويم تحصيلي جديد يتبعه العمود */
    await post({ kind: "assessment", assessmentId: "exam-2", entries: devoirEntries() });
    col = columns().find((c) => c.kind === "assessment")!;
    expect(col.assessmentId).toBe("exam-2");
    /* عمود واحد فقط — لا تكرار */
    expect(columns().filter((c) => c.kind === "assessment")).toHaveLength(1);
  });

  it("6. عمود رسمي ناقص يُنشأ مرتبطًا إذا جاء assessmentId", async () => {
    /* دفتر قديم بلا عمود assessment إطلاقًا */
    seedGradebook({
      columns: [{ id: "c1", kind: "discipline", label: "الانضباط" }],
      students: [],
    });
    const { body } = await post({
      kind: "assessment",
      assessmentId: "exam-9",
      entries: [{ studentName: "كريم", score: 12 }],
    });
    expect(body.linkedToAssessment).toBe(true);
    const col = columns().find((c) => c.kind === "assessment")!;
    expect(col.assessmentId).toBe("exam-9");
  });

  it("7. أسماء مكررة (بصيغتين للمسافات) ← آخر قيمة + إضافة الجدد", async () => {
    seedGradebook();
    const { body } = await post({
      kind: "devoir",
      assessmentId: "asmt-3",
      entries: [
        { studentName: "أحمد   بن يوسف", score: 10 },
        { studentName: "أحمد بن يوسف", score: 15 },
      ],
    });
    expect(body.recorded).toBe(1);
    const content = repoMock.state.gradebooks[0]!.content as GradebookContent;
    const col = lastColumnOf("devoir");
    expect(content.students.find((s) => s.name === "أحمد بن يوسف")!.marks[col.id]).toBe(15);
  });

  it("8. درفتر مستخدم آخر ← 404 (تفويض)", async () => {
    seedGradebook();
    repoMock.state.gradebooks[0]!.userId = "غيره";
    const { status } = await post({ kind: "devoir", entries: devoirEntries() });
    expect(status).toBe(404);
  });
});

describe("P4.2 — مخطط الدفتر (توافق خلفي للربط)", () => {
  it("9. markColumnSchema يقبل الأعمدة القديمة بلا assessmentId", () => {
    const parsed = markColumnSchema.safeParse({ id: "c1", kind: "devoir", label: "الفرض الكتابي" });
    expect(parsed.success).toBe(true);
    expect(parsed.success && parsed.data.assessmentId).toBeUndefined();
  });

  it("10. markColumnSchema يقبل الربط الجديد ويرفض المعرف الفارغ", () => {
    expect(
      markColumnSchema.safeParse({ id: "c1", kind: "devoir", label: "فرض", assessmentId: "asmt-1" }).success,
    ).toBe(true);
    expect(
      markColumnSchema.safeParse({ id: "c1", kind: "devoir", label: "فرض", assessmentId: "" }).success,
    ).toBe(false);
  });

  it("11. normalizeGradebookContent يحافظ على assessmentId (لا يضيع عند الترقية)", () => {
    const normalized = normalizeGradebookContent({
      columns: [
        { id: "c1", kind: "devoir", label: "الفرض الأول", assessmentId: "asmt-5" },
        { id: "c2", kind: "discipline", label: "الانضباط" },
      ],
      students: [],
    });
    const col = normalized.columns.find((c) => c.id === "c1")!;
    expect(col.assessmentId).toBe("asmt-5");
  });

  it("12. defaultColumns (الأعمدة الرسمية) بلا ربط — تُربط عند أول تسجيل جماعي", () => {
    for (const col of defaultColumns()) {
      expect(col.assessmentId).toBeUndefined();
    }
  });
});
