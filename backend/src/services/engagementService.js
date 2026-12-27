import { cleanText } from "../middleware/sanitize.js";
import * as engagementRepo from "../repositories/engagementRepository.js";
import * as orderRepo from "../repositories/orderRepository.js";
import { AppError } from "../utils/AppError.js";
import { nowIso } from "../utils/response.js";

const VALID_EVENTS = new Set(["page_view", "product_view", "initiate_trade", "begin_checkout", "purchase"]);
const VALID_DEVICES = new Set(["desktop", "mobile", "tablet"]);

// d1: gui danh gia csat (1-5) va nps (0-10) sau khi don hang da COMPLETED (moi ben 1 lan)
export function submitReview(db, userId, d) {
  if (!d || typeof d !== "object") throw new AppError(400, "VALIDATION_ERROR", "Dữ liệu đánh giá không hợp lệ.");
  const csat = Number(d.csat_score);
  const nps = Number(d.nps_score);
  if (!Number.isInteger(csat) || csat < 1 || csat > 5 || !Number.isInteger(nps) || nps < 0 || nps > 10) {
    throw new AppError(400, "VALIDATION_ERROR", "Điểm CSAT (1-5) hoặc NPS (0-10) không hợp lệ.");
  }

  const o = orderRepo.findById(db, d.order_id);
  if (!o) throw new AppError(404, "ORDER_NOT_FOUND", "Không tìm thấy đơn hàng.");
  if (o.status !== "COMPLETED") throw new AppError(400, "ORDER_NOT_COMPLETED", "Chỉ đánh giá sau khi đơn hoàn tất.");
  if (o.buyer_id !== userId && o.seller_id !== userId) throw new AppError(403, "FORBIDDEN", "Bạn không thuộc đơn này.");

  const revieweeId = o.buyer_id === userId ? o.seller_id : o.buyer_id;
  try {
    engagementRepo.insertReview(db, {
      orderId: o.id, reviewerId: userId, revieweeId, csatScore: csat, npsScore: nps, comment: cleanText(d.comment || ""), now: nowIso(),
    });
    return { reviewed: true };
  } catch (err) {
    if (err?.code === "SQLITE_CONSTRAINT_UNIQUE") {
      throw new AppError(409, "ALREADY_REVIEWED", "Bạn đã đánh giá đơn này rồi.");
    }
    throw err;
  }
}

// d2: ghi nhan 5 buoc pheu hanh vi va nguon utm cho bi dashboard
export function recordFunnelEvent(db, userId, d) {
  if (!d || typeof d !== "object" || !String(d.session_id || "").trim() || !VALID_EVENTS.has(d.event_type)) {
    throw new AppError(400, "VALIDATION_ERROR", "Thông tin sự kiện không hợp lệ.");
  }
  const deviceType = VALID_DEVICES.has(d.device_type) ? d.device_type : "desktop";

  try {
    engagementRepo.insertEvent(db, {
      sessionId: String(d.session_id).trim(), userId, listingId: d.listing_id || null, courseId: d.course_id || null,
      eventType: d.event_type, utmSource: d.utm_source || null, utmMedium: d.utm_medium || null,
      utmCampaign: d.utm_campaign || null, deviceType, now: nowIso(),
    });
    return { recorded: true };
  } catch (err) {
    if (err?.code === "SQLITE_CONSTRAINT_FOREIGNKEY") {
      throw new AppError(400, "INVALID_EVENT_TARGET", "listing_id hoặc course_id không tồn tại.");
    }
    throw err;
  }
}
