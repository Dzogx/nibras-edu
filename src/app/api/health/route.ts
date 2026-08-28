import { NextResponse } from "next/server";
import { getRepository } from "@/lib/data";
import { isSupabaseConfigured } from "@/lib/data/supabase/client";

/**
 * نقطة فحص صحة الموقع — لخدمات مراقبة التشغيل (UptimeRobot، Better Stack…).
 * عامة بلا مصادقة: تعيد 200 عند السلامة و503 عند تعطل قاعدة البيانات.
 */
export const dynamic = "force-dynamic";

export async function GET() {
  const checks: {
    status: "ok" | "degraded";
    app: string;
    database: "ok" | "error";
    dataMode: "supabase" | "local";
    timestamp: string;
  } = {
    status: "ok",
    app: "ok",
    database: "ok",
    dataMode: isSupabaseConfigured() ? "supabase" : "local",
    timestamp: new Date().toISOString(),
  };

  try {
    const repo = await getRepository();
    await repo.getCurriculum(); // فحص اتصال خفيف
    checks.dataMode = repo.kind === "supabase" ? "supabase" : "local";
  } catch {
    checks.database = "error";
    checks.status = "degraded";
  }

  return NextResponse.json(checks, {
    status: checks.status === "ok" ? 200 : 503,
  });
}
