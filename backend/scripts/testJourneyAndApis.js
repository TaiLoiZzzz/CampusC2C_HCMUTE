import "dotenv/config";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Kiem tra toan bo hanh trinh nguoi dung (xem bai -> boost -> doi credit -> quet QR -> review -> BI) & 30/30 APIs
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = path.resolve(__dirname, "..");
const sourceDbPath = path.resolve(backendRoot, "./data/campus_c2c.db");
const testDbRel = "./data/test_journey_run.db";
const testDbPath = path.resolve(backendRoot, testDbRel);
const logFilePath = path.resolve(backendRoot, "./journey_api_test.log");

if (!fs.existsSync(sourceDbPath)) {
  console.error("[FATAL] Chua thay data/campus_c2c.db. Hay chay reset-db truoc.");
  process.exit(1);
}

for (const suf of ["", "-wal", "-shm"]) {
  const p = testDbPath + suf;
  if (fs.existsSync(p)) fs.unlinkSync(p);
}
fs.copyFileSync(sourceDbPath, testDbPath);

process.env.DB_PATH = testDbRel;
process.env.SMTP_MODE = "sandbox_preview";
process.env.AUTH_RATE_LIMIT_MAX = "200";
if (!process.env.JWT_SECRET) process.env.JWT_SECRET = "journey_jwt_secret";
if (!process.env.WEBHOOK_HMAC_SECRET) process.env.WEBHOOK_HMAC_SECRET = "journey_webhook_secret";
if (!process.env.QR_HMAC_SECRET) process.env.QR_HMAC_SECRET = "journey_qr_secret";

const { createApp } = await import("../src/app.js");
const { closeDb, getDb } = await import("../src/db/connection.js");
const { signHmac } = await import("../src/services/hmacService.js");

const logLines = [];
const suiteStats = [];
const apiMatrix = new Map();
let currentSuite = null;
let totalPassed = 0;
let totalFailed = 0;
const runStart = Date.now();
const STAMP = Date.now().toString().slice(-6);
const futureIso = (hours = 24) => new Date(Date.now() + hours * 3600_000).toISOString();
const nearMeetupIso = (mins = 15) => new Date(Date.now() + mins * 60_000).toISOString();
const soonIso = (ms = 220) => new Date(Date.now() + ms).toISOString();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function log(line = "") {
  logLines.push(line);
  console.log(line);
}

function startSuite(name) {
  if (currentSuite) currentSuite.end = Date.now();
  currentSuite = { name, passed: 0, failed: 0, start: Date.now(), end: null };
  suiteStats.push(currentSuite);
  log("");
  log(`================================================================================`);
  log(`[SUITE] ${name}`);
  log(`================================================================================`);
}

async function runCase(id, title, fn) {
  const t0 = Date.now();
  try {
    const detail = await fn();
    const ms = Date.now() - t0;
    totalPassed++;
    currentSuite.passed++;
    log(`[PASS] ${id} | ${title} (${ms}ms)`);
    if (detail) log(`       -> ${detail}`);
  } catch (err) {
    const ms = Date.now() - t0;
    totalFailed++;
    currentSuite.failed++;
    log(`[FAIL] ${id} | ${title} (${ms}ms)`);
    log(`       -> ERROR: ${err?.stack || err?.message || String(err)}`);
    throw err;
  }
}

let baseUrl = "";

async function req(urlPath, { method = "GET", body, cookie, ip = "10.70.0.1", apiId, apiDesc } = {}) {
  const headers = { "X-Forwarded-For": ip };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (cookie) headers.Cookie = cookie;

  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const setCookie = res.headers.get("set-cookie");
  const nextCookie = setCookie ? setCookie.split(";")[0] : cookie;
  const ct = res.headers.get("content-type") || "";

  let parsed;
  if (ct.includes("application/pdf")) {
    const buf = Buffer.from(await res.arrayBuffer());
    parsed = { status: res.status, cookie: nextCookie, pdfHeader: buf.subarray(0, 5).toString(), pdfSize: buf.length };
  } else {
    const data = ct.includes("application/json") ? await res.json() : null;
    parsed = { status: res.status, cookie: nextCookie, data };
  }

  if (apiId) {
    apiMatrix.set(apiId, { id: apiId, method, endpoint: urlPath.split("?")[0], status: res.status, ok: res.ok, desc: apiDesc || "" });
  }
  return parsed;
}

function signWebhook(p) {
  return signHmac(`${p.order_code}|${p.gateway_txn_id}|${Number(p.amount_vnd)}|${p.idempotency_key}`, process.env.WEBHOOK_HMAC_SECRET);
}

const server = createApp().listen(0);
const db = getDb();

try {
  const port = server.address().port;
  baseUrl = `http://127.0.0.1:${port}/api`;

  log(`CAMPUS C2C HCMUTE - USER JOURNEYS (XEM BAI, BOOST, CREDIT, BI) & 30/30 API MATRIX`);
  log(`Timestamp (UTC) : ${new Date().toISOString()}`);
  log(`Target Server   : ${baseUrl}`);

  // ============================================================================
  // JOURNEY 1: XEM BAI, FILTER DA CHIEU, SEO MON HOC, BOOST & HET HAN BOOST
  // ============================================================================
  startSuite("1. Journey Xem Bai, Bo Loc Catalog, SEO Chi Tiet, Boost & Het Han Boost");

  let svA = {}, svB = {}, svC = {}, admin = {};
  let courseSlug = "ecom430984-thuong-mai-dien-tu";
  let oldListing, newListing;

  await runCase("JRN-VIEW-01", "Setup & test A1/A2/A3 + B1/B4/B2: Xem bo loc, trang SEO mon & phan trang khong trung lap", async () => {
    const regA = await req("/auth/register", { method: "POST", ip: "10.71.0.1", apiId: "A1", apiDesc: "Register .edu.vn", body: { email: `2481a_${STAMP}@student.hcmute.edu.vn`, password: "Password@1", full_name: "SV A Seller", faculty_id: 1 } });
    assert.equal(regA.status, 201);
    const verA = await req("/auth/verify-otp", { method: "POST", ip: "10.71.0.1", apiId: "A2", apiDesc: "Verify OTP +5 Credit", body: { email: regA.data.data.email, otp_code: regA.data.data.dev_otp_preview } });
    assert.equal(verA.status, 200);
    svA = { user: verA.data.data.user, cookie: verA.cookie };

    const regB = await req("/auth/register", { method: "POST", ip: "10.71.0.2", body: { email: `2481b_${STAMP}@student.hcmute.edu.vn`, password: "Password@1", full_name: "SV B Buyer", faculty_id: 2 } });
    const verB = await req("/auth/verify-otp", { method: "POST", ip: "10.71.0.2", body: { email: regB.data.data.email, otp_code: regB.data.data.dev_otp_preview } });
    svB = { user: verB.data.data.user, cookie: verB.cookie };

    const adminLogin = await req("/auth/login", { method: "POST", ip: "10.71.0.3", apiId: "A3", apiDesc: "Login session cookie", body: { email: "quachtailoi999@gmail.com", password: "Admin@2026" } });
    assert.equal(adminLogin.status, 200);
    admin = { user: adminLogin.data.data.user, cookie: adminLogin.cookie };

    // B1: Bo loc cung
    const filters = await req("/catalog/filters", { ip: "10.71.0.4", apiId: "B1", apiDesc: "Catalog filters 5/30/7" });
    assert.equal(filters.status, 200);
    assert.equal(filters.data.data.faculties.length, 5);
    assert.equal(filters.data.data.courses.length, 30);
    assert.equal(filters.data.data.meetup_spots.length, 7);

    // D2: Ghi nhan guest page_view
    const ev1 = await req("/events", { method: "POST", ip: "10.71.0.4", apiId: "D2", apiDesc: "Track funnel event", body: { session_id: `sess_view_${STAMP}`, event_type: "page_view", utm_source: "organic_seo", device_type: "desktop" } });
    assert.equal(ev1.status, 201);

    // B2: Phan trang trang 1 va trang 2 khong trung ID, loc da chieu
    const p1 = await req("/listings?page=1&limit=5", { ip: "10.71.0.4", apiId: "B2", apiDesc: "Search/filter listings" });
    const p2 = await req("/listings?page=2&limit=5", { ip: "10.71.0.4" });
    const ids1 = new Set(p1.data.data.map((x) => x.id));
    assert.ok(p2.data.data.every((x) => !ids1.has(x.id)), "Page 1 and Page 2 overlapped");

    // Loc theo khoa + danh muc + che do + diem hen + tu khoa
    const fCombo = await req("/listings?faculty=FIT&category=TEXTBOOK&trade_mode=BOTH&q=Thương", { ip: "10.71.0.4" });
    assert.equal(fCombo.status, 200);

    // B4: Trang SEO hoc phan
    const cPage = await req(`/courses/${courseSlug}`, { ip: "10.71.0.4", apiId: "B4", apiDesc: "Course SEO page" });
    assert.equal(cPage.status, 200);
    assert.equal(cPage.data.data.course.course_code, "ECOM430984");
    return `Filters OK; Paginated p1(${p1.data.data.length}) & p2(${p2.data.data.length}) disjoint; Course SEO ECOM430984=${cPage.data.data.listings.length} active`;
  });

  await runCase("JRN-BOOST-01", "Boost lifecycle: Unboosted order -> Boost #1 rank -> Reopen keeps Boost -> Expired Boost flips is_boosted=0 & drops rank -> Re-boost", async () => {
    // B5: SV A tao 2 tin cung mon ECOM430984 (id=16)
    const cOld = await req("/listings", { method: "POST", cookie: svA.cookie, ip: "10.71.1.1", apiId: "B5", apiDesc: "Create listing", body: { course_id: 16, preferred_spot_id: 4, title: `Tin Cu Can Day Top ${STAMP}`, description: "Bản cũ 90%", category: "TEXTBOOK", condition_percent: 90, trade_mode: "BOTH", price_vnd: 60000, price_credit: 4 } });
    const cNew = await req("/listings", { method: "POST", cookie: svA.cookie, ip: "10.71.1.1", body: { course_id: 16, preferred_spot_id: 4, title: `Tin Moi Hon Chua Boost ${STAMP}`, description: "Bản mới 95%", category: "TEXTBOOK", condition_percent: 95, trade_mode: "BOTH", price_vnd: 65000, price_credit: 5 } });
    assert.equal(cOld.status, 201);
    assert.equal(cNew.status, 201);
    oldListing = cOld.data.data.listing;
    newListing = cNew.data.data.listing;

    // Lui created_at cua oldListing ve sau 10 giay de dam bao newListing dung tren truoc khi Boost
    db.prepare("UPDATE listings SET created_at = '2026-12-01T00:00:00Z' WHERE id = ?").run(oldListing.id);
    db.prepare("UPDATE listings SET created_at = '2026-12-27T00:00:00Z' WHERE id = ?").run(newListing.id);

    const beforeCourse = await req(`/courses/${courseSlug}`, { ip: "10.71.1.2" });
    const posNewBefore = beforeCourse.data.data.listings.findIndex((x) => x.id === newListing.id);
    const posOldBefore = beforeCourse.data.data.listings.findIndex((x) => x.id === oldListing.id);
    assert.ok(posNewBefore !== -1 && posOldBefore !== -1 && posNewBefore < posOldBefore, "Newer unboosted listing should rank higher initially");

    // B6: SV A dung 5 Credit de Boost oldListing (-5 Credit)
    const boostRes = await req(`/listings/${oldListing.id}/boost`, { method: "POST", cookie: svA.cookie, ip: "10.71.1.2", apiId: "B6", apiDesc: "Paid boost -5 Credit" });
    assert.equal(boostRes.status, 200);
    assert.equal(boostRes.data.data.is_boosted, 1);
    assert.equal(boostRes.data.data.credit_balance_after, 0);

    // Kiem tra ca B2 (/listings) lan B4 (/courses/:slug) -> oldListing nhay len TREN newListing va co is_boosted=1
    const afterCatalog = await req("/listings?course=ECOM430984&limit=48", { ip: "10.71.1.2" });
    const afterCourse = await req(`/courses/${courseSlug}`, { ip: "10.71.1.2" });
    assert.ok(afterCatalog.data.data.findIndex((x) => x.id === oldListing.id) < afterCatalog.data.data.findIndex((x) => x.id === newListing.id));
    assert.ok(afterCourse.data.data.listings.findIndex((x) => x.id === oldListing.id) < afterCourse.data.data.listings.findIndex((x) => x.id === newListing.id));

    // B3: Xem chi tiet tin -> kiem tra field day du, aggregate_rating, alternative_listings, ko co email
    const detail = await req(`/listings/${oldListing.slug}`, { ip: "10.71.1.2", apiId: "B3", apiDesc: "Listing detail + SEO/alt" });
    assert.equal(detail.status, 200);
    assert.equal(detail.data.data.listing.is_boosted, 1);
    assert.equal("email" in detail.data.data.listing, false);
    assert.ok(detail.data.data.alternative_listings.some((a) => a.id === newListing.id) || detail.data.data.alternative_listings.length <= 3);

    // Gia lap Boost het han (> 7 ngay) -> is_boosted trong JSON tu dong ve 0 va tut xuong duoi newListing!
    const savedBoostExp = db.prepare("SELECT boost_expires_at FROM listings WHERE id=?").get(oldListing.id).boost_expires_at;
    db.prepare("UPDATE listings SET boost_expires_at = '2020-01-01T00:00:00Z' WHERE id = ?").run(oldListing.id);

    const expCatalog = await req("/listings?course=ECOM430984&limit=48", { ip: "10.71.1.3" });
    const expCourse = await req(`/courses/${courseSlug}`, { ip: "10.71.1.3" });
    const expDetail = await req(`/listings/${oldListing.slug}`, { ip: "10.71.1.3" });

    assert.equal(expCatalog.data.data.find((x) => x.id === oldListing.id).is_boosted, 0);
    assert.equal(expCourse.data.data.listings.find((x) => x.id === oldListing.id).is_boosted, 0);
    assert.equal(expDetail.data.data.listing.is_boosted, 0);
    assert.ok(expCourse.data.data.listings.findIndex((x) => x.id === newListing.id) < expCourse.data.data.listings.findIndex((x) => x.id === oldListing.id));

    // Khoi phuc han Boost con hieu luc cho cac buoc sau + kiem tra reopen van giu Boost
    db.prepare("UPDATE listings SET boost_expires_at = ? WHERE id = ?").run(savedBoostExp, oldListing.id);
    const reserveBoosted = await req("/orders", { method: "POST", cookie: svB.cookie, ip: "10.71.1.4", body: { listing_id: oldListing.id, meetup_spot_id: 4, scheduled_meetup_at: soonIso(200), payment_method: "CREDIT_SWAP" } });
    assert.equal(reserveBoosted.status, 201);
    await sleep(250);
    assert.equal((await req(`/orders/${reserveBoosted.data.data.order.id}/cancel-noshow`, { method: "POST", cookie: svB.cookie, ip: "10.71.1.4", body: { offender_role: "SELLER", note: "Test reopen keeps boost" } })).status, 200);
    const reopenedDetail = await req(`/listings/${oldListing.slug}`, { ip: "10.71.1.4" });
    assert.equal(reopenedDetail.data.data.listing.status, "ACTIVE");
    assert.equal(reopenedDetail.data.data.listing.is_boosted, 1);
    return "Boost ranked #1 across catalog/course; Expired boost computed is_boosted=0 & dropped rank; Reopen preserved active Boost";
  });

  // ============================================================================
  // JOURNEY 2: VONG TUAN HOAN DOI CREDIT KHEP KIN & REVIEW AGGREGATE RATING
  // ============================================================================
  startSuite("2. Journey Doi Credit Khep Kin (Earn -> Boost/Swap -> Lock/Release -> Earn -> Buy)");

  await runCase("JRN-CRD-01", "Full circular Credit economy + rollback on insufficient credit + ledger audit trail + seller rating feedback", async () => {
    // 1. SV A hien co 0 Credit -> thu dat mua newListing (5 credit) hoac tin Credit cua ai do phai bi chan + rollback sach
    const svBPost = await req("/listings", { method: "POST", cookie: svB.cookie, ip: "10.72.0.1", body: { course_id: 16, preferred_spot_id: 2, title: `Sach Swap 5 Credit ${STAMP}`, category: "TEXTBOOK", condition_percent: 93, trade_mode: "CREDIT", price_credit: 5 } });
    assert.equal(svBPost.status, 201);
    const creditTargetListing = svBPost.data.data.listing;

    const failLowCred = await req("/orders", { method: "POST", cookie: svA.cookie, ip: "10.72.0.2", body: { listing_id: creditTargetListing.id, meetup_spot_id: 2, scheduled_meetup_at: futureIso(), payment_method: "CREDIT_SWAP" } });
    assert.equal(failLowCred.status, 400);
    assert.equal(failLowCred.data.error.code, "INSUFFICIENT_CREDIT");
    assert.equal(db.prepare("SELECT status FROM listings WHERE id=?").get(creditTargetListing.id).status, "ACTIVE");

    // 2. SV B (5 Credit) xem oldListing (4 Credit) -> ban phễu -> dat CREDIT_SWAP
    await req("/events", { method: "POST", cookie: svB.cookie, ip: "10.72.0.3", body: { session_id: `sess_crd_${STAMP}`, event_type: "product_view", listing_id: oldListing.id, course_id: 16, device_type: "mobile" } });
    await req("/events", { method: "POST", cookie: svB.cookie, ip: "10.72.0.3", body: { session_id: `sess_crd_${STAMP}`, event_type: "initiate_trade", listing_id: oldListing.id, course_id: 16, device_type: "mobile" } });
    await req("/events", { method: "POST", cookie: svB.cookie, ip: "10.72.0.3", body: { session_id: `sess_crd_${STAMP}`, event_type: "begin_checkout", listing_id: oldListing.id, course_id: 16, device_type: "mobile" } });

    const oSwap1 = await req("/orders", { method: "POST", cookie: svB.cookie, ip: "10.72.0.3", apiId: "C3", apiDesc: "Create order atomic lock", body: { listing_id: oldListing.id, meetup_spot_id: 4, scheduled_meetup_at: nearMeetupIso(), payment_method: "CREDIT_SWAP", session_id: `sess_crd_${STAMP}` } });
    assert.equal(oSwap1.status, 201);
    assert.equal(oSwap1.data.data.order.status, "PAID_ESCROW");
    assert.equal(db.prepare("SELECT credit_balance FROM users WHERE id=?").get(svB.user.id).credit_balance, 1); // 5 - 4
    assert.equal(db.prepare("SELECT credit_balance FROM users WHERE id=?").get(svA.user.id).credit_balance, 0); // chua RELEASE

    // SV B xem list don (C1) & chi tiet don (C2) -> handover_qr_token PHAI an doi voi Buyer!
    const ordList = await req("/orders?role=buyer&status=PAID_ESCROW", { cookie: svB.cookie, ip: "10.72.0.3", apiId: "C1", apiDesc: "List user orders" });
    assert.ok(ordList.data.data.some((o) => o.id === oSwap1.data.data.order.id));
    const ordDetail = await req(`/orders/${oSwap1.data.data.order.id}`, { cookie: svB.cookie, ip: "10.72.0.3", apiId: "C2", apiDesc: "Order detail + PII mask" });
    assert.equal(ordDetail.status, 200);

    // SV A confirm (C4) -> MEETUP_SCHEDULED -> PDF (C7) -> SV B quet QR (C8) -> RELEASE +4 Credit cho SV A!
    const conf = await req(`/orders/${oSwap1.data.data.order.id}/confirm`, { method: "PATCH", cookie: svA.cookie, ip: "10.72.0.4", apiId: "C4", apiDesc: "Seller confirm schedule" });
    assert.equal(conf.status, 200);
    assert.equal(conf.data.data.status, "MEETUP_SCHEDULED");
    assert.equal((await req(`/orders/${oSwap1.data.data.order.id}`, { cookie: svB.cookie, ip: "10.72.0.4" })).data.data.order.handover_qr_token, null);

    const pdf = await req(`/orders/${oSwap1.data.data.order.id}/receipt.pdf`, { cookie: svB.cookie, ip: "10.72.0.4", apiId: "C7", apiDesc: "Download A5 PDF receipt" });
    assert.equal(pdf.status, 200);
    assert.equal(pdf.pdfHeader, "%PDF-");

    const ho = await req(`/orders/${oSwap1.data.data.order.id}/handover-verify`, { method: "POST", cookie: svB.cookie, ip: "10.72.0.4", apiId: "C8", apiDesc: "Verify handover QR HMAC", body: { qr_token: conf.data.data.handover_qr_token } });
    assert.equal(ho.status, 200);
    assert.equal(ho.data.data.status, "COMPLETED");
    await req("/events", { method: "POST", cookie: svB.cookie, ip: "10.72.0.4", body: { session_id: `sess_crd_${STAMP}`, event_type: "purchase", listing_id: oldListing.id, course_id: 16, device_type: "mobile" } });

    // SV A gio da nhan +4 Credit (0 -> 4) tu RELEASE!
    assert.equal(db.prepare("SELECT credit_balance FROM users WHERE id=?").get(svA.user.id).credit_balance, 4);

    // 3. SV B danh gia SV A (D1) -> quay lai xem trang chi tiet newListing cua SV A -> phai thay avg_csat=5 & review moi!
    const rev = await req("/reviews", { method: "POST", cookie: svB.cookie, ip: "10.72.0.5", apiId: "D1", apiDesc: "Submit CSAT/NPS review", body: { order_id: oSwap1.data.data.order.id, csat_score: 5, nps_score: 10, comment: "Giao nhanh đúng hẹn!" } });
    assert.equal(rev.status, 201);
    const sellerNextDetail = await req(`/listings/${newListing.slug}`, { ip: "10.72.0.5" });
    assert.equal(sellerNextDetail.data.data.aggregate_rating.avg_csat, 5);
    assert.equal(sellerNextDetail.data.data.reviews[0].comment, "Giao nhanh đúng hẹn!");

    // 4. SV A moi them SV C (A6 track + register + verify tu IP moi) -> SV A nhan +1 Credit (4 -> 5)
    const track = await req("/referrals/track", { method: "POST", ip: "10.72.0.6", apiId: "A6", apiDesc: "Track referral click", body: { referral_code: svA.user.referral_code } });
    assert.equal(track.status, 201);
    const regC = await req("/auth/register", { method: "POST", ip: "10.72.0.6", body: { email: `2481c_${STAMP}@student.hcmute.edu.vn`, password: "Password@1", full_name: "SV C Invited", faculty_id: 3, ref_code: svA.user.referral_code } });
    const verC = await req("/auth/verify-otp", { method: "POST", ip: "10.72.0.6", body: { email: regC.data.data.email, otp_code: regC.data.data.dev_otp_preview } });
    svC = { user: verC.data.data.user, cookie: verC.cookie };

    // 5. SV A dung dung 5 Credit vua kiem duoc (4 tu RELEASE + 1 tu REFERRAL_BONUS) de mua creditTargetListing cua SV B!
    const oSwap2 = await req("/orders", { method: "POST", cookie: svA.cookie, ip: "10.72.0.7", body: { listing_id: creditTargetListing.id, meetup_spot_id: 2, scheduled_meetup_at: nearMeetupIso(), payment_method: "CREDIT_SWAP" } });
    assert.equal(oSwap2.status, 201);
    const c2 = await req(`/orders/${oSwap2.data.data.order.id}/confirm`, { method: "PATCH", cookie: svB.cookie, ip: "10.72.0.7" });
    await req(`/orders/${oSwap2.data.data.order.id}/handover-verify`, { method: "POST", cookie: svA.cookie, ip: "10.72.0.7", body: { qr_token: c2.data.data.handover_qr_token } });

    // Kiem tra sao ke recent_ledger cua SV A tren A5 (/auth/me): 5 but toan du khop 100%!
    const meA = await req("/auth/me", { cookie: svA.cookie, ip: "10.72.0.7", apiId: "A5", apiDesc: "Profile + credit ledger" });
    assert.equal(meA.status, 200);
    assert.equal(meA.data.data.user.credit_balance, 0);
    const types = meA.data.data.recent_ledger.map((l) => l.entry_type);
    assert.deepEqual(types, ["ESCROW_LOCK", "REFERRAL_BONUS", "RELEASE", "BOOST_SPEND", "SIGNUP_BONUS"]);
    assert.equal(db.prepare("SELECT credit_balance FROM users WHERE id=?").get(svB.user.id).credit_balance, 6); // 1 + 5 RELEASE
    return "Circular Credit Loop verified: 0 Credit blocked -> Earn +4(RELEASE) +1(REF) -> Spent -5(CREDIT_SWAP); Ledger exact; Seller rating live=5.0";
  });

  // ============================================================================
  // JOURNEY 3: DONG BO THANH TOAN QR/NO_SHOW/DISPUTE/ADMIN & BI LIVE METRICS
  // ============================================================================
  startSuite("3. Journey Full Payment/Exception APIs + Analytics BI Delta Accuracy (30/30 APIs)");

  await runCase("JRN-BI-01", "Complete remaining APIs (C5/C6/C9/C10, E1..E6, A4) & assert live Analytics KPI/Funnel deltas match exactly", async () => {
    // Doc baseline BI truoc khi thuc hien giao dich VND_QR moi
    const ovBefore = (await req("/analytics/overview", { cookie: admin.cookie, ip: "10.73.0.1", apiId: "E4", apiDesc: "Analytics KPI overview" })).data.data;
    const chBefore = (await req("/analytics/charts", { cookie: admin.cookie, ip: "10.73.0.1", apiId: "E5", apiDesc: "Analytics 5 BI charts" })).data.data;
    const funnelBefore = new Map(chBefore.funnel_and_timeseries.funnel.map((f) => [f.step, f.sessions]));

    // SV C dang tin VND 85.000đ -> SV B xem & dat mua VND_QR -> Sandbox simulate (C5 -> C6) -> Confirm -> Handover -> COMPLETED
    const lVnd = (await req("/listings", { method: "POST", cookie: svC.cookie, ip: "10.73.0.2", body: { course_id: 16, preferred_spot_id: 4, title: `BI Live Delta VND ${STAMP}`, category: "TEXTBOOK", condition_percent: 95, trade_mode: "VND", price_vnd: 85000 } })).data.data.listing;
    const biSess = `sess_bi_live_${STAMP}`;
    for (const step of ["page_view", "product_view", "initiate_trade", "begin_checkout"]) {
      await req("/events", { method: "POST", cookie: svB.cookie, ip: "10.73.0.2", body: { session_id: biSess, event_type: step, listing_id: lVnd.id, course_id: 16, utm_source: "zalo", device_type: "desktop" } });
    }
    const oVnd = (await req("/orders", { method: "POST", cookie: svB.cookie, ip: "10.73.0.2", body: { listing_id: lVnd.id, meetup_spot_id: 4, scheduled_meetup_at: nearMeetupIso(), payment_method: "VND_QR", session_id: biSess, utm_source: "zalo" } })).data.data.order;

    // C5: Sandbox simulate (goi noi bo qua C6)
    const sim = await req("/payments/sandbox/simulate", { method: "POST", cookie: svB.cookie, ip: "10.73.0.2", apiId: "C5", apiDesc: "VietQR sandbox pay", body: { order_code: oVnd.order_code } });
    assert.equal(sim.status, 200);

    // C6: Goi truc tiep webhook voi cung key -> idempotent 200 (cover API C6)
    const whPayload = { order_code: oVnd.order_code, gateway_txn_id: "WH_REPLAY", amount_vnd: 85000, idempotency_key: `sbx_${oVnd.order_code}` };
    whPayload.signature = signWebhook(whPayload);
    const wh = await req("/payments/webhook", { method: "POST", ip: "10.73.0.2", apiId: "C6", apiDesc: "Payment HMAC webhook", body: whPayload });
    assert.equal(wh.status, 200);
    assert.equal(wh.data.data.idempotent, true);

    const confVnd = await req(`/orders/${oVnd.id}/confirm`, { method: "PATCH", cookie: svC.cookie, ip: "10.73.0.2" });
    await req(`/orders/${oVnd.id}/handover-verify`, { method: "POST", cookie: svB.cookie, ip: "10.73.0.2", body: { qr_token: confVnd.data.data.handover_qr_token } });
    await req("/events", { method: "POST", cookie: svB.cookie, ip: "10.73.0.2", body: { session_id: biSess, event_type: "purchase", listing_id: lVnd.id, course_id: 16, utm_source: "zalo", device_type: "desktop" } });

    // Kiem tra chi so BI sau khi don VND 85k hoan tat: net_revenue_vnd phai tang DUNG +85.000 & ca 5 buoc pheu +1!
    const ovAfter = (await req("/analytics/overview", { cookie: admin.cookie, ip: "10.73.0.3" })).data.data;
    const chAfter = (await req("/analytics/charts", { cookie: admin.cookie, ip: "10.73.0.3" })).data.data;
    const funnelAfter = new Map(chAfter.funnel_and_timeseries.funnel.map((f) => [f.step, f.sessions]));

    assert.equal(ovAfter.net_revenue_vnd, ovBefore.net_revenue_vnd + 85000);
    assert.equal(ovAfter.credit_volume, ovBefore.credit_volume); // don VND ko duoc nhay sang credit_volume
    for (const step of ["page_view", "product_view", "initiate_trade", "begin_checkout", "purchase"]) {
      assert.equal(funnelAfter.get(step), funnelBefore.get(step) + 1, `Funnel ${step} delta mismatch`);
    }

    // Cover not C9, C10, E1, E3, E2, E6, A4 cho du tron 30/30 endpoints
    const lEx = (await req("/listings", { method: "POST", cookie: svC.cookie, ip: "10.73.0.4", body: { course_id: 16, preferred_spot_id: 1, title: `Exception Flow C9/C10 ${STAMP}`, category: "NOTES", condition_percent: 85, trade_mode: "CREDIT", price_credit: 2 } })).data.data.listing;
    const oNs = (await req("/orders", { method: "POST", cookie: svB.cookie, ip: "10.73.0.4", body: { listing_id: lEx.id, meetup_spot_id: 1, scheduled_meetup_at: soonIso(220), payment_method: "CREDIT_SWAP" } })).data.data.order;
    await req(`/orders/${oNs.id}/confirm`, { method: "PATCH", cookie: svC.cookie, ip: "10.73.0.4" });
    assert.equal((await req(`/orders/${oNs.id}/cancel-noshow`, { method: "POST", cookie: svB.cookie, ip: "10.73.0.4", body: { offender_role: "SELLER", note: "Bao som" } })).status, 400);
    await sleep(260);
    const nsRes = await req(`/orders/${oNs.id}/cancel-noshow`, { method: "POST", cookie: svB.cookie, ip: "10.73.0.4", apiId: "C9", apiDesc: "Report NO_SHOW", body: { offender_role: "SELLER", note: "Tre hen" } });
    assert.equal(nsRes.status, 200);

    const oDisp = (await req("/orders", { method: "POST", cookie: svB.cookie, ip: "10.73.0.4", body: { listing_id: lEx.id, meetup_spot_id: 1, scheduled_meetup_at: nearMeetupIso(), payment_method: "CREDIT_SWAP" } })).data.data.order;
    await req(`/orders/${oDisp.id}/confirm`, { method: "PATCH", cookie: svC.cookie, ip: "10.73.0.4" });
    const dispRes = await req(`/orders/${oDisp.id}/dispute`, { method: "POST", cookie: svB.cookie, ip: "10.73.0.4", apiId: "C10", apiDesc: "Open DISPUTED", body: { reason_note: "Sai mo ta sach" } });
    assert.equal(dispRes.status, 200);

    const modQ = await req("/admin/moderation", { cookie: admin.cookie, ip: "10.73.0.5", apiId: "E1", apiDesc: "Admin moderation queue" });
    assert.ok(modQ.data.data.disputed_orders.some((d) => d.id === oDisp.id));
    const resDisp = await req(`/admin/orders/${oDisp.id}/resolve`, { method: "PATCH", cookie: admin.cookie, ip: "10.73.0.5", apiId: "E3", apiDesc: "Admin resolve dispute", body: { decision: "REFUND_TO_BUYER", note: "Hoan diem" } });
    assert.equal(resDisp.status, 200);
    const hideRes = await req(`/admin/listings/${lEx.id}/hide`, { method: "PATCH", cookie: admin.cookie, ip: "10.73.0.5", apiId: "E2", apiDesc: "Admin hide listing", body: { reason: "Vi pham test" } });
    assert.equal(hideRes.status, 200);
    const drill = await req("/analytics/drilldown?type=course&key=ECOM430984&week=W20", { cookie: admin.cookie, ip: "10.73.0.5", apiId: "E6", apiDesc: "Analytics drilldown" });
    assert.equal(drill.status, 200);
    const logout = await req("/auth/logout", { method: "POST", cookie: svC.cookie, ip: "10.73.0.6", apiId: "A4", apiDesc: "Logout cookie clear" });
    assert.equal(logout.status, 200);

    assert.equal(apiMatrix.size, 30, `Expected 30 APIs verified, got ${apiMatrix.size}`);
    return `NetRevenue +85000 exact, CreditVolume isolated, All 5 funnel steps +1 session exact, 30/30 endpoints verified`;
  });

  if (currentSuite) currentSuite.end = Date.now();

  log("");
  log(`================================================================================`);
  log(`30/30 ENDPOINT VERIFICATION MATRIX (A1 - E6)`);
  log(`================================================================================`);
  const sortedApis = [...apiMatrix.values()].sort((a, b) => a.id.localeCompare(b.id));
  for (const a of sortedApis) {
    log(`  [${a.id}] ${a.method.padEnd(6)} ${a.endpoint.padEnd(36)} -> HTTP ${a.status} (${a.desc})`);
  }

  log("");
  log(`================================================================================`);
  log(`JOURNEY & API VERIFICATION SUMMARY`);
  log(`================================================================================`);
  for (const s of suiteStats) {
    log(`- ${s.name}: ${s.passed} PASSED, ${s.failed} FAILED (${(s.end || Date.now()) - s.start}ms)`);
  }
  log(`--------------------------------------------------------------------------------`);
  log(`API ENDPOINTS    : ${apiMatrix.size}/30 VERIFIED`);
  log(`TOTAL TEST CASES : ${totalPassed + totalFailed}`);
  log(`PASSED           : ${totalPassed}`);
  log(`FAILED           : ${totalFailed}`);
  log(`DURATION         : ${Date.now() - runStart}ms`);
  log(`LOG FILE SAVED   : ${logFilePath}`);
  log(`================================================================================`);
} finally {
  fs.writeFileSync(logFilePath, logLines.join("\n") + "\n", "utf8");
  server.closeAllConnections?.();
  await new Promise((resolve) => server.close(resolve));
  closeDb();
  for (const suf of ["", "-wal", "-shm"]) {
    const p = testDbPath + suf;
    if (fs.existsSync(p)) fs.unlinkSync(p);
  }
}

if (totalFailed > 0) process.exit(1);
