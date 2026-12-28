import { TTL_RULES } from "../config/constants.js";
import { runImmediateTx } from "../db/transaction.js";
import { logAudit } from "../middleware/auditLogger.js";
import * as ledgerRepo from "../repositories/ledgerRepository.js";
import * as listingRepo from "../repositories/listingRepository.js";
import * as orderRepo from "../repositories/orderRepository.js";
import * as paymentRepo from "../repositories/paymentRepository.js";
import { expireOverdueVietQrOrders } from "./orderExpireService.js";
import { AppError } from "../utils/AppError.js";
import { nowIso } from "../utils/response.js";

const CANCELLABLE_STATUSES = ["PENDING", "CONFIRMED", "PAID_ESCROW", "MEETUP_SCHEDULED"];

// da chot lich thi chi duoc huy truoc khung ban giao, tu do tro di phai dung no_show / khieu nai
function isInsideHandoverWindow(order) {
  if (order.status !== "MEETUP_SCHEDULED") return false;
  const opensAtMs = new Date(order.scheduled_meetup_at).getTime() - TTL_RULES.HANDOVER_EARLY_MINUTES * 60 * 1000;
  return Date.now() >= opensAtMs;
}

// tra lai tien vietqr sandbox hoac credit dang ky quy cho nguoi mua
function refundBuyer(db, order, now) {
  if (order.payment_method === "VND_QR") {
    paymentRepo.markOrderRefunded(db, order.id, "USER_CANCEL");
  } else if (order.payment_method === "CREDIT_SWAP" && order.amount_credit > 0) {
    ledgerRepo.applyCreditDelta(db, {
      userId: order.buyer_id, orderId: order.id, entryType: "REFUND", delta: order.amount_credit,
      note: `Hoàn điểm hủy đơn ${order.order_code}`, now,
    });
  }
}

// c11: nguoi mua hoac nguoi ban chu dong huy don -> hoan tien/credit, mo lai tin, khong tru uy tin
export function cancelOrder(db, orderId, userId, ip) {
  expireOverdueVietQrOrders(db);
  return runImmediateTx(db, () => {
    const order = orderRepo.findById(db, orderId);
    if (!order) throw new AppError(404, "ORDER_NOT_FOUND", "Không tìm thấy đơn hàng.");
    if (order.buyer_id !== userId && order.seller_id !== userId) {
      throw AppError.withRollbackAudit(
        new AppError(403, "IDOR_FORBIDDEN", "Chỉ người mua hoặc người bán của đơn mới được hủy đơn."),
        (conn) => logAudit(conn, { actorId: userId, action: "IDOR_ATTEMPT", severity: "HIGH", targetType: "order", targetId: orderId, ipAddress: ip })
      );
    }
    if (!CANCELLABLE_STATUSES.includes(order.status)) {
      throw new AppError(400, "INVALID_ORDER_STATE", "Đơn hàng không còn ở trạng thái có thể hủy.");
    }
    if (isInsideHandoverWindow(order)) {
      throw new AppError(
        400,
        "CANCEL_TOO_LATE",
        `Chỉ có thể hủy đơn đã chốt lịch trước giờ hẹn ít nhất ${TTL_RULES.HANDOVER_EARLY_MINUTES} phút.`
      );
    }

    const now = nowIso();
    orderRepo.markCancelled(db, orderId, "USER_CANCEL");
    refundBuyer(db, order, now);
    listingRepo.reopenReserved(db, order.listing_id, now);
    logAudit(db, {
      actorId: userId, action: "ORDER_CANCELLED", severity: "LOW", targetType: "order", targetId: orderId, ipAddress: ip,
      details: { cancelled_by: userId === order.buyer_id ? "BUYER" : "SELLER", previous_status: order.status },
    });
    return { status: "CANCELLED", cancel_reason: "USER_CANCEL" };
  });
}
