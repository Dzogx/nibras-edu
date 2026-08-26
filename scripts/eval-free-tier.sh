#!/usr/bin/env bash
# ============================================================
# Nibras Edu — خطة التقييم للطبقة المجانية (OpenRouter :free)
# ميزانية يومية: 50 طلبًا — هذه الخطة تستهلك ~42 + هامش إصلاح
# الاستعمال: bash scripts/eval-free-tier.sh [keep]
#   keep = الاحتفاظ بكل دروس التقييم للمراجعة اليدوية (الافتراضي: حذف عدا الأولى)
# ============================================================
set -uo pipefail

BASE="http://localhost:3000"
EMAIL="demo@nibras-edu.local"
PASSWORD="Demo1234!"
KEEP_ALL="${1:-}"
KEEP_FLAG=false
if [ "$KEEP_ALL" = "keep" ]; then KEEP_FLAG=true; fi
COOKIES="$(mktemp)"
RESULTS_DIR="/tmp/nibras-eval"
mkdir -p "$RESULTS_DIR"

echo "🔐 تسجيل الدخول..."
curl -s -c "$COOKIES" -X POST "$BASE/api/auth/login" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\"}" > /dev/null

echo "📡 المزود الحالي:"
PROVIDER=$(curl -s -b "$COOKIES" "$BASE/api/dev/eval" | python3 -c "import json,sys; p=json.load(sys.stdin)['provider']; print(f\"{p['name']} / {p['model']} (تجريبي: {p['isDemo']})\")")
echo "   $PROVIDER"

run_case() {
  local case_id="$1"
  local keep="$2"
  echo ""
  echo "▶️  تشغيل: $case_id"
  local started=$SECONDS
  local resp
  resp=$(curl -s --max-time 900 -b "$COOKIES" -X POST "$BASE/api/dev/eval" \
    -H "Content-Type: application/json" \
    -d "{\"caseId\": \"$case_id\", \"keepLesson\": $keep}")
  echo "$resp" > "$RESULTS_DIR/eval-$case_id.json"
  echo "$resp" | python3 -c "
import json, sys
try:
    d = json.load(sys.stdin)
except Exception:
    print('   ❌ استجابة غير صالحة'); sys.exit(0)
ok = d.get('ok')
score = d.get('checks', {}).get('pedagogicalScore', '—')
ms = d.get('totalMs', 0)
print(f\"   {'✅ نجاح' if ok else '❌ فشل'} | مؤشر: {score}/100 | زمن: {ms/1000:.0f}ث\")
for p in d.get('problems', []):
    print(f'   ⚠️  {p}')
" || echo "   ❌ فشل تنفيذ الحالة"
  echo "   ⏱  ${case_id}: $((SECONDS - started))ث"
}

# الترتيب مقصود: الأهم تربويًا أولًا ضمن ميزانية 50 طلبًا/يوم
# (حالة كاملة = 9 طلبات، الحالة الجزئية = 5 طلبات)
run_case "arabic-middle-manual-objectives" true    # 9 — الأصعب: احترام الأهداف اليدوية
run_case "math-primary" "$KEEP_FLAG"               # 9 — الحالة القياسية
run_case "history-secondary-case-study" "$KEEP_FLAG" # 9 — استراتيجية مفروضة
run_case "philosophy-secondary-partial" "$KEEP_FLAG" # 5 — حزمة جزئية
run_case "islamic-primary-quick" "$KEEP_FLAG"        # 9 — حد أدنى من المدخلات

echo ""
echo "📊 استهلاك AI حتى الآن:"
curl -s -b "$COOKIES" "$BASE/api/stats" | python3 -c "
import json, sys
u = json.load(sys.stdin)['stats']['aiUsage']
print(f'   إجمالي: {u[\"total\"]} | آخر 24 ساعة: {u[\"last24h\"]} | أخطاء: {u[\"errors\"]}')"
echo ""
echo "📁 النتائج في $RESULTS_DIR — جاهزة لتوليد التقرير المقارن"
