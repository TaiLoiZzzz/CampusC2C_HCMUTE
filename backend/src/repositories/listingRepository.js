import crypto from "node:crypto";
import { parsePositiveId, slugify } from "../utils/response.js";

const ACTIVE_BOOST_EXPR = "CASE WHEN l.is_boosted = 1 AND (l.boost_expires_at IS NULL OR l.boost_expires_at > ?) THEN 1 ELSE 0 END";

// loc danh sach tin dang active + phan trang + xep tin boost len dau
export function searchActive(db, filters, now) {
  // chan truoc case ?page=abc hay ?limit=xyz lam nan roi xuong sqlite
  const rawPage = Number(filters.page);
  const rawLimit = Number(filters.limit);
  const page = Number.isFinite(rawPage) ? Math.max(1, Math.trunc(rawPage)) : 1;
  const limit = Number.isFinite(rawLimit) ? Math.min(48, Math.max(1, Math.trunc(rawLimit))) : 12;
  const offset = (page - 1) * limit;

  const where = ["l.status = 'ACTIVE'", "l.quantity = 1"];
  const params = [];

  if (filters.sellerId) { where.push("l.seller_id = ?"); params.push(filters.sellerId); }
  if (filters.faculty) { where.push("(f_course.code = ? OR f_seller.code = ?)"); params.push(filters.faculty, filters.faculty); }
  if (filters.course) { where.push("c.course_code = ?"); params.push(filters.course); }
  if (filters.category) { where.push("l.category = ?"); params.push(filters.category); }
  if (filters.trade_mode) { where.push("l.trade_mode = ?"); params.push(filters.trade_mode); }
  if (filters.spot_id && parsePositiveId(filters.spot_id)) { where.push("l.preferred_spot_id = ?"); params.push(Number(filters.spot_id)); }
  const qClean = String(filters.q || "").trim();
  if (qClean) {
    where.push("(l.title LIKE ? OR c.course_code LIKE ? OR c.course_name LIKE ?)");
    const kw = `%${qClean}%`;
    params.push(kw, kw, kw);
  }

  const baseFrom = `
    FROM listings l
    JOIN courses c ON c.id = l.course_id
    LEFT JOIN faculties f_course ON f_course.id = c.faculty_id
    JOIN users u ON u.id = l.seller_id
    JOIN faculties f_seller ON f_seller.id = u.faculty_id
    JOIN meetup_spots m ON m.id = l.preferred_spot_id
    WHERE ${where.join(" AND ")}
  `;
  const total = db.prepare(`SELECT COUNT(*) AS total ${baseFrom}`).get(...params).total;
  // ko select email nguoi ban de giu kin pii cong khai
  const rows = db.prepare(`
    SELECT l.id, l.slug, l.title, l.category, l.condition_percent, l.trade_mode, l.price_vnd, l.price_credit,
           l.quantity, l.status, ${ACTIVE_BOOST_EXPR} AS is_boosted, l.boost_expires_at, l.image_url, l.created_at,
           c.id AS course_id, c.course_code, c.course_name, c.slug AS course_slug, c.scope_type,
           m.id AS spot_id, m.code AS spot_code, m.name AS spot_name, m.zone_type, m.lat, m.lng,
           u.id AS seller_id, u.full_name AS seller_name, f_seller.code AS seller_faculty, u.trust_score AS seller_trust, u.is_verified AS seller_verified
    ${baseFrom}
    ORDER BY ${ACTIVE_BOOST_EXPR} DESC, l.created_at DESC
    LIMIT ? OFFSET ?
  `).all(now, ...params, now, limit, offset);

  return { rows, meta: { page, limit, total } };
}

// lay tin dang theo mon hoc cho trang seo /mon-hoc/[slug]
export function findActiveByCourseId(db, courseId, now) {
  return db.prepare(`
    SELECT l.id, l.slug, l.title, l.category, l.condition_percent, l.trade_mode, l.price_vnd, l.price_credit,
           l.quantity, l.status, ${ACTIVE_BOOST_EXPR} AS is_boosted, l.boost_expires_at, l.image_url, l.created_at,
           u.id AS seller_id, u.full_name AS seller_name, u.trust_score AS seller_trust, f.code AS seller_faculty,
           m.code AS spot_code, m.name AS spot_name, m.zone_type AS spot_zone
    FROM listings l
    JOIN users u ON u.id = l.seller_id JOIN faculties f ON f.id = u.faculty_id JOIN meetup_spots m ON m.id = l.preferred_spot_id
    WHERE l.course_id = ? AND l.status = 'ACTIVE' AND l.quantity = 1
    ORDER BY ${ACTIVE_BOOST_EXPR} DESC, l.created_at DESC
  `).all(now, courseId, now);
}

// chi tiet tin cho ssr + json-ld, tin bi admin hidden thi giau luon
export function findDetailBySlug(db, slug, now) {
  return db.prepare(`
    SELECT l.id, l.seller_id, l.course_id, l.preferred_spot_id, l.slug, l.title, l.description,
           l.category, l.condition_percent, l.trade_mode, l.price_vnd, l.price_credit, l.quantity,
           l.status, ${ACTIVE_BOOST_EXPR} AS is_boosted, l.boost_expires_at, l.image_url, l.created_at,
           c.course_code, c.course_name, c.credits, c.slug AS course_slug, c.scope_type, fc.code AS course_faculty_code,
           m.code AS spot_code, m.name AS spot_name, m.lat, m.lng, m.zone_type,
           u.full_name AS seller_name, f.code AS seller_faculty, u.trust_score AS seller_trust, u.is_verified AS seller_verified
    FROM listings l
    JOIN courses c ON c.id = l.course_id LEFT JOIN faculties fc ON fc.id = c.faculty_id
    JOIN meetup_spots m ON m.id = l.preferred_spot_id
    JOIN users u ON u.id = l.seller_id JOIN faculties f ON f.id = u.faculty_id
    WHERE l.slug = ? AND l.status != 'HIDDEN'
  `).get(now, slug);
}

export function findById(db, id) {
  return db.prepare("SELECT * FROM listings WHERE id = ?").get(id);
}

export function findWithSellerVerifiedById(db, id) {
  return db.prepare("SELECT l.*, u.is_verified AS seller_verified FROM listings l JOIN users u ON u.id = l.seller_id WHERE l.id = ?").get(id);
}

// diem danh gia trung binh cua nguoi ban cho seo json-ld aggregateRating
export function findSellerReviews(db, sellerId, limit = 5) {
  const agg = db.prepare("SELECT ROUND(AVG(csat_score), 2) AS avg_csat, COUNT(*) AS review_count FROM reviews WHERE reviewee_id = ?").get(sellerId);
  const reviews = db.prepare("SELECT r.csat_score, r.comment, r.created_at, u.full_name AS reviewer_name FROM reviews r JOIN users u ON u.id = r.reviewer_id WHERE r.reviewee_id = ? ORDER BY r.id DESC LIMIT ?").all(sellerId, limit);
  return { agg, reviews };
}

// goi y toi da 3 mon khac cung mon hoc khi bi tranh chap 409 conflict, du thong tin de ve the tin
export function findAlternativesByCourse(db, courseId, excludeId, now, limit = 3) {
  return db.prepare(`
    SELECT l.id, l.slug, l.title, l.category, l.condition_percent, l.trade_mode, l.price_vnd, l.price_credit,
           l.quantity, l.status, ${ACTIVE_BOOST_EXPR} AS is_boosted, l.boost_expires_at, l.image_url, l.created_at,
           c.course_code, m.code AS spot_code, m.name AS spot_name, m.zone_type,
           u.id AS seller_id, u.full_name AS seller_name, u.trust_score AS seller_trust, f.code AS seller_faculty
    FROM listings l
    JOIN courses c ON c.id = l.course_id JOIN meetup_spots m ON m.id = l.preferred_spot_id
    JOIN users u ON u.id = l.seller_id JOIN faculties f ON f.id = u.faculty_id
    WHERE l.course_id = ? AND l.id != ? AND l.status = 'ACTIVE' AND l.quantity = 1
    ORDER BY ${ACTIVE_BOOST_EXPR} DESC, l.id DESC LIMIT ?
  `).all(now, courseId, excludeId, now, limit);
}

// insert tin moi voi slug tam roi cap nhat slug chuan kem id cuoi cho khoi trung
export function createAndAssignSlug(db, { sellerId, courseId, courseCode, preferredSpotId, title, description, category, conditionPercent, tradeMode, priceVnd, priceCredit, imageUrl, now }) {
  const tmpSlug = `tmp-${crypto.randomUUID()}`;
  const info = db.prepare(`
    INSERT INTO listings (seller_id, course_id, preferred_spot_id, slug, title, description, category, condition_percent, trade_mode, price_vnd, price_credit, quantity, status, is_boosted, image_url, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'ACTIVE', 0, ?, ?, ?)
  `).run(sellerId, courseId, preferredSpotId, tmpSlug, title, description, category, conditionPercent, tradeMode, priceVnd, priceCredit, imageUrl, now, now);

  const id = Number(info.lastInsertRowid);
  const finalSlug = `${slugify(title) || "san-pham"}-${courseCode.toLowerCase()}-${id}`;
  db.prepare("UPDATE listings SET slug = ? WHERE id = ?").run(finalSlug, id);
  return findById(db, id);
}

// khoa nguyen tu hang doc ban: chi cho 1 don dau tien doi dc ACTIVE -> RESERVED
export function lockActiveForOrder(db, id, now) {
  return db.prepare("UPDATE listings SET status = 'RESERVED', updated_at = ? WHERE id = ? AND status = 'ACTIVE'").run(now, id).changes > 0;
}

// mo lai tin khi don bi huy no_show / het han 15p / hoan tranh chap (giu nguyen neu admin da hidden)
export function reopenReserved(db, id, now) {
  db.prepare("UPDATE listings SET status = 'ACTIVE', updated_at = ? WHERE id = ? AND status = 'RESERVED'").run(now, id);
}

export function markSold(db, id, now) {
  db.prepare("UPDATE listings SET status = 'SOLD', updated_at = ? WHERE id = ?").run(now, id);
}

export function markHidden(db, id, now) {
  db.prepare("UPDATE listings SET status = 'HIDDEN', updated_at = ? WHERE id = ?").run(now, id);
}

export function setBoosted(db, id, boostExp, now) {
  db.prepare("UPDATE listings SET is_boosted = 1, boost_expires_at = ?, updated_at = ? WHERE id = ?").run(boostExp, now, id);
}

export function listForModeration(db, limit = 40) {
  return db.prepare(`
    SELECT l.id, l.slug, l.title, l.category, l.status, l.trade_mode, l.price_vnd, l.price_credit, l.created_at, c.course_code, u.full_name AS seller_name
    FROM listings l JOIN courses c ON c.id=l.course_id JOIN users u ON u.id=l.seller_id
    ORDER BY l.id DESC LIMIT ?
  `).all(limit);
}
