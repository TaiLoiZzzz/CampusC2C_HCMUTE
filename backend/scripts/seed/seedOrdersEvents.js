// tao 400 don hang qua 20 tuan + payment txns + credit ledger + reviews + hon 6k event pheu
import { TRUST_RULES } from "../../src/config/constants.js";
import { COURSES, MEETUP_SPOTS } from "../masterData.js";
import {
  NOW_MS, START_MS, addHoursIso, fakeHmacToken, isoAtMs, isoAtWeek,
  pick, pickDevice, pickSeasonalWeek, pickSpotIdForOrder, pickUtm,
  rand, randInt, weekWeightForListing
} from "./rng.js";

export function seedOrdersAndEvents(db, { students, listings, balances, trustScores, recordLedger }) {
  // giu 0..34 (35 tin) ACTIVE de demo, 35..39 (5 tin) RESERVED don mo w20, 40..97 (58 tin) da ban SOLD
  const reservedPool = listings.slice(35, 40);
  const soldPool = listings.slice(40, 98);

  const insOrder = db.prepare(`
    INSERT INTO orders (id, order_code, listing_id, buyer_id, seller_id, meetup_spot_id, scheduled_meetup_at, payment_method, amount_vnd, amount_credit, status, cancel_reason, handover_qr_token, utm_source, utm_medium, utm_campaign, session_id, expires_at, created_at, confirmed_at, paid_at, completed_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insPayTxn = db.prepare(`
    INSERT INTO payment_transactions (order_id, gateway, idempotency_key, gateway_txn_id, amount_vnd, signature_valid, status, raw_payload_json, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insReview = db.prepare(`INSERT INTO reviews (order_id, reviewer_id, reviewee_id, csat_score, nps_score, comment, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`);
  const insEvent = db.prepare(`INSERT INTO events (session_id, user_id, listing_id, course_id, event_type, utm_source, utm_medium, utm_campaign, device_type, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  const updateListingStatus = db.prepare("UPDATE listings SET status = ?, updated_at = ? WHERE id = ?");

  const vndQrOrderIds = [];
  let orderIdSeq = 0;

  // chon nguoi mua co chu y de network graph ra dung ty le lien khoa (dai cuong ~75%, chuyen nganh ~20%)
  // rieng credit_swap ko lay 3 nick demo (id<=4) de giu du >=5 credit test luc bao ve/demo
  function pickBuyer(listing, minCredit = 0, excludeDemoForCredit = false) {
    const cross = listing.course.scope_type === "GENERAL" ? rand() < 0.75 : rand() < 0.20;
    const baseFilter = (s) =>
      s.id !== listing.seller_id && balances.get(s.id) >= minCredit && (!excludeDemoForCredit || s.id > 4);
    const pool = students.filter((s) =>
      baseFilter(s) && (cross ? s.faculty_id !== listing.course.faculty_id : s.faculty_id === listing.course.faculty_id || !listing.course.faculty_id)
    );
    if (pool.length) return pick(pool);
    return pick(students.filter(baseFilter)) || students.find((s) => s.id !== listing.seller_id);
  }

  // chon kenh thanh toan phai khop 100% voi trade_mode cua tin dang
  function resolvePaymentMethod(listing, week) {
    if (listing.trade_mode === "BARTER") return "BARTER_1_1";
    if (listing.trade_mode === "CREDIT") return "CREDIT_SWAP";
    if (listing.trade_mode === "VND") return rand() < 0.65 ? "VND_QR" : "VND_CASH_MEETUP";
    const creditRate = week >= 17 ? 0.45 : 0.25; // cuoi ky thanh ly sv doi bang credit nhieu hon
    const r = rand();
    return r < (1 - creditRate) * 0.64 ? "VND_QR" : r < 1 - creditRate ? "VND_CASH_MEETUP" : "CREDIT_SWAP";
  }

  function createFullOrder({ listing, week, forceStatus, futureMeetup = false }) {
    const oid = ++orderIdSeq;
    const orderCode = `ORD-2026-${String(oid).padStart(4, "0")}`;
    const spotId = pickSpotIdForOrder();
    const spot = MEETUP_SPOTS.find((s) => s.id === spotId);

    let method = resolvePaymentMethod(listing, week);
    let buyer = pickBuyer(listing, method === "CREDIT_SWAP" ? listing.price_credit : 0, method === "CREDIT_SWAP");
    if (method === "CREDIT_SWAP" && balances.get(buyer.id) < listing.price_credit) {
      if (listing.trade_mode === "BOTH") method = "VND_QR";
      else throw new Error(`Insufficient Credit for CREDIT listing #${listing.id}`);
    }

    const amountVnd = method === "VND_QR" || method === "VND_CASH_MEETUP" ? listing.price_vnd : 0;
    const amountCredit = method === "CREDIT_SWAP" ? listing.price_credit : 0;

    let status = forceStatus;
    let cancelReason = status === "DISPUTED" ? "CONDITION_MISMATCH" : null;
    if (!status) {
      status = "CANCELLED";
      // chinh ty le no_show theo zone de tren map thay ro cong ngoai hay bom keo hon trong truong
      const noShowProb = spot.zone_type === "CAMPUS_SAFE" ? 0.088 : spot.zone_type === "DORM" ? 0.19 : 0.33;
      cancelReason = rand() < noShowProb ? "NO_SHOW" : method === "VND_QR" && rand() < 0.7 ? "EXPIRED_PAYMENT" : "USER_CANCEL";
    }

    const createdAt = futureMeetup ? isoAtMs(NOW_MS - 3 * 3600 * 1000) : isoAtWeek(week);
    const utm = pickUtm();
    const device = pickDevice();
    const sessionId = `sess_ord_${oid}`;
    // may don dang mo w20 thi de gio hen o tuong lai cho giong that luc demo ui
    const scheduledAt = futureMeetup ? isoAtMs(NOW_MS + randInt(12, 48) * 3600 * 1000) : addHoursIso(createdAt, randInt(12, 48));
    const expiresAt = method === "VND_QR" ? addHoursIso(createdAt, 0.25) : null;

    let confirmedAt = null, paidAt = null, completedAt = null, qrToken = null;
    if (status === "COMPLETED" || status === "MEETUP_SCHEDULED" || status === "DISPUTED") {
      confirmedAt = addHoursIso(createdAt, 0.5);
      paidAt = method === "VND_QR" || method === "CREDIT_SWAP" ? addHoursIso(createdAt, 0.8) : null;
      qrToken = fakeHmacToken(orderCode, buyer.id, listing.seller_id, spotId);
      if (status === "COMPLETED") completedAt = addHoursIso(createdAt, randInt(4, 36));
    } else if (cancelReason === "NO_SHOW") {
      confirmedAt = addHoursIso(createdAt, 1);
      paidAt = method === "VND_QR" || method === "CREDIT_SWAP" ? addHoursIso(createdAt, 1.1) : null;
      // ko tru diem uy tin cua 3 nick demo de luc test demo van dep 100/100
      const offender = buyer.id > 4 && rand() < 0.5 ? buyer.id : listing.seller_id;
      trustScores.set(offender, Math.max(0, trustScores.get(offender) - TRUST_RULES.NO_SHOW_PENALTY));
    }

    insOrder.run(
      oid, orderCode, listing.id, buyer.id, listing.seller_id, spotId, scheduledAt,
      method, amountVnd, amountCredit, status, cancelReason, qrToken,
      utm.source, utm.medium, utm.campaign, sessionId, expiresAt,
      createdAt, confirmedAt, paidAt, completedAt
    );

    if (method === "VND_QR") {
      vndQrOrderIds.push(oid);
      const txnStatus = status === "CANCELLED" ? (cancelReason === "NO_SHOW" ? "REFUNDED" : "FAILED") : "SUCCESS";
      insPayTxn.run(oid, "VIETQR_SANDBOX", `seed_${orderCode}`, `VQR${oid}`, amountVnd, 1, txnStatus, JSON.stringify({ seeded: true, orderCode, txnStatus }), paidAt || createdAt);
    } else if (method === "CREDIT_SWAP") {
      recordLedger(buyer.id, oid, "ESCROW_LOCK", -amountCredit, `Khóa ký quỹ đơn ${orderCode}`, createdAt);
      if (status === "COMPLETED") recordLedger(listing.seller_id, oid, "RELEASE", amountCredit, `Giải ngân đơn ${orderCode}`, completedAt);
      else if (status === "CANCELLED") recordLedger(buyer.id, oid, "REFUND", amountCredit, `Hoàn điểm đơn ${orderCode} (${cancelReason})`, addHoursIso(createdAt, 2));
    }

    if (status === "COMPLETED" && rand() < 0.85) {
      const csat = rand() < 0.85 ? randInt(4, 5) : 3;
      const nps = csat === 5 ? randInt(9, 10) : csat === 4 ? randInt(7, 8) : randInt(4, 6);
      insReview.run(oid, buyer.id, listing.seller_id, csat, nps, "Giao sách đúng hẹn trong trường, chất lượng tốt.", completedAt);
    }

    // moi don deu co chuoi event tu xem -> dat hang -> (mua thanh cong)
    insEvent.run(sessionId, buyer.id, listing.id, listing.course.id, "page_view", utm.source, utm.medium, utm.campaign, device, addHoursIso(createdAt, -0.05));
    insEvent.run(sessionId, buyer.id, listing.id, listing.course.id, "product_view", utm.source, utm.medium, utm.campaign, device, addHoursIso(createdAt, -0.04));
    insEvent.run(sessionId, buyer.id, listing.id, listing.course.id, "initiate_trade", utm.source, utm.medium, utm.campaign, device, addHoursIso(createdAt, -0.02));
    insEvent.run(sessionId, buyer.id, listing.id, listing.course.id, "begin_checkout", utm.source, utm.medium, utm.campaign, device, addHoursIso(createdAt, -0.01));
    if (status === "COMPLETED") insEvent.run(sessionId, buyer.id, listing.id, listing.course.id, "purchase", utm.source, utm.medium, utm.campaign, device, completedAt);
  }

  // 58 don thanh cong (moi tin sold chi dc phep co toi da 1 don completed)
  for (const l of soldPool) {
    const w = pickSeasonalWeek(l);
    createFullOrder({ listing: l, week: w, forceStatus: "COMPLETED" });
    updateListingStatus.run("SOLD", isoAtWeek(w), l.id);
  }
  // 337 don huy theo dung song mua vu w1..w20 de du 400 don vs ro ty le bom keo
  for (let k = 0; k < 337; k++) {
    const w = pickSeasonalWeek(pick(soldPool));
    const preferGeneral = w <= 3 ? rand() < 0.78 : w >= 14 && w <= 16 ? rand() < 0.22 : rand() < 0.45;
    const pool = soldPool.filter((x) => (preferGeneral ? x.course.scope_type === "GENERAL" : x.course.scope_type === "MAJOR"));
    createFullOrder({ listing: pick(pool.length ? pool : soldPool), week: w, forceStatus: null });
  }
  // 5 don mo o w20 (3 cho giao + 2 tranh chap) cho admin moderation vs sv test
  reservedPool.forEach((l, idx) => {
    createFullOrder({ listing: l, week: 20, forceStatus: idx < 3 ? "MEETUP_SCHEDULED" : "DISPUTED", futureMeetup: true });
    updateListingStatus.run("RESERVED", isoAtMs(NOW_MS - 3 * 3600 * 1000), l.id);
  });

  // neo 1 event ngay START_MS de analyticsService lay moc W01 chuan ko bi lech
  insEvent.run("sess_anchor_w01", null, null, COURSES[0].id, "page_view", "direct", null, null, "desktop", isoAtMs(START_MS));
  // bom them ~2800 phien luot web bo ngang de pheu conversion trong giong that vs du >5k event
  for (let s = 1; s <= 2800; s++) {
    const week = randInt(1, 20);
    const course = pick(COURSES);
    const sample = listings.find((l) => l.course.id === course.id) || listings[0];
    if (rand() > weekWeightForListing(week, sample) / 4 && rand() < 0.45) continue;

    const utm = pickUtm();
    const dev = pickDevice();
    const t0 = isoAtWeek(week);
    const sid = `sess_browse_${s}`;
    insEvent.run(sid, null, null, course.id, "page_view", utm.source, utm.medium, utm.campaign, dev, t0);
    if (rand() < 0.50) {
      insEvent.run(sid, null, sample.id, course.id, "product_view", utm.source, utm.medium, utm.campaign, dev, addHoursIso(t0, 0.02));
      if (rand() < 0.25) insEvent.run(sid, null, sample.id, course.id, "initiate_trade", utm.source, utm.medium, utm.campaign, dev, addHoursIso(t0, 0.04));
    }
  }

  return { vndQrOrderIds };
}
