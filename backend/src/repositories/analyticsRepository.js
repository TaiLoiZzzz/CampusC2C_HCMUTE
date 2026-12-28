import { parsePositiveId } from "../utils/response.js";

// kho sql bi chuyen tong hop cho 15 kpi, 5 bieu do echarts/leaflet vs drilldown
export function getMinEventIso(db) {
  // lay moc som nhat ca events lan orders de ko sot don neu db moi co don truoc event
  return db.prepare(`
    SELECT MIN(ts) AS min_at FROM (
      SELECT MIN(created_at) AS ts FROM events
      UNION ALL
      SELECT MIN(created_at) AS ts FROM orders
    )
  `).get()?.min_at || null;
}

export function findFacultyIdByCode(db, code) {
  return db.prepare("SELECT id FROM faculties WHERE code = ?").get(code)?.id || null;
}

export function queryOrderMetrics(db, f) {
  return db.prepare(`
    SELECT
      SUM(CASE WHEN o.status='COMPLETED' AND o.payment_method IN ('VND_QR','VND_CASH_MEETUP') THEN o.amount_vnd ELSE 0 END) AS net_revenue_vnd,
      SUM(CASE WHEN o.status='COMPLETED' AND o.payment_method='CREDIT_SWAP' THEN o.amount_credit ELSE 0 END) AS credit_volume,
      COUNT(CASE WHEN o.status='COMPLETED' AND o.payment_method IN ('VND_QR','VND_CASH_MEETUP') THEN 1 END) AS vnd_completed_cnt,
      COUNT(CASE WHEN o.status='COMPLETED' THEN 1 END) AS completed_cnt,
      COUNT(CASE WHEN o.cancel_reason='NO_SHOW' THEN 1 END) AS noshow_cnt,
      COUNT(CASE WHEN o.status='DISPUTED' OR o.cancel_reason='CONDITION_MISMATCH' THEN 1 END) AS dispute_cnt,
      COUNT(*) AS total_orders,
      AVG(CASE WHEN o.status='COMPLETED' AND o.completed_at IS NOT NULL THEN (julianday(o.completed_at) - julianday(o.created_at)) * 24 END) AS avg_cycle_hours
    FROM orders o
    JOIN listings l ON l.id = o.listing_id
    JOIN courses c ON c.id = l.course_id
    JOIN meetup_spots ms ON ms.id = o.meetup_spot_id
    JOIN users bu ON bu.id = o.buyer_id
    JOIN users su ON su.id = o.seller_id
    WHERE ${f.whereSql}
  `).get(...f.params);
}

export function queryFunnelSummary(db, f, category) {
  const catSql = category ? "AND (l.category = ? OR e.event_type = 'page_view')" : "";
  const catParams = category ? [category] : [];
  return db.prepare(`
    SELECT e.event_type, COUNT(DISTINCT e.session_id) AS sessions
    FROM events e
    LEFT JOIN courses c ON c.id = e.course_id
    LEFT JOIN listings l ON l.id = e.listing_id
    LEFT JOIN meetup_spots ms ON ms.id = l.preferred_spot_id
    LEFT JOIN users u_sel ON u_sel.id = l.seller_id
    WHERE ${f.eventWhereSql} ${catSql} GROUP BY e.event_type
  `).all(...f.eventParams, ...catParams);
}

export function queryRepeatBuyers(db, f) {
  return db.prepare(`
    SELECT COUNT(*) AS buyers, SUM(CASE WHEN cnt >= 2 THEN 1 ELSE 0 END) AS repeat_buyers FROM (
      SELECT o.buyer_id, COUNT(*) AS cnt
      FROM orders o
      JOIN listings l ON l.id=o.listing_id
      JOIN courses c ON c.id=l.course_id
      JOIN meetup_spots ms ON ms.id=o.meetup_spot_id
      JOIN users bu ON bu.id=o.buyer_id
      JOIN users su ON su.id=o.seller_id
      WHERE o.status='COMPLETED' AND ${f.whereSql} GROUP BY o.buyer_id
    )
  `).get(...f.params);
}

export function queryReferralMetrics(db, fromIso, toIso) {
  return db.prepare(`
    SELECT COUNT(CASE WHEN status IN ('REGISTERED','EDU_VERIFIED') THEN 1 END) AS reg_cnt,
           COUNT(CASE WHEN status='EDU_VERIFIED' THEN 1 END) AS ver_cnt,
           COUNT(CASE WHEN status IN ('CLICKED','REGISTERED','EDU_VERIFIED') THEN 1 END) AS click_cnt,
           (SELECT COUNT(*) FROM users) AS total_users
    FROM referrals WHERE created_at >= ? AND created_at <= ?
  `).get(fromIso, toIso);
}

export function queryPaymentStats(db, f) {
  return db.prepare(`
    SELECT COUNT(CASE WHEN pt.signature_valid=1 THEN 1 END) AS valid_attempts,
           COUNT(CASE WHEN pt.signature_valid=1 AND pt.status IN ('SUCCESS','REFUNDED') THEN 1 END) AS valid_ok
    FROM payment_transactions pt
    JOIN orders o ON o.id = pt.order_id
    JOIN listings l ON l.id = o.listing_id
    JOIN courses c ON c.id = l.course_id
    JOIN meetup_spots ms ON ms.id = o.meetup_spot_id
    JOIN users bu ON bu.id = o.buyer_id
    JOIN users su ON su.id = o.seller_id
    WHERE pt.created_at >= ? AND pt.created_at <= ? ${f.extraOrderSql}
  `).get(f.fromIso, f.toIso, ...f.extraOrderParams);
}

export function queryReviewStats(db, f) {
  return db.prepare(`
    SELECT AVG(r.csat_score) AS csat_avg, COUNT(*) AS total_rev,
           SUM(CASE WHEN r.nps_score >= 9 THEN 1 ELSE 0 END) AS promoters,
           SUM(CASE WHEN r.nps_score <= 6 THEN 1 ELSE 0 END) AS detractors
    FROM reviews r
    JOIN orders o ON o.id = r.order_id
    JOIN listings l ON l.id = o.listing_id
    JOIN courses c ON c.id = l.course_id
    JOIN meetup_spots ms ON ms.id = o.meetup_spot_id
    JOIN users bu ON bu.id = o.buyer_id
    JOIN users su ON su.id = o.seller_id
    WHERE ${f.whereSql}
  `).get(...f.params);
}

// heatmap 20 tuan x 30 hoc phan de soi mua vu khai giang vs on thi
export function queryHeatmap(db, winStart, f, category) {
  const courses = db.prepare("SELECT id, course_code FROM courses ORDER BY id").all();
  const catSql = category ? "AND l.category = ?" : "";
  const raw = db.prepare(`
    SELECT c.course_code, MIN(20, MAX(1, CAST((julianday(e.created_at) - julianday(?)) / 7 AS INTEGER) + 1)) AS wk, COUNT(*) AS cnt
    FROM events e
    JOIN courses c ON c.id = e.course_id
    LEFT JOIN listings l ON l.id = e.listing_id
    LEFT JOIN meetup_spots ms ON ms.id = l.preferred_spot_id
    LEFT JOIN users u_sel ON u_sel.id = l.seller_id
    WHERE ${f.eventWhereSql} ${catSql} GROUP BY c.course_code, wk
  `).all(winStart, ...f.eventParams, ...(category ? [category] : []));
  return { courses, raw };
}

// do thi luong giao dich giua 5 khoa (mon dai cuong tao cau noi lien khoa)
export function queryNetworkGraph(db, f) {
  const nodes = db.prepare(`
    SELECT f.id, f.code, f.name, COALESCE((
      SELECT COUNT(*) FROM orders o
      JOIN listings l ON l.id = o.listing_id
      JOIN courses c ON c.id = l.course_id
      JOIN meetup_spots ms ON ms.id = o.meetup_spot_id
      JOIN users bu ON bu.id = o.buyer_id
      JOIN users su ON su.id = o.seller_id
      WHERE ${f.whereSql} AND (bu.faculty_id = f.id OR su.faculty_id = f.id)
    ), 0) AS total_orders
    FROM faculties f ORDER BY f.id
  `).all(...f.params);

  const links = db.prepare(`
    SELECT su.faculty_id AS source, bu.faculty_id AS target,
           SUM(CASE WHEN c.scope_type = 'GENERAL' THEN 1 ELSE 0 END) AS general_cnt, COUNT(*) AS weight
    FROM orders o
    JOIN listings l ON l.id=o.listing_id
    JOIN courses c ON c.id=l.course_id
    JOIN meetup_spots ms ON ms.id=o.meetup_spot_id
    JOIN users bu ON bu.id=o.buyer_id
    JOIN users su ON su.id=o.seller_id
    WHERE ${f.whereSql} GROUP BY su.faculty_id, bu.faculty_id
  `).all(...f.params);
  return { nodes, links };
}

// thong ke ty le thanh cong vs no_show tren 7 diem hen quanh spkt
export function queryMeetupSpotStats(db, f) {
  return db.prepare(`
    SELECT m.id, m.code, m.name, m.lat, m.lng, m.zone_type,
           COUNT(CASE WHEN fo.status='COMPLETED' THEN 1 END) AS completed,
           COUNT(CASE WHEN fo.cancel_reason='NO_SHOW' THEN 1 END) AS no_show, COUNT(fo.id) AS total
    FROM meetup_spots m LEFT JOIN (
      SELECT o.id, o.meetup_spot_id, o.status, o.cancel_reason FROM orders o
      JOIN listings l ON l.id = o.listing_id
      JOIN courses c ON c.id = l.course_id
      JOIN meetup_spots ms ON ms.id = o.meetup_spot_id
      JOIN users bu ON bu.id = o.buyer_id
      JOIN users su ON su.id = o.seller_id
      WHERE ${f.whereSql}
    ) fo ON fo.meetup_spot_id = m.id GROUP BY m.id
  `).all(...f.params);
}

export function queryWeeklyTimeseries(db, winStart, f) {
  return db.prepare(`
    SELECT MIN(20, MAX(1, CAST((julianday(o.created_at) - julianday(?)) / 7 AS INTEGER) + 1)) AS wk,
           SUM(CASE WHEN o.status='COMPLETED' AND o.payment_method IN ('VND_QR','VND_CASH_MEETUP') THEN o.amount_vnd ELSE 0 END) AS vnd_revenue,
           SUM(CASE WHEN o.status='COMPLETED' AND o.payment_method='CREDIT_SWAP' THEN o.amount_credit ELSE 0 END) AS credit_volume,
           COUNT(*) AS orders_count
    FROM orders o
    JOIN listings l ON l.id=o.listing_id
    JOIN courses c ON c.id=l.course_id
    JOIN meetup_spots ms ON ms.id=o.meetup_spot_id
    JOIN users bu ON bu.id=o.buyer_id
    JOIN users su ON su.id=o.seller_id
    WHERE ${f.whereSql} GROUP BY wk ORDER BY wk
  `).all(winStart, ...f.params);
}

export function querySecurityAudit(db, fromIso, toIso) {
  return {
    summary: db.prepare("SELECT action, severity, COUNT(*) AS count FROM audit_logs WHERE created_at >= ? AND created_at <= ? GROUP BY action, severity").all(fromIso, toIso),
    fraud_ips: db.prepare("SELECT ip_address, COUNT(*) AS attempts FROM referrals WHERE status='REJECTED_FRAUD' AND created_at >= ? AND created_at <= ? GROUP BY ip_address ORDER BY attempts DESC").all(fromIso, toIso),
    recent_logs: db.prepare("SELECT id, actor_id, action, severity, target_type, target_id, ip_address, details_json, created_at FROM audit_logs WHERE created_at >= ? AND created_at <= ? ORDER BY id DESC LIMIT 25").all(fromIso, toIso),
  };
}

// bam vao o/node/ghim tren bieu do thi soi xuong danh sach don hoac log chi tiet
export function queryDrilldownRows(db, type, key, f) {
  if (type === "spot") {
    return db.prepare(`
      SELECT o.order_code, o.status, o.cancel_reason, o.payment_method, o.amount_vnd, o.amount_credit, o.created_at, l.title
      FROM orders o
      JOIN meetup_spots ms ON ms.id=o.meetup_spot_id
      JOIN listings l ON l.id=o.listing_id
      JOIN courses c ON c.id=l.course_id
      JOIN users bu ON bu.id=o.buyer_id
      JOIN users su ON su.id=o.seller_id
      WHERE ms.code = ? AND ${f.whereSql} ORDER BY o.id DESC LIMIT 30
    `).all(key, ...f.params);
  }
  if (type === "audit") {
    return db.prepare("SELECT * FROM audit_logs WHERE action = ? AND created_at >= ? AND created_at <= ? ORDER BY id DESC LIMIT 30").all(key, f.fromIso, f.toIso);
  }
  if (type === "faculty") {
    const fid = parsePositiveId(key);
    const facCond = fid ? "(bu.faculty_id = ? OR su.faculty_id = ?)" : "(bf.code = ? OR sf.code = ?)";
    const facArg = fid || String(key).trim().toUpperCase();
    return db.prepare(`
      SELECT o.order_code, c.course_code, o.status, o.payment_method, o.amount_vnd, o.amount_credit, bf.code AS buyer_faculty, sf.code AS seller_faculty, o.created_at
      FROM orders o
      JOIN listings l ON l.id=o.listing_id
      JOIN courses c ON c.id=l.course_id
      JOIN meetup_spots ms ON ms.id=o.meetup_spot_id
      JOIN users bu ON bu.id=o.buyer_id JOIN faculties bf ON bf.id=bu.faculty_id
      JOIN users su ON su.id=o.seller_id JOIN faculties sf ON sf.id=su.faculty_id
      WHERE ${facCond} AND ${f.whereSql} ORDER BY o.id DESC LIMIT 30
    `).all(facArg, facArg, ...f.params);
  }
  return db.prepare(`
    SELECT o.order_code, o.status, o.payment_method, o.amount_vnd, o.amount_credit, ms.name AS spot_name, o.created_at
    FROM orders o
    JOIN listings l ON l.id=o.listing_id
    JOIN courses c ON c.id=l.course_id
    JOIN meetup_spots ms ON ms.id=o.meetup_spot_id
    JOIN users bu ON bu.id=o.buyer_id
    JOIN users su ON su.id=o.seller_id
    WHERE c.course_code = ? AND ${f.whereSql} ORDER BY o.id DESC LIMIT 30
  `).all(key, ...f.params);
}
