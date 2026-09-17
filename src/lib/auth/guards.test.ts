import { describe, expect, it } from "vitest";
import {
  clientKeyFromRequest,
  guardLoginAttempts,
  guardRegistrations,
  guardPasswordResets,
} from "./guards";

/**
 * حُراس المصادقة — في بيئة الاختبار لا يُضبط Supabase
 * فيكون السقوط الآمن هو العدّاد في الذاكرة (طبقة واحدة حتمية).
 */

function fakeRequest(ip?: string): Request {
  const headers = new Headers();
  if (ip) headers.set("x-forwarded-for", ip);
  return new Request("https://nibras.dz/api/auth/login", { headers });
}

describe("حُراس المصادقة (العدّاد الموزَّع بسقوط الذاكرة)", () => {
  it("مفتاح العميل يمزج البريد وIP", () => {
    const req = fakeRequest("41.100.1.1");
    expect(clientKeyFromRequest(req, "Teacher@DZ.com")).toContain("teacher@dz.com");
    expect(clientKeyFromRequest(req, "Teacher@DZ.com")).toContain("41.100.1.1");
    expect(clientKeyFromRequest(fakeRequest())).toContain("any@");
  });

  it("حارس الدخول: يسمح 10 ثم يحجب (نافذة ربع ساعة)", async () => {
    const key = `test-login-${Math.random().toString(36).slice(2)}`;
    for (let i = 1; i <= 10; i += 1) {
      const g = await guardLoginAttempts(key);
      expect(g.allowed, `المحاولة ${i} يجب أن تُسمح`).toBe(true);
    }
    const blocked = await guardLoginAttempts(key);
    expect(blocked.allowed).toBe(false);
    expect(blocked.message).toContain("محاولات كثيرة");
  });

  it("حارس التسجيل: 5 في الساعة ثم حجب", async () => {
    const key = `test-reg-${Math.random().toString(36).slice(2)}`;
    for (let i = 1; i <= 5; i += 1) {
      expect((await guardRegistrations(key)).allowed).toBe(true);
    }
    expect((await guardRegistrations(key)).allowed).toBe(false);
  });

  it("حارس الاستعادة: 5 في الساعة لكل بريد ثم حجب", async () => {
    const key = `test-forgot-${Math.random().toString(36).slice(2)}`;
    for (let i = 1; i <= 5; i += 1) {
      expect((await guardPasswordResets(key)).allowed).toBe(true);
    }
    expect((await guardPasswordResets(key)).allowed).toBe(false);
  });

  it("المفاتيح المختلفة لا تتداخل", async () => {
    const a = await guardLoginAttempts(`iso-a-${Math.random()}`);
    const b = await guardLoginAttempts(`iso-b-${Math.random()}`);
    expect(a.allowed).toBe(true);
    expect(b.allowed).toBe(true);
  });
});
