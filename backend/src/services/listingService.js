import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CREDIT_RULES } from "../config/constants.js";
import { runImmediateTx } from "../db/transaction.js";
import { logAudit } from "../middleware/auditLogger.js";
import { cleanText, isValidImageUrl } from "../middleware/sanitize.js";
import * as catalogRepo from "../repositories/catalogRepository.js";
import * as ledgerRepo from "../repositories/ledgerRepository.js";
import * as listingRepo from "../repositories/listingRepository.js";
import * as userRepo from "../repositories/userRepository.js";
import { expireOverdueVietQrOrders } from "./orderExpireService.js";
import { AppError } from "../utils/AppError.js";
import { nowIso, parsePositiveId } from "../utils/response.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LISTING_UPLOAD_DIR = path.resolve(__dirname, "../../uploads/listings");
const MAX_UPLOAD_BYTES = 3 * 1024 * 1024;

function detectImageExtension(buf) {
  if (!buf || buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return ".jpg";
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return ".png";
  }
  if (
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return ".webp";
  }
  return null;
}

export function uploadListingImage(body) {
  const dataUrl = typeof body?.data_url === "string" ? body.data_url.trim() : "";
  const match = dataUrl.match(/^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!match) {
    throw new AppError(400, "INVALID_FILE_TYPE", "Chỉ chấp nhận tệp ảnh thật (.jpg, .png, .webp).");
  }

  const buf = Buffer.from(match[2].replace(/\s+/g, ""), "base64");
  if (buf.length < 64 || buf.length > MAX_UPLOAD_BYTES) {
    throw new AppError(400, "INVALID_FILE_SIZE", "Dung lượng ảnh phải từ 64 byte đến tối đa 3MB.");
  }

  const ext = detectImageExtension(buf);
  if (!ext) {
    throw new AppError(400, "INVALID_FILE_TYPE", "Nội dung tệp không phải ảnh JPEG/PNG/WebP hợp lệ.");
  }

  fs.mkdirSync(LISTING_UPLOAD_DIR, { recursive: true });
  const fileName = `${crypto.randomUUID()}${ext}`;
  fs.writeFileSync(path.join(LISTING_UPLOAD_DIR, fileName), buf);
  return { image_url: `/uploads/listings/${fileName}`, size_bytes: buf.length };
}

// b2: danh sach tin dang active, don don vietqr qua 15p truoc & chan ?seller_id=me khi chua login
export function listActiveListings(db, query, currentUser) {
  expireOverdueVietQrOrders(db);
  let sellerId = null;
  if (query.seller_id === "me") {
    if (!currentUser) throw new AppError(401, "UNAUTHORIZED", "Vui lòng đăng nhập để xem tin đăng của bạn.");
    sellerId = currentUser.id;
  } else if (query.seller_id && parsePositiveId(query.seller_id)) {
    sellerId = Number(query.seller_id);
  }
  return listingRepo.searchActive(db, { ...query, sellerId }, nowIso());
}

// b3: chi tiet tin theo slug + review nguoi ban + 3 tin goi y cung mon
export function getListingDetail(db, slug) {
  expireOverdueVietQrOrders(db);
  const now = nowIso();
  const listing = listingRepo.findDetailBySlug(db, slug, now);
  if (!listing) throw new AppError(404, "LISTING_NOT_FOUND", "Không tìm thấy tin đăng.");
  const { agg, reviews } = listingRepo.findSellerReviews(db, listing.seller_id);
  const alternative_listings = listingRepo.findAlternativesByCourse(db, listing.course_id, listing.id, now);
  return { listing, aggregate_rating: agg, reviews, alternative_listings };
}

// b5: dang tin moi, chan link pdf/zip, ep gia khop trade_mode va tru 1 luot free_post_quota
export function createListing(db, userId, d) {
  if (!d || typeof d !== "object") throw new AppError(400, "VALIDATION_ERROR", "Dữ liệu tin đăng không hợp lệ.");
  const VALID_CATEGORIES = new Set(["TEXTBOOK", "EQUIPMENT", "NOTES"]);
  const VALID_TRADE_MODES = new Set(["VND", "CREDIT", "BOTH", "BARTER"]);
  if (!VALID_CATEGORIES.has(d.category) || !VALID_TRADE_MODES.has(d.trade_mode)) {
    throw new AppError(400, "VALIDATION_ERROR", "Danh mục hoặc hình thức trao đổi không hợp lệ.");
  }
  const conditionPercent = Number(d.condition_percent);
  if (!Number.isInteger(conditionPercent) || conditionPercent < 10 || conditionPercent > 100) {
    throw new AppError(400, "VALIDATION_ERROR", "Độ mới sản phẩm phải từ 10 đến 100.");
  }

  const imgInput = d.image_url ? String(d.image_url).trim() : "";
  if (!isValidImageUrl(imgInput)) {
    throw new AppError(400, "INVALID_FILE_TYPE", "Chỉ chấp nhận ảnh (.jpg/.png/.webp), không cho phép upload tệp .pdf hoặc file nén.");
  }
  const titleClean = cleanText(d.title || "");
  if (titleClean.length < 5) {
    throw new AppError(400, "VALIDATION_ERROR", "Tiêu đề sản phẩm cần tối thiểu 5 ký tự.");
  }

  const rawVnd = d.price_vnd === undefined || d.price_vnd === null ? 0 : Number(d.price_vnd);
  const rawCredit = d.price_credit === undefined || d.price_credit === null ? 0 : Number(d.price_credit);
  if (!Number.isInteger(rawVnd) || rawVnd < 0 || !Number.isInteger(rawCredit) || rawCredit < 0) {
    throw new AppError(400, "INVALID_PRICE", "Giá VND và Credit phải là số nguyên không âm.");
  }
  if ((d.trade_mode === "VND" || d.trade_mode === "BOTH") && rawVnd <= 0) throw new AppError(400, "INVALID_PRICE", "Giá VND phải lớn hơn 0.");
  if ((d.trade_mode === "CREDIT" || d.trade_mode === "BOTH") && rawCredit <= 0) throw new AppError(400, "INVALID_PRICE", "Giá Credit phải lớn hơn 0.");

  const priceVnd = d.trade_mode === "CREDIT" || d.trade_mode === "BARTER" ? 0 : rawVnd;
  const priceCredit = d.trade_mode === "VND" || d.trade_mode === "BARTER" ? 0 : rawCredit;

  return runImmediateTx(db, () => {
    const seller = userRepo.findById(db, userId);
    if (!seller || seller.is_verified !== 1) throw new AppError(403, "EDU_NOT_VERIFIED", "Tài khoản chưa xác thực email .edu.vn.");
    const course = catalogRepo.findCourseById(db, d.course_id);
    const spot = catalogRepo.findActiveSpotById(db, d.preferred_spot_id);
    if (!course || !spot) throw new AppError(400, "INVALID_MASTER_DATA", "Mã học phần hoặc điểm hẹn không hợp lệ.");
    if (!userRepo.decrementFreeQuota(db, userId)) throw new AppError(403, "QUOTA_EXHAUSTED", "Bạn đã hết lượt đăng tin miễn phí.");

    return listingRepo.createAndAssignSlug(db, {
      sellerId: userId, courseId: d.course_id, courseCode: course.course_code, preferredSpotId: d.preferred_spot_id,
      title: titleClean, description: cleanText(d.description || ""), category: d.category,
      conditionPercent, tradeMode: d.trade_mode, priceVnd, priceCredit,
      imageUrl: imgInput || `/images/sample-${d.category.toLowerCase()}.webp`, now: nowIso(),
    });
  });
}

// b6: day tin paid boost (-5 credit / 7 ngay), sai chu tin thi rollback va ghi log idor
export function boostListing(db, userId, listingId, ip) {
  return runImmediateTx(db, () => {
    const listing = listingRepo.findById(db, listingId);
    if (!listing) throw new AppError(404, "LISTING_NOT_FOUND", "Không tìm thấy tin đăng.");
    if (listing.seller_id !== userId) {
      throw AppError.withRollbackAudit(
        new AppError(403, "IDOR_FORBIDDEN", "Bạn không có quyền đẩy tin của người khác."),
        (d) => logAudit(d, { actorId: userId, action: "IDOR_ATTEMPT", severity: "HIGH", targetType: "listing", targetId: listingId, ipAddress: ip })
      );
    }
    if (listing.status !== "ACTIVE") throw new AppError(400, "LISTING_NOT_ACTIVE", "Chỉ có thể đẩy tin đang hoạt động.");
    if (listing.is_boosted === 1 && (!listing.boost_expires_at || listing.boost_expires_at > nowIso())) {
      throw new AppError(400, "ALREADY_BOOSTED", "Tin đăng này đang trong thời gian Paid Boost.");
    }

    const now = nowIso();
    const boostExp = nowIso(CREDIT_RULES.BOOST_DURATION_HOURS * 3600 * 1000);
    const nextBal = ledgerRepo.applyCreditDelta(db, {
      userId, entryType: "BOOST_SPEND", delta: -CREDIT_RULES.PAID_BOOST_COST, note: `Đẩy tin Paid Boost #${listingId}`, now,
    });
    listingRepo.setBoosted(db, listingId, boostExp, now);
    return { listing_id: listingId, is_boosted: 1, boost_expires_at: boostExp, credit_balance_after: nextBal };
  });
}
