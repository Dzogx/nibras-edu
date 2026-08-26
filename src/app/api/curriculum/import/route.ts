import { z } from "zod";
import { handleRoute, ok, parseBody } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { curriculumBundleSchema, csvToBundle } from "@/lib/curriculum/import";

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
    await requireUser(request);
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
