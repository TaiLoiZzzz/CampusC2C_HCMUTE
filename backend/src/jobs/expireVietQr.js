import { expireOverdueVietQrOrders } from "../services/orderExpireService.js";

// cron nen chay moi 60s de quet don vietqr qua han 15 phut
export function startExpireCron(db) {
  return setInterval(() => {
    try {
      const count = expireOverdueVietQrOrders(db);
      if (count > 0) console.log(`[Cron TTL 15m] Expired ${count} overdue VND_QR orders.`);
    } catch (err) {
      console.error("[Cron TTL 15m] Error:", err.message);
    }
  }, 60_000);
}
