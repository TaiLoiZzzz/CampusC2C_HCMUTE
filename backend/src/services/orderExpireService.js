import { runImmediateTx } from "../db/transaction.js";
import * as listingRepo from "../repositories/listingRepository.js";
import * as orderRepo from "../repositories/orderRepository.js";
import * as paymentRepo from "../repositories/paymentRepository.js";
import { nowIso } from "../utils/response.js";

// don cac don vietqr giu cho qua 15p ma chua tra tien -> huy don, fail gd & nha tin ve ACTIVE
export function expireOverdueVietQrOrders(db) {
  // doc truoc cho le, ko co don het han thi khoi mo lock ghi BEGIN IMMEDIATE lam nghen read api
  if (orderRepo.findExpiredVietQr(db, nowIso()).length === 0) return 0;

  return runImmediateTx(db, () => {
    const now = nowIso();
    const expired = orderRepo.findExpiredVietQr(db, now);
    for (const o of expired) {
      orderRepo.markCancelled(db, o.id, "EXPIRED_PAYMENT");
      paymentRepo.markInitiatedFailed(db, o.id);
      listingRepo.reopenReserved(db, o.listing_id, now);
    }
    return expired.length;
  });
}
