/**
 * Reject an oversized request before a multipart parser buffers its body.
 * Missing or malformed Content-Length values are left to the runtime's own
 * request-body limits; this is an early guard, not a streaming byte counter.
 */
export function isDeclaredContentLengthOverLimit(
  headers: Headers,
  maxBytes: number,
): boolean {
  const value = headers.get("content-length")?.trim();
  if (!value || !/^\d+$/.test(value)) return false;

  return Number(value) > maxBytes;
}
