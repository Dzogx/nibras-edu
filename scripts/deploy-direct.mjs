/**
 * النشر المباشر من sandbox إلى GitHub — بلا أدوات وسيطة
 * الاستعمال: node scripts/deploy-direct.mjs [رسالة_الإيداع]
 */
const TOKEN = process.env.GITHUB_TOKEN;
const OWNER = "Dzogx";
const REPO = "nibras-edu";
const BRANCH = "main";
const API = "https://api.github.com";

if (!TOKEN) {
  console.error("⚠️ ضع GITHUB_TOKEN في متغيرات البيئة أولاً");
  process.exit(1);
}

const headers = {
  "Authorization": `Bearer ${TOKEN}`,
  "Accept": "application/vnd.github+json",
  "Content-Type": "application/json",
};

async function api(path, body, method) {
  const res = await fetch(`${API}${path}`, {
    method: method || (body ? "POST" : "GET"),
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: res.statusText }));
    throw new Error(`GitHub API ${res.status}: ${err.message}`);
  }
  return res.json();
}

// جمع الملفات
import { readFileSync, readdirSync, statSync, existsSync } from "fs";
import { join, relative } from "path";

const ROOT = new URL("..", import.meta.url).pathname;
const INCLUDE_DIRS = ["src", "public", "supabase", "docs", "scripts"];
const ROOT_FILES = [
  "package.json", "tsconfig.json", "next.config.ts", "postcss.config.mjs",
  "eslint.config.mjs", ".prettierrc", ".gitignore", ".env.example",
  "README.md", "vercel.json", "DESIGN.md",
];
const EXCLUDE = new Set([".data", "node_modules", ".next", "__pycache__"]);
const SKIP_DIRS = new Set(["screenshots", "latex"]);

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      if (EXCLUDE.has(name) || SKIP_DIRS.has(name)) continue;
      yield* walk(full);
    } else if (!name.endsWith(".log") && name !== ".env.local") {
      yield full;
    }
  }
}

const files = new Map();
for (const rf of ROOT_FILES) {
  const p = join(ROOT, rf);
  if (existsSync(p)) files.set(rf, readFileSync(p));
}
for (const d of INCLUDE_DIRS) {
  const dp = join(ROOT, d);
  if (!existsSync(dp)) continue;
  for (const f of walk(dp)) {
    const rel = relative(ROOT, f);
    files.set(rel, readFileSync(f));
  }
}

console.log(`📦 الملفات المراد نشرها: ${files.size}`);
const message = process.argv[2] || "تحديث نبراس Edu";

async function main() {
  // 1) جلب الإيداع الحالي + شجرته (خريطة مسار → blob sha)
  const ref = await api(`/repos/${OWNER}/${REPO}/git/refs/heads/${BRANCH}`);
  const parentSha = ref.object.sha;
  console.log(`📌 الفرع الحالي: ${parentSha.slice(0, 8)}`);
  const parentCommit = await api(`/repos/${OWNER}/${REPO}/git/commits/${parentSha}`);
  const remoteTree = await api(`/repos/${OWNER}/${REPO}/git/trees/${parentCommit.tree.sha}?recursive=1`);
  const remoteShas = new Map();
  for (const item of remoteTree.tree ?? []) {
    if (item.type === "blob") remoteShas.set(item.path, item.sha);
  }

  // 2) حساب sha لكل ملف محلي (خوارزمية git نفسها) — بلا أي طلب شبكة
  const { createHash } = await import("crypto");
  const localShas = new Map();
  for (const [rel, content] of files) {
    const sha = createHash("sha1")
      .update(`blob ${content.length}\0`)
      .update(content)
      .digest("hex");
    localShas.set(rel, sha);
  }

  // 3) المتغيّر فقط: جديد أو مختلف sha
  const changed = [...files.keys()].filter(
    (rel) => !remoteShas.has(rel) || remoteShas.get(rel) !== localShas.get(rel),
  );
  // ملفات حُذفت محليًا لكنها موجودة عن بُعد
  const removed = [...remoteShas.keys()].filter(
    (rel) => !localShas.has(rel) && !rel.startsWith("screenshots/") && !rel.startsWith("latex/"),
  );
  console.log(`📦 الملفات: ${files.size} | متغيّر: ${changed.length} | محذوف: ${removed.length}`);

  // 4) رفع blobs المتغيّرة فقط (بالتوازي في دفعات صغيرة)
  const entries = [];
  const BATCH = 8;
  for (let i = 0; i < changed.length; i += BATCH) {
    const batch = changed.slice(i, i + BATCH);
    const blobs = await Promise.all(
      batch.map(async (p) => {
        const content = files.get(p).toString("base64");
        const blob = await api(`/repos/${OWNER}/${REPO}/git/blobs`, {
          content,
          encoding: "base64",
        });
        return { path: p, mode: "100644", type: "blob", sha: blob.sha };
      }),
    );
    entries.push(...blobs);
    process.stdout.write(`\r⬆️  ${Math.min(i + BATCH, changed.length)}/${changed.length}`);
  }
  if (changed.length > 0) console.log("");
  // المحذوفة: إدخال sha=null يحذفها من الشجرة
  for (const rel of removed) entries.push({ path: rel, mode: "100644", type: "blob", sha: null });

  if (entries.length === 0) {
    console.log("✅ لا تغييرات — كل شيء منشور مسبقًا.");
    return;
  }

  // 5) شجرة فوق قاعدة الشجرة البعيدة + إيداع + تحديث الفرع
  console.log("🌳 إنشاء الشجرة (فوق القاعدة البعيدة)...");
  const tree = await api(`/repos/${OWNER}/${REPO}/git/trees`, {
    base_tree: parentCommit.tree.sha,
    tree: entries,
  });
  console.log("💾 إنشاء الإيداع...");
  const commit = await api(`/repos/${OWNER}/${REPO}/git/commits`, {
    message,
    tree: tree.sha,
    parents: [parentSha],
  });
  console.log("🔄 تحديث الفرع...");
  await api(`/repos/${OWNER}/${REPO}/git/refs/heads/${BRANCH}`, { sha: commit.sha }, "PATCH");

  console.log(`\n✅ نُشر بنجاح! (${changed.length + removed.length} تغييرًا بدل ${files.size} ملفًا)`);
  console.log(`   الإيداع: ${commit.sha.slice(0, 8)}`);
  console.log(`   الرابط: https://github.com/${OWNER}/${REPO}/commit/${commit.sha}`);
  console.log(`\n🚀 Vercel سيعيد النشر تلقائيًا خلال 1-2 دقيقة`);
  console.log(`   افتح: https://nibras-edu.vercel.app`);
}

main().catch((e) => { console.error("❌", e.message); process.exit(1); });
