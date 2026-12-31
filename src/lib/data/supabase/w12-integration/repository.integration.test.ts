import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ResourceType } from "@/schemas/common";
import { isW12IntegrationEnabled } from "./guard";
import { createW12Context, type W12Context } from "./setup";
import {
  FIXTURES,
  TABLES,
  assessmentFixture,
  makeResourceInput,
  type TypeFixture,
} from "./fixtures";

/**
 * W12 [تكامل حقيقي — مستوى المستودع]: كل عملية هنا عبر
 * `createSupabaseRepository` الحقيقي بعميل مستخدم اختبار
 * مصادق بجلسة JWT فعلية (`signInWithPassword` في setup)،
 * وتُقرأ الأعمدة الخام بعميل المستخدم نفسه (RLS فعال).
 * لا mock في هذا الملف إطلاقًا.
 *
 * يُتخطى كليًا ما لم تُفعَّل بوابة البيئة؛ وعند التفعيل يفشل
 * الـ`beforeAll` بصوت عالٍ (حارس البيئة) قبل أي طلب شبكي إن
 * كانت الإعدادات ناقصة أو تشير لغير المرحلية.
 */

async function rawRow(
  client: SupabaseClient,
  table: string,
  id: string
): Promise<Record<string, unknown>> {
  const { data, error } = await client.from(table).select("*").eq("id", id).single();
  if (error) throw new Error(`rawRow(${table}): ${error.message}`);
  return data as Record<string, unknown>;
}

describe.skipIf(!isW12IntegrationEnabled())(
  "W12 INT repository — Supabase حقيقية (مرحلية)",
  () => {
    let ctx: W12Context;
    const created: { type: ResourceType; id: string }[] = [];

    beforeAll(async () => {
      ctx = await createW12Context();
    }, 180_000);

    afterAll(async () => {
      if (!ctx) return;
      for (const r of created) {
        try {
          await ctx.userA.repo.deleteResource(ctx.userA.id, r.type, r.id);
        } catch {
          // التنظيف النهائي للمستخدمين أدناه هو الحارس الحاسم (حذف متسلسل)
        }
      }
      const cleanup = await ctx.cleanup();
      expect(cleanup.failures).toBe(0);
      expect(cleanup.deleted).toBe(2);
    });

    async function createFixture(fixture: TypeFixture) {
      const createdResource = await ctx.userA.repo.createResource(
        ctx.userA.id,
        makeResourceInput(fixture, ctx.userA.id)
      );
      created.push({ type: fixture.type, id: createdResource.id });
      return createdResource;
    }

    it("INT-JSONB-01: استدارة JSONB للأنواع الستة بلا فقد أو تغيير", async () => {
      for (const fixture of FIXTURES) {
        const resource = await createFixture(fixture);
        const fresh = await ctx.userA.repo.getResource(ctx.userA.id, fixture.type, resource.id);
        expect(fresh, `${fixture.type} يجب أن يُقرأ بعد الإنشاء`).not.toBeNull();
        expect(fresh?.content).toEqual(fixture.content);

        const raw = await rawRow(ctx.userA.client, TABLES[fixture.type], resource.id);
        expect(raw.content).toEqual(fixture.content);
      }
    });

    it("INT-PROJ-01: الأعمدة المشتقة تطابق المحتوى لكل نوع (بما فيها مسبارا rubric/activities)", async () => {
      for (const fixture of FIXTURES) {
        const resource = await createFixture(fixture);
        const raw = await rawRow(ctx.userA.client, TABLES[fixture.type], resource.id);
        for (const [column, expected] of Object.entries(fixture.expectedColumns)) {
          if (column === "metadata") {
            expect(raw[column], `${fixture.type}.metadata`).toMatchObject(
              expected as Record<string, unknown>
            );
          } else if (column === "total_points") {
            expect(Number(raw[column]), `${fixture.type}.total_points`).toBe(expected);
          } else {
            expect(raw[column], `${fixture.type}.${column}`).toEqual(expected);
          }
        }
        if (fixture.type === "assessment" || fixture.type === "lesson_plan") {
          expect(raw.kind).toBe(fixture.columnKind);
        }
      }
    });

    it("INT-VER-01 + INT-TIME-01: زيادة الإصدار تسلسليًا، اللقطة تحمل السابق، والطابع رتيب", async () => {
      const resource = await createFixture(assessmentFixture);
      expect(resource.version).toBe(1);

      const before = (await ctx.userA.repo.getResource(
        ctx.userA.id,
        "assessment",
        resource.id
      ))!;
      // تسلسل المسار الحقيقي: لقطة المحتوى السابق ثم التحديث
      await ctx.userA.repo.addVersion(ctx.userA.id, "assessment", resource.id, before.content);
      const edited = await ctx.userA.repo.updateResource(ctx.userA.id, "assessment", resource.id, {
        content: { ...assessmentFixture.content, totalPoints: 12 },
      });
      expect(edited?.version).toBe(2);

      const versions = await ctx.userA.repo.listVersions(ctx.userA.id, "assessment", resource.id);
      expect(versions).toHaveLength(1);
      expect(versions[0]!.version).toBe(1);
      expect(versions[0]!.snapshot).toEqual(assessmentFixture.content);

      // تحديث عنوان فقط: لا زيادة إصدار، والطابع لا يتراجع
      const titleOnly = await ctx.userA.repo.updateResource(
        ctx.userA.id,
        "assessment",
        resource.id,
        { title: "عنوان محدّث" }
      );
      expect(titleOnly?.version).toBe(2);
      expect(Date.parse(titleOnly!.updatedAt)).toBeGreaterThanOrEqual(Date.parse(edited!.updatedAt));
    });

    it("مسبار INT-PROJ-02: اجتماع kind الصريح مع content — أيّهما يحكم عمود kind؟", async () => {
      const resource = await createFixture(assessmentFixture);
      // content.kind = formative (من الثابتة) مع Patch.kind = exam:
      // ترتيب `Object.assign` في updateResource يرجّح ناتج الإسقاط
      await ctx.userA.repo.updateResource(ctx.userA.id, "assessment", resource.id, {
        kind: "exam",
        content: { ...assessmentFixture.content },
      });
      const raw = await rawRow(ctx.userA.client, TABLES.assessment, resource.id);
      // سلوك موثّق كما هو في الكود الحالي — إن تغيّر فشل الاختبار يكشف الانحراف
      expect(raw.kind).toBe("formative");
    });

    it("INT-RLS-01..05: عزل المستخدمين بـJWT حقيقي وRLS (قراءة/تحديث/حذف/انتحال/مجهول)", async () => {
      const resource = await createFixture(assessmentFixture);
      const id = resource.id;

      // B لا يرى صف A عبر المستودع ولا عبر العميل الخام
      expect(await ctx.userB.repo.getResource(ctx.userB.id, "assessment", id)).toBeNull();
      const bRaw = await ctx.userB.client.from("assessments").select("*").eq("id", id);
      expect(bRaw.error).toBeNull();
      expect(bRaw.data ?? []).toHaveLength(0);

      // B لا يحدّث
      const bUpdate = await ctx.userB.client
        .from("assessments")
        .update({ title: "اختراق W12" })
        .eq("id", id)
        .select();
      expect(bUpdate.data ?? []).toHaveLength(0);
      const afterUpdate = await ctx.userA.repo.getResource(ctx.userA.id, "assessment", id);
      expect(afterUpdate?.title).toBe(assessmentFixture.title);

      // B لا يحذف
      await ctx.userB.repo.deleteResource(ctx.userB.id, "assessment", id);
      expect(
        await ctx.userA.repo.getResource(ctx.userA.id, "assessment", id)
      ).not.toBeNull();

      // B لا يُدخل صفًا بـuser_id الخاص بـA (RLS insert check)
      await expect(
        ctx.userB.repo.createResource(ctx.userA.id, makeResourceInput(assessmentFixture, ctx.userA.id))
      ).rejects.toThrow();

      // العميل المجهول (anon بلا جلسة) لا يرى شيئًا
      const anon = await ctx.anonClient.from("assessments").select("*").eq("id", id);
      expect(anon.data ?? []).toHaveLength(0);

      // نسخ A غير مرئية لـB
      const bVersions = await ctx.userB.client
        .from("resource_versions")
        .select("*")
        .eq("resource_id", id);
      expect(bVersions.data ?? []).toHaveLength(0);
    });

    it("حارس الهوية: معرّفا مستخدمَي الاختبار مستقلان فعلًا", async () => {
      expect(ctx.userA.id).not.toBe(ctx.userB.id);
      const input = makeResourceInput(assessmentFixture, ctx.userB.id);
      input.id = randomUUID();
      const bResource = await ctx.userB.repo.createResource(ctx.userB.id, input);
      created.push({ type: "assessment", id: bResource.id });
      expect(
        await ctx.userA.repo.getResource(ctx.userA.id, "assessment", bResource.id)
      ).toBeNull();
    });
  }
);
