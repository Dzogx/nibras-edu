import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { UnauthorizedError, BadRequestError } from "@/lib/http-errors";

function importsOf(rel: string): string[] {
  const src = readFileSync(resolve(process.cwd(), rel), "utf8");
  const out: string[] = [];
  const re = /from\s+["']([^"']+)["']/g;
  for (const m of src.matchAll(re)) out.push(m[1]!);
  return out;
}

describe("كسر دورة المصادقة/المساعدات", () => {
  it("api-helpers لا يستورد session ولا محرك الذكاء", () => {
    const imps = importsOf("src/lib/api-helpers.ts");
    expect(imps.some((s) => s.includes("auth/session"))).toBe(false);
    expect(imps.some((s) => s.includes("services/ai") || s === "@/lib/ai")).toBe(false);
  });
  it("مزود supabase لا يستورد api-helpers", () => {
    expect(importsOf("src/lib/auth/providers/supabase.ts").some((s) => s.includes("api-helpers"))).toBe(false);
  });
  it("session لا يستورد مزود supabase ولا getRepository بشكل ثابت", () => {
    const imps = importsOf("src/lib/auth/session.ts");
    expect(imps.some((s) => s.includes("providers/supabase"))).toBe(false);
    expect(imps.some((s) => s.includes("lib/data") && !s.includes("supabase/client"))).toBe(false);
  });
  it("الأخطاء تُميَّز بالاسم بعد النقل", () => {
    expect(new UnauthorizedError().name).toBe("UnauthorizedError");
    expect(new BadRequestError("x").message).toBe("x");
  });
});
