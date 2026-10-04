#!/usr/bin/env bash
# ============================================================
# Nibras Edu — تقييم جودة التوليد محليًا عبر AgentRouter
# ------------------------------------------------------------
# يشغَّل من جهازك الشخصي (IP منزلي — AgentRouter يحجب الخوادم)
#
# الاستعمال (من مجلد المشروع):
#   bash scripts/local-agentrouter-eval.sh [API_KEY] [MODEL]
#
#   API_KEY : افتراضيًا المفتاح المزود في المحادثة
#   MODEL   : افتراضيًا claude-sonnet-4-5-20250929
#             (بدائل شائعة: gpt-5, deepseek-chat, glm-4.6 …
#              راجع قائمة النماذج في لوحة AgentRouter)
# ============================================================
set -euo pipefail

API_KEY="${1:-${AGENTROUTER_API_KEY:-}}"
if [ -z "$API_KEY" ]; then
  echo "❌ مرّر المفتاح صراحةً: bash scripts/local-agentrouter-eval.sh <API_KEY> [MODEL] — أو صدّر AGENTROUTER_API_KEY"
  exit 2
fi
MODEL="${2:-claude-sonnet-4-5-20250929}"
BASE="http://localhost:3000"
EMAIL="demo@nibras-edu.local"
PASSWORD="Demo1234!"

cd "$(dirname "$0")/.."

echo "🚀 نبراس — التقييم المحلي عبر AgentRouter"
echo "   النموذج: $MODEL"
echo ""

# 1) التبعيات
if [ ! -d node_modules ]; then
  echo "📦 تثبيت الحزم..."
  npm install --no-audit --no-fund
fi

# 2) إعداد البيئة (ملف مؤقت خاص بالجلسة — لا يلمس .env.local)
export NEXT_PUBLIC_APP_NAME="Nibras Edu"
export NEXT_PUBLIC_APP_NAME_AR="نبراس"
export NEXT_PUBLIC_DEFAULT_LOCALE=ar
export SESSION_SECRET="$(openssl rand -hex 32 2>/dev/null || echo local-dev-secret-change-me)"
export AI_PROVIDER=openai
export OPENAI_API_KEY="$API_KEY"
export OPENAI_BASE_URL="https://agentrouter.org/v1"
export OPENAI_MODEL="$MODEL"
export AI_RATE_LIMIT_PER_HOUR=200
export AI_EVAL_ENABLED=1

# 3) البناء والتشغيل
echo "🔨 بناء المشروع..."
npm run build

echo "▶️  تشغيل الخادم على المنفذ 3000..."
npx next start -H 0.0.0.0 -p 3000 > /tmp/nibras-local.log 2>&1 &
SERVER_PID=$!
trap 'kill $SERVER_PID 2>/dev/null || true' EXIT

# انتظار جهوزية الخادم
echo "⏳ انتظار جهوزية الخادم..."
for i in $(seq 1 30); do
  if curl -s -o /dev/null "$BASE/" 2>/dev/null; then break; fi
  sleep 1
done

# 4) تسجيل الدخول
COOKIES="$(mktemp)"
curl -s -c "$COOKIES" -X POST "$BASE/api/auth/login" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\"}" > /dev/null

# 5) اختبار دخان: طلب واحد يثبت عمل AgentRouter من جهازك
echo "🧪 اختبار اتصال AgentRouter (طلب واحد)..."
SMOKE=$(curl -s --max-time 120 -b "$COOKIES" -X POST "$BASE/api/generate/suggest" \
  -H "Content-Type: application/json" \
  -d '{"level":"السنة الرابعة ابتدائي","subject":"الرياضيات","title":"جمع الكسور","country":"الجزائر","cycle":"التعليم الابتدائي"}')
if echo "$SMOKE" | grep -q '"suggestion"'; then
  echo "   ✅ الاتصال يعمل — AgentRouter يقبل طلباتك من هذا الجهاز"
else
  echo "   ❌ فشل الاتصال:"
  echo "$SMOKE" | head -c 300
  echo ""
  echo "   تحقق من: صلاحية المفتاح، واسم النموذج، وأنك ليس خلف VPN بمخرج سحابي"
  exit 1
fi

# 6) تشغيل حالات التقييم (كامل = 9 طلبات لكل حالة)
RESULTS_DIR="/tmp/nibras-eval-local"
mkdir -p "$RESULTS_DIR"
run_case() {
  local case_id="$1" keep="$2"
  echo ""
  echo "▶️  $case_id"
  curl -s --max-time 900 -b "$COOKIES" -X POST "$BASE/api/dev/eval" \
    -H "Content-Type: application/json" \
    -d "{\"caseId\": \"$case_id\", \"keepLesson\": $keep}" > "$RESULTS_DIR/eval-$case_id.json"
  python3 -c "
import json
d = json.load(open('$RESULTS_DIR/eval-$case_id.json'))
ok = d.get('ok')
score = d.get('checks', {}).get('pedagogicalScore', '—')
print(f\"   {'✅' if ok else '❌'} | مؤشر: {score}/100 | زمن: {d.get('totalMs',0)/1000:.0f}ث | مزود: {d.get('provider',{}).get('model')}\")
for p in d.get('problems', []): print(f'   ⚠️  {p}')
" 2>/dev/null || echo "   ❌ خطأ في قراءة النتيجة"
}

run_case "arabic-middle-manual-objectives" true
run_case "math-primary" true
run_case "history-secondary-case-study" false
run_case "philosophy-secondary-partial" false
run_case "islamic-primary-quick" false

# 7) تقرير
echo ""
echo "📊 تقرير مختصر:"
python3 - <<'PYEOF'
import json, glob
files = sorted(glob.glob('/tmp/nibras-eval-local/eval-*.json'))
ok_count = 0
for f in files:
    try:
        d = json.load(open(f))
        ok_count += 1 if d.get('ok') else 0
        c = d.get('checks', {})
        print(f"   {d.get('caseId','?'):<42} {'✅' if d.get('ok') else '❌'} مؤشر {c.get('pedagogicalScore','—')}/100")
    except Exception: pass
print(f"\n   النجاح: {ok_count}/{len(files)}")
print("   📁 النتائج الكاملة: /tmp/nibras-eval-local/")
print("   📖 درسان محفوظان في مكتبة الحساب التجريبي للمراجعة اليدوية")
PYEOF

echo ""
echo "🎉 انتهى — الخادم يعمل على http://localhost:3000 (أوقفه بـ Ctrl+C بعد المراجعة)"
wait $SERVER_PID
