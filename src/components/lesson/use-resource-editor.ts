"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import type { ZodType, ZodTypeDef } from "zod";
import { api } from "@/lib/api-client";
import { useToast } from "@/components/ui/toast";
import type { ResourceInfo } from "./lesson-view";

/**
 * Hook مشترك لمحررات الموارد: حالة محلية + تتبع التعديل + الحفظ عبر PATCH.
 */
export function useResourceEditor<T>(resource: ResourceInfo, schema: ZodType<T, ZodTypeDef, unknown>) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { push } = useToast();

  const initial = React.useMemo(() => schema.parse(resource.content), [resource.content, schema]);
  const [content, setContent] = React.useState<T>(initial);
  const [saving, setSaving] = React.useState(false);

  // عند تحديث المورد من الخادم (بعد الاسترجاع) نزامن الحالة
  React.useEffect(() => {
    setContent(schema.parse(resource.content));
  }, [resource.content, schema]);

  const dirty = React.useMemo(
    () => JSON.stringify(content) !== JSON.stringify(initial),
    [content, initial],
  );

  const patch = React.useCallback(
    (partial: Partial<T> | ((prev: T) => T)) => {
      setContent((prev) =>
        typeof partial === "function" ? (partial as (prev: T) => T)(prev) : { ...prev, ...partial },
      );
    },
    [],
  );

  const save = React.useCallback(async (): Promise<boolean> => {
    const parsed = schema.safeParse(content);
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      push({
        tone: "error",
        title: "تعذّر الحفظ — بيانات غير مكتملة",
        description: first ? `${first.path.join(".")} — ${first.message}` : undefined,
      });
      return false;
    }
    setSaving(true);
    try {
      await api(`/api/resources/${resource.type}/${resource.id}`, {
        method: "PATCH",
        body: JSON.stringify({ content: parsed.data }),
      });
      push({ tone: "success", title: "تم الحفظ", description: "الإصدار السابق محفوظ في تاريخ النسخ" });
      await queryClient.invalidateQueries();
      router.refresh();
      return true;
    } catch (err) {
      push({
        tone: "error",
        title: "تعذّر الحفظ",
        description: err instanceof Error ? err.message : "أعد المحاولة",
      });
      return false;
    } finally {
      setSaving(false);
    }
  }, [content, resource.type, resource.id, schema, push, queryClient, router]);

  return { content, setContent, patch, dirty, saving, save };
}
