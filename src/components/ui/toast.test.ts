import { describe, expect, it, beforeEach } from "vitest";
import { useToastStore } from "./toast";

/* ============================================================
 * الإشعارات: نافذة منع التكرار (2.5 ث) والسقف المرئي (4)
 * ============================================================ */

describe("toast: منع التكرار والسقف", () => {
  beforeEach(() => useToastStore.setState({ toasts: [] }));

  it("نفس العنوان والنبرة خلال 2.5 ثانية = إشعار واحد", () => {
    const a = useToastStore.getState().push({ title: "حُفظ الجدول", tone: "success" });
    const b = useToastStore.getState().push({ title: "حُفظ الجدول", tone: "success" });
    expect(b).toBe(a);
    expect(useToastStore.getState().toasts).toHaveLength(1);
  });

  it("نبرة مختلفة لا تُدمج", () => {
    useToastStore.getState().push({ title: "حُفظ الجدول", tone: "success" });
    useToastStore.getState().push({ title: "حُفظ الجدول", tone: "error" });
    expect(useToastStore.getState().toasts).toHaveLength(2);
  });

  it("السقف المرئي 4: ستة دفعات متتالية تُبقي الأخيرة", () => {
    for (let i = 0; i < 6; i++) {
      useToastStore.getState().push({ title: `م${i}`, tone: "info" });
    }
    const t = useToastStore.getState().toasts;
    expect(t).toHaveLength(4);
    expect(t[0]!.title).toBe("م2");
    expect(t[3]!.title).toBe("م5");
  });
});
