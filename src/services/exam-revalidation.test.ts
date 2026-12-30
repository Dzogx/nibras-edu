import { describe, expect, it } from "vitest";
import {
  isRevalidatableExam,
  outstandingAfterEdit,
  outstandingForApproval,
} from "./exam-revalidation";

/* ============================================================
 * W3 — ورقة detector (جديدة مختومة وقديمة بـpaperSource) تخضع
 * لإعادة التحقق الحتمية الصارمة عند الاعتماد/بعد التعديل، مثل
 * أوراق pipeline التحصيلية — دون تغيير سلوك الفروض (exam).
 * ============================================================ */

const q = (text: string, points: number, extra: Record<string, unknown> = {}) => ({
  type: "short",
  text,
  points,
  answer: "إجابة نموذجية",
  bloom: "understand",
  difficulty: "medium",
  options: [],
  pairs: [],
  orderItems: [],
  correctOrder: [],
  ...extra,
});

const detectorStamped = {
  kind: "exam",
  paperSource: "detector",
  provenance: { generator: "detector", model: "semester-paper-engine", generatedAt: "2026-01-01T00:00:00Z" },
  approval: { status: "draft" },
  totalPoints: 20,
  durationMin: 90,
  examMeta: { level: "السنة الأولى متوسط", subject: "التاريخ والجغرافيا" },
  paperSettings: { level: "السنة الأولى متوسط", subject: "التاريخ والجغرافيا" },
  questions: [q("عرّف مفهوما", 10), q("اذكر حدثا", 10)],
};

const detectorOld = {
  kind: "exam",
  paperSource: "detector",
  approval: { status: "draft" },
  totalPoints: 20,
  durationMin: 90,
  examMeta: { level: "السنة الأولى متوسط", subject: "التاريخ والجغرافيا" },
  paperSettings: { level: "السنة الأولى متوسط", subject: "التاريخ والجغرافيا" },
  questions: [q("عرّف مفهوما", 10), q("اذكر حدثا", 10)],
};

describe("W3 — isRevalidatableExam يقبل detector", () => {
  it("مختومة بـdetector → قابلة لإعادة التحقق الصارمة", () => {
    expect(isRevalidatableExam(detectorStamped)).toBe(true);
  });

  it("قديمة بـpaperSource فقط (بلا provenance) → قابلة لإعادة التحقق الصارمة", () => {
    expect(isRevalidatableExam(detectorOld)).toBe(true);
  });

  it("pipeline تحصيلية (semester_exam) تبقى قابلة كما كان", () => {
    expect(isRevalidatableExam({ ...detectorOld, paperSource: "ai", provenance: { generator: "semester_exam" } })).toBe(true);
  });

  it("فرض pipeline (generator=exam) يبقى خارج الصارم كما كان", () => {
    expect(isRevalidatableExam({ ...detectorOld, paperSource: "ai", provenance: { generator: "exam" } })).toBe(false);
  });

  it("اختبار بلا أي علامة نسب → خارج الصارم (حد التراث)", () => {
    const { paperSource: _drop, ...legacy } = detectorOld as typeof detectorOld & { paperSource?: string };
    expect(isRevalidatableExam(legacy)).toBe(false);
  });

  it("أسئلة فارغة → خارج الصارم", () => {
    expect(isRevalidatableExam({ ...detectorStamped, questions: [] })).toBe(false);
  });
});

describe("W3 — إعادة التحقق تكشف قضايا detector", () => {
  it("مجموع نقاط ناقص → قضية اعتماد مستخرجة حتميًا", () => {
    const broken = {
      ...detectorStamped,
      questions: [q("عرّف مفهوما", 5), q("اذكر حدثا", 5)],
      totalPoints: 20,
    };
    const { issues } = outstandingForApproval(broken);
    expect(issues.length).toBeGreaterThan(0);
    expect(issues.join("\n")).toContain("20");
  });

  it("سند إدماج بلا أصل موثق → قضية استناد عند الاعتماد", () => {
    const content = {
      ...detectorOld,
      questions: [
        q("عرّف مفهوما", 8),
        q("اعتمادا على السندين حرر فقرة", 12, {
          type: "integration",
          part: 2,
          context: "سياق",
          instruction: "حرر فقرة",
          sources: [{ label: "السند 1", text: "نص السند", origin: "" }],
        }),
      ],
    };
    const { issues } = outstandingForApproval(content);
    expect(issues.some((i) => i.includes("بلا أصل موث"))).toBe(true);
  });

  it("قضية مخزنة سابقة تبقى معلقة حتى بعد تعديل (لا يمحوها التحرير)", () => {
    const prev = {
      ...detectorOld,
      validation: {
        state: "needs_review",
        checkedAt: "2026-01-01T00:00:00Z",
        issues: ["قضية تأصيل مخزنة من التوليد"],
        score: 60,
      },
      validationIssues: ["قضية تأصيل مخزنة من التوليد"],
    };
    const after = outstandingAfterEdit(prev, detectorOld);
    expect(after.issues).toContain("قضية تأصيل مخزنة من التوليد");
  });
});
