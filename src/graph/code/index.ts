/**
 * Code Dependency Graph — Phase 7 (اختياري)
 * Component → IMPORTS → Module
 * Generator → DEPENDS_ON → TeacherContext
 * Validator → VALIDATES → GeneratedDocument
 * Route → CALLS → Service
 * لا يصبح runtime dependency — للتحليل ومساعدة AI agents
 */
import { createGraph, addNode, addEdge, type Graph, type GraphNode, type NodeId } from "../types";
import { readFileSync, readdirSync, statSync } from "fs";
import { join, relative } from "path";

export interface CodeNodeProps {
  file: string;
  kind: "component" | "service" | "route" | "schema" | "data" | "prompt" | "validator" | "generator";
  imports: string[];
}

function kindFromPath(p: string): CodeNodeProps["kind"] {
  if (p.includes("/components/")) return "component";
  if (p.includes("/services/") && p.includes("validator")) return "validator";
  if (p.includes("/services/") && p.includes("generation")) return "generator";
  if (p.includes("/services/")) return "service";
  if (p.includes("/app/api/")) return "route";
  if (p.includes("/schemas/")) return "schema";
  if (p.includes("/data/")) return "data";
  if (p.includes("/prompts/")) return "prompt";
  return "service";
}

function parseImports(source: string): string[] {
  const imports: string[] = [];
  const re = /from\s+["']([^"']+)["']/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(source)) !== null) {
    const imp = m[1];
    if (imp && imp.startsWith("@/") || imp.startsWith(".")) imports.push(imp);
  }
  // dynamic import
  const re2 = /import\s*\(\s*["']([^"']+)["']\s*\)/g;
  while ((m = re2.exec(source)) !== null) {
    const imp = m[1];
    if (imp) imports.push(imp);
  }
  return [...new Set(imports)];
}

export function buildCodeGraph(rootDir: string = "src"): Graph {
  const g = createGraph();
  const files: string[] = [];

  function walk(dir: string) {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      const rel = relative(process.cwd(), full);
      if (name === "node_modules" || name === ".next" || name.startsWith("__tests__")) continue;
      const st = statSync(full);
      if (st.isDirectory()) walk(full);
      else if (/\.tsx?$/.test(name) && !/\.test\.ts$/.test(name) && !/\.spec\.ts$/.test(name)) files.push(full);
    }
  }

  const absRoot = join(process.cwd(), rootDir);
  try { walk(absRoot); } catch { /* no root */ }

  // إنشاء عقد لكل ملف
  for (const f of files) {
    const rel = relative(process.cwd(), f);
    const id: NodeId = `code:${rel}`;
    const source = readFileSync(f, "utf-8");
    const imports = parseImports(source);
    addNode(g, {
      id,
      kind: "Document",
      label: rel,
      props: { file: rel, kind: kindFromPath(rel), imports } as unknown as Record<string, unknown>,
    });
  }

  // إنشاء حواف IMPORTS
  for (const f of files) {
    const rel = relative(process.cwd(), f);
    const fromId: NodeId = `code:${rel}`;
    const fromNode = g.nodes.get(fromId);
    if (!fromNode) continue;
    const imports = (fromNode.props as CodeNodeProps).imports;
    for (const imp of imports) {
      // حاول مطابقة الاستيراد بملف موجود
      let target: string | undefined;
      if (imp.startsWith("@/")) {
        const cand = imp.replace("@/", "src/") + (imp.includes(".") ? "" : ".ts");
        const cand2 = imp.replace("@/", "src/") + "/index.ts";
        if (files.some(p => p.endsWith(cand) || p.endsWith(cand2))) {
          target = files.find(p => p.endsWith(cand) || p.endsWith(cand2));
        } else {
          // استيراد لمسار منطقي — أنشئ عقدة افتراضية
          target = `virtual:${imp}`;
          if (!g.nodes.has(`code:${target}`)) {
            addNode(g, { id: `code:${target}`, kind: "Document", label: imp, props: { file: imp, kind: "service", imports: [] } as unknown as Record<string, unknown> });
          }
        }
      } else if (imp.startsWith(".")) {
        // نسبي — تجاهل التفصيل في Phase 7
        continue;
      }
      if (target) {
        const toId: NodeId = `code:${target.includes("virtual:") ? target : relative(process.cwd(), target)}`;
        if (g.nodes.has(toId) && fromId !== toId) {
          addEdge(g, { from: fromId, to: toId, relation: "DEPENDS_ON" });
        }
      }
    }
  }

  // علاقات دلالية: Generator → DEPENDS_ON → TeacherContext
  const generators = Array.from(g.nodes.values()).filter(n => (n.props as CodeNodeProps).kind === "generator");
  const teacherCtx = g.nodes.get("code:src/services/teacher-context.ts");
  if (teacherCtx) {
    for (const gen of generators) {
      addEdge(g, { from: gen.id, to: teacherCtx.id, relation: "DEPENDS_ON" });
    }
  }

  return g;
}

export function getDependencies(graph: Graph, nodeId: NodeId): GraphNode[] {
  return graph.edges.filter(e => e.from === nodeId && e.relation === "DEPENDS_ON").map(e => graph.nodes.get(e.to)!).filter(Boolean);
}

export function getAffectedNodes(graph: Graph, changedFile: string): GraphNode[] {
  const changedId: NodeId = `code:${changedFile}`;
  const affected: GraphNode[] = [];
  const visited = new Set<NodeId>();
  const queue: NodeId[] = [changedId];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (visited.has(cur)) continue;
    visited.add(cur);
    const dependents = graph.edges.filter(e => e.to === cur && e.relation === "DEPENDS_ON").map(e => graph.nodes.get(e.from)!).filter(Boolean);
    for (const dep of dependents) {
      if (!affected.some(n=>n.id===dep.id)) affected.push(dep);
      queue.push(dep.id);
    }
  }
  return affected;
}

export function getCodeStats(graph: Graph): { files: number; edges: number; generators: number; validators: number } {
  const files = Array.from(graph.nodes.values()).filter(n => n.id.startsWith("code:")).length;
  const edges = graph.edges.length;
  const generators = Array.from(graph.nodes.values()).filter(n => (n.props as CodeNodeProps).kind === "generator").length;
  const validators = Array.from(graph.nodes.values()).filter(n => (n.props as CodeNodeProps).kind === "validator").length;
  return { files, edges, generators, validators };
}
