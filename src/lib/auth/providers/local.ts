import { cookies } from "next/headers";
import { randomUUID } from "crypto";
import { getStore } from "@/lib/data/store";
import { generateToken, hashPassword, verifyPassword } from "@/lib/auth/password";
import { ensureSeed } from "@/lib/data/local/repository";
import type { LoginInput, RegisterInput } from "@/schemas/api";
import { logger } from "@/lib/logger";

export const SESSION_COOKIE = "nibras_session";
const SESSION_TTL_MS = 30 * 24 * 3600 * 1000;

export interface LocalAuthUser {
  id: string;
  email: string;
  fullName: string;
  firstName?: string;
  lastName?: string;
  gender?: "m" | "f";
  wilaya?: string;
  school?: string;
  phone?: string;
}

function cookieOptions() {
  const isProd = process.env.NODE_ENV === "production";
  return {
    httpOnly: true,
    // SameSite=None في الإنتاج لتعمل الجلسة داخل إطارات المعاينة المضمّنة (HTTPS)
    sameSite: (isProd ? "none" : "lax") as "none" | "lax",
    secure: isProd,
    path: "/",
    maxAge: SESSION_TTL_MS / 1000,
  };
}

export const localAuthProvider = {
  kind: "local" as const,

  async register(input: RegisterInput): Promise<LocalAuthUser> {
    await ensureSeed();
    const store = getStore();
    const email = input.email.toLowerCase().trim();
    const exists = await store.read((data) => data.users.some((u) => u.email === email));
    if (exists) {
      throw new Error("هذا البريد الإلكتروني مسجَّل مسبقًا.");
    }
    const userId = randomUUID();
    const fullName = `${input.firstName} ${input.lastName}`.trim();
    await store.mutate((data) => {
      data.users.push({
        id: userId,
        email,
        passwordHash: hashPassword(input.password),
        fullName,
        firstName: input.firstName.trim(),
        lastName: input.lastName.trim(),
        gender: input.gender,
        wilaya: input.wilaya,
        school: input.school,
        phone: input.phone,
        avatarUrl: null,
        country: input.country,
        language: input.language,
        createdAt: new Date().toISOString(),
      });
    });
    const user: LocalAuthUser = {
      id: userId,
      email,
      fullName,
      firstName: input.firstName.trim(),
      lastName: input.lastName.trim(),
      gender: input.gender,
      wilaya: input.wilaya,
      school: input.school,
      phone: input.phone,
    };
    await this.startSession(userId);
    return user;
  },

  async login(input: LoginInput): Promise<LocalAuthUser> {
    await ensureSeed();
    const store = getStore();
    const email = input.email.toLowerCase().trim();
    const user = await store.read((data) => data.users.find((u) => u.email === email));
    if (!user || !verifyPassword(input.password, user.passwordHash)) {
      throw new Error("البريد الإلكتروني أو كلمة المرور غير صحيحة.");
    }
    await this.startSession(user.id);
    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      firstName: user.firstName,
      lastName: user.lastName,
      gender: user.gender,
      wilaya: user.wilaya,
      school: user.school,
      phone: user.phone,
    };
  },

  async startSession(userId: string, token?: string): Promise<string> {
    const store = getStore();
    const sessionToken = token ?? generateToken();
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
    await store.mutate((data) => {
      data.sessions.push({ token: sessionToken, userId, expiresAt });
      data.sessions = data.sessions.filter((s) => new Date(s.expiresAt) > new Date());
    });
    const cookieStore = await cookies();
    cookieStore.set(SESSION_COOKIE, sessionToken, cookieOptions());
    return sessionToken;
  },

  async logout(): Promise<void> {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE)?.value;
    if (token) {
      const store = getStore();
      await store.mutate((data) => {
        data.sessions = data.sessions.filter((s) => s.token !== token);
      });
    }
    cookieStore.delete(SESSION_COOKIE);
  },

  async getUserByToken(token: string): Promise<LocalAuthUser | null> {
    const store = getStore();
    return store.read((data) => {
      const session = data.sessions.find((s) => s.token === token);
      if (!session) return null;
      if (new Date(session.expiresAt) < new Date()) return null;
      const user = data.users.find((u) => u.id === session.userId);
      if (!user) return null;
      return {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        firstName: user.firstName,
        lastName: user.lastName,
        gender: user.gender,
        wilaya: user.wilaya,
        school: user.school,
        phone: user.phone,
      };
    });
  },

  async requestPasswordReset(email: string): Promise<string | null> {
    const store = getStore();
    const user = await store.read((data) => data.users.find((u) => u.email === email.toLowerCase().trim()));
    if (!user) {
      // لا نكشف وجود البريد — سلوك أمني قياسي
      logger.info("password reset requested for unknown email");
      return null;
    }
    const token = generateToken(24);
    const expiresAt = new Date(Date.now() + 3600 * 1000).toISOString();
    await store.mutate((data) => {
      data.resetTokens.push({ token, userId: user.id, expiresAt });
    });
    // في الوضع المحلي لا يوجد بريد مُهيأ — نعيد الرابط للتطوير فقط
    logger.info("dev reset token generated", { userId: user.id });
    return token;
  },

  async resetPassword(token: string, password: string): Promise<void> {
    const store = getStore();
    const record = await store.read((data) => data.resetTokens.find((r) => r.token === token));
    if (!record || new Date(record.expiresAt) < new Date()) {
      throw new Error("رابط إعادة التعيين غير صالح أو منتهي الصلاحية.");
    }
    await store.mutate((data) => {
      const user = data.users.find((u) => u.id === record.userId);
      if (user) user.passwordHash = hashPassword(password);
      data.resetTokens = data.resetTokens.filter((r) => r.token !== token);
      // إبطال كل جلسات المستخدم بعد تغيير كلمة المرور
      data.sessions = data.sessions.filter((s) => s.userId !== record.userId);
    });
  },
};
