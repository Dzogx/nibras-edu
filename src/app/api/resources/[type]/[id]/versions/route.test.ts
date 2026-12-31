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

describe("W11-FINAL/B+C — إشعار إبطال الاعتماد وتصنيف الاسترجاع", () => {
  it("الحالي معتمد واللقطة مسودة → إشعار إبطال وسجل إبطال صحيح والنهاية draft", async () => {
    seed({
      ...currentContent(),
      questions: [{ type: "short", text: "سؤال النسخة المسودة", points: 2 }],
      approval: { status: "draft" },
    });
    const res0 = state.resource as { content: Record<string, unknown> };
    res0.content = {
      ...res0.content,
      approval: { status: "approved", approvedAt: "2026-02-02T00:00:00Z" },
      approvalHistory: [],
    };
    const res = await POST(restoreRequest(), ctx);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { notice?: string };
    expect(typeof body.notice).toBe("string");
    expect(body.notice!.length).toBeGreaterThan(0);
    const after = savedContent();
    expect((after.approval as { status: string }).status).toBe("draft");
    const history = after.approvalHistory as { status: string; approvedAt: string; reason: string }[];
    expect(history).toHaveLength(1);
    expect(history[0]!.status).toBe("approved");
    expect(history[0]!.approvedAt).toBe("2026-02-02T00:00:00Z");
    expect(history[0]!.reason).toBe("version-restore");
  });

  it("الحالي واللقطة مسودتان → لا إشعار والنهاية draft", async () => {
    seed({
      ...currentContent(),
      questions: [{ type: "short", text: "سؤال أقدم سليم", points: 2 }],
      approval: { status: "draft" },
    });
    const res = await POST(restoreRequest(), ctx);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { notice?: string };
    expect(body.notice).toBeUndefined();
    expect((savedContent().approval as { status: string }).status).toBe("draft");
  });

  it("غياب kind من الموضعين مع نسب detector عند الاسترجاع → يُشتق exam ولا يفقد التحقق صرامته", async () => {
    const { kind: _dropKind, ...kindlessCurrent } = currentContent();
    state.resource = {
      id: "exam-1", userId: "u1", type: "assessment", kind: null,
      title: "اختبار", content: kindlessCurrent, version: 3,
    };
    state.versions = [{
      version: 1,
      snapshot: {
        ...currentContent(),
        questions: [{ type: "short", text: "سؤال النسخة القديمة", points: 2 }],
        approval: { status: "draft" },
      },
    }];
    state.added = [];
    state.updates = 0;
    const res = await POST(restoreRequest(), ctx);
    expect(res.status).toBe(200);
    const after = savedContent();
    expect(after.kind).toBe("exam");
    expect((after.questions as { text: string }[])[0]?.text).toBe("سؤال النسخة القديمة");
    const validation = after.validation as { state?: string; checkedBy?: string };
    expect(validation.state).toBe("draft");
    expect(validation.checkedBy).toBe("version-restore");
    expect((after.approval as { status: string }).status).toBe("draft");
  });
});

/* ============================================================
 * W11-RESTORE-LINEAGE-FINAL-01 — قرار تصنيف الاسترجاع يحمي
 * المحتوى المسترجع نفسه: نسب اللقطة الموثوق يفرض exam الصارم
 * حتى بلا نسب لدى الحالي، ونسب الحالي يمنع إضعاف اللقطة له،
 * والتعارض يُحسم للأكثر تحفظًا. الاستعادة لا تعيد approved أبدًا.
 * ============================================================ */

function seedRestore(
  current: Record<string, unknown>,
  columnKind: string | null,
  snapshot: unknown,
) {
  state.resource = {
    id: "exam-1", userId: "u1", type: "assessment", kind: columnKind,
    title: "اختبار", content: current, version: 3,
  };
  state.versions = [{ version: 1, snapshot }];
  state.added = [];
  state.updates = 0;
}

function plainCurrent(extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    kind: "formative",
    title: "تقويم حالي عادي",
    instructions: "",
    questions: [{ type: "short", text: "سؤال حالي عادي", points: 2 }],
    totalPoints: 2,
    durationMin: 20,
    approval: { status: "draft" },
    meta_info: { provider: "ai", model: "m1" },
    ...extra,
  };
}

function lineageSnapshot(extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    kind: "exam",
    title: "نسخة صارمة",
    instructions: "",
    questions: [{ type: "short", text: "سؤال النسخة الصارمة", points: 2 }],
    totalPoints: 2,
    durationMin: 20,
    approval: { status: "draft" },
    paperSource: "detector",
    provenance: { generator: "detector", model: "engine-1" },
    meta_info: { provider: "detector", model: "engine-1" },
    ...extra,
  };
}

describe("W11-RESTORE-LINEAGE-FINAL — تصنيف اللقطة المسترجعة", () => {
  it("لقطة بنسب موثوق + حالي بلا نسب وبلا kind في الموضعين → exam صارم ونسب اللقطة محفوظ", async () => {
    const { kind: _dropKind, ...plainKindless } = plainCurrent();
    seedRestore(plainKindless, null, lineageSnapshot());
    const res = await POST(restoreRequest(), ctx);
    expect(res.status).toBe(200);
    const after = savedContent();
    expect(after.kind).toBe("exam");
    expect((after.provenance as { generator: string }).generator).toBe("detector");
    expect(after.paperSource).toBe("detector");
    const validation = after.validation as { state?: string; checkedBy?: string };
    expect(validation.state).toBe("draft");
    expect(validation.checkedBy).toBe("version-restore");
    expect((after.questions as { text: string }[])[0]?.text).toBe("سؤال النسخة الصارمة");
    expect((after.approval as { status: string }).status).toBe("draft");
  });

  it("حالي بنسب موثوق (بلا kind) + لقطة بلا نسب بزرع ai/exam معتمد → لا إضعاف ولا استعادة اعتماد", async () => {
    const { kind: _dropKind2, ...kindlessLineageCurrent } = currentContent();
    seedRestore(
      kindlessLineageCurrent,
      null,
      plainCurrent({
        questions: [{ type: "short", text: "سؤال لقطة عادية", points: 2 }],
        paperSource: "ai",
        provenance: { generator: "exam", model: "evil" },
        approval: { status: "approved", approvedAt: "2026-01-01T00:00:00Z" },
      }),
    );
    const res = await POST(restoreRequest(), ctx);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { notice?: string };
    const after = savedContent();
    expect(after.kind).toBe("exam");
    expect((after.provenance as { generator: string }).generator).toBe("detector");
    expect(after.paperSource).toBe("detector");
    expect((after.validation as { checkedBy?: string }).checkedBy).toBe("version-restore");
    expect((after.approval as { status: string }).status).toBe("draft");
    expect(typeof body.notice).toBe("string");
  });

  it("تعارض formative (حالي) مقابل exam صارم (لقطة) → الأكثر تحفظًا exam", async () => {
    seedRestore(plainCurrent(), "formative", lineageSnapshot());
    const res = await POST(restoreRequest(), ctx);
    expect(res.status).toBe(200);
    const after = savedContent();
    expect(after.kind).toBe("exam");
    expect((after.provenance as { generator: string }).generator).toBe("detector");
    expect((after.validation as { checkedBy?: string }).checkedBy).toBe("version-restore");
  });

  it("تعارض exam صارم (حالي) مقابل formative (لقطة) → exam يبقى ولا يضعف", async () => {
    seedRestore(currentContent(), "exam", plainCurrent({
      questions: [{ type: "short", text: "سؤال لقطة تكوينية", points: 2 }],
    }));
    const res = await POST(restoreRequest(), ctx);
    expect(res.status).toBe(200);
    const after = savedContent();
    expect(after.kind).toBe("exam");
    expect((after.provenance as { generator: string }).generator).toBe("detector");
    expect((after.approval as { status: string }).status).toBe("draft");
  });

  it("لقطة صارمة بأسئلة فارغة أو مشوّهة البنية → 400 بلا كتابة ولا لقطة", async () => {
    for (const badQuestions of [[], [{ type: "short" }]]) {
      seedRestore(plainCurrent(), "formative", lineageSnapshot({ questions: badQuestions }));
      const res = await POST(restoreRequest(), ctx);
      expect(res.status).toBe(400);
      expect(state.updates).toBe(0);
      expect(state.added).toHaveLength(0);
      expect((savedContent().questions as { text: string }[])[0]?.text).toBe("سؤال حالي عادي");
    }
  });

  it("لقطة صارمة معتمدة تاريخيًا فوق حالي عادي → لا يُستعاد approved أبدًا وإشعار ظاهر", async () => {
    seedRestore(
      plainCurrent(),
      "formative",
      lineageSnapshot({ approval: { status: "approved", approvedAt: "2026-03-03T00:00:00Z" } }),
    );
    const res = await POST(restoreRequest(), ctx);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { notice?: string };
    const after = savedContent();
    expect((after.approval as { status: string }).status).toBe("draft");
    expect(after.kind).toBe("exam");
    expect(typeof body.notice).toBe("string");
  });
});

describe("W11-FINAL-PROVENANCE-PRIORITY — أولوية النسب الموثوق على مجرد الوجود", () => {
  it("حالي provenance=ai ولقطة provenance=detector بلا paperSource → يبقى نسب اللقطة الموثوق في المحتوى المسترجع", async () => {
    const { paperSource: _dropSource, ...snapshotDetectorNoPaperSource } = lineageSnapshot();
    seedRestore(
      plainCurrent({ provenance: { generator: "ai", model: "current-model" } }),
      "formative",
      snapshotDetectorNoPaperSource,
    );
    const res = await POST(restoreRequest(), ctx);
    expect(res.status).toBe(200);
    const after = savedContent();
    expect((after.provenance as { generator: string }).generator).toBe("detector");
    expect(after.kind).toBe("exam");
    expect((after.validation as { checkedBy?: string }).checkedBy).toBe("version-restore");
    expect((after.approval as { status: string }).status).toBe("draft");

    // paperSource أيضًا: detector اللقطة يسبق ai الحالي ولا يُستبدل باشتقاق الحالي
    seedRestore(
      plainCurrent({ provenance: { generator: "ai", model: "current-model" }, paperSource: "ai" }),
      "formative",
      lineageSnapshot(),
    );
    const res2 = await POST(restoreRequest(), ctx);
    expect(res2.status).toBe(200);
    const after2 = savedContent();
    expect((after2.provenance as { generator: string }).generator).toBe("detector");
    expect(after2.paperSource).toBe("detector");
    expect(after2.kind).toBe("exam");
  });
});

describe("W11-FINAL-PROVENANCE-FIELD-PRIORITY — موثوقية generator نفسه لا النسب العام", () => {
  it("حالي paperSource=detector مع provenance=ai ولقطة provenance=detector → يُحفظ ختم detector في provenance المسترجع", async () => {
    seedRestore(
      {
        kind: "exam",
        title: "حالي مختلط النسب",
        instructions: "",
        questions: [{ type: "short", text: "سؤال حالي", points: 2 }],
        totalPoints: 2,
        durationMin: 20,
        approval: { status: "draft" },
        paperSource: "detector",
        provenance: { generator: "ai", model: "current-model" },
        meta_info: { provider: "ai", model: "current-model" },
      },
      "exam",
      lineageSnapshot({ provenance: { generator: "detector", model: "snapshot-model" } }),
    );
    const res = await POST(restoreRequest(), ctx);
    expect(res.status).toBe(200);
    const after = savedContent();
    const provenance = after.provenance as { generator: string; model?: string };
    expect(provenance.generator).toBe("detector");
    expect(provenance.model).toBe("snapshot-model");
    expect(after.paperSource).toBe("detector");
    expect(after.kind).toBe("exam");
    expect((after.approval as { status: string }).status).toBe("draft");
  });
});
