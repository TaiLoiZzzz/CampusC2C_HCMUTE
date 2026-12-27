import { runImmediateTx } from "../db/transaction.js";
import { logAudit } from "../middleware/auditLogger.js";
import { cleanText } from "../middleware/sanitize.js";
import * as ledgerRepo from "../repositories/ledgerRepository.js";
import * as listingRepo from "../repositories/listingRepository.js";
import * as orderRepo from "../repositories/orderRepository.js";
import * as paymentRepo from "../repositories/paymentRepository.js";
import { AppError } from "../utils/AppError.js";
import { nowIso } from "../utils/response.js";

// e1: hang doi moderation gom danh sach don DISPUTED va cac tin dang can kiem duyet
export function getModerationQueue(db) {
  return {
    disputed_orders: orderRepo.listDisputedForAdmin(db),
    listings_for_review: listingRepo.listForModeration(db),
  };
}

// e2: nut An/Go tin vi pham -> chuyen HIDDEN, dong thoi tu huy va hoan tien/credit cho cac don dang mo
export function hideListingAndRefund(db, adminId, listingId, reason, ip) {
  return runImmediateTx(db, () => {
    if (!listingRepo.findById(db, listingId)) throw new AppError(404, "LISTING_NOT_FOUND", "Không tìm thấy tin đăng.");
    const now = nowIso();
    listingRepo.markHidden(db, listingId, now);

    const openOrders = orderRepo.findOpenByListingId(db, listingId);
    for (const o of openOrders) {
      orderRepo.markCancelled(db, o.id, "ADMIN_HIDDEN");
      if (o.payment_method === "VND_QR") paymentRepo.markOrderRefunded(db, o.id, "ADMIN_HIDDEN");
      else if (o.payment_method === "CREDIT_SWAP" && o.status !== "PENDING" && o.amount_credit > 0) {
        ledgerRepo.applyCreditDelta(db, {
          userId: o.buyer_id, orderId: o.id, entryType: "REFUND", delta: o.amount_credit, note: `Hoàn điểm Admin ẩn tin #${listingId}`, now,
        });
      }
    }

    const cleanReason = cleanText(reason || "Admin gỡ tin vi phạm");
    logAudit(db, {
      actorId: adminId, action: "LISTING_HIDDEN", severity: "MEDIUM", targetType: "listing", targetId: listingId,
      ipAddress: ip, details: { reason: cleanReason, cancelled_orders: openOrders.length },
    });
    return { listing_id: listingId, status: "HIDDEN", cancelled_orders: openOrders.length };
  });
}

// e3: admin phan xu don DISPUTED -> giao hang cho nguoi ban (RELEASE) hoac hoan tien/credit cho nguoi mua
export function resolveDispute(db, adminId, orderId, payload, ip) {
  const decision = payload?.decision;
  const note = payload?.note || "";
  if (!["COMPLETE_TO_SELLER", "REFUND_TO_BUYER"].includes(decision)) {
    throw new AppError(400, "INVALID_DECISION", "Quyết định phân xử phải là COMPLETE_TO_SELLER hoặc REFUND_TO_BUYER.");
  }

  return runImmediateTx(db, () => {
    const o = orderRepo.findById(db, orderId);
    if (!o) throw new AppError(404, "ORDER_NOT_FOUND", "Không tìm thấy đơn hàng.");
    if (o.status !== "DISPUTED") throw new AppError(400, "NOT_DISPUTED", "Đơn không ở trạng thái DISPUTED.");
    const now = nowIso();

    if (decision === "COMPLETE_TO_SELLER") {
      orderRepo.markCompleted(db, orderId, now);
      listingRepo.markSold(db, o.listing_id, now);
      if (o.payment_method === "CREDIT_SWAP" && o.amount_credit > 0) {
        ledgerRepo.applyCreditDelta(db, { userId: o.seller_id, orderId, entryType: "RELEASE", delta: o.amount_credit, note: `Admin chốt giao dịch ${o.order_code}`, now });
      }
    } else {
      orderRepo.markCancelled(db, orderId, "CONDITION_MISMATCH");
      listingRepo.reopenReserved(db, o.listing_id, now);
      if (o.payment_method === "VND_QR") paymentRepo.markOrderRefunded(db, orderId, "CONDITION_MISMATCH");
      else if (o.payment_method === "CREDIT_SWAP" && o.amount_credit > 0) {
        ledgerRepo.applyCreditDelta(db, { userId: o.buyer_id, orderId, entryType: "REFUND", delta: o.amount_credit, note: `Admin hoàn tranh chấp ${o.order_code}`, now });
      }
    }

    logAudit(db, {
      actorId: adminId, action: "DISPUTE_RESOLVED", severity: "MEDIUM", targetType: "order", targetId: orderId,
      ipAddress: ip, details: { decision, note: cleanText(note) },
    });
    return { order_id: orderId, decision };
  });
}
