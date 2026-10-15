import { NextResponse } from "next/server";
import map from "@/data/curriculum-map.json";

/* ============================================================
 * المنهاج هديةً (قرار ليلة 2026-10-14): خريطة الوضعيات الرسمية
 * بياناتٌ عامة لكل مطور جزائري — بلا مصادقة، بلا تتبع.
 * ============================================================ */
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(
    {
      license: "بيانات رسمية معاد هيكلتها — حرة الاستعمال بالإسناد إلى المنصة والمناهج الرسمية",
      generatedAt: new Date().toISOString(),
      map,
    },
    { headers: { "Cache-Control": "public, max-age=86400" } },
  );
}
