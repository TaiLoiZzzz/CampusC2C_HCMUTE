import crypto from "node:crypto";

// kho sql quan ly don hang o2o va state machine
export function findById(db, id) {
  return db.prepare("SELECT * FROM orders WHERE id = ?").get(id);
}

export function findByOrderCode(db, orderCode) {
  return db.prepare("SELECT * FROM orders WHERE order_code = ?").get(orderCode);
}

// lay full info don + mon + cho hen + nguoi mua/ban (phuc vu ca trang don lan in pdf)
export function findDetailById(db, orderId) {
  return db.prepare(`
    SELECT o.*, l.title AS listing_title, l.slug AS listing_slug, l.image_url AS listing_image, l.category AS listing_category, l.condition_percent, l.course_id,
           c.course_code, c.course_name, m.name AS spot_name, m.zone_type, m.lat, m.lng,
           bu.full_name AS buyer_name, bu.email AS buyer_email, bu.trust_score AS buyer_trust, bf.code AS buyer_faculty,
           su.full_name AS seller_name, su.email AS seller_email, su.trust_score AS seller_trust, sf.code AS seller_faculty
    FROM orders o
    JOIN listings l ON l.id = o.listing_id JOIN courses c ON c.id = l.course_id JOIN meetup_spots m ON m.id = o.meetup_spot_id
    JOIN users bu ON bu.id = o.buyer_id JOIN faculties bf ON bf.id = bu.faculty_id
    JOIN users su ON su.id = o.seller_id JOIN faculties sf ON sf.id = su.faculty_id
    WHERE o.id = ?
  `).get(orderId);
}

export function listByUser(db, userId, role = "all", status = null) {
  const where = [role === "buyer" ? "o.buyer_id = ?" : role === "seller" ? "o.seller_id = ?" : "(o.buyer_id = ? OR o.seller_id = ?)"];
  const params = role === "all" ? [userId, userId] : [userId];
  if (status) { where.push("o.status = ?"); params.push(status); }

  return db.prepare(`
    SELECT o.*, l.title AS listing_title, l.slug AS listing_slug, l.image_url AS listing_image,
           c.course_code, m.name AS spot_name, m.zone_type AS spot_zone,
           bu.full_name AS buyer_name, su.full_name AS seller_name
    FROM orders o
    JOIN listings l ON l.id=o.listing_id JOIN courses c ON c.id=l.course_id JOIN meetup_spots m ON m.id=o.meetup_spot_id
    JOIN users bu ON bu.id=o.buyer_id JOIN users su ON su.id=o.seller_id
    WHERE ${where.join(" AND ")} ORDER BY o.id DESC
  `).all(...params);
}

// tao don xong gan ma ORD-2026-XXXX theo id tu tang
export function createAndAssignCode(db, d) {
  const info = db.prepare(`
    INSERT INTO orders (order_code, listing_id, buyer_id, seller_id, meetup_spot_id, scheduled_meetup_at, payment_method, amount_vnd, amount_credit, status, utm_source, utm_medium, utm_campaign, session_id, expires_at, created_at, paid_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(`TMP-${crypto.randomUUID()}`, d.listingId, d.buyerId, d.sellerId, d.meetupSpotId, d.scheduledMeetupAt, d.paymentMethod, d.amountVnd, d.amountCredit, d.status, d.utmSource, d.utmMedium, d.utmCampaign, d.sessionId, d.expiresAt, d.now, d.paidAt);

  const id = Number(info.lastInsertRowid);
  const orderCode = `ORD-2026-${String(id).padStart(4, "0")}`;
  db.prepare("UPDATE orders SET order_code = ? WHERE id = ?").run(orderCode, id);
  return findById(db, id);
}

export function markConfirmed(db, id, now) {
  db.prepare("UPDATE orders SET status = 'CONFIRMED', confirmed_at = ? WHERE id = ?").run(now, id);
}

export function markPaidEscrow(db, id, now) {
  db.prepare("UPDATE orders SET status = 'PAID_ESCROW', paid_at = ? WHERE id = ?").run(now, id);
}

// giu nguyen confirmed_at/paid_at cu neu da co khi len lich ban giao + luu qr token
export function markMeetupScheduled(db, id, qrToken, { confirmedAt = null, paidAt = null } = {}) {
  db.prepare("UPDATE orders SET status = 'MEETUP_SCHEDULED', confirmed_at = COALESCE(confirmed_at, ?), paid_at = COALESCE(paid_at, ?), handover_qr_token = ? WHERE id = ?")
    .run(confirmedAt, paidAt, qrToken, id);
}

export function markCompleted(db, id, now) {
  db.prepare("UPDATE orders SET status = 'COMPLETED', completed_at = ? WHERE id = ?").run(now, id);
}

export function markCancelled(db, id, cancelReason) {
  db.prepare("UPDATE orders SET status = 'CANCELLED', cancel_reason = ? WHERE id = ?").run(cancelReason, id);
}

export function markDisputed(db, id) {
  db.prepare("UPDATE orders SET status = 'DISPUTED', cancel_reason = 'CONDITION_MISMATCH' WHERE id = ?").run(id);
}

// quet cac don vietqr cho thanh toan qua han 15 phut de nha hang lai cho nguoi khac mua
export function findExpiredVietQr(db, now) {
  return db.prepare(`
    SELECT id, listing_id FROM orders
    WHERE payment_method = 'VND_QR' AND status IN ('PENDING', 'CONFIRMED') AND expires_at IS NOT NULL AND expires_at <= ?
  `).all(now);
}

// tim tat ca don dang mo/tranh chap cua 1 tin de admin bam an tin la huy hoan luon
export function findOpenByListingId(db, listingId) {
  return db.prepare("SELECT * FROM orders WHERE listing_id = ? AND status IN ('PENDING','CONFIRMED','PAID_ESCROW','MEETUP_SCHEDULED','DISPUTED')").all(listingId);
}

export function listDisputedForAdmin(db) {
  return db.prepare(`
    SELECT o.*, l.title AS listing_title, c.course_code, m.name AS spot_name,
           bu.full_name AS buyer_name, bu.trust_score AS buyer_trust,
           su.full_name AS seller_name, su.trust_score AS seller_trust
    FROM orders o JOIN listings l ON l.id=o.listing_id JOIN courses c ON c.id=l.course_id JOIN meetup_spots m ON m.id=o.meetup_spot_id
    JOIN users bu ON bu.id=o.buyer_id JOIN users su ON su.id=o.seller_id
    WHERE o.status = 'DISPUTED' ORDER BY o.id DESC
  `).all();
}
