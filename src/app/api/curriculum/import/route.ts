import { z } from "zod";
import { handleRoute, ok, parseBody } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { curriculumBundleSchema, csvToBundle } from "@/lib/curriculum/import";
import { checkRateLimit } from "@/lib/rate-limit";

const bodySchema = z.object({
  /** صيغة JSON كاملة */
  bundle: z.unknown().optional(),
  /** نص CSV خام */
  csv: z.string().optional(),
  country: z.string().default("الجزائر"),
  systemName: z.string().optional(),
});

/**
 * استيراد المناهج — من CSV (Excel/Google Sheets) أو JSON.
 * ينشئ النظام/المستويات/المواد عند الحاجة ويتجاوز الوحدات الموجودة.
 */
export async function POST(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);

    /* الاستيراد يكتب في المناهج المشتركة لكل المستخدمين —
       بوابة مشرفين: CURRICULUM_IMPORT_EMAILS (مفصولة بفواصل).
       إن لم يُضبط المتغير فالبوابة مفتوحة للمسجلين (بيئة التطوير). */
    const allowList = (process.env.CURRICULUM_IMPORT_EMAILS ?? "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);
    if (allowList.length > 0 && user.email && !allowList.includes(user.email.toLowerCase())) {
      return ok(
        { error: "استيراد المناهج متاح لإدارة المنصة فقط — تواصل معنا إن احتجته.", code: "FORBIDDEN" },
        { status: 403 },
      );
    }

    /* حد معقول: 3 عمليات استيراد في الساعة لكل حساب */
    const limited = checkRateLimit(`curriculum-import:${user.id}`, 3, 3600_000);
    if (!limited.allowed) {
      return ok(
        { error: "بلغت حد الاستيراد لهذه الساعة.", code: "RATE_LIMITED" },
        { status: 429 },
      );
    }

    const body = await parseBody(request, bodySchema);

    let bundle: z.infer<typeof curriculumBundleSchema>;
    if (body.csv) {
      bundle = csvToBundle(body.csv, {
        country: body.country,
        systemName: body.systemName,
      });
    } else if (body.bundle && typeof body.bundle === "object") {
      bundle = curriculumBundleSchema.parse(body.bundle);
    } else {
      return ok(
        { error: "أرسل إما حزمة JSON أو نص CSV." },
        { status: 400 },
      );
    }

    const repo = await getRepository();
    const result = await repo.importCurriculumBundle(bundle);
    return ok({ result, bundle: { units: bundle.units.length } });
  });
}
