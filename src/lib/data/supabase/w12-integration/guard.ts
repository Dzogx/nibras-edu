/**
 * W12 — حارس بيئة اختبارات التكامل مع Supabase.
 *
 * القاعدة الحاكمة: لا يُنشأ أي عميل ولا تُجرى أي كتابة ما لم تُثبت
 * الدالة `assertW12Environment` أن البيئة مرحلية/محلية معزولة عن
 * الإنتاج، وبوابة التفعيل الصريحة `W12_SUPABASE_INTEGRATION=1` مضبوطة.
 *
 * هوية المشروع المرحلي تُثبَت بمطابقة مرجع المشروع (الشق الأول من
 * مضيف `*.supabase.co`) مع مرجع متوقع يضبطه المالك في متغيرات CI
 * (قيمة غير سرية)، وعدم مطابقة مرجع الإنتاج المضبوط أيضًا كمتغير
 * (غير سري). رسائل الأخطاء تذكر أسماء المتغيرات فقط — لا قيم ولا
 * روابط ولا مفاتيح أبدًا.
 */
export interface W12EnvLike {
  [key: string]: string | undefined;
}

export type W12ProjectKind = "staging" | "local";

export interface W12Config {
  url: string;
  anonKey: string;
  serviceRoleKey: string;
  kind: W12ProjectKind;
  /** مرجع المشروع المستخرج من المضيف (null للبيئة المحلية) */
  projectRef: string | null;
}

const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "::1"]);

export function isW12IntegrationEnabled(env: W12EnvLike = process.env): boolean {
  return env.W12_SUPABASE_INTEGRATION === "1";
}

function fail(code: string, detail: string): never {
  throw new Error(`W12_GUARD_${code}: ${detail}`);
}

export function assertW12Environment(env: W12EnvLike = process.env): W12Config {
  if (!isW12IntegrationEnabled(env)) {
    fail("DISABLED", 'بوابة التفعيل غير مضبوطة (W12_SUPABASE_INTEGRATION يجب أن يكون "1")');
  }

  const kind = env.W12_SUPABASE_PROJECT_KIND;
  if (kind !== "staging" && kind !== "local") {
    fail("KIND", "W12_SUPABASE_PROJECT_KIND يجب أن يكون staging أو local");
  }

  const url = env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url) fail("MISSING", "المتغير NEXT_PUBLIC_SUPABASE_URL غائب");
  if (!anonKey) fail("MISSING", "المتغير NEXT_PUBLIC_SUPABASE_ANON_KEY غائب");
  if (!serviceRoleKey) fail("MISSING", "المتغير SUPABASE_SERVICE_ROLE_KEY غائب");

  let parsed: URL;
  try {
    parsed = new URL(url as string);
  } catch {
    return fail("URL", "عنوان Supabase غير قابل للتحليل");
  }

  const loopback = LOOPBACK_HOSTS.has(parsed.hostname);
  if (parsed.protocol !== "https:" && !(parsed.protocol === "http:" && loopback)) {
    fail("URL_PROTOCOL", "بروتوكول العنوان يجب أن يكون https (أو http للمحلي فقط)");
  }
  if (parsed.username || parsed.password) {
    fail("URL_USERINFO", "عنوان Supabase يجب ألا يتضمن بيانات اعتماد مضمّنة في الرابط");
  }

  const projectRef = loopback ? null : (parsed.hostname.split(".")[0] ?? null);
  const expectedRef = env.W12_SUPABASE_EXPECTED_PROJECT_REF?.trim() || null;
  const productionRef = env.W12_SUPABASE_PRODUCTION_PROJECT_REF?.trim() || null;

  if (kind === "local") {
    if (!loopback) {
      fail("LOCAL_HOST", "نوع البيئة local يتطلب مضيفًا محليًا (127.0.0.1 أو localhost)");
    }
  } else {
    // kind === "staging": إثبات الهوية إلزامي من الطرفين
    if (loopback) {
      fail("STAGING_HOST", "نوع البيئة staging لا يقبل مضيفًا محليًا");
    }
    if (!expectedRef) {
      fail(
        "EXPECTED_REF_MISSING",
        "المتغير W12_SUPABASE_EXPECTED_PROJECT_REF غائب — لا يمكن إثبات أنه مشروع مرحلي"
      );
    }
    if (!productionRef) {
      fail(
        "PRODUCTION_REF_MISSING",
        "المتغير W12_SUPABASE_PRODUCTION_PROJECT_REF غائب — لا يمكن إثبات عدم مطابقة الإنتاج"
      );
    }
    if (expectedRef === productionRef) {
      fail("REF_COLLISION", "مرجع المشروع المرحلي المتوقع يطابق مرجع الإنتاج");
    }
    // F-01 (مراجعة W12-REVIEW-01): المطابقة على المضيف الكامل حصرًا —
    // مقارنة الشق الأول كانت تقبل ‎<ref>.supabase.co.evil.example.
    if (parsed.hostname !== `${expectedRef}.supabase.co`) {
      fail("STAGING_HOST_MISMATCH", "مضيف العنوان لا يطابق المضيف المرحلي المتوقع بصورة كاملة");
    }
    if (parsed.port) {
      fail("STAGING_PORT", "عنوان المشروع المرحلي يجب ألا يحمل منفذًا صريحًا");
    }
  }

  if (productionRef && projectRef === productionRef) {
    fail("PRODUCTION_MATCH", "عنوان البيئة يطابق مشروع الإنتاج — أُوقف التشغيل");
  }

  return {
    url: url as string,
    anonKey: anonKey as string,
    serviceRoleKey: serviceRoleKey as string,
    kind,
    projectRef,
  };
}
