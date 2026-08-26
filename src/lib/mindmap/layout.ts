import type { MapEdge, MapNode, MindMapContent } from "@/schemas/mind-map";

/**
 * تحويل بنية الخريطة الشجرية إلى عقد ووصلات مع تخطيط تلقائي
 * (جذر في الوسط، فروع موزعة يمينًا ويسارًا — خريطة ذهنية كلاسيكية).
 */

export interface MindMapLayout {
  nodes: MapNode[];
  edges: MapEdge[];
}

const BRANCH_COLORS = [
  "#0d9488", // teal-600
  "#d97706", // amber-600
  "#7c3aed", // violet-600
  "#dc2626", // red-600
  "#2563eb", // blue-600
  "#16a34a", // green-600
  "#db2777", // pink-600
  "#65a30d", // lime-600
];

export function branchColor(index: number): string {
  return BRANCH_COLORS[index % BRANCH_COLORS.length]!;
}

/** المسافة الأفقية/العمودية بين المستويات */
const X_GAP = 260;
const Y_GAP = 110;

export function layoutMindMap(content: MindMapContent): MindMapLayout {
  const nodes: MapNode[] = [];
  const edges: MapEdge[] = [];

  const rootId = "root";
  nodes.push({ id: rootId, label: content.root, depth: 0, x: 0, y: 0, parentId: null });

  const branchCount = content.branches.length;
  let cursorY = 0;

  content.branches.forEach((branch, bi) => {
    // نوزع الفروع: النصف الأول يسارًا والنصف الثاني يمينًا
    const side = bi % 2 === 0 ? -1 : 1;
    const branchId = `b-${bi}`;
    const childrenCount = branch.children.length;
    const groupHeight = Math.max(childrenCount, 1) * Y_GAP;
    const groupStartY = cursorY;
    const groupCenterY = groupStartY + groupHeight / 2 - Y_GAP / 2;

    nodes.push({
      id: branchId,
      label: branch.title,
      depth: 1,
      x: side * X_GAP,
      y: groupCenterY,
      parentId: rootId,
    });
    edges.push({ id: `e-${rootId}-${branchId}`, source: rootId, target: branchId });

    branch.children.forEach((child, ci) => {
      const childId = `b-${bi}-c-${ci}`;
      const y = groupStartY + ci * Y_GAP;
      nodes.push({
        id: childId,
        label: child,
        depth: 2,
        x: side * X_GAP * 2,
        y,
        parentId: branchId,
      });
      edges.push({ id: `e-${branchId}-${childId}`, source: branchId, target: childId });
    });

    cursorY = groupStartY + groupHeight + Y_GAP * 0.6;
  });

  // إعادة توسيط الجذر عموديًا
  if (nodes.length > 1) {
    const ys = nodes.filter((n) => n.depth > 0).map((n) => n.y);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const root = nodes[0]!;
    root.y = (minY + maxY) / 2;
  }

  void branchCount;
  return { nodes, edges };
}

/** إعادة بناء البنية الشجرية من العقد المعدلة (بعد السحب/التعديل) */
export function nodesToContent(
  title: string,
  nodes: MapNode[],
  meta: MindMapContent["meta_info"],
): MindMapContent {
  const root = nodes.find((n) => n.depth === 0);
  if (!root) {
    return { title, root: title, branches: [{ title: "فرع", children: [] }], meta_info: meta };
  }
  const branches = nodes
    .filter((n) => n.depth === 1 && n.parentId === root.id)
    .map((branch) => ({
      title: branch.label,
      children: nodes
        .filter((n) => n.depth === 2 && n.parentId === branch.id)
        .map((n) => n.label),
    }));
  return {
    title,
    root: root.label,
    branches: branches.length > 0 ? branches : [{ title: "فرع جديد", children: [] }],
    meta_info: meta,
  };
}

/** تفريغ الخريطة كنص هرمي (للتصدير والعرض البسيط) */
export function mindMapToText(content: MindMapContent): string {
  const lines = [content.root];
  for (const branch of content.branches) {
    lines.push(`  ├─ ${branch.title}`);
    for (const child of branch.children) {
      lines.push(`  │    • ${child}`);
    }
  }
  return lines.join("\n");
}
