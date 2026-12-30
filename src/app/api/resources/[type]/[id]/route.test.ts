import { describe, expect, it, vi, beforeEach } from "vitest";
import { PATCH } from "./route";
import { buildDeterministicPaper } from "@/services/semester-paper-engine";
import { SITUATIONS } from "@/data/situations";
import type { TaughtSituation } from "@/prompts/semester-exam";

/* ============================================================
 * W3 — اعتماد ورقة detector يمر بإعادة التحقق الصارمة الخادمية
 * (approval-revalidation) لا بالاعتماد العام الصامت — للنسخة
 * المختومة provenance وللقديمة الحاملة paperSource فقط.
 * ============================================================ */

type RawSituation = { title: string; integration?: boolean };

function officialSituations(levelShort: string, subjectId: string, semester: 1 | 2 | 3, subject: string): TaughtSituation[] {
  const tree = (SITUATIONS as unknown as Record<string, Record<string, Record<string, RawSituation[]>>>)[levelShort]?.[subjectId] ?? {};
  const segment = Object.keys(tree)[semester - 1] ?? "";
  return (tree[segment] ?? [])
    .filter((s) => !s.integration)
    .map((s) => ({ title: s.title, segment, subject, competency: "" }));
}

function detectorContent(stamped: boolean): Record<string, unknown> {
  const { paper } = buildDeterministicPaper({
    level: "السنة الرابعة متوسط",
    subject: "التاريخ",
    semester: 2,
    examKind: "semester",
    situations: officialSituations("4AM", "sub-hist", 2, "التاريخ"),
  });
  expect(paper).not.toBeNull();
  const p = paper!.paper;
  return {
    kind: "exam",
    title: p.title,
    instructions: "",
    questions: p.questions,
    totalPoints: p.totalPoints,
    durationMin: p.durationMin,
    examMeta: p.examMeta,
    situationsUsed: p.situationsUsed,
    notes: p.notes,
    approval: { status: "draft" },
    paperSource: "detector",
    ...(stamped
      ? { provenance: { generator: "detector", model: "semester-paper-engine", generatedAt: "2026-01-01T00:00:00Z" } }
      : {}),
  };
}

const state = vi.hoisted(() => ({
  resource: null as Record<string, unknown> | null,
  versions: [] as unknown[],
}));

vi.mock("@/lib/data", () => ({
  getRepository: async () => ({
    getResource: async () => state.resource,
    addVersion: async (_u: string, _t: string, _id: string, content: unknown) => {
      state.versions.push(content);
    },
    updateResource: async (_u: string, _t: string, _id: string, patch: Record<string, unknown>) => {
      state.resource = { ...(state.resource as Record<string, unknown>), ...patch };
      return state.resource;
    },
  }),
}));

vi.mock("@/lib/auth/session", () => ({
  requireUser: async () => ({ id: "u1", fullName: "الأستاذ التجريبي" }),
}));

function patchRequest(body: unknown) {
  return { json: async () => body, headers: new Headers() } as unknown as Request;
}

const ctx = { params: Promise.resolve({ type: "assessment", id: "exam-1" }) };

async function approveOnce(body: unknown): Promise<{ status: number; body: Record<string, unknown> }> {
  const res = await PATCH(patchRequest(body), ctx);
  const text = await res.text();
  return { status: res.status, body: text ? (JSON.parse(text) as Record<string, unknown>) : {} };
}

beforeEach(() => {
  state.resource = null;
  state.versions = [];
});

describe("W3 — اعتماد detector عبر PATCH يعيد التحقق الصارم", () => {
  it("ورقة قديمة بلا provenance: اعتماد نظيف أو 409 إقرار ثم اعتماد — بإعادة تحقق خادمية دائمًا", async () => {
    state.resource = {
      id: "exam-1", userId: "u1", type: "assessment", kind: "exam",
      title: "اختبار", content: detectorContent(false), version: 1,
    };
    const first = await approveOnce({ approve: true });
    if (first.status === 409) {
      expect(first.body.code).toBe("NEEDS_REVIEW_ACK");
      const issues = first.body.issues as string[];
      expect(Array.isArray(issues)).toBe(true);
      const second = await approveOnce({ approve: true, acknowledgedIssues: issues });
      expect(second.status).toBe(200);
    } else {
      expect(first.status).toBe(200);
    }
    const content = (state.resource as { content: Record<string, { status: string }> }).content;
    expect(content.approval!.status).toBe("approved");
    const validation = content.validation as { checkedBy?: string } | undefined;
    expect(validation?.checkedBy).toBe("approval-revalidation");
  });

  it("ورقة مختومة provenance=detector: المسار الصارم نفسه", async () => {
    state.resource = {
      id: "exam-1", userId: "u1", type: "assessment", kind: "exam",
      title: "اختبار", content: detectorContent(true), version: 1,
    };
    const first = await approveOnce({ approve: true });
    if (first.status === 409) {
      expect(first.body.code).toBe("NEEDS_REVIEW_ACK");
      const issues = first.body.issues as string[];
      const second = await approveOnce({ approve: true, acknowledgedIssues: issues });
      expect(second.status).toBe(200);
    } else {
      expect(first.status).toBe(200);
    }
    const content = (state.resource as { content: Record<string, { status: string }> }).content;
    expect(content.approval!.status).toBe("approved");
    const validation = content.validation as { checkedBy?: string } | undefined;
    expect(validation?.checkedBy).toBe("approval-revalidation");
  });

  it("حفظ محرر لحالة قديمة بلا paperSource في الحمولة لا يُسقط وسم detector قبل الاعتماد", async () => {
    const original = detectorContent(false);
    state.resource = {
      id: "exam-1", userId: "u1", type: "assessment", kind: "exam",
      title: "اختبار", content: original, version: 1,
    };
    const { paperSource: _drop, ...editorLike } = original;
    const saved = await approveOnce({ content: editorLike });
    expect(saved.status).toBe(200);
    const afterSave = (state.resource as { content: Record<string, unknown> }).content;
    expect(afterSave.paperSource).toBe("detector");

    const first = await approveOnce({ approve: true });
    if (first.status === 409) {
      expect(first.body.code).toBe("NEEDS_REVIEW_ACK");
      const issues = first.body.issues as string[];
      const second = await approveOnce({ approve: true, acknowledgedIssues: issues });
      expect(second.status).toBe(200);
    } else {
      expect(first.status).toBe(200);
    }
    const content = (state.resource as { content: Record<string, unknown> }).content;
    expect((content.approval as { status: string }).status).toBe("approved");
    expect((content.validation as { checkedBy?: string }).checkedBy).toBe("approval-revalidation");
  });
});
