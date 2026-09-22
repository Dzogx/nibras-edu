"use client";

import * as React from "react";
import {
  Background,
  Controls,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Edge,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { ImageDown, LayoutGrid, Plus, Save, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/form-controls";
import { mindMapContentSchema, type MindMapContent, type MapNode } from "@/schemas/mind-map";
import { branchColor, layoutMindMap, nodesToContent } from "@/lib/mindmap/layout";
import { useResourceEditor } from "@/components/lesson/use-resource-editor";
import { useToast } from "@/components/ui/toast";
import type { ResourceInfo } from "@/components/lesson/lesson-view";
import { cn } from "@/lib/utils";

/* ============================================================
 * محرر الخريطة الذهنية — React Flow تفاعلي بالكامل
 * سحب العقد • تعديل النص • إضافة/حذف • تكبير • إعادة ترتيب • PNG
 * ============================================================ */

type MapNodeData = {
  label: string;
  depth: number;
  color: string;
  onLabelChange?: (label: string) => void;
};

type FlowNode = Node<MapNodeData, "mapNode">;

function MapNodeView({ data, selected }: NodeProps<FlowNode>) {
  const [editing, setEditing] = React.useState(false);
  const [draft, setDraft] = React.useState(data.label);

  function commit() {
    setEditing(false);
    const clean = draft.trim();
    if (clean && clean !== data.label) {
      data.onLabelChange?.(clean);
    } else {
      setDraft(data.label);
    }
  }

  const isRoot = data.depth === 0;

  return (
    <div
      onDoubleClick={() => {
        setDraft(data.label);
        setEditing(true);
      }}
      tabIndex={0}
      aria-label={`عقدة: ${data.label}`}
      className={cn(
        "flex min-w-24 max-w-64 cursor-grab items-center justify-center rounded-2xl border-2 px-3 py-2 text-center shadow-soft transition-shadow select-none",
        isRoot ? "text-sm font-black text-white" : "text-xs font-bold",
        isRoot ? "min-w-36 px-5 py-3 text-base" : "",
        selected ? "ring-4 ring-brand-500/30" : "",
      )}
      style={{
        backgroundColor: data.color,
        borderColor: selected ? "#0d9488" : `${data.color}cc`,
        color: data.depth <= 1 ? "#fff" : "#134e4a",
      }}
      title="انقر مرتين للتعديل"
    >
      {editing ? (
        <input
          autoFocus
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") commit();
            if (e.key === "Escape") {
              setDraft(data.label);
              setEditing(false);
            }
          }}
          className="w-40 rounded border border-sand-300 bg-sand-50 px-1 text-center text-ink-900 outline-none"
          dir="auto"
          aria-label="نص العقدة"
        />
      ) : (
        <span dir="auto">{data.label}</span>
      )}
    </div>
  );
}

const nodeTypes = { mapNode: MapNodeView };

/** الغلاف: useReactFlow تتطلب ReactFlowProvider كجدّ */
export function MindMapEditor({ resource }: { resource: ResourceInfo }) {
  return (
    <ReactFlowProvider>
      <MindMapEditorInner resource={resource} />
    </ReactFlowProvider>
  );
}

function MindMapEditorInner({ resource }: { resource: ResourceInfo }) {
  const { content, patch, dirty, saving, save } = useResourceEditor<MindMapContent>(
    resource,
    mindMapContentSchema,
  );

  const [nodes, setNodes, onNodesChange] = useNodesState<FlowNode>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const { fitView, getViewport } = useReactFlow();
  const { push } = useToast();
  const wrapperRef = React.useRef<HTMLDivElement>(null);
  const [exporting, setExporting] = React.useState(false);

  // مزامنة عند تحديث المحتوى من الخادم
  React.useEffect(() => {
    const layout = content.layout && content.layout.length > 0 ? content.layout : layoutMindMap(content).nodes;
    const flowNodes: FlowNode[] = layout.map((n) => ({
      id: n.id,
      type: "mapNode",
      position: { x: n.x, y: n.y },
      data: {
        label: n.label,
        depth: n.depth,
        color: colorFor(n),
        onLabelChange: (label: string) => renameNode(n.id, label),
      },
    }));
    const flowEdges: Edge[] = layout
      .filter((n) => n.parentId)
      .map((n) => ({
        id: `e-${n.parentId}-${n.id}`,
        source: n.parentId!,
        target: n.id,
        style: { stroke: "#d8cfba", strokeWidth: 2 },
      }));
    setNodes(flowNodes);
    setEdges(flowEdges);
    setTimeout(() => fitView({ padding: 0.15, duration: 300 }), 50);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [content]);

  function colorFor(node: Pick<MapNode, "id" | "depth">): string {
    if (node.depth === 0) return "#0d9488";
    if (node.depth === 1) {
      const branchIndex = Number(node.id.split("-")[1] ?? 0);
      return branchColor(branchIndex);
    }
    return "#f5f2ea";
  }

  function renameNode(id: string, label: string) {
    setNodes((nds) =>
      nds.map((n) => (n.id === id ? { ...n, data: { ...n.data, label } } : n)),
    );
  }

  function addChild(parentId: string, depth: number) {
    if (depth >= 2) return;
    const parent = nodes.find((n) => n.id === parentId);
    if (!parent) return;
    const id = `n-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const offset = depth === 0 ? 260 : 260;
    const side = parent.position.x >= 0 ? 1 : -1;
    const newNode: FlowNode = {
      id,
      type: "mapNode",
      position: { x: parent.position.x + side * offset, y: parent.position.y + (Math.random() - 0.5) * 120 },
      data: { label: "عقدة جديدة", depth: depth + 1, color: depth === 0 ? branchColor(nodes.filter((n) => n.data.depth === 1).length) : "#f5f2ea" },
    };
    setNodes((nds) => [...nds, newNode]);
    setEdges((eds) => [
      ...eds,
      { id: `e-${parentId}-${id}`, source: parentId, target: id, style: { stroke: "#d8cfba", strokeWidth: 2 } },
    ]);
    setTimeout(() => fitView({ padding: 0.15, duration: 300 }), 50);
  }

  function deleteNode(id: string) {
    const node = nodes.find((n) => n.id === id);
    if (!node || node.data.depth === 0) {
      push({ tone: "warning", title: "لا يمكن حذف جذر الخريطة" });
      return;
    }
    // حذف العقدة وكل أبنائها
    const toDelete = new Set<string>([id]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const n of nodes) {
        if (toDelete.has(n.id)) continue;
        if (n.id.startsWith("b-") || n.id.startsWith("n-")) {
          const parentId = edges.find((e) => e.target === n.id)?.source;
          if (parentId && toDelete.has(parentId)) {
            toDelete.add(n.id);
            changed = true;
          }
        }
      }
    }
    setNodes((nds) => nds.filter((n) => !toDelete.has(n.id)));
    setEdges((eds) => eds.filter((e) => !toDelete.has(e.source) && !toDelete.has(e.target)));
    void node;
  }

  function relayout() {
    const tree = currentTree();
    const { nodes: layoutNodes, edges: layoutEdges } = layoutMindMap(tree);
    setNodes((nds) =>
      layoutNodes.map((n) => {
        const existing = nds.find((x) => x.id === n.id);
        const data = existing?.data ?? {
          label: n.label,
          depth: n.depth,
          color: colorFor(n),
        };
        return {
          id: n.id,
          type: "mapNode" as const,
          position: { x: n.x, y: n.y },
          data: { ...data, label: n.label, depth: n.depth, color: colorFor(n), onLabelChange: (label: string) => renameNode(n.id, label) },
        };
      }),
    );
    setEdges(
      layoutEdges.map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
        style: { stroke: "#d8cfba", strokeWidth: 2 },
      })),
    );
    setTimeout(() => fitView({ padding: 0.15, duration: 400 }), 50);
    push({ tone: "info", title: "أُعيد ترتيب الخريطة تلقائيًا" });
  }

  /** البنية الشجرية الحالية من العقد */
  function currentTree(): MindMapContent {
    const mapNodes: MapNode[] = nodes.map((n) => ({
      id: n.id,
      label: n.data.label,
      depth: n.data.depth,
      x: n.position.x,
      y: n.position.y,
      parentId: edges.find((e) => e.target === n.id)?.source ?? null,
    }));
    return nodesToContent(content.title, mapNodes, content.meta_info);
  }

  async function handleSave() {
    const tree = currentTree();
    patch((prev) => ({
      ...prev,
      root: tree.root,
      branches: tree.branches,
      layout: nodes.map((n) => ({
        id: n.id,
        label: n.data.label,
        depth: n.data.depth,
        x: Math.round(n.position.x),
        y: Math.round(n.position.y),
        parentId: edges.find((e) => e.target === n.id)?.source ?? null,
      })),
    }));
    setTimeout(() => void save(), 0);
  }

  async function exportPng() {
    setExporting(true);
    try {
      const { toPng } = await import("html-to-image");
      const viewportElement = wrapperRef.current?.querySelector<HTMLElement>(".react-flow__viewport");
      if (!viewportElement) throw new Error("viewport");
      const bounds = nodes.reduce(
        (acc, n) => ({
          minX: Math.min(acc.minX, n.position.x),
          minY: Math.min(acc.minY, n.position.y),
          maxX: Math.max(acc.maxX, n.position.x + 220),
          maxY: Math.max(acc.maxY, n.position.y + 80),
        }),
        { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity },
      );
      const width = bounds.maxX - bounds.minX + 120;
      const height = bounds.maxY - bounds.minY + 120;
      const zoom = Math.min(1.5, Math.max(0.4, getViewport().zoom));
      const dataUrl = await toPng(viewportElement, {
        backgroundColor: "#fbfaf7",
        width: width * zoom,
        height: height * zoom,
        style: {
          width: `${width}px`,
          height: `${height}px`,
          transform: `translate(${-bounds.minX + 60}px, ${-bounds.minY + 60}px) scale(${zoom})`,
          transformOrigin: "top left",
        },
      });
      const link = document.createElement("a");
      link.download = `${content.title || "mind-map"}.png`;
      link.href = dataUrl;
      link.click();
      push({ tone: "success", title: "تم تصدير الخريطة PNG" });
    } catch {
      push({ tone: "error", title: "تعذّر تصدير PNG", description: "أعد المحاولة بعد لحظات." });
    } finally {
      setExporting(false);
    }
  }

  /* الشجرة الجانبية للتحرير السريع */
  const root = nodes.find((n) => n.data.depth === 0);
  const childrenOf = (id: string) =>
    nodes.filter((n) => edges.find((e) => e.target === n.id)?.source === id);

  return (
    <div className="space-y-4">
      <Card className="sticky top-16 z-10">
        <CardContent className="flex flex-wrap items-center justify-between gap-2 p-3">
          <div className="flex items-center gap-2">
            <Input
              className="h-9 w-56"
              value={content.title}
              placeholder="عنوان الخريطة"
              onChange={(e) => patch((p) => ({ ...p, title: e.target.value }))}
              aria-label="عنوان الخريطة"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Button variant="outline" size="sm" onClick={relayout}>
              <LayoutGrid className="size-3.5" aria-hidden />
              إعادة الترتيب
            </Button>
            <Button variant="outline" size="sm" onClick={exportPng} loading={exporting}>
              <ImageDown className="size-3.5" aria-hidden />
              تصدير PNG
            </Button>
            <Button size="sm" onClick={handleSave} loading={saving} disabled={!dirty}>
              <Save className="size-3.5" aria-hidden />
              {dirty ? "حفظ" : "محفوظ ✓"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-[1fr_260px]">
        {/* اللوحة */}
        <Card className="overflow-hidden">
          <div ref={wrapperRef} className="h-[520px] w-full md:h-[600px]" dir="ltr">
            <ReactFlow
              nodes={nodes}
              edges={edges}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              nodeTypes={nodeTypes}
              fitView
              minZoom={0.15}
              maxZoom={2}
              proOptions={{ hideAttribution: true }}
              deleteKeyCode={null}
            >
              <Background color="#e9e4d8" gap={22} />
              <Controls showInteractive={false} />
              <MiniMap pannable zoomable className="!bg-white" />
            </ReactFlow>
          </div>
        </Card>

        {/* الشجرة الجانبية */}
        <Card className="h-fit">
          <CardContent className="p-4">
            <Label>هيكل الخريطة</Label>
            <p className="mb-3 text-[11px] text-ink-500">
              انقر مرتين على أي عقدة في اللوحة لتعديلها، أو استعمل الأدوات هنا
            </p>
            {root ? (
              <div className="space-y-1.5 text-sm">
                <TreeRow
                  node={root}
                  onRename={(label) => renameNode(root.id, label)}
                  onAddChild={() => addChild(root.id, 0)}
                  onDelete={() => deleteNode(root.id)}
                  canDelete={false}
                  canAdd
                />
                {childrenOf(root.id).map((branch) => (
                  <div key={branch.id} className="ms-4 space-y-1.5">
                    <TreeRow
                      node={branch}
                      onRename={(label) => renameNode(branch.id, label)}
                      onAddChild={() => addChild(branch.id, 1)}
                      onDelete={() => deleteNode(branch.id)}
                      canDelete
                      canAdd
                    />
                    {childrenOf(branch.id).map((child) => (
                      <div key={child.id} className="ms-4">
                        <TreeRow
                          node={child}
                          onRename={(label) => renameNode(child.id, label)}
                          onAddChild={() => undefined}
                          onDelete={() => deleteNode(child.id)}
                          canDelete
                          canAdd={false}
                        />
                      </div>
                    ))}
                  </div>
                ))}
                <Button
                  variant="secondary"
                  size="sm"
                  className="mt-2 w-full"
                  onClick={() => addChild(root.id, 0)}
                >
                  <Plus className="size-3.5" aria-hidden />
                  فرع جديد
                </Button>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function TreeRow({
  node,
  onRename,
  onAddChild,
  onDelete,
  canDelete,
  canAdd,
}: {
  node: FlowNode;
  onRename: (label: string) => void;
  onAddChild: () => void;
  onDelete: () => void;
  canDelete: boolean;
  canAdd: boolean;
}) {
  const [editing, setEditing] = React.useState(false);
  const [draft, setDraft] = React.useState(node.data.label);

  return (
    <div className="group flex items-center gap-1">
      <span
        className="size-3 shrink-0 rounded-full"
        style={{ backgroundColor: node.data.color }}
        aria-hidden
      />
      {editing ? (
        <Input
          autoFocus
          className="h-8 flex-1 text-xs"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => {
            setEditing(false);
            if (draft.trim()) onRename(draft.trim());
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              setEditing(false);
              if (draft.trim()) onRename(draft.trim());
            }
          }}
          aria-label="نص العقدة"
        />
      ) : (
        <button
          type="button"
          className="min-w-0 flex-1 truncate rounded-lg px-2 py-1 text-start text-xs font-semibold text-ink-700 hover:bg-sand-100"
          onDoubleClick={() => {
            setDraft(node.data.label);
            setEditing(true);
          }}
          title="انقر مرتين للتعديل"
        >
          {node.data.label}
        </button>
      )}
      {canAdd ? (
        <button
          type="button"
          onClick={onAddChild}
          className="rounded-lg p-1 text-brand-700 opacity-0 transition-opacity hover:bg-brand-50 group-hover:opacity-100 focus-visible:opacity-100"
          aria-label="إضافة عقدة ابنة"
          title="إضافة فرع"
        >
          <Plus className="size-3.5" aria-hidden />
        </button>
      ) : null}
      {canDelete ? (
        <button
          type="button"
          onClick={onDelete}
          className="rounded-lg p-1 text-red-500 opacity-0 transition-opacity hover:bg-red-50 group-hover:opacity-100 focus-visible:opacity-100"
          aria-label="حذف العقدة"
          title="حذف"
        >
          <Trash2 className="size-3.5" aria-hidden />
        </button>
      ) : null}
    </div>
  );
}
