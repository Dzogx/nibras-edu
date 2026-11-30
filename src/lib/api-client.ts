"use client";

/**
 * عميل API موحد — يرسل كوكي الجلسة (credentials) ورمز Bearer
 * الاحتياطي للبيئات المقيدة (معاينة داخل إطارات sandbox).
 */

export class ApiClientError extends Error {
  code: string;
  status: number;
  /** جسم الاستجابة كاملًا عند الخطأ (مثل قائمة القضايا في NEEDS_REVIEW_ACK) */
  details?: Record<string, unknown>;
  constructor(message: string, code: string, status: number, details?: Record<string, unknown>) {
    super(message);
    this.name = "ApiClientError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

let bearerToken: string | null = null;

export function setBearerToken(token: string | null) {
  bearerToken = token;
  if (typeof window !== "undefined") {
    // نحاول sessionStorage بأمان (قد يكون محظورًا في بيئات المعاينة)
    try {
      if (token) sessionStorage.setItem("nibras_token", token);
      else sessionStorage.removeItem("nibras_token");
    } catch {
      /* تجاهل — بيئة مقيدة */
    }
  }
}

export function initBearerFromStorage() {
  try {
    if (typeof window !== "undefined") {
      bearerToken = sessionStorage.getItem("nibras_token");
    }
  } catch {
    /* تجاهل */
  }
  return bearerToken;
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (bearerToken) headers.set("Authorization", `Bearer ${bearerToken}`);
  if (init.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;
  try {
    response = await fetch(path, {
      ...init,
      headers,
      credentials: "include",
    });
  } catch {
    throw new ApiClientError("تعذّر الاتصال بالخادم. تحقق من اتصالك.", "NETWORK", 0);
  }

  const contentType = response.headers.get("content-type") ?? "";
  const isJson = contentType.includes("application/json");
  const body = isJson ? await response.json().catch(() => null) : null;

  if (!response.ok) {
    const message =
      (body && typeof body === "object" && "error" in body && typeof body.error === "string"
        ? body.error
        : null) ?? "حدث خطأ غير متوقع. حاول مرة أخرى.";
    const code =
      body && typeof body === "object" && "code" in body && typeof body.code === "string"
        ? body.code
        : "HTTP_ERROR";
    throw new ApiClientError(
      message,
      code,
      response.status,
      body && typeof body === "object" ? (body as Record<string, unknown>) : undefined,
    );
  }

  return body as T;
}

/** تنزيل ملف ثنائي (ZIP/DOCX) بنفس مصادقة api() — يعيد Blob جاهزًا للحفظ */
export async function apiBlob(path: string, body: unknown): Promise<Blob> {
  const headers = new Headers({ "Content-Type": "application/json" });
  if (bearerToken) headers.set("Authorization", `Bearer ${bearerToken}`);

  let response: Response;
  try {
    response = await fetch(path, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      credentials: "include",
    });
  } catch {
    throw new ApiClientError("تعذّر الاتصال بالخادم. تحقق من اتصالك.", "NETWORK", 0);
  }

  if (!response.ok) {
    let message = "تعذّر تجهيز الملف.";
    try {
      const data = (await response.json()) as { error?: string };
      if (data.error) message = data.error;
    } catch {
      /* ليس JSON */
    }
    throw new ApiClientError(message, "DOWNLOAD_ERROR", response.status);
  }
  return response.blob();
}

/** استهلاك بث SSE لتقدم التوليد */
export async function streamGeneration(
  path: string,
  body: unknown,
  onEvent: (event: unknown) => void,
  signal?: AbortSignal,
): Promise<void> {
  const headers = new Headers({ "Content-Type": "application/json" });
  if (bearerToken) headers.set("Authorization", `Bearer ${bearerToken}`);
  const response = await fetch(path, {
    method: "POST",
    headers,
    credentials: "include",
    body: JSON.stringify(body),
    signal,
  });
  if (!response.ok || !response.body) {
    let message = "تعذّر بدء التوليد.";
    try {
      const data = (await response.json()) as { error?: string };
      if (data.error) message = data.error;
    } catch {
      /* تجاهل */
    }
    throw new ApiClientError(message, "GENERATION", response.status);
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const chunks = buffer.split("\n\n");
    buffer = chunks.pop() ?? "";
    for (const chunk of chunks) {
      const line = chunk.trim();
      if (!line.startsWith("data:")) continue;
      try {
        onEvent(JSON.parse(line.slice(5).trim()));
      } catch {
        /* حدث غير صالح — تجاهل */
      }
    }
  }
}
