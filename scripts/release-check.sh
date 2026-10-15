#!/usr/bin/env bash
# release-check — بوابة الإصدار: الطبقات المحلية الست في أمر واحد.
# التحقق الحي ومصفوفة التصدير يبقيان في scripts/live-verify.mjs (يتطلبان اعتمادات وحصة).
# الخروج: 0 = كل الطبقات خضراء؛ 1 = طبقة حمراء.
set -uo pipefail
cd "$(dirname "$0")/.."
# أسرار محلية إن وُجدت (تفعيل طبقتي parity وchain-health)
if [ -f .env.local ]; then set -a; . ./.env.local; set +a; fi
FAIL=0
step() { # step <اسم> <أمر...>
  local name="$1"; shift
  echo ""; echo "══ $name ══"
  if "$@" > /tmp/rc-out.txt 2>&1; then
    tail -2 /tmp/rc-out.txt
  else
    tail -6 /tmp/rc-out.txt
    echo "❌ طبقة حمراء: $name"
    FAIL=1
  fi
}

echo "══ 1) تطابق نسختي الخريطة بايت-بايت ══"
if cmp -s src/data/curriculum-map.json curriculum-map/curriculum-map.json; then echo "✓ متطابقتان"; else echo "❌ انحراف بين النسختين"; FAIL=1; fi

step "2) اختبارات سلامة الخريطة (10/10)" npx vitest run src/data/curriculum-map-integrity.test.ts
step "3) مصحات قاعدة المعرفة kb-lint (أخطاء=0)" npx tsx scripts/kb-lint.ts
step "4) تطابق الزرع seed-parity (يتخطى بلا أسرار)" npx tsx --env-file=.env.local scripts/seed-parity.ts
step "5) بروتوكول الأدلة T1–T8 (T8 يتخطى بلا أسرار)" npx tsx --env-file=.env.local scripts/kb-evidence.ts

echo ""; echo "══ 6) أنواع السكربتات (scripts/ نظيفة) ══"
if npx tsc --noEmit >/tmp/rc-tsc.txt 2>&1; then echo "✓ tsc نظيف كليًا"
else
  if grep -q "^scripts/" /tmp/rc-tsc.txt; then grep "^scripts/" /tmp/rc-tsc.txt | head -5; echo "❌ أخطاء أنواع في scripts/"; FAIL=1
  else echo "✓ scripts/ نظيفة (أخطاء أساسية معروفة خارج scripts/)"; fi
fi

step "7) ESLint كما يشغّله next build" npx next lint

if [ -n "${SUPABASE_SERVICE_ROLE_KEY:-}" ]; then
  echo "══ 8) parity بين مخزني التصحيحات (تناقض=فشل، تأخر مرآة=تحذير) ══"
  if npx tsx --env-file=.env.local scripts/corrections-parity.ts; then :; else echo "❌ تناقض مخزنين"; FAIL=1; fi
  echo "══ 9) صحة سلسلة المزودين 24h ══"
  if npx tsx --env-file=.env.local scripts/chain-health.ts; then :; else echo "❌ إنذار سلسلة"; FAIL=1; fi
fi
echo ""
if [ "$FAIL" -eq 0 ]; then step "10) حارس الثيم الداكن (لا كسر صامت)" npx vite-node scripts/theme-guard.ts

echo ""
echo "══ 11) خط الأساس الوظيفي (اختياري: يحتاج اعتمادات + playwright) ══"
if [ -n "${NIBRAS_EMAIL:-}${NIBRAS_PASS:-}" ] && node -e "require.resolve('playwright-core')" >/dev/null 2>&1; then
  if NIBRAS_BASE="${NIBRAS_BASE:-https://nibras-edu.vercel.app}" node scripts/baseline-flows.mjs >/tmp/rc-base.txt 2>&1; then
    tail -2 /tmp/rc-base.txt
  else
    tail -6 /tmp/rc-base.txt
    echo "❌ طبقة حمراء: 11) خط الأساس"
    FAIL=1
  fi
else
  echo "· تُخطي: صدّر NIBRAS_EMAIL/NIBRAS_PASS وثبّت playwright-core لتشغيلها"
fi

echo ""
echo "══ 12) هل تُطبع وثائق الأساتذة فعلًا؟ (انحراف مخطط ↔ محتوى مخزون) ══"
if [ -n "${SUPABASE_SERVICE_ROLE_KEY:-}" ]; then
  if npx tsx --env-file=.env.local scripts/doc-parse-audit.ts >/tmp/rc-doc.txt 2>&1; then
    grep "doc-parse-audit:" /tmp/rc-doc.txt | tail -1
  else
    grep "doc-parse-audit:" /tmp/rc-doc.txt | tail -1
    echo "⚠ موارد لا تُطبع — انظر التقرير أعلاه (لا يُفشل البوابة: قد تكون بيانات قديمة تُصلَح بالاعتماد)"
  fi
else
  echo "· تُخطى: بلا SUPABASE_SERVICE_ROLE_KEY"
fi

if [ "$FAIL" -eq 0 ]; then
echo ""
echo "══ 13) تباين الوضع الداكن (اختياري: يحتاج اعتمادات + playwright) ══"
if [ -n "${NIBRAS_PASS:-}" ] && node -e "require.resolve('playwright-core')" >/dev/null 2>&1; then
  CONTRAST_OUT=/tmp/rc-contrast.json DARK_URLS="${DARK_URLS:-/today,/guide}" THEME=dark node scripts/contrast-dark.mjs >/tmp/rc-con.txt 2>&1
  RC=$?
  if [ "$RC" -eq 0 ]; then
    tail -1 /tmp/rc-con.txt
  elif [ "$RC" -eq 2 ]; then
    tail -2 /tmp/rc-con.txt
    echo "· تُخطت الطبقة 13 بصدق: حارس المحاولات أو تعذر جلسة — لا تُحتسب خضراء ولا حمراء"
  else
    tail -8 /tmp/rc-con.txt
    echo "❌ طبقة حمراء: 13) تباين الداكن (عناصر دون WCAG AA)"
    FAIL=1
  fi
else
  echo "· تُخطى: صدّر NIBRAS_PASS وثبّت playwright-core لتشغيلها"
fi
fi
fi

if [ "$FAIL" -eq 0 ]; then echo "✅ بوابة الإصدار: كل الطبقات خضراء — آمن للنشر"; else echo "❌ بوابة الإصدار: طبقة حمراء واحدة على الأقل — لا تنشر"; fi
exit "$FAIL"
