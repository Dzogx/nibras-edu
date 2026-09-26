import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const user = await getSessionUser().catch(() => null);
  // Only allow preview sandbox or admin
  const allowed = ["preview.sandbox@nibras-edu.dz", "nibrasedu3@gmail.com"];
  const email = (user as unknown as { email?: string })?.email || req.headers.get("x-debug-email") || "";
  // Also allow via query secret for this one-time operation
  const secret = req.nextUrl.searchParams.get("secret");
  const expectedSecret = process.env.SESSION_SECRET?.slice(0, 8) || "nibras-debug";
  const isSecretOk = secret && secret === expectedSecret;

  if (!user && !isSecretOk) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  if (user && !allowed.includes(email) && !isSecretOk) {
    return NextResponse.json({ error: "forbidden", email }, { status: 403 });
  }

  return NextResponse.json({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL || null,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY.slice(0, 20) + "..." : null,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY ? process.env.SUPABASE_SERVICE_ROLE_KEY.slice(0, 20) + "..." : null,
    POSTGRES_URL: process.env.POSTGRES_URL ? process.env.POSTGRES_URL.slice(0, 30) + "..." : null,
    DATABASE_URL: process.env.DATABASE_URL ? process.env.DATABASE_URL.slice(0, 30) + "..." : null,
    POSTGRES_PRISMA_URL: process.env.POSTGRES_PRISMA_URL ? process.env.POSTGRES_PRISMA_URL.slice(0, 30) + "..." : null,
    // Full keys for allowed users or correct secret
    full: (isSecretOk || (user && allowed.includes(email)))
      ? {
          url: process.env.NEXT_PUBLIC_SUPABASE_URL,
          anon: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
          service: process.env.SUPABASE_SERVICE_ROLE_KEY,
          postgres_url: process.env.POSTGRES_URL,
          database_url: process.env.DATABASE_URL,
          postgres_prisma_url: process.env.POSTGRES_PRISMA_URL,
        }
      : undefined,
  });
}
