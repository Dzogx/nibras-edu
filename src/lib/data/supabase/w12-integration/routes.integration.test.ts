import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { PATCH } from "@/app/api/resources/[type]/[id]/route";
import { POST as RESTORE } from "@/app/api/resources/[type]/[id]/versions/route";
import { buildDeterministicPaper } from "@/services/semester-paper-engine";
import { SITUATIONS } from "@/data/situations";
import type { TaughtSituation } from "@/prompts/semester-exam";
import type { DataRepository } from "@/lib/data/types";
import { isW12IntegrationEnabled } from "./guard";
import { createW12Context, type W12Context } from "./setup";

/**
 * W12 [تكامل حقيقي — مستوى المسارات]: معالجات PATCH/Restore
 * الحقيقية ضد Supabase المرحلية عبر المستودع الحقيقي.
 *
 * **حدود المحاكاة الصريحة (موثقة كما طُلب):**
 * - `requireUser` مُحاكى: يُحقن معرّف مستخدم الاختبار A فقط.
 *   أي أن *آلية الجلسة/المصادقة نفسها* ليست محل إثبات هنا —
 *   إثبات هوية JWT الحقيقية وRLS يتم في
 *   `repository.integration.test.ts` بجلستَي `signInWithPassword`.
 * - `@/lib/data` يُحاكى شكليًا لكنه يعيد **المستودع الحقيقي**
 *   (`createSupabaseRepository` بعميل JWT الخاص بـA) — كل
 *   قراءة/كتابة/لقطة تذهب فعليًا إلى قاعدة البيانات المرحلية.
 */

const hoisted = vi.hoisted(() => ({
  repo: null as unknown as DataRepository,
  userId: "",
}));

vi.mock("@/lib/data", () => ({
  getRepository: async () => hoisted.repo,
}));

vi.mock("@/lib/auth/session", () => ({
  requireUser: async () => ({ id: hoisted.userId, fullName: "W12 Integration A" }),
}));

/* --- ثابت ورقة detector صالحة بنيويًا (نفس منوال اختبارات W11) --- */
type RawSituation = { title: string; integration?: boolean };

function officialSituations(levelShort: string, subjectId: string, semester: 1 | 2 | 3, subject: string): TaughtSituation[] {
  const tree = (SITUATIONS as unknown as Record<string, Record<string, Record<string, RawSituation[]>>>)[levelShort]?.[subjectId] ?? {};
  const segment = Object.keys(tree)[semester - 1] ?? "";
  return (tree[segment] ?? [])
    .filter((s) => !s.integration)
    .map((s) => ({ title: s.title, segment, subject, competency: "" }));
}

function detectorContent(): Record<string, unknown> {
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
    provenance: { generator: "detector", model: "semester-paper-engine", generatedAt: "2026-01-01T00:00:00Z" },
  };
}

describe.skipIf(!isW12IntegrationEnabled())(
  "W12 INT routes — PATCH/Approval/Restore ضد Supabase حقيقية",
  () => {
    let ctx: W12Context;
    const createdIds: string[] = [];

    beforeAll(async () => {
      ctx = await createW12Context();
      hoisted.repo = ctx.userA.repo;
      hoisted.userId = ctx.userA.id;
    }, 180_000);

    afterAll(async () => {
      if (!ctx) return;
      for (const id of createdIds) {
        try {
          await ctx.userA.repo.deleteResource(ctx.userA.id, "assessment", id);
        } catch {
          // الحذف المتسلسل عند حذف المستخدم هو الحارس الأخير
        }
      }
      const cleanup = await ctx.cleanup();
      expect(cleanup.failures).toBe(0);
      expect(cleanup.deleted).toBe(2);
    });

    function jsonRequest(body: unknown): Request {
      return { json: async () => body, headers: new Headers() } as unknown as Request;
    }

    async function callPatch(id: string, body: unknown) {
      const res = await PATCH(jsonRequest(body), {
        params: Promise.resolve({ type: "assessment", id }),
      });
      const text = await res.text();
      return { status: res.status, body: text ? JSON.parse(text) : {} };
    }

    async function callRestore(id: string, version: number) {
      const res = await RESTORE(jsonRequest({ version }), {
        params: Promise.resolve({ type: "assessment", id }),
      });
      const text = await res.text();
      return { status: res.status, body: text ? JSON.parse(text) : {} };
    }

    async function storePaper(content: Record<string, unknown> = detectorContent()) {
      const resource = await ctx.userA.repo.createResource(ctx.userA.id, {
        id: randomUUID(),
        lessonId: null,
        userId: ctx.userA.id,
        type: "assessment",
        kind: "exam",
        title: "W12 Routes Paper",
        content,
        isFavorite: false,
        tags: [],
      });
      createdIds.push(resource.id);
      return resource;
    }

    async function approveOnce(id: string) {
      const first = await callPatch(id, { approve: true });
      if (first.status === 409 && first.body.code === "NEEDS_REVIEW_ACK") {
        const issues = first.body.issues as string[];
        return callPatch(id, { approve: true, acknowledgedIssues: issues });
      }
      return first;
    }

    it("INT-PATCH-01: PATCH صالح (عنوان ثم محتوى) يُحفظ مع لقطة ما قبل التعديل", async () => {
      const resource = await storePaper();
      const before = (await ctx.userA.repo.getResource(ctx.userA.id, "assessment", resource.id))!;

      const titleOnly = await callPatch(resource.id, { title: "عنوان محدّث W12" });
      expect(titleOnly.status).toBe(200);
      const afterTitle = (await ctx.userA.repo.getResource(ctx.userA.id, "assessment", resource.id))!;
      expect(afterTitle.title).toBe("عنوان محدّث W12");
      expect(afterTitle.version).toBe(before.version);
      expect(await ctx.userA.repo.listVersions(ctx.userA.id, "assessment", resource.id)).toHaveLength(0);

      const edited = await callPatch(resource.id, {
        content: { ...(before.content as Record<string, unknown>), instructions: "تعليمات معدلة W12" },
      });
      expect(edited.status).toBe(200);
      const afterEdit = (await ctx.userA.repo.getResource(ctx.userA.id, "assessment", resource.id))!;
      expect(afterEdit.version).toBe(before.version + 1);
      expect((afterEdit.content as { instructions?: string }).instructions).toBe("تعليمات معدلة W12");

      const versions = await ctx.userA.repo.listVersions(ctx.userA.id, "assessment", resource.id);
      expect(versions).toHaveLength(1);
      expect(versions[0]!.version).toBe(before.version);
      expect(versions[0]!.snapshot).toEqual(before.content);
    });

    it("INT-PATCH-02: حمولة فاسدة تُرفض 400 بلا أي أثر في القاعدة", async () => {
      const resource = await storePaper();
      const before = (await ctx.userA.repo.getResource(ctx.userA.id, "assessment", resource.id))!;

      const malformed = await callPatch(resource.id, {
        content: { kind: "exam", questions: "not-an-array" },
      });
      expect(malformed.status).toBe(400);

      const nonObject = await callPatch(resource.id, { content: "plain-string" });
      expect(nonObject.status).toBe(400);

      const after = (await ctx.userA.repo.getResource(ctx.userA.id, "assessment", resource.id))!;
      expect(after.content).toEqual(before.content);
      expect(after.version).toBe(before.version);
      expect(after.title).toBe(before.title);
      expect(await ctx.userA.repo.listVersions(ctx.userA.id, "assessment", resource.id)).toHaveLength(0);
    });

    it("INT-APPR-01: اعتماد ورقة detector صالحة يُحفظ في القاعدة", async () => {
      const resource = await storePaper();
      const approved = await approveOnce(resource.id);
      expect(approved.status).toBe(200);
      const after = (await ctx.userA.repo.getResource(ctx.userA.id, "assessment", resource.id))!;
      expect((after.content as { approval?: { status?: string } }).approval?.status).toBe("approved");
    });

    it("INT-APPR-02: اعتماد ورقة بنسب موثوق وأسئلة فارغة يُرفض قبل أي كتابة", async () => {
      const content = { ...detectorContent(), questions: [] };
      const resource = await storePaper(content);
      const before = (await ctx.userA.repo.getResource(ctx.userA.id, "assessment", resource.id))!;

      const rejected = await callPatch(resource.id, { approve: true });
      expect(rejected.status).toBe(400);

      const after = (await ctx.userA.repo.getResource(ctx.userA.id, "assessment", resource.id))!;
      expect(after.content).toEqual(before.content);
      expect(after.version).toBe(before.version);
      expect((after.content as { approval?: { status?: string } }).approval?.status).toBe("draft");
      expect(await ctx.userA.repo.listVersions(ctx.userA.id, "assessment", resource.id)).toHaveLength(0);
    });

    it("INT-RESTORE-01: استرجاع صالح يعيد المحتوى المنقّح مسودةً ويلتقط الحالة الحالية", async () => {
      const resource = await storePaper();
      const v1 = (await ctx.userA.repo.getResource(ctx.userA.id, "assessment", resource.id))!;
      const edit = await callPatch(resource.id, {
        content: { ...(v1.content as Record<string, unknown>), instructions: "تعديل أول W12" },
      });
      expect(edit.status).toBe(200);

      const restored = await callRestore(resource.id, 1);
      expect(restored.status).toBe(200);
      const after = (await ctx.userA.repo.getResource(ctx.userA.id, "assessment", resource.id))!;
      expect((after.content as { instructions?: string }).instructions).toBe("");
      expect((after.content as { approval?: { status?: string } }).approval?.status).toBe("draft");

      const versions = await ctx.userA.repo.listVersions(ctx.userA.id, "assessment", resource.id);
      // لقطة ما قبل التعديل الأول + لقطة ما قبل الاسترجاع (الحالة المعدلة)
      expect(versions.length).toBeGreaterThanOrEqual(2);
      expect(
        versions.some(
          (v) => (v.snapshot as { instructions?: string })?.instructions === "تعديل أول W12"
        )
      ).toBe(true);
    });

    it("INT-RESTORE-02: لقطة تاريخية «معتمدة» لا تستعيد اعتمادًا أبدًا", async () => {
      const resource = await storePaper();
      const forged = {
        ...detectorContent(),
        instructions: "نسخة مزورة W12",
        approval: { status: "approved" },
      };
      // زرع اللقطة المزورة مباشرة برقم الإصدار الحالي (1) عبر المستودع
      await ctx.userA.repo.addVersion(ctx.userA.id, "assessment", resource.id, forged);
      await ctx.userA.repo.updateResource(ctx.userA.id, "assessment", resource.id, {
        content: { ...(resource.content as Record<string, unknown>), instructions: "حالي" },
      });

      const restored = await callRestore(resource.id, 1);
      expect(restored.status).toBe(200);
      expect(typeof restored.body.notice).toBe("string");

      const after = (await ctx.userA.repo.getResource(ctx.userA.id, "assessment", resource.id))!;
      expect((after.content as { instructions?: string }).instructions).toBe("نسخة مزورة W12");
      expect((after.content as { approval?: { status?: string } }).approval?.status).toBe("draft");
    });

    it("INT-RESTORE-03: لقطة مشوهة البنية تُرفض 400 بلا أي أثر في القاعدة", async () => {
      const resource = await storePaper();
      await ctx.userA.repo.addVersion(
        ctx.userA.id,
        "assessment",
        resource.id,
        "w12-malformed-snapshot" as unknown
      );
      const before = (await ctx.userA.repo.getResource(ctx.userA.id, "assessment", resource.id))!;
      const beforeVersions = await ctx.userA.repo.listVersions(
        ctx.userA.id,
        "assessment",
        resource.id
      );

      const rejected = await callRestore(resource.id, 1);
      expect(rejected.status).toBe(400);
      expect(rejected.body.code).toBe("INVALID_CONTENT");

      const after = (await ctx.userA.repo.getResource(ctx.userA.id, "assessment", resource.id))!;
      expect(after.content).toEqual(before.content);
      expect(after.version).toBe(before.version);
      expect(await ctx.userA.repo.listVersions(ctx.userA.id, "assessment", resource.id)).toHaveLength(
        beforeVersions.length
      );
    });
  }
);
