import { describe, it, expect } from "vitest";
import { executeTaskGraph } from "../task/executor";
import type { TaskKind } from "../task/types";

describe("Phase 3 — Task Graph Executor", () => {
  it("ينفذ pipeline كـ Graph بالترتيب", async () => {
    const order: TaskKind[] = [];
    const res = await executeTaskGraph({
      TeacherContext: async () => { order.push("TeacherContext"); return { status: "success" }; },
      PedagogicalSpec: async () => { order.push("PedagogicalSpec"); return { status: "success" }; },
      Generation: async () => { order.push("Generation"); return { status: "success" }; },
      Validation: async () => { order.push("Validation"); return { status: "success" }; },
    });
    expect(order).toEqual(["TeacherContext","PedagogicalSpec","Generation","Validation"]);
    expect(res.finalState).toBe("success");
    expect(res.traces.some(t=>t.task==="TeacherContext" && t.status==="success")).toBe(true);
  });

  it("عند فشل Validation → Repair موجّه → Revalidate (لا إعادة كاملة)", async () => {
    let validationCalls = 0;
    const res = await executeTaskGraph({
      Generation: async () => ({ status: "success" }),
      Validation: async () => {
        validationCalls += 1;
        if (validationCalls===1) return { status: "failed", errorCode: "BLOOM_MISMATCH", affectedNodeId: "question:3" };
        return { status: "success" };
      },
      Repair: async () => ({ status: "success" }),
    }, { withRepair: true });
    expect(res.repairedCount).toBe(1);
    expect(res.finalState).toBe("success");
    expect(res.traces.some(t=>t.task==="Repair")).toBe(true);
  });

  it("فشل بدون Repair يبقى failed", async () => {
    const res = await executeTaskGraph({
      Generation: async () => ({ status: "success" }),
      Validation: async () => ({ status: "failed", errorCode: "SCOPE_OUT_OF_SCOPE" }),
    }, { withRepair: false });
    expect(res.finalState).toBe("failed");
  });

  it("يتخطى HumanReview/Approval/Export (تحتاج تدخل بشري)", async () => {
    const res = await executeTaskGraph({
      TeacherContext: async () => ({ status: "success" }),
    });
    expect(res.traces.some(t=>t.task==="HumanReview" && t.status==="skipped")).toBe(true);
  });
});
