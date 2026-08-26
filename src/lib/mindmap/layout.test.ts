import { describe, expect, it } from "vitest";
import { layoutMindMap, nodesToContent, mindMapToText, branchColor } from "./layout";
import { mindMapContentSchema, type MindMapContent } from "@/schemas/mind-map";

const content: MindMapContent = mindMapContentSchema.parse({
  title: "خريطة",
  root: "المفهوم",
  branches: [
    { title: "فرع 1", children: ["أ", "ب", "ج"] },
    { title: "فرع 2", children: ["د", "هـ"] },
    { title: "فرع 3", children: ["و"] },
    { title: "فرع 4", children: ["ز", "ح"] },
  ],
});

describe("تخطيط الخريطة الذهنية", () => {
  it("ينتج عقدًا ووصلات متطابقة العدد", () => {
    const { nodes, edges } = layoutMindMap(content);
    // جذر + 4 فروع + 8 أبناء
    expect(nodes).toHaveLength(13);
    expect(edges).toHaveLength(12);
  });

  it("لا تتقاطع مواضع العقد (تمايز عمودي للأبناء)", () => {
    const { nodes } = layoutMindMap(content);
    const leaves = nodes.filter((n) => n.depth === 2);
    const ys = leaves.map((n) => Math.round(n.y / 20));
    expect(new Set(ys).size).toBe(ys.length);
  });

  it("يربط كل عقدة بوالدها الصحيح", () => {
    const { nodes, edges } = layoutMindMap(content);
    for (const edge of edges) {
      const target = nodes.find((n) => n.id === edge.target);
      expect(target?.parentId).toBe(edge.source);
    }
  });

  it("يعيد البنية الشجرية من العقد (round-trip)", () => {
    const { nodes } = layoutMindMap(content);
    const rebuilt = nodesToContent("خريطة", nodes, content.meta_info);
    expect(rebuilt.root).toBe(content.root);
    expect(rebuilt.branches.map((b) => b.title)).toEqual(content.branches.map((b) => b.title));
    expect(rebuilt.branches.flatMap((b) => b.children)).toEqual(
      content.branches.flatMap((b) => b.children),
    );
  });

  it("ألوان الفروع متمايزة حسب المستوى", () => {
    expect(branchColor(0)).not.toBe(branchColor(1));
    expect(branchColor(0)).toBe(branchColor(8)); // دورة الألوان
  });

  it("التفريغ النصي يبقى هرميًا", () => {
    const text = mindMapToText(content);
    expect(text.split("\n")[0]).toBe("المفهوم");
    expect(text).toContain("فرع 1");
    expect(text).toContain("• أ");
  });
});
