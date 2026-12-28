import { ALLOWED_PAYMENT_BY_TRADE_MODE, TRUST_RULES, TTL_RULES, VIETQR_SANDBOX_ACCOUNT } from "../config/constants.js";
import { runImmediateTx } from "../db/transaction.js";
import { logAudit } from "../middleware/auditLogger.js";
import { cleanText } from "../middleware/sanitize.js";
import * as catalogRepo from "../repositories/catalogRepository.js";
import * as ledgerRepo from "../repositories/ledgerRepository.js";
import * as listingRepo from "../repositories/listingRepository.js";
import * as orderRepo from "../repositories/orderRepository.js";
import * as paymentRepo from "../repositories/paymentRepository.js";
import * as userRepo from "../repositories/userRepository.js";
import { signHandoverQrToken, verifyHandoverQrToken } from "./hmacService.js";
import { expireOverdueVietQrOrders } from "./orderExpireService.js";
import { AppError } from "../utils/AppError.js";
import { formatVnDateTime } from "../utils/dateTime.js";
import { maskEmail, nowIso } from "../utils/response.js";

const ALLOWED_ORDER_STATUSES = ["PENDING", "CONFIRMED", "PAID_ESCROW", "MEETUP_SCHEDULED", "COMPLETED", "CANCELLED", "DISPUTED"];
const VALID_PAYMENT_METHODS = new Set(["VND_QR", "VND_CASH_MEETUP", "CREDIT_SWAP", "BARTER_1_1"]);

// kiem tra quyen tham gia don hang (chi buyer, seller hoac admin moi dc xem/tai bien nhan)
function assertOrderParticipant(db, order, user, ip) {
  if (order.buyer_id !== user.id && order.seller_id !== user.id && user.role !== "ADMIN") {
    logAudit(db, { actorId: user.id, action: "IDOR_ATTEMPT", severity: "HIGH", targetType: "order", targetId: order.id, ipAddress: ip });
    throw new AppError(403, "IDOR_FORBIDDEN", "Bạn không có quyền truy cập đơn hàng của người khác.");
  }
}

// c1: danh sach don cua nguoi dung (loc theo vai tro va trang thai, che handover_qr_token khi khong phai nguoi ban)
export function listUserOrders(db, userId, query = {}) {
  expireOverdueVietQrOrders(db);
  const statusFilter = query.status && ALLOWED_ORDER_STATUSES.includes(String(query.status)) ? String(query.status) : null;
  return orderRepo.listByUser(db, userId, query.role || "all", statusFilter).map((o) => ({
    ...o,
    has_handover_qr: Boolean(o.handover_qr_token),
    handover_qr_token: o.seller_id === userId ? o.handover_qr_token : null,
  }));
}

// c2: chi tiet don + che bot email pii + chi tra handover_qr_token cho nguoi ban + thong tin vietqr neu can
export function getOrderDetail(db, orderId, user, ip) {
  expireOverdueVietQrOrders(db);
  const raw = orderRepo.findDetailById(db, orderId);
  if (!raw) throw new AppError(404, "ORDER_NOT_FOUND", "Không tìm thấy đơn hàng.");
  assertOrderParticipant(db, raw, user, ip);

  const isSeller = raw.seller_id === user.id;
  const order = {
    ...raw,
    buyer_email: maskEmail(raw.buyer_email),
    seller_email: maskEmail(raw.seller_email),
    has_handover_qr: Boolean(raw.handover_qr_token),
    handover_qr_token: isSeller ? raw.handover_qr_token : null,
  };
  const transactions = paymentRepo.listPublicByOrderId(db, order.id);
  const needQr = order.payment_method === "VND_QR" && ["PENDING", "CONFIRMED"].includes(order.status);

  return {
    order,
    transactions,
    ...(needQr ? { vietqr_sandbox: { ...VIETQR_SANDBOX_ACCOUNT, amount_vnd: order.amount_vnd, content: order.order_code, expires_at: order.expires_at } } : {}),
  };
}

// c7: lay thong tin don de xuat bien nhan pdf (check idor va da ky qr ban giao)
export function loadOrderForReceipt(db, orderId, user, ip) {
  expireOverdueVietQrOrders(db);
  const order = orderRepo.findDetailById(db, orderId);
  if (!order) throw new AppError(404, "ORDER_NOT_FOUND", "Không tìm thấy đơn hàng.");
  assertOrderParticipant(db, order, user, ip);
  if (!order.handover_qr_token) throw new AppError(400, "RECEIPT_NOT_READY", "Đơn chưa phát hành QR bàn giao.");
  return order;
}

// c3: dat don giu hang doc ban quantity=1 (chong sua gia + khoa nguyen tu + escrow credit)
export function placeOrder(db, buyerId, d, ip) {
  if (!d || typeof d !== "object") {
    throw new AppError(400, "VALIDATION_ERROR", "Dữ liệu đặt đơn không hợp lệ.");
  }
  const scheduled = new Date(d.scheduled_meetup_at);
  if (Number.isNaN(scheduled.getTime()) || scheduled.getTime() <= Date.now()) {
    throw new AppError(400, "INVALID_MEETUP_TIME", "Thời gian hẹn gặp phải ở tương lai.");
  }
  if (!VALID_PAYMENT_METHODS.has(d.payment_method)) {
    throw new AppError(400, "INVALID_PAYMENT_METHOD", "Phương thức thanh toán không hợp lệ.");
  }

  return runImmediateTx(db, () => {
    const buyer = userRepo.findById(db, buyerId);
    if (!buyer || buyer.is_verified !== 1) throw new AppError(403, "EDU_NOT_VERIFIED", "Tài khoản người mua chưa xác thực .edu.vn.");

    const listing = listingRepo.findWithSellerVerifiedById(db, d.listing_id);
    if (!listing || listing.status === "HIDDEN") throw new AppError(404, "LISTING_NOT_FOUND", "Tin đăng không tồn tại.");
    if (listing.seller_id === buyerId) throw new AppError(400, "SELF_PURCHASE_BLOCKED", "Không thể tự đặt mua tin đăng của chính mình.");
    if (listing.seller_verified !== 1) throw new AppError(400, "SELLER_UNVERIFIED", "Người bán chưa xác thực .edu.vn.");
    if (!catalogRepo.findActiveSpotById(db, d.meetup_spot_id)) throw new AppError(400, "INVALID_SPOT", "Điểm hẹn không hợp lệ hoặc đang tạm khóa.");

    if (!ALLOWED_PAYMENT_BY_TRADE_MODE[listing.trade_mode].includes(d.payment_method)) {
      throw new AppError(400, "INVALID_PAYMENT_METHOD", `Tin này chỉ chấp nhận chế độ ${listing.trade_mode}.`);
    }

    // server-side truth: luon tinh gia tu db, phat hien client gui gia gia mao la rollback + ghi audit CRITICAL
    const serverVnd = d.payment_method === "VND_QR" || d.payment_method === "VND_CASH_MEETUP" ? listing.price_vnd : 0;
    const serverCredit = d.payment_method === "CREDIT_SWAP" ? listing.price_credit : 0;

    const badClientPrice = d.client_price !== undefined && d.client_price !== null && Number(d.client_price) !== serverVnd;
    const badAmountVnd = d.amount_vnd !== undefined && d.amount_vnd !== null && Number(d.amount_vnd) !== serverVnd;
    const badAmountCredit = d.amount_credit !== undefined && d.amount_credit !== null && Number(d.amount_credit) !== serverCredit;
    if (badClientPrice || badAmountVnd || badAmountCredit) {
      throw AppError.withRollbackAudit(
        new AppError(403, "PRICE_TAMPERING_DETECTED", "Phát hiện can thiệp giá sản phẩm từ phía trình duyệt."),
        (conn) => logAudit(conn, {
          actorId: buyerId, action: "PRICE_TAMPER_ATTEMPT", severity: "CRITICAL", targetType: "listing", targetId: listing.id,
          ipAddress: ip, details: { client_price: d.client_price, amount_vnd: d.amount_vnd, amount_credit: d.amount_credit, server_vnd: serverVnd, server_credit: serverCredit },
        })
      );
    }

    // khoa nguyen tu: chi cho 1 don duy nhat chuyen ACTIVE -> RESERVED
    const now = nowIso();
    if (!listingRepo.lockActiveForOrder(db, listing.id, now)) {
      const alts = listingRepo.findAlternativesByCourse(db, listing.course_id, listing.id, now);
      throw AppError.withRollbackAudit(
        new AppError(409, "STOCK_RACE_CONFLICT", "Tài liệu vừa được sinh viên khác đặt giữ trước bạn.", { alternative_listings: alts }),
        (conn) => logAudit(conn, { actorId: buyerId, action: "RACE_CONDITION_BLOCKED", severity: "LOW", targetType: "listing", targetId: listing.id, ipAddress: ip })
      );
    }

    const isCredit = d.payment_method === "CREDIT_SWAP";
    const expiresAt = d.payment_method === "VND_QR" ? nowIso(TTL_RULES.VIETQR_MINUTES * 60 * 1000) : null;
    const order = orderRepo.createAndAssignCode(db, {
      listingId: listing.id, buyerId, sellerId: listing.seller_id, meetupSpotId: d.meetup_spot_id,
      scheduledMeetupAt: d.scheduled_meetup_at, paymentMethod: d.payment_method, amountVnd: serverVnd, amountCredit: serverCredit,
      status: isCredit ? "PAID_ESCROW" : "PENDING", utmSource: d.utm_source || null, utmMedium: d.utm_medium || null,
      utmCampaign: d.utm_campaign || null, sessionId: d.session_id || null, expiresAt, now, paidAt: isCredit ? now : null,
    });

    if (isCredit) {
      ledgerRepo.applyCreditDelta(db, { userId: buyerId, orderId: order.id, entryType: "ESCROW_LOCK", delta: -serverCredit, note: `Khóa ký quỹ đơn ${order.order_code}`, now });
    } else if (d.payment_method === "VND_QR") {
      paymentRepo.insertTransaction(db, { orderId: order.id, idempotencyKey: `init_${order.order_code}`, amountVnd: serverVnd, signatureValid: 1, status: "INITIATED", now });
    }

    return {
      order,
      ...(d.payment_method === "VND_QR" ? { vietqr_sandbox: { ...VIETQR_SANDBOX_ACCOUNT, amount_vnd: serverVnd, content: order.order_code, expires_at: expiresAt } } : {}),
    };
  });
}

// c4: nguoi ban xac nhan lich hen (neu da tra tien hoac tien mat/barter thi ky luon qr ban giao)
export function confirmOrder(db, orderId, sellerId, ip) {
  expireOverdueVietQrOrders(db);
  return runImmediateTx(db, () => {
    const o = orderRepo.findById(db, orderId);
    if (!o) throw new AppError(404, "ORDER_NOT_FOUND", "Không tìm thấy đơn hàng.");
    if (o.seller_id !== sellerId) {
      throw AppError.withRollbackAudit(
        new AppError(403, "IDOR_FORBIDDEN", "Chỉ người bán của đơn mới được xác nhận lịch."),
        (conn) => logAudit(conn, { actorId: sellerId, action: "IDOR_ATTEMPT", severity: "HIGH", targetType: "order", targetId: orderId, ipAddress: ip })
      );
    }
    if (!["PENDING", "PAID_ESCROW"].includes(o.status)) throw new AppError(400, "INVALID_ORDER_STATE", "Đơn không ở trạng thái chờ xác nhận.");

    const now = nowIso();
    if (o.status === "PENDING" && o.payment_method === "VND_QR") {
      orderRepo.markConfirmed(db, orderId, now);
      return { status: "CONFIRMED" };
    }
    const qrToken = signHandoverQrToken(o);
    orderRepo.markMeetupScheduled(db, orderId, qrToken, { confirmedAt: now });
    return { status: "MEETUP_SCHEDULED", handover_qr_token: qrToken };
  });
}

// c8: nguoi mua quet qr ban giao -> xac thuc hmac -> chot COMPLETED, ban SOLD va giai ngan credit
export function verifyHandoverQr(db, orderId, buyerId, qrToken, ip) {
  return runImmediateTx(db, () => {
    const o = orderRepo.findById(db, orderId);
    if (!o) throw new AppError(404, "ORDER_NOT_FOUND", "Không tìm thấy đơn hàng.");
    if (o.buyer_id !== buyerId) {
      throw AppError.withRollbackAudit(
        new AppError(403, "IDOR_FORBIDDEN", "Chỉ người mua của đơn mới được quét xác nhận nhận sách."),
        (conn) => logAudit(conn, { actorId: buyerId, action: "IDOR_ATTEMPT", severity: "HIGH", targetType: "order", targetId: orderId, ipAddress: ip })
      );
    }
    if (o.status !== "MEETUP_SCHEDULED") throw new AppError(400, "INVALID_ORDER_STATE", "Đơn hàng không ở trạng thái chờ bàn giao.");

    // chi cho phep xac nhan trong khung tu 30 phut truoc gio hen gap tro di
    const meetupMs = new Date(o.scheduled_meetup_at).getTime();
    const earlyWindowMs = TTL_RULES.HANDOVER_EARLY_MINUTES * 60 * 1000;
    if (Number.isFinite(meetupMs) && Date.now() < meetupMs - earlyWindowMs) {
      throw new AppError(
        400,
        "HANDOVER_TOO_EARLY",
        `Chỉ có thể xác nhận nhận hàng từ ${TTL_RULES.HANDOVER_EARLY_MINUTES} phút trước giờ hẹn gặp (${formatVnDateTime(o.scheduled_meetup_at)}).`
      );
    }

    const verified = verifyHandoverQrToken(qrToken);
    const matchesOrder =
      verified &&
      qrToken === o.handover_qr_token &&
      verified.order_code === o.order_code &&
      verified.buyer_id === o.buyer_id &&
      verified.seller_id === o.seller_id &&
      verified.meetup_spot_id === o.meetup_spot_id;

    if (!matchesOrder) {
      throw AppError.withRollbackAudit(
        new AppError(403, "INVALID_HANDOVER_QR", "Mã QR bàn giao sai chữ ký HMAC hoặc không khớp đơn hàng."),
        (conn) => logAudit(conn, { actorId: buyerId, action: "INVALID_HANDOVER_QR", severity: "HIGH", targetType: "order", targetId: orderId, ipAddress: ip })
      );
    }

    const now = nowIso();
    orderRepo.markCompleted(db, orderId, now);
    listingRepo.markSold(db, o.listing_id, now);
    if (o.payment_method === "CREDIT_SWAP" && o.amount_credit > 0) {
      ledgerRepo.applyCreditDelta(db, { userId: o.seller_id, orderId, entryType: "RELEASE", delta: o.amount_credit, note: `Giải ngân đơn ${o.order_code}`, now });
    }
    return { status: "COMPLETED", can_review: true };
  });
}

// c9: xu ly bom keo no_show -> huy don, mo lai tin, hoan tien/credit & tru 15d uy tin ben vi pham
export function reportNoShow(db, orderId, user, payload, ip) {
  const offender_role = payload?.offender_role;
  const note = payload?.note || "";
  if (!["BUYER", "SELLER"].includes(offender_role)) {
    throw new AppError(400, "VALIDATION_ERROR", "Vai trò bên vi phạm không hợp lệ.");
  }

  expireOverdueVietQrOrders(db);
  return runImmediateTx(db, () => {
    const o = orderRepo.findById(db, orderId);
    if (!o) throw new AppError(404, "ORDER_NOT_FOUND", "Không tìm thấy đơn hàng.");
    const isBuyer = o.buyer_id === user.id;
    const isSeller = o.seller_id === user.id;
    if (!isBuyer && !isSeller && user.role !== "ADMIN") {
      throw AppError.withRollbackAudit(
        new AppError(403, "FORBIDDEN", "Không có quyền thao tác đơn này."),
        (conn) => logAudit(conn, { actorId: user.id, action: "IDOR_ATTEMPT", severity: "HIGH", targetType: "order", targetId: orderId, ipAddress: ip })
      );
    }
    if (user.role !== "ADMIN" && ((isBuyer && offender_role === "BUYER") || (isSeller && offender_role === "SELLER"))) {
      throw new AppError(400, "INVALID_OFFENDER", "Không hợp lệ khi tự chọn chính mình làm bên vi phạm.");
    }
    if (!["CONFIRMED", "PAID_ESCROW", "MEETUP_SCHEDULED"].includes(o.status)) {
      throw new AppError(400, "INVALID_ORDER_STATE", "Trạng thái đơn không thể báo NO_SHOW.");
    }

    // khong cho bao doi tac vang mat truoc khi den gio hen da thoa thuan (tru admin xu ly)
    const meetupMs = new Date(o.scheduled_meetup_at).getTime();
    if (user.role !== "ADMIN" && Number.isFinite(meetupMs) && Date.now() < meetupMs) {
      throw new AppError(
        400,
        "NOSHOW_TOO_EARLY",
        `Không thể báo đối tác vắng mặt trước giờ hẹn gặp (${formatVnDateTime(o.scheduled_meetup_at)}).`
      );
    }

    const now = nowIso();
    const offenderId = offender_role === "BUYER" ? o.buyer_id : o.seller_id;
    orderRepo.markCancelled(db, orderId, "NO_SHOW");
    userRepo.penalizeTrustScore(db, offenderId, TRUST_RULES.NO_SHOW_PENALTY);
    listingRepo.reopenReserved(db, o.listing_id, now);

    if (o.payment_method === "VND_QR") paymentRepo.markOrderRefunded(db, orderId, "NO_SHOW");
    else if (o.payment_method === "CREDIT_SWAP" && o.status !== "PENDING" && o.amount_credit > 0) {
      ledgerRepo.applyCreditDelta(db, { userId: o.buyer_id, orderId, entryType: "REFUND", delta: o.amount_credit, note: `Hoàn điểm NO_SHOW đơn ${o.order_code}`, now });
    }
    logAudit(db, { actorId: user.id, action: "NOSHOW_PENALIZED", severity: "MEDIUM", targetType: "order", targetId: orderId, ipAddress: ip, details: { offenderId, note: cleanText(note) } });
    return { status: "CANCELLED", cancel_reason: "NO_SHOW", penalized_user_id: offenderId };
  });
}

// c10: nguoi mua mo khieu nai sach sai mo ta tai diem hen -> dong bang sang DISPUTED cho admin xu
export function openDispute(db, orderId, buyerId, reasonNote, ip) {
  const cleanReason = cleanText(reasonNote || "");
  if (cleanReason.length < 5) {
    throw new AppError(400, "VALIDATION_ERROR", "Lý do khiếu nại cần tối thiểu 5 ký tự.");
  }
  return runImmediateTx(db, () => {
    const o = orderRepo.findById(db, orderId);
    if (!o) throw new AppError(404, "ORDER_NOT_FOUND", "Không tìm thấy đơn hàng.");
    if (o.buyer_id !== buyerId) {
      throw AppError.withRollbackAudit(
        new AppError(403, "IDOR_FORBIDDEN", "Chỉ người mua được khiếu nại đơn."),
        (conn) => logAudit(conn, { actorId: buyerId, action: "IDOR_ATTEMPT", severity: "HIGH", targetType: "order", targetId: orderId, ipAddress: ip })
      );
    }
    if (o.status !== "MEETUP_SCHEDULED") throw new AppError(400, "INVALID_ORDER_STATE", "Chỉ khiếu nại khi đang ở bước hẹn gặp.");

    const meetupMs = new Date(o.scheduled_meetup_at).getTime();
    const earlyWindowMs = TTL_RULES.HANDOVER_EARLY_MINUTES * 60 * 1000;
    if (Number.isFinite(meetupMs) && Date.now() < meetupMs - earlyWindowMs) {
      throw new AppError(
        400,
        "DISPUTE_TOO_EARLY",
        `Chỉ có thể mở khiếu nại khi đã đến khung giờ hẹn gặp (từ ${TTL_RULES.HANDOVER_EARLY_MINUTES} phút trước giờ hẹn).`
      );
    }

    orderRepo.markDisputed(db, orderId);
    logAudit(db, { actorId: buyerId, action: "ORDER_DISPUTED", severity: "MEDIUM", targetType: "order", targetId: orderId, ipAddress: ip, details: { reason_note: cleanReason } });
    return { status: "DISPUTED", cancel_reason: "CONDITION_MISMATCH" };
  });
}
