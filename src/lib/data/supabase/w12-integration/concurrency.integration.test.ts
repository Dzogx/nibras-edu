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
 * W12 [مجسّات تزامن — تكرار 20×]: توصيف سلوك السباقات الثلاثة
 * (PATCH×PATCH، PATCH×Restore، PATCH×Approval) ضد Supabase
 * المرحلية عبر مسارات حقيقية ومستودع حقيقي.
 *
 * قواعد التفسير (ملزمة): عدم وقوع السباق في 20 محاولة **ليس**
 * إثبات سلامة. هذه المجسّات تثبت الوقوع أو عدم الوقوع المرصود
 * بأعداد اللقطات وأرقام النسخ والمحتوى النهائي المُسجَّلة في
 * سجل الأدلة المطبوع، ولا تُستخدم أحكام «آمن» مطلقة. حدود
 * المحاكاة كملف المسارات: `requireUser` محقونة (هوية A)، وبقية
 * السلسلة حقيقية حتى القاعدة.
 */

const REPS = 20;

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

interface RepEvidence {
  rep: number;
  statuses: number[];
  finalMarker: string | null;
  finalVersion: number | null;
  snapshotVersions: number[];
  snapshotMarkers: (string | null)[];
  lostUpdate: boolean | null;
  duplicateSnapshotVersion: boolean;
}

function markerOf(content: unknown): string | null {
  if (!content || typeof content !== "object") return null;
  const instructions = (content as { instructions?: unknown }).instructions;
  return typeof instructions === "string" ? instructions : null;
}

describe.skipIf(!isW12IntegrationEnabled())(
  "W12 CONC — مجسّات التزامن (20 تكرارًا لكل سيناريو)",
  () => {
    let ctx: W12Context;
    const evidence: Record<string, RepEvidence[]> = {
      patchVsPatch: [],
      patchVsRestore: [],
      patchVsApproval: [],
    };

    beforeAll(async () => {
      ctx = await createW12Context();
      hoisted.repo = ctx.userA.repo;
      hoisted.userId = ctx.userA.id;
    }, 180_000);

    afterAll(async () => {
      // سجل الأدلة: معرّفات موارد مرحلية ووسوم محتوى فقط — لا أسرار ولا بيانات مستخدمين حقيقيين
      console.log(`[W12-CONCURRENCY-EVIDENCE] ${JSON.stringify(evidence)}`);
      if (!ctx) return;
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
      return res.status;
    }

    async function callRestore(id: string, version: number) {
      const res = await RESTORE(jsonRequest({ version }), {
        params: Promise.resolve({ type: "assessment", id }),
      });
      return res.status;
    }

    async function storePaper(instructions: string) {
      return ctx.userA.repo.createResource(ctx.userA.id, {
        id: randomUUID(),
        lessonId: null,
        userId: ctx.userA.id,
        type: "assessment",
        kind: "exam",
        title: "W12 Concurrency Paper",
        content: { ...detectorContent(), instructions },
        isFavorite: false,
        tags: [],
      });
    }

    async function snapshotEvidence(id: string) {
      const versions = await ctx.userA.repo.listVersions(ctx.userA.id, "assessment", id);
      return {
        snapshotVersions: versions.map((v) => v.version),
        snapshotMarkers: versions.map((v) => markerOf(v.snapshot)),
        duplicateSnapshotVersion: new Set(versions.map((v) => v.version)).size !== versions.length,
      };
    }

    /**
     * F-04: إثبات استقلال الأجسام المتزامنة قبل الإطلاق — مراجع
     * مختلفة على المستوى المتداخل، وطفرة مسبار في A لا تظهر في
     * B ولا في الأساس (ثم تُزال الطفرة قبل الإرسال).
     */
    function assertDeepIndependent(
      a: Record<string, unknown>,
      b: Record<string, unknown>,
      base: Record<string, unknown>
    ) {
      expect(a).not.toBe(b);
      expect(a.questions).not.toBe(b.questions);
      expect(a.questions).not.toBe(base.questions);
      const probeList = a.questions as unknown[];
      const probe = "w12-isolation-probe";
      probeList.push(probe);
      try {
        expect(b.questions).not.toContain(probe);
        expect(base.questions).not.toContain(probe);
      } finally {
        probeList.pop();
      }
    }

    it("CONC-01: PATCH×PATCH — هل يضيع تحديث؟ هل تتكرر أرقام اللقطات؟", async () => {
      for (let rep = 1; rep <= REPS; rep += 1) {
        const resource = await storePaper(`base-${rep}`);
        try {
          const base = structuredClone(resource.content) as Record<string, unknown>;
          const bodyA = { ...structuredClone(base), instructions: `A-${rep}` };
          const bodyB = { ...structuredClone(base), instructions: `B-${rep}` };
          assertDeepIndependent(bodyA, bodyB, base);
          const [statusA, statusB] = await Promise.all([
            callPatch(resource.id, { content: bodyA }),
            callPatch(resource.id, { content: bodyB }),
          ]);
          const final = await ctx.userA.repo.getResource(ctx.userA.id, "assessment", resource.id);
          const finalMarker = markerOf(final?.content);
          const snaps = await snapshotEvidence(resource.id);

          const loser = finalMarker === `A-${rep}` ? `B-${rep}` : `A-${rep}`;
          const lostUpdate =
            finalMarker !== null && snaps.snapshotMarkers.includes(loser) ? false : finalMarker === null ? null : !snaps.snapshotMarkers.includes(loser);

          evidence.patchVsPatch!.push({
            rep,
            statuses: [statusA, statusB],
            finalMarker,
            finalVersion: final?.version ?? null,
            snapshotVersions: snaps.snapshotVersions,
            snapshotMarkers: snaps.snapshotMarkers,
            lostUpdate,
            duplicateSnapshotVersion: snaps.duplicateSnapshotVersion,
          });

          // ثوابت نزاهة فقط (لا حكم سلامة مطلق من المسبار)
          expect([`A-${rep}`, `B-${rep}`]).toContain(finalMarker);
          expect(final?.version ?? 0).toBeGreaterThanOrEqual(resource.version + 1);
        } finally {
          await ctx.userA.repo.deleteResource(ctx.userA.id, "assessment", resource.id).catch(() => {});
        }
      }
    });

    it("CONC-02: PATCH×Restore — أيّ المحتوى يفوز وأيّ اللقطات تُكتب؟", async () => {
      for (let rep = 1; rep <= REPS; rep += 1) {
        const resource = await storePaper(`snap-${rep}`);
        try {
          const base = structuredClone(resource.content) as Record<string, unknown>;
          const setupStatus = await callPatch(resource.id, {
            content: { ...structuredClone(base), instructions: `live-${rep}` },
          });
          expect(setupStatus).toBe(200);

          const editBody = { ...structuredClone(base), instructions: `edit-${rep}` };
          assertDeepIndependent(editBody, structuredClone(base) as Record<string, unknown>, base);
          const [editStatus, restoreStatus] = await Promise.all([
            callPatch(resource.id, { content: editBody }),
            callRestore(resource.id, 1),
          ]);
          const final = await ctx.userA.repo.getResource(ctx.userA.id, "assessment", resource.id);
          const finalMarker = markerOf(final?.content);
          const snaps = await snapshotEvidence(resource.id);

          evidence.patchVsRestore!.push({
            rep,
            statuses: [editStatus, restoreStatus],
            finalMarker,
            finalVersion: final?.version ?? null,
            snapshotVersions: snaps.snapshotVersions,
            snapshotMarkers: snaps.snapshotMarkers,
            lostUpdate: finalMarker === `edit-${rep}` ? null : true,
            duplicateSnapshotVersion: snaps.duplicateSnapshotVersion,
          });

          expect([`edit-${rep}`, `snap-${rep}`]).toContain(finalMarker);
          expect(final?.version ?? 0).toBeGreaterThanOrEqual(2);
        } finally {
          await ctx.userA.repo.deleteResource(ctx.userA.id, "assessment", resource.id).catch(() => {});
        }
      }
    });

    it("CONC-03: PATCH(تعديل)×PATCH(اعتماد) — حالة الاعتماد النهائية وسلامة المحتوى", async () => {
      for (let rep = 1; rep <= REPS; rep += 1) {
        const resource = await storePaper(`base-${rep}`);
        try {
          const base = structuredClone(resource.content) as Record<string, unknown>;
          const editBody = { ...structuredClone(base), instructions: `edit-${rep}` };
          assertDeepIndependent(editBody, structuredClone(base) as Record<string, unknown>, base);
          const [approvalStatus, editStatus] = await Promise.all([
            callPatch(resource.id, { approve: true }),
            callPatch(resource.id, { content: editBody }),
          ]);
          const final = await ctx.userA.repo.getResource(ctx.userA.id, "assessment", resource.id);
          const finalMarker = markerOf(final?.content);
          const approvalStatusFinal = (
            final?.content as { approval?: { status?: unknown } } | undefined
          )?.approval?.status;
          const snaps = await snapshotEvidence(resource.id);

          evidence.patchVsApproval!.push({
            rep,
            statuses: [approvalStatus, editStatus],
            finalMarker,
            finalVersion: final?.version ?? null,
            snapshotVersions: snaps.snapshotVersions,
            snapshotMarkers: snaps.snapshotMarkers,
            lostUpdate: null,
            duplicateSnapshotVersion: snaps.duplicateSnapshotVersion,
          });

          expect([`base-${rep}`, `edit-${rep}`]).toContain(finalMarker);
          expect(["draft", "approved"]).toContain(approvalStatusFinal);
        } finally {
          await ctx.userA.repo.deleteResource(ctx.userA.id, "assessment", resource.id).catch(() => {});
        }
      }
    });
  }
);
