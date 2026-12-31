import { describe, expect, it } from "vitest";
import {
  assertW12Environment,
  isW12IntegrationEnabled,
  type W12EnvLike,
} from "./guard";

/**
 * W12 — اختبارات وحدة لحارس البيئة (منطق صرف، بلا أي اتصال).
 * القيم هنا وهمية صريحة (`*.supabase.co` بمراجع مختلقة) لأغراض
 * التحقق من منطق الرفض/القبول فقط — ليست مشاريع حقيقية ولا مفاتيح.
 */

const STAGING_REF = "stagingref000000001";
const PRODUCTION_REF = "productionref00001";
const DUMMY_KEY = "dummy-value-not-a-real-key";

function env(overrides: W12EnvLike = {}): W12EnvLike {
  return {
    W12_SUPABASE_INTEGRATION: "1",
    W12_SUPABASE_PROJECT_KIND: "staging",
    W12_SUPABASE_EXPECTED_PROJECT_REF: STAGING_REF,
    W12_SUPABASE_PRODUCTION_PROJECT_REF: PRODUCTION_REF,
    NEXT_PUBLIC_SUPABASE_URL: `https://${STAGING_REF}.supabase.co`,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: DUMMY_KEY,
    SUPABASE_SERVICE_ROLE_KEY: DUMMY_KEY,
    ...overrides,
  };
}

describe("W12 guard — بوابة التفعيل والهوية", () => {
  it("يرفض التشغيل ما لم تُفعَّل البوابة صراحة", () => {
    expect(isW12IntegrationEnabled(env())).toBe(true);
    expect(isW12IntegrationEnabled(env({ W12_SUPABASE_INTEGRATION: "0" }))).toBe(false);
    expect(() =>
      assertW12Environment(env({ W12_SUPABASE_INTEGRATION: undefined }))
    ).toThrow(/W12_GUARD_DISABLED/);
  });

  it("يرفض نوع بيئة غائبًا أو مجهولًا", () => {
    expect(() =>
      assertW12Environment(env({ W12_SUPABASE_PROJECT_KIND: undefined }))
    ).toThrow(/W12_GUARD_KIND/);
    expect(() =>
      assertW12Environment(env({ W12_SUPABASE_PROJECT_KIND: "production" }))
    ).toThrow(/W12_GUARD_KIND/);
  });

  it("يرفض غياب أيٍّ من بيانات الاتصال الثلاثة (بالاسم فقط، بلا قيم)", () => {
    for (const key of [
      "NEXT_PUBLIC_SUPABASE_URL",
      "NEXT_PUBLIC_SUPABASE_ANON_KEY",
      "SUPABASE_SERVICE_ROLE_KEY",
    ] as const) {
      let message = "";
      try {
        assertW12Environment(env({ [key]: undefined }));
      } catch (e) {
        message = (e as Error).message;
      }
      expect(message).toContain("W12_GUARD_MISSING");
      expect(message).toContain(key);
      expect(message).not.toContain(DUMMY_KEY);
    }
  });

  it("يقبل بيئة مرحلية مطابقة المرجع المتوقع ومخالفة لمرجع الإنتاج", () => {
    const cfg = assertW12Environment(env());
    expect(cfg.kind).toBe("staging");
    expect(cfg.projectRef).toBe(STAGING_REF);
  });

  it("يرفض عنوانًا يطابق مشروع الإنتاج حتى لو ضُبطت البوابة", () => {
    expect(() =>
      assertW12Environment(
        env({
          NEXT_PUBLIC_SUPABASE_URL: `https://${PRODUCTION_REF}.supabase.co`,
          W12_SUPABASE_EXPECTED_PROJECT_REF: PRODUCTION_REF,
        })
      )
    ).toThrow(/W12_GUARD/);
  });

  it("يرفض ما لم يُثبَت أنه مرحلي: بلا مرجع متوقع أو بلا مرجع إنتاج للمقارنة", () => {
    expect(() =>
      assertW12Environment(env({ W12_SUPABASE_EXPECTED_PROJECT_REF: undefined }))
    ).toThrow(/W12_GUARD_EXPECTED_REF_MISSING/);
    expect(() =>
      assertW12Environment(env({ W12_SUPABASE_PRODUCTION_PROJECT_REF: undefined }))
    ).toThrow(/W12_GUARD_PRODUCTION_REF_MISSING/);
    expect(() =>
      assertW12Environment(
        env({ NEXT_PUBLIC_SUPABASE_URL: "https://otherref000000000.supabase.co" })
      )
    ).toThrow(/W12_GUARD_STAGING_HOST_MISMATCH/);
  });

  it("يرفض تساوي المرجعين المتوقع والإنتاجي", () => {
    expect(() =>
      assertW12Environment(env({ W12_SUPABASE_PRODUCTION_PROJECT_REF: STAGING_REF }))
    ).toThrow(/W12_GUARD_REF_COLLISION/);
  });

  it("البيئة المحلية: تقبل المضيف المحلي فقط وترفض المضيف البعيد", () => {
    const local = assertW12Environment(
      env({
        W12_SUPABASE_PROJECT_KIND: "local",
        NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
        W12_SUPABASE_EXPECTED_PROJECT_REF: undefined,
        W12_SUPABASE_PRODUCTION_PROJECT_REF: undefined,
      })
    );
    expect(local.kind).toBe("local");
    expect(local.projectRef).toBeNull();

    expect(() =>
      assertW12Environment(
        env({
          W12_SUPABASE_PROJECT_KIND: "local",
          NEXT_PUBLIC_SUPABASE_URL: `https://${STAGING_REF}.supabase.co`,
        })
      )
    ).toThrow(/W12_GUARD_LOCAL_HOST/);
  });

  it("يرفض بروتوكول http على مضيف بعيد وعنوانًا غير قابل للتحليل", () => {
    expect(() =>
      assertW12Environment(env({ NEXT_PUBLIC_SUPABASE_URL: `http://${STAGING_REF}.supabase.co` }))
    ).toThrow(/W12_GUARD_URL_PROTOCOL/);
    expect(() =>
      assertW12Environment(env({ NEXT_PUBLIC_SUPABASE_URL: "ليس-عنوانًا" }))
    ).toThrow(/W12_GUARD_URL/);
  });

  it("F-01: يرفض المضيفات المزيّفة التي تبدأ بمرجع المشروع المتوقع", () => {
    // لاحقة نطاق أجنبي بعد supabase.co
    expect(() =>
      assertW12Environment(
        env({
          NEXT_PUBLIC_SUPABASE_URL: `https://${STAGING_REF}.supabase.co.attacker.example`,
        })
      )
    ).toThrow(/W12_GUARD_STAGING_HOST_MISMATCH/);

    // بادئة صحيحة على نطاق مختلف كليًا
    expect(() =>
      assertW12Environment(
        env({ NEXT_PUBLIC_SUPABASE_URL: `https://${STAGING_REF}.evil.example` })
      )
    ).toThrow(/W12_GUARD_STAGING_HOST_MISMATCH/);

    // نقطة ختامية في المضيف (صيغة مختلفة عن المضيف المتوقع حرفيًا)
    expect(() =>
      assertW12Environment(
        env({ NEXT_PUBLIC_SUPABASE_URL: `https://${STAGING_REF}.supabase.co.` })
      )
    ).toThrow(/W12_GUARD_STAGING_HOST_MISMATCH/);
  });

  it("F-01: يرفض رابط الإنتاج الدقيق حتى مع ضبط كل شيء آخر صح", () => {
    expect(() =>
      assertW12Environment(
        env({ NEXT_PUBLIC_SUPABASE_URL: `https://${PRODUCTION_REF}.supabase.co` })
      )
    ).toThrow(/W12_GUARD_STAGING_HOST_MISMATCH/);
  });

  it("F-01: يرفض بيانات اعتماد مضمّنة في الرابط ومنفذًا صريحًا على المضيف المرحلي", () => {
    expect(() =>
      assertW12Environment(
        env({
          NEXT_PUBLIC_SUPABASE_URL: `https://user:pass@${STAGING_REF}.supabase.co`,
        })
      )
    ).toThrow(/W12_GUARD_URL_USERINFO/);

    expect(() =>
      assertW12Environment(
        env({ NEXT_PUBLIC_SUPABASE_URL: `https://${STAGING_REF}.supabase.co:8443` })
      )
    ).toThrow(/W12_GUARD_STAGING_PORT/);
  });
});
