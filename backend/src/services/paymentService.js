import crypto from "node:crypto";
import { runImmediateTx } from "../db/transaction.js";
import { logAudit } from "../middleware/auditLogger.js";
import * as orderRepo from "../repositories/orderRepository.js";
import * as paymentRepo from "../repositories/paymentRepository.js";
import { buildWebhookCanonical, signHandoverQrToken, signHmac, verifyHmac } from "./hmacService.js";
import { expireOverdueVietQrOrders } from "./orderExpireService.js";
import { AppError } from "../utils/AppError.js";
import { nowIso } from "../utils/response.js";

// c6: xu ly webhook thanh toan vietqr sandbox (kiem tra hmac -> chong trung idempotency -> doi chieu gia)
export function processPaymentWebhook(db, body, ip) {
  if (!body || typeof body !== "object") {
    throw new AppError(400, "VALIDATION_ERROR", "Payload webhook không hợp lệ.");
  }
  const { order_code, gateway_txn_id, amount_vnd, idempotency_key, signature } = body;

  // 1. xac thuc chu ky hmac truoc tien, sai la chan 403 + ghi audit ngay
  if (!verifyHmac(buildWebhookCanonical(body), signature, process.env.WEBHOOK_HMAC_SECRET)) {
    const ord = order_code ? orderRepo.findByOrderCode(db, order_code) : null;
    logAudit(db, {
      action: "PAYMENT_CALLBACK_INVALID", severity: "HIGH", targetType: "payment", targetId: ord?.id || null,
      ipAddress: ip, details: { order_code, idempotency_key },
    });
    if (ord) {
      // gan prefix rejected_sig_ tranh ke xau chiem truoc idempotency_key hop le (vd sbx_...) cua don
      const safeAmount = Math.max(0, Math.trunc(Number(amount_vnd) || 0));
      paymentRepo.insertTransaction(db, {
        orderId: ord.id, idempotencyKey: `rejected_sig_${crypto.randomUUID()}`, gatewayTxnId: gateway_txn_id || null,
        amountVnd: safeAmount, signatureValid: 0, status: "FAILED", rawPayloadJson: JSON.stringify(body), now: nowIso(),
      });
    }
    throw new AppError(403, "INVALID_HMAC_SIGNATURE", "Chữ ký HMAC-SHA256 không hợp lệ.");
  }

  // don don qua 15p truoc khi mo tx xu ly thanh toan
  expireOverdueVietQrOrders(db);

  return runImmediateTx(db, () => {
    // 2. chong goi trung callback bang idempotency_key (da thanh cong thi tra 200 idempotent luon)
    if (paymentRepo.findSucceededByKey(db, idempotency_key)) {
      return { idempotent: true, message: "Giao dịch đã được ghi nhận trước đó." };
    }

    const order = orderRepo.findByOrderCode(db, order_code);
    if (!order) throw new AppError(404, "ORDER_NOT_FOUND", "Không tìm thấy đơn hàng.");
    if (order.payment_method !== "VND_QR") throw new AppError(400, "INVALID_METHOD", "Đơn không dùng phương thức VietQR.");
  if (["PAID_ESCROW", "MEETUP_SCHEDULED", "COMPLETED"].includes(order.status)) {
    throw new AppError(409, "ORDER_ALREADY_PAID", "Đơn hàng này đã được thanh toán ký quỹ trước đó.");
  }
  if (!["PENDING", "CONFIRMED"].includes(order.status)) {
    throw new AppError(409, "ORDER_EXPIRED_15M", "Đơn hàng không còn ở trạng thái chờ thanh toán.");
  }
    if (["PAID_ESCROW", "MEETUP_SCHEDULED", "COMPLETED"].includes(order.status)) {
      throw new AppError(409, "ORDER_ALREADY_PAID", "Đơn hàng này đã được thanh toán ký quỹ trước đó.");
    }
    if (!["PENDING", "CONFIRMED"].includes(order.status) || (order.expires_at && order.expires_at <= nowIso())) {
      throw new AppError(409, "ORDER_EXPIRED_15M", "Đơn hàng không còn ở trạng thái chờ thanh toán (đã quá hạn 15 phút).");
    }

    // 3. doi chieu amount_vnd tu webhook voi gia that cua don tren server
    if (Number(amount_vnd) !== order.amount_vnd) {
      throw AppError.withRollbackAudit(
        new AppError(403, "AMOUNT_MISMATCH", "Số tiền thanh toán không khớp giá trị đơn hàng trên Server."),
        (d) => {
          logAudit(d, {
            actorId: order.buyer_id, action: "PRICE_TAMPER_ATTEMPT", severity: "CRITICAL", targetType: "order", targetId: order.id,
            ipAddress: ip, details: { callback_amount: amount_vnd, expected: order.amount_vnd },
          });
          paymentRepo.markInitiatedFailed(d, order.id, JSON.stringify(body));
        }
      );
    }

    const now = nowIso();
    paymentRepo.markWebhookSuccess(db, {
      orderId: order.id, idempotencyKey: idempotency_key, gatewayTxnId: gateway_txn_id,
      amountVnd: order.amount_vnd, rawPayloadJson: JSON.stringify(body), now,
    });

    // neu nguoi ban da xac nhan lich hen truoc do roi thi ky luon qr ban giao va len MEETUP_SCHEDULED
    if (order.status === "CONFIRMED") {
      const qrToken = signHandoverQrToken(order);
      orderRepo.markMeetupScheduled(db, order.id, qrToken, { paidAt: now });
      return { order_code, order_status: "MEETUP_SCHEDULED", handover_qr_token: qrToken };
    }
    orderRepo.markPaidEscrow(db, order.id, now);
    return { order_code, order_status: "PAID_ESCROW" };
  });
}

// c5: nut demo thanh toan vietqr sandbox (ky payload hmac that roi goi thang qua luong webhook c6)
export function simulateSandboxPayment(db, buyerId, orderCode, ip) {
  const order = orderRepo.findByOrderCode(db, orderCode);
  if (!order) throw new AppError(404, "ORDER_NOT_FOUND", "Không tìm thấy đơn hàng.");
  if (order.buyer_id !== buyerId) {
    logAudit(db, { actorId: buyerId, action: "IDOR_ATTEMPT", severity: "HIGH", targetType: "order", targetId: order.id, ipAddress: ip });
    throw new AppError(403, "IDOR_FORBIDDEN", "Chỉ người mua của đơn mới được bấm giả lập thanh toán.");
  }
  if (order.payment_method !== "VND_QR") throw new AppError(400, "INVALID_METHOD", "Đơn không dùng phương thức VietQR.");
  if (["PAID_ESCROW", "MEETUP_SCHEDULED", "COMPLETED"].includes(order.status)) {
    throw new AppError(409, "ORDER_ALREADY_PAID", "Đơn hàng này đã được thanh toán ký quỹ trước đó.");
  }
  if (!["PENDING", "CONFIRMED"].includes(order.status)) {
    throw new AppError(409, "ORDER_EXPIRED_15M", "Đơn hàng không còn ở trạng thái chờ thanh toán.");
  }

  const payload = {
    order_code: order.order_code,
    gateway_txn_id: `SBX${Date.now()}`,
    amount_vnd: order.amount_vnd,
    idempotency_key: `sbx_${order.order_code}`,
  };
  payload.signature = signHmac(buildWebhookCanonical(payload), process.env.WEBHOOK_HMAC_SECRET);
  const res = processPaymentWebhook(db, payload, ip);
  // khong bao gio tra handover_qr_token ve cho nguoi mua qua nut thanh toan sandbox
  return {
    order_code: res.order_code,
    order_status: res.order_status,
    has_handover_qr: res.order_status === "MEETUP_SCHEDULED",
    ...(res.idempotent ? { idempotent: true, message: res.message } : {}),
  };
}
