/**
 * تعريف مبسّط لوحدة ws — تُستعمل فقط في سكربتات الخادم (seed/patch)
 * كي لا يتطلب البناء حزمة @types/ws.
 * (Node 20 بلا WebSocket أصلي — Supabase realtime يحتاجها عند التهيئة)
 */
declare module "ws" {
  const ws: unknown;
  export default ws;
}
