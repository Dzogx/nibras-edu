"use client";

import * as React from "react";
import { useAuthStore, type AuthUser } from "@/stores/auth";

/** يزرع بيانات المستخدم من الخادم في مخزن العميل عند أول تحميل */
export function AuthBoot({ user, children }: { user: AuthUser; children: React.ReactNode }) {
  const storeUser = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);

  React.useEffect(() => {
    if (!storeUser && user) setUser(user);
  }, [storeUser, user, setUser]);

  return <>{children}</>;
}
