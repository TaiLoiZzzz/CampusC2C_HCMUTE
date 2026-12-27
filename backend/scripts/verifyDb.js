// script check suc khoe db sau khi seed, sai bat ky bat bien nao la fail ngay
import { getDb, closeDb } from "../src/db/connection.js";

const db = getDb();

// dem so dong cua 12 bang de doi chieu bang 3.3 trong bao cao
const counts = [
  "faculties", "courses", "meetup_spots", "users", "listings",
  "orders", "payment_transactions", "credit_ledger", "events",
  "referrals", "reviews", "audit_logs"
].map((t) => ({ table: t, rows: db.prepare(`SELECT COUNT(*) AS c FROM ${t}`).get().c }));

// bat bien 1: so du credit trong users phai khop tung dong voi tong ledger
const ledgerMismatch = db.prepare(`
  SELECT u.id, u.credit_balance, COALESCE(SUM(l.delta_credit), 0) AS ledger_sum
  FROM users u LEFT JOIN credit_ledger l ON l.user_id = u.id
  GROUP BY u.id HAVING u.credit_balance != ledger_sum
`).all();

// bat bien 2: hang quantity=1 thi moi tin chi dc co toi da 1 don completed
const dupCompleted = db.prepare(`
  SELECT listing_id, COUNT(*) AS cnt FROM orders WHERE status = 'COMPLETED'
  GROUP BY listing_id HAVING cnt > 1
`).all();

// bat bien 3: ko dc co don nao ma gio xac nhan/hoan tat lai nho hon gio tao
const badTimestamps = db.prepare(`
  SELECT id FROM orders WHERE (completed_at IS NOT NULL AND completed_at < created_at)
     OR (confirmed_at IS NOT NULL AND confirmed_at < created_at)
`).all();

// soi ty le bom keo no_show theo khu vuc diem hen (trong truong phai thap hon cong ngoai)
const spotStats = db.prepare(`
  SELECT m.zone_type, COUNT(*) AS total_orders,
    SUM(CASE WHEN o.status = 'COMPLETED' THEN 1 ELSE 0 END) AS completed,
    SUM(CASE WHEN o.cancel_reason = 'NO_SHOW' THEN 1 ELSE 0 END) AS no_show,
    ROUND(100.0 * SUM(CASE WHEN o.cancel_reason = 'NO_SHOW' THEN 1 ELSE 0 END) / COUNT(*), 1) AS no_show_pct
  FROM orders o JOIN meetup_spots m ON m.id = o.meetup_spot_id
  GROUP BY m.zone_type
`).all();

const funnelStats = db.prepare(`
  SELECT event_type, COUNT(DISTINCT session_id) AS unique_sessions, COUNT(*) AS total_events
  FROM events GROUP BY event_type
`).all();

const listingStates = db.prepare(`SELECT status, COUNT(*) AS cnt FROM listings GROUP BY status`).all();

// bat bien 4: kenh thanh toan cua don ko dc lech voi trade_mode tin rao
const tradeModeMismatches = db.prepare(`
  SELECT o.id FROM orders o JOIN listings l ON l.id = o.listing_id
  WHERE (l.trade_mode = 'VND' AND o.payment_method NOT IN ('VND_QR','VND_CASH_MEETUP'))
     OR (l.trade_mode = 'CREDIT' AND o.payment_method != 'CREDIT_SWAP')
     OR (l.trade_mode = 'BARTER' AND o.payment_method != 'BARTER_1_1')
`).all();

// check ty le giao dich lien khoa giua mon dai cuong vs chuyen nganh cho network graph
const crossFacultyStats = db.prepare(`
  SELECT c.scope_type, COUNT(*) AS total_orders,
    SUM(CASE WHEN bu.faculty_id != su.faculty_id THEN 1 ELSE 0 END) AS cross_faculty_orders,
    ROUND(100.0 * SUM(CASE WHEN bu.faculty_id != su.faculty_id THEN 1 ELSE 0 END) / COUNT(*), 1) AS cross_pct
  FROM orders o
  JOIN listings l ON l.id = o.listing_id
  JOIN courses c ON c.id = l.course_id
  JOIN users bu ON bu.id = o.buyer_id
  JOIN users su ON su.id = o.seller_id
  GROUP BY c.scope_type
`).all();

console.log("=== RECORD COUNTS (Bang 3.3) ===");
console.table(counts);
console.log("=== LISTING STATUS BREAKDOWN ===");
console.table(listingStates);
console.log("=== CROSS-FACULTY RATIO (Network Graph Signal) ===");
console.table(crossFacultyStats);
console.log("=== NO_SHOW BY ZONE ===");
console.table(spotStats);
console.log("=== FUNNEL STEPS ===");
console.table(funnelStats);
console.log("Ledger mismatches (must be 0):", ledgerMismatch.length);
console.log("Duplicate COMPLETED per listing (must be 0):", dupCompleted.length);
console.log("Timestamp violations (must be 0):", badTimestamps.length);
console.log("Trade mode vs Payment method mismatches (must be 0):", tradeModeMismatches.length);

closeDb();
if (ledgerMismatch.length || dupCompleted.length || badTimestamps.length || tradeModeMismatches.length) process.exit(1);
