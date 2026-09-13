"use client";

import { create } from "zustand";
import { api, setBearerToken, initBearerFromStorage } from "@/lib/api-client";

export interface AuthUser {
  id: string;
  email: string | null;
  fullName: string;
  country?: string;
  language?: "ar" | "fr" | "en";
  /** الهوية المهنية (تُجمع عند التسجيل وتُحدَّث من الإعدادات) */
  firstName?: string;
  lastName?: string;
  gender?: "m" | "f";
  wilaya?: string;
  school?: string;
  phone?: string;
  levels?: string[];
  subjects?: string[];
}

interface AuthStore {
  user: AuthUser | null;
  ready: boolean;
  init: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (input: {
    firstName: string;
    lastName: string;
    gender: "m" | "f";
    wilaya: string;
    school: string;
    phone: string;
    email: string;
    password: string;
    country: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
  setUser: (user: AuthUser | null) => void;
}

export const useAuthStore = create<AuthStore>((set) => ({
  user: null,
  ready: false,

  init: async () => {
    initBearerFromStorage();
    try {
      const data = await api<{ user: AuthUser | null }>("/api/auth/me");
      set({ user: data.user, ready: true });
    } catch {
      set({ user: null, ready: true });
    }
  },

  login: async (email, password) => {
    const data = await api<{ user: AuthUser; sessionToken?: string }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    if (data.sessionToken) setBearerToken(data.sessionToken);
    set({ user: data.user });
  },

  register: async (input) => {
    const data = await api<{ user: AuthUser; sessionToken?: string }>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ ...input, language: "ar" }),
    });
    if (data.sessionToken) setBearerToken(data.sessionToken);
    set({ user: data.user });
    /* الهوية المحلية للمولدات فورًا (الولاية والهاتف والمؤسسة) */
    try {
      localStorage.setItem(
        "nibras_identity",
        JSON.stringify({
          fullName: data.user.fullName,
          schoolName: input.school,
          wilaya: input.wilaya,
          directorate: input.wilaya ? `مديرية التربية لولاية ${input.wilaya}` : "",
          subjects: ["التاريخ", "الجغرافيا", "التربية المدنية"],
          phone: input.phone,
          greetingTitle: "auto",
        }),
      );
    } catch {
      /* localStorage قد يكون مقيدًا — لا يوقف التسجيل */
    }
  },

  logout: async () => {
    await api("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    setBearerToken(null);
    set({ user: null });
  },

  setUser: (user) => set({ user }),
}));
