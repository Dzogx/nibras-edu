import { unstable_cache } from "next/cache";
import { getRepository } from "@/lib/data";

/* ============================================================
 * بوابة البيتا: قرار «هل يحتاج ختمًا؟» مخزون 5 دقائق مع إبطال
 * فوري بالوسم عند ختم الموافقة — لا جولة قاعدة إضافية لكل طلب
 * ============================================================ */
export async function getBetaGate(userId: string): Promise<{ beta: boolean; accepted: boolean }> {
  return unstable_cache(
    async () => {
      const profile = await getRepository()
        .then((r) => r.getProfile(userId))
        .catch(() => null);
      const s = (profile as { settings?: Record<string, unknown> } | null)?.settings ?? {};
      return {
        beta: s.beta === true,
        accepted: (s.consent as { accepted?: boolean } | undefined)?.accepted === true,
      };
    },
    ["beta-gate", userId],
    { tags: [`beta-gate:${userId}`], revalidate: 300 },
  )();
}

export function betaGateTag(userId: string): string {
  return `beta-gate:${userId}`;
}
