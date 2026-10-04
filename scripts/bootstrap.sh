#!/usr/bin/env bash
# ============================================================================
# bootstrap.sh — استعادة بيئة «نبراس» إلى حالة نظيفة موثوقة (الفرع الافتراضي: main بعد الدمج)
# ----------------------------------------------------------------------------
# السبب: مساحة العمل تفقد .git وملفات بين الأدوار (قيد بيئي في الالتقاط).
# الحل: استعادة مرجعية من GitHub في بداية كل دور، لا استرجاع يدوي.
#
# الاستعمال:
#   bash /home/user/bootstrap.sh              # استعادة + تحقق (+ npm install إن لزم)
#   bash /home/user/bootstrap.sh --deps       # فرض إعادة تثبيت الحزم
#   bash /home/user/bootstrap.sh --clean      # حذف الملفات غير المتتبَّعة كذلك
#   bash /home/user/bootstrap.sh --serve      # ثم بناء وتشغيل الخادم على 0.0.0.0:3000
#
# الأسرار: لا تُقرأ من هذا الملف إطلاقًا.
#   NIBRAS_GH_TOKEN         أو  ~/.nibras-gh-token      (chmod 600، خارج المستودع)
#   ~/.nibras-secrets.env                              (يُلحق بـ .env.local إن نقص)
# ============================================================================
set -euo pipefail

REPO_DIR="${REPO_DIR:-/home/user/nibras-edu}"
BRANCH="${BRANCH:-main}"
REMOTE_REPO="${REMOTE_REPO:-github.com/Dzogx/nibras-edu.git}"
TOKEN_FILE="${NIBRAS_TOKEN_FILE:-$HOME/.nibras-gh-token}"
SECRETS_FILE="${SECRETS_FILE:-$HOME/.nibras-secrets.env}"

FORCE_DEPS=0; DO_CLEAN=0; DO_SERVE=0
for arg in "$@"; do
  case "$arg" in
    --deps)  FORCE_DEPS=1 ;;
    --clean) DO_CLEAN=1 ;;
    --serve) DO_SERVE=1 ;;
    *) echo "⚠️  وسيط غير معروف: $arg" ;;
  esac
done

say()  { printf '%s\n' "$*"; }
step() { printf '\n\033[1;36m▸ %s\033[0m\n' "$*"; }
ok()   { printf '  \033[1;32m✓\033[0m %s\n' "$*"; }
bad()  { printf '  \033[1;31m✗\033[0m %s\n' "$*"; }
warn() { printf '  \033[1;33m!\033[0m %s\n' "$*"; }

# ── 1) التوكن ───────────────────────────────────────────────────────────────
step "1/6 — توكن GitHub"
GH_TOKEN="${NIBRAS_GH_TOKEN:-}"
if [ -z "$GH_TOKEN" ] && [ -f "$TOKEN_FILE" ]; then
  GH_TOKEN="$(tr -d '[:space:]' < "$TOKEN_FILE")"
fi
if [ -n "$GH_TOKEN" ]; then
  ok "التوكن متاح (${#GH_TOKEN} حرفًا) — لن يُطبع ولن يُخزَّن في المستودع"
else
  warn "لا توكن: سنعتمد على .git/config القائم إن وُجد"
fi

# ── 2) استعادة .git إن اختفى ────────────────────────────────────────────────
step "2/6 — مستودع Git"
mkdir -p "$REPO_DIR"
if [ ! -d "$REPO_DIR/.git" ]; then
  if [ -z "$GH_TOKEN" ]; then bad ".git مفقود ولا يوجد توكن — تعذّرت الاستعادة"; exit 1; fi
  say "  .git مفقود → استنساخ مرجعي مؤقت"
  TMP="$(mktemp -d /home/user/.bootstrap-clone.XXXXXX)"
  git clone --quiet --branch "$BRANCH" --single-branch \
    "https://x-access-token:${GH_TOKEN}@${REMOTE_REPO}" "$TMP/repo"
  cp -a "$TMP/repo/.git" "$REPO_DIR/.git"
  rm -rf "$TMP"
  ok "استُعيد .git من $BRANCH"
else
  ok ".git موجود"
fi

cd "$REPO_DIR"
git config user.email "kamikazk7@gmail.com"
git config user.name  "Dzogx"

# ── 3) مزامنة الشجرة مع المرجع البعيد ──────────────────────────────────────
step "3/6 — مزامنة شجرة العمل"
# ⚠️ .git/config مستثنى من الالتقاط (ضمن مسارات الأسرار) فقد يبقى .git بلا remote.
#   حينها set-url يفشل صامتًا و fetch ينهار — لذا نفحص ونُضيف إن لزم.
if [ -n "$GH_TOKEN" ]; then
  if git remote get-url origin >/dev/null 2>&1; then
    git remote set-url origin "https://x-access-token:${GH_TOKEN}@${REMOTE_REPO}"
  else
    git remote add origin "https://x-access-token:${GH_TOKEN}@${REMOTE_REPO}"
    git config remote.origin.fetch "+refs/heads/*:refs/remotes/origin/*"
    ok "أُعيد ضبط remote origin (كان .git/config مفقودًا من الالتقاط)"
  fi
else
  if ! git remote get-url origin >/dev/null 2>&1; then
    bad "لا remote ولا توكن — تعذّرت المزامنة. ضع توكنًا في $TOKEN_FILE"
    exit 1
  fi
fi
git fetch --quiet origin "$BRANCH"
git checkout --quiet "$BRANCH" 2>/dev/null || git checkout --quiet -b "$BRANCH" "origin/$BRANCH"
BEFORE="$(git rev-parse --short HEAD)"
git reset --quiet --hard "origin/$BRANCH"
[ "$DO_CLEAN" = "1" ] && git clean -quiet -fd && ok "حُذفت الملفات غير المتتبَّعة (--clean)"
AFTER="$(git rev-parse --short HEAD)"
if [ "$BEFORE" = "$AFTER" ]; then ok "الشجرة مطابقة لـ origin/$BRANCH ($AFTER)"; else ok "مزامنة: $BEFORE → $AFTER"; fi
say "  ملاحظة: الملفات المُتجاهَلة (.env.local، node_modules، .data) لم تُمسّ"

# ── 4) متغيرات البيئة ───────────────────────────────────────────────────────
step "4/6 — .env.local"
touch .env.local
if grep -q "NEXT_PUBLIC_SUPABASE_URL" .env.local; then
  ok "متغيرات Supabase موجودة"
elif [ -f "$SECRETS_FILE" ]; then
  cat "$SECRETS_FILE" >> .env.local
  ok "أُلحقت متغيرات Supabase من $SECRETS_FILE"
else
  warn "لا متغيرات Supabase ولا $SECRETS_FILE — التوليد الحيّ سيعمل بلا قاعدة"
fi
if git check-ignore -q .env.local; then ok ".env.local مُتجاهَل في Git (لا تسريب)"; else bad ".env.local غير مُتجاهَل!"; exit 1; fi

# ── 5) الحزم ────────────────────────────────────────────────────────────────
step "5/6 — node_modules"
if [ "$FORCE_DEPS" = "1" ] || [ ! -d node_modules ] || [ ! -x node_modules/.bin/next ]; then
  say "  تثبيت (--ignore-engines لأن Node 20 و nanoid يطلب 22+)"
  npm install --ignore-engines --no-audit --no-fund > /tmp/bootstrap-npm.log 2>&1 || { bad "فشل npm install"; tail -20 /tmp/bootstrap-npm.log; exit 1; }
  ok "$(node -e "console.log(require('fs').readdirSync('node_modules').length)") حزمة مثبّتة"
else
  ok "الحزم موجودة (استُخدم --deps لإعادة التثبيت)"
fi

# ── 6) التحقق الفعلي — لا ادّعاء نجاح دون تحقق ─────────────────────────────
step "6/6 — التحقق"
FAIL=0
for f in \
  supabase/migrations/0010_extend_curriculum.sql \
  src/schemas/curriculum.ts \
  src/data/curriculum-map.json \
  src/data/curriculum-map-lookup.ts \
  src/services/teacher-context.ts \
  scripts/patches/4AM-history-m2-s1.json \
  scripts/seed-curriculum-extended.ts \
  scripts/kb-evidence.ts \
  docs/evidence/t8-sql-verification.json ; do
  if [ -e "$f" ]; then ok "$f"; else bad "$f مفقود"; FAIL=1; fi
done

node -e '
const m = require("./src/data/curriculum-map.json");
let u=0,s=0,e=0;
for (const l of Object.keys(m)) for (const sb of Object.keys(m[l]))
  for (const un of m[l][sb].units) { u++; for (const st of un.situations) { s++; if (st.problemSituation) e++; } }
const bad = (u!==36||s!==144||e<1);
console.log(`  ${bad?"✗":"✓"} الخريطة: ${u} مقطع / ${s} وضعية / ${e} مُثراة`);
process.exit(bad?1:0);
' || FAIL=1

if grep -q "situationTitle.includes" src/services/teacher-context.ts; then
  bad "عاد المطابقة الغامضة includes() إلى teacher-context!"; FAIL=1
else
  ok "لا includes() غامضة — المطابقة حرفية"
fi

[ "$FAIL" = "0" ] || { printf '\n\033[1;31m✗ البيئة غير سليمة\033[0m\n'; exit 1; }

# ── اختياري: بناء وتشغيل ────────────────────────────────────────────────────
if [ "$DO_SERVE" = "1" ]; then
  step "بناء وتشغيل على 0.0.0.0:3000"
  NODE_OPTIONS="--max-old-space-size=1400" ./node_modules/.bin/next build
  exec ./node_modules/.bin/next start -H 0.0.0.0 -p 3000
fi

printf '\n\033[1;32m✓ Environment ready\033[0m — %s @ %s (%s)\n' \
  "$(basename "$REPO_DIR")" "$(git rev-parse --short HEAD)" "$(git rev-parse --abbrev-ref HEAD)"
