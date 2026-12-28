import "dotenv/config";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import jwt from "jsonwebtoken";

// Chay stress test doc lap tren ban copy tam de khong dung vao DB chinh data/campus_c2c.db
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = path.resolve(__dirname, "..");
const sourceDbPath = path.resolve(backendRoot, "./data/campus_c2c.db");
const testDbRel = "./data/test_deep_run.db";
const testDbPath = path.resolve(backendRoot, testDbRel);
const logFilePath = path.resolve(backendRoot, "./deep_stress_test.log");

if (!fs.existsSync(sourceDbPath)) {
  console.error("[FATAL] Chua thay data/campus_c2c.db. Hay chay reset-db truoc.");
  process.exit(1);
}

for (const suf of ["", "-wal", "-shm"]) {
  const p = testDbPath + suf;
  if (fs.existsSync(p)) fs.unlinkSync(p);
}
fs.copyFileSync(sourceDbPath, testDbPath);

// Dat env truoc khi import dong cac module Express / SQLite / RateLimiter
process.env.DB_PATH = testDbRel;
process.env.SMTP_MODE = "sandbox_preview";
process.env.AUTH_RATE_LIMIT_MAX = "12";
process.env.API_READ_RATE_LIMIT_MAX = "120";
if (!process.env.JWT_SECRET) process.env.JWT_SECRET = "deep_jwt_secret";
if (!process.env.WEBHOOK_HMAC_SECRET) process.env.WEBHOOK_HMAC_SECRET = "deep_webhook_secret";
if (!process.env.QR_HMAC_SECRET) process.env.QR_HMAC_SECRET = "deep_qr_secret";

const { createApp } = await import("../src/app.js");
const { closeDb, getDb } = await import("../src/db/connection.js");
const { COOKIE_NAME } = await import("../src/config/constants.js");
const { signHandoverQrToken, signHmac } = await import("../src/services/hmacService.js");

const logLines = [];
const suiteStats = [];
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

async function rawFetch(urlPath, { method = "GET", rawBody, headers = {}, cookie, ip = "10.50.0.1" } = {}) {
  const h = { "X-Forwarded-For": ip, ...headers };
  if (cookie) h.Cookie = cookie;
  const res = await fetch(`${baseUrl}${urlPath}`, { method, headers: h, body: rawBody });
  const setCookie = res.headers.get("set-cookie");
  const ct = res.headers.get("content-type") || "";
  const data = ct.includes("application/json") ? await res.json() : await res.text();
  return { status: res.status, headers: res.headers, cookie: setCookie ? setCookie.split(";")[0] : cookie, data };
}

async function req(urlPath, { method = "GET", body, cookie, ip = "10.50.0.1" } = {}) {
  const headers = { "X-Forwarded-For": ip };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (cookie) headers.Cookie = cookie;

  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const setCookie = res.headers.get("set-cookie");
  const ct = res.headers.get("content-type") || "";
  if (ct.includes("application/pdf")) {
    const buf = Buffer.from(await res.arrayBuffer());
    return { status: res.status, cookie: setCookie ? setCookie.split(";")[0] : cookie, pdfHeader: buf.subarray(0, 5).toString() };
  }
  const data = ct.includes("application/json") ? await res.json() : null;
  return { status: res.status, cookie: setCookie ? setCookie.split(";")[0] : cookie, data, headers: res.headers };
}

async function registerVerifiedStudent(db, email, { password = "Password@1", fullName = "SV Deep Test", facultyId = 1, refCode = null, ip = "10.51.1.1" } = {}) {
  const reg = await req("/auth/register", {
    method: "POST", ip,
    body: { email, password, full_name: fullName, faculty_id: facultyId, ...(refCode ? { ref_code: refCode } : {}) },
  });
  assert.equal(reg.status, 201, `Register failed for ${email}: ${JSON.stringify(reg.data)}`);
  const ver = await req("/auth/verify-otp", {
    method: "POST", ip,
    body: { email, otp_code: reg.data.data.dev_otp_preview },
  });
  assert.equal(ver.status, 200, `Verify failed for ${email}: ${JSON.stringify(ver.data)}`);
  return { user: ver.data.data.user, cookie: ver.cookie };
}

function runAllInvariants(db) {
  const ledgerMismatch = db.prepare(`
    SELECT u.id, u.email, u.credit_balance, COALESCE(SUM(l.delta_credit), 0) AS ledger_sum
    FROM users u LEFT JOIN credit_ledger l ON l.user_id = u.id
    GROUP BY u.id HAVING u.credit_balance != ledger_sum
  `).all();
  const dupCompleted = db.prepare(`
    SELECT listing_id, COUNT(*) AS cnt FROM orders WHERE status = 'COMPLETED'
    GROUP BY listing_id HAVING cnt > 1
  `).all();
  const badTimestamps = db.prepare(`
    SELECT id FROM orders WHERE (completed_at IS NOT NULL AND completed_at < created_at)
       OR (confirmed_at IS NOT NULL AND confirmed_at < created_at)
  `).all();
  const tradeModeMismatches = db.prepare(`
    SELECT o.id FROM orders o JOIN listings l ON l.id = o.listing_id
    WHERE (l.trade_mode = 'VND' AND o.payment_method NOT IN ('VND_QR','VND_CASH_MEETUP'))
       OR (l.trade_mode = 'CREDIT' AND o.payment_method != 'CREDIT_SWAP')
       OR (l.trade_mode = 'BARTER' AND o.payment_method != 'BARTER_1_1')
  `).all();
  const outOfRangeUsers = db.prepare(`
    SELECT id FROM users WHERE trust_score < 0 OR trust_score > 100 OR credit_balance < 0 OR free_post_quota < 0
  `).all();
  const dupReviews = db.prepare(`
    SELECT order_id, reviewer_id, COUNT(*) AS cnt FROM reviews GROUP BY order_id, reviewer_id HAVING cnt > 1
  `).all();
  return { ledgerMismatch, dupCompleted, badTimestamps, tradeModeMismatches, outOfRangeUsers, dupReviews };
}

const server = createApp().listen(0);
const db = getDb();

try {
  const port = server.address().port;
  baseUrl = `http://127.0.0.1:${port}/api`;

  log(`CAMPUS C2C HCMUTE - DEEP CONCURRENCY, STATE MATRIX & SECURITY STRESS TEST LOG`);
  log(`Timestamp (UTC) : ${new Date().toISOString()}`);
  log(`Target Server   : ${baseUrl} (AUTH_RATE_LIMIT_MAX=12, Isolated Copy)`);

  // ============================================================================
  // SUITE A: HTTP SECURITY HEADERS, CORS, PAYLOAD LIMITS, JWT EDGE, RATE LIMIT
  // ============================================================================
  startSuite("A. HTTP Security Headers, CORS, Malformed Payloads, JWT Tamper & Rate Limit");

  await runCase("DEEP-HTTP-01", "Verify Helmet security headers & CORS allowed vs blocked origin", async () => {
    const allowed = await rawFetch("/catalog/filters", { ip: "10.60.0.1", headers: { Origin: "http://localhost:3000" } });
    assert.equal(allowed.status, 200);
    assert.equal(allowed.headers.get("x-content-type-options"), "nosniff");
    assert.equal(allowed.headers.get("cross-origin-resource-policy"), "cross-origin");
    assert.equal(allowed.headers.get("access-control-allow-origin"), "http://localhost:3000");
    assert.equal(allowed.headers.get("access-control-allow-credentials"), "true");

    const evilOrigin = await rawFetch("/catalog/filters", { ip: "10.60.0.2", headers: { Origin: "https://evil-phishing.com" } });
    // cors voi static origin luon khoa cung localhost:3000, tuyet doi ko reflect evil origin hay '*'
    assert.notEqual(evilOrigin.headers.get("access-control-allow-origin"), "https://evil-phishing.com");
    assert.notEqual(evilOrigin.headers.get("access-control-allow-origin"), "*");
    assert.equal(evilOrigin.headers.get("access-control-allow-origin"), "http://localhost:3000");
    return "Helmet(nosniff, cross-origin) verified; CORS locks origin=localhost:3000 (never reflects evil origin or '*')";
  });

  await runCase("DEEP-HTTP-02", "Reject malformed JSON (400 INVALID_JSON), >1MB payload (413), unknown route (404)", async () => {
    const badJson = await rawFetch("/auth/login", { method: "POST", ip: "10.60.0.3", headers: { "Content-Type": "application/json" }, rawBody: '{"email": broken' });
    assert.equal(badJson.status, 400);
    assert.equal(badJson.data.error.code, "INVALID_JSON");

    const bigBody = JSON.stringify({ email: "a@student.hcmute.edu.vn", password: "x".repeat(1_200_000) });
    const tooLarge = await rawFetch("/auth/login", { method: "POST", ip: "10.60.0.4", headers: { "Content-Type": "application/json" }, rawBody: bigBody });
    assert.equal(tooLarge.status, 413);

    const notFound = await req("/route-khong-ton-tai", { ip: "10.60.0.5" });
    assert.equal(notFound.status, 404);
    assert.equal(notFound.data.error.code, "NOT_FOUND");
    return "MalformedJson=400(INVALID_JSON), Payload>1MB=413, UnknownRoute=404(NOT_FOUND)";
  });

  await runCase("DEEP-HTTP-03", "Forged, expired & ghost-user JWT cookies fail safely without leaking data", async () => {
    const forgedCookie = `${COOKIE_NAME}=eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOjF9.tampered_sig`;
    const expiredJwt = jwt.sign({ sub: 2, role: "STUDENT" }, process.env.JWT_SECRET, { expiresIn: "-1h" });
    const ghostJwt = jwt.sign({ sub: 999999, role: "ADMIN" }, process.env.JWT_SECRET, { expiresIn: "1d" });

    for (const c of [forgedCookie, `${COOKIE_NAME}=${expiredJwt}`, `${COOKIE_NAME}=${ghostJwt}`]) {
      assert.equal((await req("/auth/me", { cookie: c, ip: "10.60.0.6" })).status, 401);
      // optionalAuth route phai fallback ve guest an toan
      assert.equal((await req("/listings?limit=2", { cookie: c, ip: "10.60.0.6" })).status, 200);
    }
    return "Forged/Expired/Ghost JWTs -> 401 on protected routes & graceful guest fallback on optionalAuth";
  });

  await runCase("DEEP-HTTP-04", "Real AuthLimiter (429 after 12 reqs) & ApiLimiter (429 after 120 reqs) enforcement", async () => {
    let auth429 = 0;
    for (let i = 1; i <= 14; i++) {
      const r = await req("/auth/login", { method: "POST", ip: "10.99.0.1", body: { email: "24110260@student.hcmute.edu.vn", password: "wrong" } });
      if (r.status === 429) {
        assert.equal(r.data.error.code, "RATE_LIMITED");
        auth429++;
      }
    }
    assert.ok(auth429 >= 1, "authLimiter did not trigger 429");

    // Ban parallel batch 125 req nhe nhang de test apiLimiter 120/min tren IP rieng
    const batch = await Promise.all(
      Array.from({ length: 125 }, () => req("/catalog/filters", { ip: "10.99.0.2" }))
    );
    const api200 = batch.filter((r) => r.status === 200).length;
    const api429 = batch.filter((r) => r.status === 429 && r.data?.error?.code === "RATE_LIMITED").length;
    assert.ok(api200 <= 120 && api429 >= 5, `Unexpected apiLimiter counts: ok=${api200}, 429=${api429}`);
    return `authLimiter triggered ${auth429}x 429 after cap 12; apiLimiter enforced cap 120/min (${api200}x 200, ${api429}x 429)`;
  });

  // ============================================================================
  // SUITE B: AUTH RACE CONDITIONS, UTF-8 BCRYPT BOUNDARY & REFERRAL CAP 10
  // ============================================================================
  startSuite("B. Auth TOCTOU/Double-Verify Races, 72-Byte UTF-8 Password & Referral Cap=10");

  await runCase("DEEP-AUTH-01", "Email whitespace/case normalization + 72-byte UTF-8 bcrypt boundary guard", async () => {
    const rawEmail = `  2490Case${STAMP}@Student.HCMUTE.EDU.VN  `;
    const normEmail = rawEmail.trim().toLowerCase();

    // "ệ" la 3 bytes UTF-8: 25 ky tu = 75 bytes -> bi chan; 24 ky tu = 72 bytes -> hop le
    const tooLongUtf8 = "ệ".repeat(25);
    const exactUtf8 = "ệ".repeat(24);
    assert.equal((await req("/auth/register", { method: "POST", ip: "10.61.0.1", body: { email: normEmail, password: tooLongUtf8, full_name: "SV UTF8", faculty_id: 1 } })).status, 400);

    const { user } = await registerVerifiedStudent(db, rawEmail, { password: exactUtf8, ip: "10.61.0.1" });
    assert.equal(user.email, normEmail);
    const lg = await req("/auth/login", { method: "POST", ip: "10.61.0.1", body: { email: normEmail.toUpperCase(), password: exactUtf8 } });
    assert.equal(lg.status, 200);
    return `75B UTF-8 rejected(400), 72B UTF-8 accepted, Email normalized to ${normEmail}`;
  });

  await runCase("DEEP-AUTH-02", "Parallel 6x register TOCTOU + Parallel 6x verify-otp double-bonus race", async () => {
    const raceEmail = `2491race${STAMP}@student.hcmute.edu.vn`;
    // 6 request dang ky song song cung 1 email chua verify -> khong duoc loi 500 UNIQUE
    const regs = await Promise.all(
      Array.from({ length: 6 }, (_, i) => req("/auth/register", {
        method: "POST", ip: `10.61.1.${i + 1}`,
        body: { email: raceEmail, password: "Password@1", full_name: `Race SV ${i}`, faculty_id: 1 },
      }))
    );
    assert.ok(regs.every((r) => r.status === 201), `Expected all 201 on concurrent pending register, got ${regs.map((r) => r.status)}`);
    assert.equal(db.prepare("SELECT COUNT(*) AS c FROM users WHERE email=?").get(raceEmail).c, 1);

    // Lay OTP moi nhat dang luu trong DB (vi 1 trong 6 thang thang cuoi ghi de otpHash)
    const freshOtpRes = await req("/auth/register", {
      method: "POST", ip: "10.61.1.10",
      body: { email: raceEmail, password: "Password@1", full_name: "Race Final", faculty_id: 1 },
    });
    const validOtp = freshOtpRes.data.data.dev_otp_preview;

    // 6 request verify-otp song song bang CUNG 1 ma OTP hop le -> chi DUY NHAT 1 thang duoc +5 Credit!
    const verResults = await Promise.all(
      Array.from({ length: 6 }, (_, i) => req("/auth/verify-otp", {
        method: "POST", ip: `10.61.2.${i + 1}`,
        body: { email: raceEmail, otp_code: validOtp },
      }))
    );
    const okCount = verResults.filter((r) => r.status === 200).length;
    const conflictCount = verResults.filter((r) => r.status === 409 && r.data?.error?.code === "ALREADY_VERIFIED").length;
    assert.equal(okCount, 1);
    assert.equal(conflictCount, 5);

    const userRow = db.prepare("SELECT id, credit_balance FROM users WHERE email=?").get(raceEmail);
    const ledgerCount = db.prepare("SELECT COUNT(*) AS c FROM credit_ledger WHERE user_id=? AND entry_type='SIGNUP_BONUS'").get(userRow.id).c;
    assert.equal(userRow.credit_balance, 5);
    assert.equal(ledgerCount, 1);
    return `6x concurrent register -> 1 row (0x 500 error); 6x concurrent verify-otp -> 1x 200 & 5x 409 (credit=5, SIGNUP_BONUS=1)`;
  });

  await runCase("DEEP-AUTH-03", "Enforce Referral Cap=10: 11th distinct-IP referral grants 0 bonus to referrer", async () => {
    const referrerEmail = `2492cap${STAMP}@student.hcmute.edu.vn`;
    const referrer = await registerVerifiedStudent(db, referrerEmail, { ip: "10.62.0.1" });
    assert.equal(referrer.user.credit_balance, 5);

    for (let i = 1; i <= 11; i++) {
      await registerVerifiedStudent(db, `2493f${i}_${STAMP}@student.hcmute.edu.vn`, {
        refCode: referrer.user.referral_code,
        ip: `10.62.1.${i}`,
      });
    }

    const meAfter = await req("/auth/me", { cookie: referrer.cookie, ip: "10.62.0.1" });
    // 5 signup + toi da 10 referral bonus = 15 (du co 11 nguoi verify thanh cong!)
    assert.equal(meAfter.data.data.user.credit_balance, 15);
    assert.equal(meAfter.data.data.referral_stats.verified_count, 11);
    return `11 verified referrals -> balance=${meAfter.data.data.user.credit_balance} (strictly capped at 5 + 10 = 15)`;
  });

  // ============================================================================
  // SUITE C: SQLI SAFETY, VISIBILITY, INACTIVE SPOT & BOOST CONCURRENCY
  // ============================================================================
  startSuite("C. SQLi Search Safety, Visibility Rules, Inactive Spot & Boost Races");

  let sellerA, buyerB, buyerC, adminAuth;

  await runCase("DEEP-LST-01", "Setup Admin, SellerA & Buyers + test SQLi/wildcard search & visibility guards", async () => {
    adminAuth = await req("/auth/login", { method: "POST", ip: "10.63.0.1", body: { email: "quachtailoi999@gmail.com", password: "Admin@2026" } });
    assert.equal(adminAuth.status, 200);
    sellerA = await registerVerifiedStudent(db, `2494s_${STAMP}@student.hcmute.edu.vn`, { ip: "10.63.0.2" });
    buyerB = await registerVerifiedStudent(db, `2494b_${STAMP}@student.hcmute.edu.vn`, { ip: "10.63.0.3" });
    buyerC = await registerVerifiedStudent(db, `2494c_${STAMP}@student.hcmute.edu.vn`, { ip: "10.63.0.4" });

    for (const q of ["%' OR '1'='1", "'; DROP TABLE users; --", "\\_admin%"]) {
      const r = await req(`/listings?q=${encodeURIComponent(q)}&course=${encodeURIComponent("' OR 1=1--")}`, { ip: "10.63.0.5" });
      assert.equal(r.status, 200);
    }
    assert.ok(db.prepare("SELECT COUNT(*) AS c FROM users").get().c > 40);

    // Tin HIDDEN (#99 da seed) khong duoc lo o search, slug, hay cho phep dat mua
    const hiddenRow = db.prepare("SELECT id, slug FROM listings WHERE status='HIDDEN' LIMIT 1").get();
    assert.equal((await req(`/listings/${hiddenRow.slug}`, { ip: "10.63.0.5" })).status, 404);
    assert.equal((await req("/orders", { method: "POST", cookie: buyerB.cookie, ip: "10.63.0.5", body: { listing_id: hiddenRow.id, meetup_spot_id: 4, scheduled_meetup_at: futureIso(), payment_method: "VND_QR" } })).status, 404);

    // Tin SOLD khong cho dat mua -> 409 STOCK_RACE_CONFLICT
    const soldRow = db.prepare("SELECT id FROM listings WHERE status='SOLD' LIMIT 1").get();
    const buySold = await req("/orders", { method: "POST", cookie: buyerB.cookie, ip: "10.63.0.5", body: { listing_id: soldRow.id, meetup_spot_id: 4, scheduled_meetup_at: futureIso(), payment_method: "VND_QR" } });
    assert.equal(buySold.status, 409);
    assert.equal(buySold.data.error.code, "STOCK_RACE_CONFLICT");

    // Inactive spot bi chan khi dang tin va dat don
    db.prepare("UPDATE meetup_spots SET is_active = 0 WHERE id = 7").run();
    const badSpotPost = await req("/listings", { method: "POST", cookie: sellerA.cookie, ip: "10.63.0.5", body: { course_id: 16, preferred_spot_id: 7, title: "Inactive Spot Check", category: "TEXTBOOK", condition_percent: 90, trade_mode: "VND", price_vnd: 50000 } });
    assert.equal(badSpotPost.status, 400);
    db.prepare("UPDATE meetup_spots SET is_active = 1 WHERE id = 7").run();
    return "SQLi payloads neutralized, HIDDEN=404, SOLD=409, inactive meetup_spot=400";
  });

  await runCase("DEEP-LST-02", "Concurrent Boost wallet race (5 credit -> 2 listings) & Double-boost same listing", async () => {
    const p1 = await req("/listings", { method: "POST", cookie: sellerA.cookie, ip: "10.63.1.1", body: { course_id: 16, preferred_spot_id: 4, title: `Boost Race 1 ${STAMP}`, category: "TEXTBOOK", condition_percent: 90, trade_mode: "BOTH", price_vnd: 50000, price_credit: 3 } });
    const p2 = await req("/listings", { method: "POST", cookie: sellerA.cookie, ip: "10.63.1.1", body: { course_id: 16, preferred_spot_id: 4, title: `Boost Race 2 ${STAMP}`, category: "TEXTBOOK", condition_percent: 90, trade_mode: "BOTH", price_vnd: 55000, price_credit: 3 } });
    const l1 = p1.data.data.listing;
    const l2 = p2.data.data.listing;

    // sellerA chi co dung 5 credit -> chi du boost 1 tin duy nhat
    const [b1, b2] = await Promise.all([
      req(`/listings/${l1.id}/boost`, { method: "POST", cookie: sellerA.cookie, ip: "10.63.1.2" }),
      req(`/listings/${l2.id}/boost`, { method: "POST", cookie: sellerA.cookie, ip: "10.63.1.3" }),
    ]);
    assert.deepEqual([b1.status, b2.status].sort(), [200, 400]);
    const balA = db.prepare("SELECT credit_balance FROM users WHERE id=?").get(sellerA.user.id).credit_balance;
    assert.equal(balA, 0);

    // Kiem tra sap xep boosted nam len dau trang 1
    const topListings = await req("/listings?course=ECOM430984&limit=10", { ip: "10.63.1.4" });
    const boostedWinnerId = b1.status === 200 ? l1.id : l2.id;
    assert.equal(topListings.data.data[0].id, boostedWinnerId);

    // buyerC co 5 credit -> tang them 10 thanh 15 -> boost song song 3 lan vao CUNG 1 tin
    const rich = await registerVerifiedStudent(db, `2494rich_${STAMP}@student.hcmute.edu.vn`, { ip: "10.63.1.5" });
    db.prepare("UPDATE users SET credit_balance = 15 WHERE id = ?").run(rich.user.id);
    db.prepare("INSERT INTO credit_ledger (user_id, entry_type, delta_credit, balance_after, note) VALUES (?, 'REFERRAL_BONUS', 10, 15, 'Seed cap test')").run(rich.user.id);
    const lRich = (await req("/listings", { method: "POST", cookie: rich.cookie, ip: "10.63.1.5", body: { course_id: 16, preferred_spot_id: 4, title: `Same Boost 3x ${STAMP}`, category: "TEXTBOOK", condition_percent: 95, trade_mode: "VND", price_vnd: 60000 } })).data.data.listing;

    const dblBoost = await Promise.all(
      Array.from({ length: 3 }, (_, i) => req(`/listings/${lRich.id}/boost`, { method: "POST", cookie: rich.cookie, ip: `10.63.1.${10 + i}` }))
    );
    assert.equal(dblBoost.filter((r) => r.status === 200).length, 1);
    assert.equal(dblBoost.filter((r) => r.status === 400 && r.data?.error?.code === "ALREADY_BOOSTED").length, 2);
    assert.equal(db.prepare("SELECT credit_balance FROM users WHERE id=?").get(rich.user.id).credit_balance, 10);

    // Cho boost het han roi boost lai duoc
    db.prepare("UPDATE listings SET boost_expires_at = '2020-01-01T00:00:00Z' WHERE id = ?").run(lRich.id);
    const reBoost = await req(`/listings/${lRich.id}/boost`, { method: "POST", cookie: rich.cookie, ip: "10.63.1.20" });
    assert.equal(reBoost.status, 200);
    assert.equal(reBoost.data.data.credit_balance_after, 5);
    return `2-listing boost race(5 cr): 1x 200 & 1x 400(bal=0); 3x same-listing race: 1x 200 & 2x 400; Expired boost re-boostable`;
  });

  // ============================================================================
  // SUITE D: 10-BUYER RACE, WEBHOOK STORM, CROSS-ORDER QR, FULL STATE MATRIX
  // ============================================================================
  startSuite("D. 10-Buyer Race, Webhook Replay/Conflict, Cross-Order QR & Illegal State Matrix");

  await runCase("DEEP-ORD-01", "10-Buyer concurrent storm (mixed VND_QR & CREDIT_SWAP) on 1 listing -> 1 wins, 9 get 409", async () => {
    const hot = (await req("/listings", { method: "POST", cookie: sellerA.cookie, ip: "10.64.0.1", body: { course_id: 16, preferred_spot_id: 4, title: `Hot 10x Storm ${STAMP}`, category: "TEXTBOOK", condition_percent: 96, trade_mode: "BOTH", price_vnd: 50000, price_credit: 4 } })).data.data.listing;
    const buyers = [];
    for (let i = 1; i <= 10; i++) {
      buyers.push(await registerVerifiedStudent(db, `2495b${i}_${STAMP}@student.hcmute.edu.vn`, { ip: `10.64.1.${i}` }));
    }

    const storm = await Promise.all(buyers.map((b, idx) => req("/orders", {
      method: "POST", cookie: b.cookie, ip: `10.64.2.${idx + 1}`,
      body: { listing_id: hot.id, meetup_spot_id: 4, scheduled_meetup_at: futureIso(), payment_method: idx % 2 === 0 ? "VND_QR" : "CREDIT_SWAP" },
    })));
    const wins = storm.filter((r) => r.status === 201);
    const loses = storm.filter((r) => r.status === 409 && r.data?.error?.code === "STOCK_RACE_CONFLICT");
    assert.equal(wins.length, 1);
    assert.equal(loses.length, 9);
    assert.equal(db.prepare("SELECT COUNT(*) AS c FROM orders WHERE listing_id=?").get(hot.id).c, 1);
    return `10 parallel mixed buyers -> 1x 201 (${wins[0].data.data.order.order_code}), 9x 409(STOCK_RACE_CONFLICT), 1 order row`;
  });

  await runCase("DEEP-ORD-02", "5-Webhook concurrent storm + Dual distinct-key race + Replay after REFUNDED", async () => {
    const lStorm = (await req("/listings", { method: "POST", cookie: buyerB.cookie, ip: "10.64.3.1", body: { course_id: 16, preferred_spot_id: 2, title: `Webhook Storm ${STAMP}`, category: "TEXTBOOK", condition_percent: 90, trade_mode: "VND", price_vnd: 70000 } })).data.data.listing;
    const ord = (await req("/orders", { method: "POST", cookie: buyerC.cookie, ip: "10.64.3.2", body: { listing_id: lStorm.id, meetup_spot_id: 2, scheduled_meetup_at: soonIso(250), payment_method: "VND_QR" } })).data.data.order;

    // 5 webhook giong het nhau gui song song
    const sameKeyPayload = {
      order_code: ord.order_code, gateway_txn_id: "TXN_STORM_1", amount_vnd: 70000, idempotency_key: `storm_${ord.order_code}`,
    };
    sameKeyPayload.signature = signHmac(`${sameKeyPayload.order_code}|${sameKeyPayload.gateway_txn_id}|${sameKeyPayload.amount_vnd}|${sameKeyPayload.idempotency_key}`, process.env.WEBHOOK_HMAC_SECRET);

    const wh5 = await Promise.all(
      Array.from({ length: 5 }, (_, i) => req("/payments/webhook", { method: "POST", ip: `10.64.3.${10 + i}`, body: sameKeyPayload }))
    );
    assert.ok(wh5.every((r) => r.status === 200));
    assert.equal(wh5.filter((r) => r.data.data.order_status === "PAID_ESCROW").length, 1);
    assert.equal(wh5.filter((r) => r.data.data.idempotent === true).length, 4);
    assert.equal(db.prepare("SELECT COUNT(*) AS c FROM payment_transactions WHERE order_id=? AND status='SUCCESS'").get(ord.id).c, 1);

    // 2 key khac nhau cho cung 1 don da thanh toan -> chan 409 ORDER_ALREADY_PAID
    const diffKeyPayload = {
      order_code: ord.order_code, gateway_txn_id: "TXN_DIFF_2", amount_vnd: 70000, idempotency_key: `diff_${ord.order_code}`,
    };
    diffKeyPayload.signature = signHmac(`${diffKeyPayload.order_code}|${diffKeyPayload.gateway_txn_id}|${diffKeyPayload.amount_vnd}|${diffKeyPayload.idempotency_key}`, process.env.WEBHOOK_HMAC_SECRET);
    assert.equal((await req("/payments/webhook", { method: "POST", ip: "10.64.3.20", body: diffKeyPayload })).status, 409);

    // Dual-key song song tren don moi
    const lDual = (await req("/listings", { method: "POST", cookie: buyerB.cookie, ip: "10.64.3.1", body: { course_id: 16, preferred_spot_id: 2, title: `Dual Key Race ${STAMP}`, category: "TEXTBOOK", condition_percent: 90, trade_mode: "VND", price_vnd: 80000 } })).data.data.listing;
    const oDual = (await req("/orders", { method: "POST", cookie: buyerC.cookie, ip: "10.64.3.2", body: { listing_id: lDual.id, meetup_spot_id: 2, scheduled_meetup_at: futureIso(), payment_method: "VND_QR" } })).data.data.order;
    const dkA = { order_code: oDual.order_code, gateway_txn_id: "DKA", amount_vnd: 80000, idempotency_key: `dka_${oDual.order_code}` };
    dkA.signature = signHmac(`${dkA.order_code}|${dkA.gateway_txn_id}|${dkA.amount_vnd}|${dkA.idempotency_key}`, process.env.WEBHOOK_HMAC_SECRET);
    const dkB = { order_code: oDual.order_code, gateway_txn_id: "DKB", amount_vnd: 80000, idempotency_key: `dkb_${oDual.order_code}` };
    dkB.signature = signHmac(`${dkB.order_code}|${dkB.gateway_txn_id}|${dkB.amount_vnd}|${dkB.idempotency_key}`, process.env.WEBHOOK_HMAC_SECRET);
    const dualRes = await Promise.all([
      req("/payments/webhook", { method: "POST", ip: "10.64.3.21", body: dkA }),
      req("/payments/webhook", { method: "POST", ip: "10.64.3.22", body: dkB }),
    ]);
    assert.deepEqual(dualRes.map((r) => r.status).sort(), [200, 409]);

    // Hoan tien don ord qua NO_SHOW roi replay lai webhook sameKeyPayload -> phai van tra idempotent, ko chuyen nguoc ve PAID_ESCROW
    await sleep(280);
    assert.equal((await req(`/orders/${ord.id}/cancel-noshow`, { method: "POST", cookie: buyerB.cookie, ip: "10.64.3.23", body: { offender_role: "BUYER", note: "Bom keo" } })).status, 200);
    const postRefundReplay = await req("/payments/webhook", { method: "POST", ip: "10.64.3.24", body: sameKeyPayload });
    assert.equal(postRefundReplay.status, 200);
    assert.equal(postRefundReplay.data.data.idempotent, true);
    assert.equal(db.prepare("SELECT status FROM orders WHERE id=?").get(ord.id).status, "CANCELLED");
    return `5x same-key storm -> 1 Paid & 4 Idempotent; Parallel dual-key -> 200 & 409; Replay after REFUNDED kept CANCELLED`;
  });

  await runCase("DEEP-ORD-03", "Cross-order QR token substitution, expired QR & payload-byte tamper attacks", async () => {
    const sQr = await registerVerifiedStudent(db, `2496qrS_${STAMP}@student.hcmute.edu.vn`, { ip: "10.64.4.1" });
    const bQr = await registerVerifiedStudent(db, `2496qrB_${STAMP}@student.hcmute.edu.vn`, { ip: "10.64.4.2" });

    const lA = (await req("/listings", { method: "POST", cookie: sQr.cookie, ip: "10.64.4.1", body: { course_id: 16, preferred_spot_id: 4, title: `QR Cross A ${STAMP}`, category: "TEXTBOOK", condition_percent: 90, trade_mode: "VND", price_vnd: 50000 } })).data.data.listing;
    const lB = (await req("/listings", { method: "POST", cookie: sQr.cookie, ip: "10.64.4.1", body: { course_id: 16, preferred_spot_id: 4, title: `QR Cross B ${STAMP}`, category: "TEXTBOOK", condition_percent: 90, trade_mode: "VND", price_vnd: 50000 } })).data.data.listing;
    const oA = (await req("/orders", { method: "POST", cookie: bQr.cookie, ip: "10.64.4.2", body: { listing_id: lA.id, meetup_spot_id: 4, scheduled_meetup_at: nearMeetupIso(), payment_method: "VND_CASH_MEETUP" } })).data.data.order;
    const oB = (await req("/orders", { method: "POST", cookie: bQr.cookie, ip: "10.64.4.2", body: { listing_id: lB.id, meetup_spot_id: 4, scheduled_meetup_at: nearMeetupIso(), payment_method: "VND_CASH_MEETUP" } })).data.data.order;

    const qrA = (await req(`/orders/${oA.id}/confirm`, { method: "PATCH", cookie: sQr.cookie, ip: "10.64.4.1" })).data.data.handover_qr_token;
    const qrB = (await req(`/orders/${oB.id}/confirm`, { method: "PATCH", cookie: sQr.cookie, ip: "10.64.4.1" })).data.data.handover_qr_token;

    // 1. Lay QR hop le cua don A dem quet cho don B -> 403 INVALID_HANDOVER_QR
    const crossTry = await req(`/orders/${oB.id}/handover-verify`, { method: "POST", cookie: bQr.cookie, ip: "10.64.4.2", body: { qr_token: qrA } });
    assert.equal(crossTry.status, 403);
    assert.equal(crossTry.data.error.code, "INVALID_HANDOVER_QR");

    // 2. Sua 1 ky tu trong payload QR nhung giu chu ky -> 403
    const [encB, sigB] = qrB.split(".");
    const swappedChar = encB[0] === "e" ? "f" : "e";
    assert.equal((await req(`/orders/${oB.id}/handover-verify`, { method: "POST", cookie: bQr.cookie, ip: "10.64.4.2", body: { qr_token: `${swappedChar}${encB.slice(1)}.${sigB}` } })).status, 403);

    // 3. QR da het han (exp qua khu) -> 403
    const expPayload = Buffer.from(JSON.stringify({ order_code: oB.order_code, buyer_id: bQr.user.id, seller_id: sQr.user.id, meetup_spot_id: 4, exp: "2020-01-01T00:00:00Z" }), "utf8").toString("base64url");
    const expTok = `${expPayload}.${signHmac(expPayload, process.env.QR_HMAC_SECRET)}`;
    assert.equal((await req(`/orders/${oB.id}/handover-verify`, { method: "POST", cookie: bQr.cookie, ip: "10.64.4.2", body: { qr_token: expTok } })).status, 403);

    // Quet dung qrB van chot COMPLETED binh thuong
    assert.equal((await req(`/orders/${oB.id}/handover-verify`, { method: "POST", cookie: bQr.cookie, ip: "10.64.4.2", body: { qr_token: qrB } })).status, 200);
    return "Cross-order QR, modified-payload QR, expired-HMAC QR all rejected (403); valid QR completed Order B";
  });

  await runCase("DEEP-ORD-04", "Exhaustive Illegal State Transition Matrix & Double-NO_SHOW Race + Reviews Deep Edge", async () => {
    const smS = await registerVerifiedStudent(db, `2497smS_${STAMP}@student.hcmute.edu.vn`, { ip: "10.64.5.1" });
    const smB = await registerVerifiedStudent(db, `2497smB_${STAMP}@student.hcmute.edu.vn`, { ip: "10.64.5.2" });
    const lMat = (await req("/listings", { method: "POST", cookie: smS.cookie, ip: "10.64.5.1", body: { course_id: 16, preferred_spot_id: 4, title: `Matrix Test ${STAMP}`, category: "TEXTBOOK", condition_percent: 90, trade_mode: "BOTH", price_vnd: 50000, price_credit: 2 } })).data.data.listing;

    // 1. State PENDING (VND_QR)
    const oPend = (await req("/orders", { method: "POST", cookie: smB.cookie, ip: "10.64.5.2", body: { listing_id: lMat.id, meetup_spot_id: 4, scheduled_meetup_at: nearMeetupIso(), payment_method: "VND_QR" } })).data.data.order;
    assert.equal((await req(`/orders/${oPend.id}/receipt.pdf`, { cookie: smB.cookie, ip: "10.64.5.3" })).status, 400);
    assert.equal((await req(`/orders/${oPend.id}/handover-verify`, { method: "POST", cookie: smB.cookie, ip: "10.64.5.3", body: { qr_token: "1234567890.1234567890" } })).status, 400);
    assert.equal((await req(`/orders/${oPend.id}/cancel-noshow`, { method: "POST", cookie: smB.cookie, ip: "10.64.5.3", body: { offender_role: "SELLER" } })).status, 400);
    assert.equal((await req(`/orders/${oPend.id}/dispute`, { method: "POST", cookie: smB.cookie, ip: "10.64.5.3", body: { reason_note: "Sai trang thai" } })).status, 400);
    assert.equal((await req("/reviews", { method: "POST", cookie: smB.cookie, ip: "10.64.5.3", body: { order_id: oPend.id, csat_score: 5, nps_score: 10 } })).status, 400);

    // 2. State CONFIRMED
    assert.equal((await req(`/orders/${oPend.id}/confirm`, { method: "PATCH", cookie: smS.cookie, ip: "10.64.5.4" })).status, 200);
    assert.equal((await req(`/orders/${oPend.id}/confirm`, { method: "PATCH", cookie: smS.cookie, ip: "10.64.5.4" })).status, 400);
    assert.equal((await req(`/orders/${oPend.id}/dispute`, { method: "POST", cookie: smB.cookie, ip: "10.64.5.4", body: { reason_note: "Chua gap mat ma" } })).status, 400);

    // 3. Pay -> MEETUP_SCHEDULED (Buyer sandbox KHONG lo handover_qr_token) -> Seller lay token -> Complete
    const payRes = await req("/payments/sandbox/simulate", { method: "POST", cookie: smB.cookie, ip: "10.64.5.5", body: { order_code: oPend.order_code } });
    assert.equal(payRes.data.data.order_status, "MEETUP_SCHEDULED");
    assert.equal(payRes.data.data.handover_qr_token, undefined);
    const sellerMatView = await req(`/orders/${oPend.id}`, { cookie: smS.cookie, ip: "10.64.5.5" });
    assert.equal((await req(`/orders/${oPend.id}/confirm`, { method: "PATCH", cookie: smS.cookie, ip: "10.64.5.5" })).status, 400);
    assert.equal((await req(`/orders/${oPend.id}/handover-verify`, { method: "POST", cookie: smB.cookie, ip: "10.64.5.5", body: { qr_token: sellerMatView.data.data.order.handover_qr_token } })).status, 200);

    // Sau COMPLETED: moi hanh dong khac bi chan; ca Buyer va Seller deu danh gia duoc 1 lan moi ben
    assert.equal((await req(`/orders/${oPend.id}/confirm`, { method: "PATCH", cookie: smS.cookie, ip: "10.64.5.6" })).status, 400);
    assert.equal((await req(`/orders/${oPend.id}/cancel-noshow`, { method: "POST", cookie: smB.cookie, ip: "10.64.5.6", body: { offender_role: "SELLER" } })).status, 400);
    assert.equal((await req(`/orders/${oPend.id}/dispute`, { method: "POST", cookie: smB.cookie, ip: "10.64.5.6", body: { reason_note: "Khieu nai muon" } })).status, 400);
    assert.equal((await req("/payments/sandbox/simulate", { method: "POST", cookie: smB.cookie, ip: "10.64.5.6", body: { order_code: oPend.order_code } })).status, 409);

    assert.equal((await req("/reviews", { method: "POST", cookie: smB.cookie, ip: "10.64.5.7", body: { order_id: oPend.id, csat_score: 5, nps_score: 9, comment: "<b>Tuyet</b>" } })).status, 201);
    assert.equal((await req("/reviews", { method: "POST", cookie: smS.cookie, ip: "10.64.5.7", body: { order_id: oPend.id, csat_score: 5, nps_score: 10, comment: "Buyer dung gio" } })).status, 201);
    assert.equal((await req("/reviews", { method: "POST", cookie: buyerB.cookie, ip: "10.64.5.7", body: { order_id: oPend.id, csat_score: 5, nps_score: 10 } })).status, 403);
    assert.equal((await req("/reviews", { method: "POST", cookie: smS.cookie, ip: "10.64.5.7", body: { order_id: oPend.id, csat_score: 6, nps_score: 10 } })).status, 400);

    // 4. Double-NO_SHOW race song song tren CREDIT_SWAP -> chi tru -15 & hoan 2 credit DUY NHAT 1 LAN
    const lNs = (await req("/listings", { method: "POST", cookie: smS.cookie, ip: "10.64.5.8", body: { course_id: 16, preferred_spot_id: 4, title: `Double NoShow ${STAMP}`, category: "TEXTBOOK", condition_percent: 90, trade_mode: "CREDIT", price_credit: 2 } })).data.data.listing;
    const oNs = (await req("/orders", { method: "POST", cookie: smB.cookie, ip: "10.64.5.8", body: { listing_id: lNs.id, meetup_spot_id: 4, scheduled_meetup_at: soonIso(200), payment_method: "CREDIT_SWAP" } })).data.data.order;
    await sleep(250);
    const nsRace = await Promise.all(
      Array.from({ length: 3 }, (_, i) => req(`/orders/${oNs.id}/cancel-noshow`, { method: "POST", cookie: smB.cookie, ip: `10.64.5.${10 + i}`, body: { offender_role: "SELLER", note: "Bom" } }))
    );
    assert.equal(nsRace.filter((r) => r.status === 200).length, 1);
    assert.equal(nsRace.filter((r) => r.status === 400).length, 2);
    assert.equal(db.prepare("SELECT trust_score FROM users WHERE id=?").get(smS.user.id).trust_score, 85);
    assert.equal(db.prepare("SELECT credit_balance FROM users WHERE id=?").get(smB.user.id).credit_balance, 5);
    return "All illegal transitions blocked(400/409); Buyer+Seller reviews OK; 3x concurrent NO_SHOW -> 1x penalty(-15) & 1x refund";
  });

  await runCase("DEEP-ORD-05", "Trust score floor clamping at 0 under repeated NO_SHOW penalties (8x)", async () => {
    const flS = await registerVerifiedStudent(db, `2498flS_${STAMP}@student.hcmute.edu.vn`, { ip: "10.64.6.1" });
    const flB = await registerVerifiedStudent(db, `2498flB_${STAMP}@student.hcmute.edu.vn`, { ip: "10.64.6.2" });
    const flL = (await req("/listings", { method: "POST", cookie: flS.cookie, ip: "10.64.6.1", body: { course_id: 16, preferred_spot_id: 4, title: `Floor Clamp ${STAMP}`, category: "TEXTBOOK", condition_percent: 90, trade_mode: "VND", price_vnd: 50000 } })).data.data.listing;

    for (let i = 0; i < 8; i++) {
      const ord = (await req("/orders", { method: "POST", cookie: flB.cookie, ip: `10.64.6.${10 + i}`, body: { listing_id: flL.id, meetup_spot_id: 4, scheduled_meetup_at: soonIso(120), payment_method: "VND_CASH_MEETUP" } })).data.data.order;
      assert.equal((await req(`/orders/${ord.id}/confirm`, { method: "PATCH", cookie: flS.cookie, ip: `10.64.6.${10 + i}` })).status, 200);
      await sleep(150);
      assert.equal((await req(`/orders/${ord.id}/cancel-noshow`, { method: "POST", cookie: flB.cookie, ip: `10.64.6.${10 + i}`, body: { offender_role: "SELLER" } })).status, 200);
    }
    const finalTrust = db.prepare("SELECT trust_score FROM users WHERE id=?").get(flS.user.id).trust_score;
    assert.equal(finalTrust, 0);
    return `8x consecutive NO_SHOW (-120 total) clamped cleanly at trust_score=${finalTrust} (>= 0)`;
  });

  // ============================================================================
  // SUITE E: ADMIN DEEP FLOWS (VND_QR DISPUTE REFUND, HIDE DISPUTED, PARALLEL RESOLVE, BI)
  // ============================================================================
  startSuite("E. Admin Deep Flows (VND_QR Dispute Refund, Hide Disputed, Resolve Race, Full BI Matrix)");

  await runCase("DEEP-ADM-01", "Admin VND_QR Dispute REFUND_TO_BUYER & Parallel Resolve Race", async () => {
    const dS = await registerVerifiedStudent(db, `2499admS_${STAMP}@student.hcmute.edu.vn`, { ip: "10.65.0.1" });
    const dB = await registerVerifiedStudent(db, `2499admB_${STAMP}@student.hcmute.edu.vn`, { ip: "10.65.0.2" });
    const lQrD = (await req("/listings", { method: "POST", cookie: dS.cookie, ip: "10.65.0.1", body: { course_id: 16, preferred_spot_id: 4, title: `VND Dispute Refund ${STAMP}`, category: "TEXTBOOK", condition_percent: 90, trade_mode: "VND", price_vnd: 65000 } })).data.data.listing;
    const oQrD = (await req("/orders", { method: "POST", cookie: dB.cookie, ip: "10.65.0.2", body: { listing_id: lQrD.id, meetup_spot_id: 4, scheduled_meetup_at: nearMeetupIso(), payment_method: "VND_QR" } })).data.data.order;

    assert.equal((await req("/payments/sandbox/simulate", { method: "POST", cookie: dB.cookie, ip: "10.65.0.2", body: { order_code: oQrD.order_code } })).status, 200);
    assert.equal((await req(`/orders/${oQrD.id}/confirm`, { method: "PATCH", cookie: dS.cookie, ip: "10.65.0.1" })).status, 200);
    assert.equal((await req(`/orders/${oQrD.id}/dispute`, { method: "POST", cookie: dB.cookie, ip: "10.65.0.2", body: { reason_note: "Sách bị rách bìa sau so với ảnh." } })).status, 200);

    // Admin gui 2 lenh resolve song song -> 1 thang (200), 1 thua (400 NOT_DISPUTED)
    const [rRef, rComp] = await Promise.all([
      req(`/admin/orders/${oQrD.id}/resolve`, { method: "PATCH", cookie: adminAuth.cookie, ip: "10.65.0.3", body: { decision: "REFUND_TO_BUYER", note: "Hoàn tiền VietQR" } }),
      req(`/admin/orders/${oQrD.id}/resolve`, { method: "PATCH", cookie: adminAuth.cookie, ip: "10.65.0.4", body: { decision: "COMPLETE_TO_SELLER", note: "Tranh chap" } }),
    ]);
    assert.deepEqual([rRef.status, rComp.status].sort(), [200, 400]);

    // Kiem tra dung branch REFUND_TO_BUYER hoac COMPLETE_TO_SELLER deu nhat quan trang thai
    const finalOrd = db.prepare("SELECT status, cancel_reason FROM orders WHERE id=?").get(oQrD.id);
    const finalLst = db.prepare("SELECT status FROM listings WHERE id=?").get(lQrD.id);
    if (rRef.status === 200) {
      const txn = db.prepare("SELECT status, raw_payload_json FROM payment_transactions WHERE order_id=?").get(oQrD.id);
      assert.equal(finalOrd.status, "CANCELLED");
      assert.equal(finalOrd.cancel_reason, "CONDITION_MISMATCH");
      assert.equal(txn.status, "REFUNDED");
      assert.equal(finalLst.status, "ACTIVE");
    } else {
      assert.equal(finalOrd.status, "COMPLETED");
      assert.equal(finalLst.status, "SOLD");
    }

    // Test rieng week-tuan tu khong tranh chap de xac nhan chac chan branch VND_QR -> REFUND_TO_BUYER -> REFUNDED
    const lQrOnly = (await req("/listings", { method: "POST", cookie: dS.cookie, ip: "10.65.0.1", body: { course_id: 16, preferred_spot_id: 4, title: `VND Refund Explicit ${STAMP}`, category: "TEXTBOOK", condition_percent: 90, trade_mode: "VND", price_vnd: 50000 } })).data.data.listing;
    const oQrOnly = (await req("/orders", { method: "POST", cookie: dB.cookie, ip: "10.65.0.2", body: { listing_id: lQrOnly.id, meetup_spot_id: 4, scheduled_meetup_at: nearMeetupIso(), payment_method: "VND_QR" } })).data.data.order;
    await req("/payments/sandbox/simulate", { method: "POST", cookie: dB.cookie, ip: "10.65.0.2", body: { order_code: oQrOnly.order_code } });
    await req(`/orders/${oQrOnly.id}/confirm`, { method: "PATCH", cookie: dS.cookie, ip: "10.65.0.1" });
    await req(`/orders/${oQrOnly.id}/dispute`, { method: "POST", cookie: dB.cookie, ip: "10.65.0.2", body: { reason_note: "Thiếu phụ lục bài tập." } });
    assert.equal((await req(`/admin/orders/${oQrOnly.id}/resolve`, { method: "PATCH", cookie: adminAuth.cookie, ip: "10.65.0.5", body: { decision: "REFUND_TO_BUYER", note: "Xác nhận hoàn VietQR" } })).status, 200);
    assert.equal(db.prepare("SELECT status FROM payment_transactions WHERE order_id=?").get(oQrOnly.id).status, "REFUNDED");
    assert.equal(db.prepare("SELECT status FROM listings WHERE id=?").get(lQrOnly.id).status, "ACTIVE");
    return "Parallel resolve race -> 1x 200 & 1x 400; Explicit VND_QR REFUND_TO_BUYER -> payment REFUNDED & listing ACTIVE";
  });

  await runCase("DEEP-ADM-02", "Admin Hide Listing while order is DISPUTED -> cancels DISPUTED, refunds VND_QR & keeps HIDDEN", async () => {
    const hS = await registerVerifiedStudent(db, `2499hidS_${STAMP}@student.hcmute.edu.vn`, { ip: "10.65.1.1" });
    const hB = await registerVerifiedStudent(db, `2499hidB_${STAMP}@student.hcmute.edu.vn`, { ip: "10.65.1.2" });
    const lH = (await req("/listings", { method: "POST", cookie: hS.cookie, ip: "10.65.1.1", body: { course_id: 16, preferred_spot_id: 4, title: `Hide While Disputed ${STAMP}`, category: "TEXTBOOK", condition_percent: 90, trade_mode: "VND", price_vnd: 99000 } })).data.data.listing;
    const oH = (await req("/orders", { method: "POST", cookie: hB.cookie, ip: "10.65.1.2", body: { listing_id: lH.id, meetup_spot_id: 4, scheduled_meetup_at: nearMeetupIso(), payment_method: "VND_QR" } })).data.data.order;

    await req("/payments/sandbox/simulate", { method: "POST", cookie: hB.cookie, ip: "10.65.1.2", body: { order_code: oH.order_code } });
    await req(`/orders/${oH.id}/confirm`, { method: "PATCH", cookie: hS.cookie, ip: "10.65.1.1" });
    await req(`/orders/${oH.id}/dispute`, { method: "POST", cookie: hB.cookie, ip: "10.65.1.2", body: { reason_note: "Tài liệu photo lậu" } });

    const hideRes = await req(`/admin/listings/${lH.id}/hide`, { method: "PATCH", cookie: adminAuth.cookie, ip: "10.65.1.3", body: { reason: "Phát hiện tài liệu vi phạm bản quyền" } });
    assert.equal(hideRes.status, 200);
    assert.equal(hideRes.data.data.cancelled_orders, 1);

    assert.equal(db.prepare("SELECT status FROM listings WHERE id=?").get(lH.id).status, "HIDDEN");
    assert.deepEqual(db.prepare("SELECT status, cancel_reason FROM orders WHERE id=?").get(oH.id), { status: "CANCELLED", cancel_reason: "ADMIN_HIDDEN" });
    assert.equal(db.prepare("SELECT status FROM payment_transactions WHERE order_id=?").get(oH.id).status, "REFUNDED");
    const modAfter = await req("/admin/moderation", { cookie: adminAuth.cookie, ip: "10.65.1.3" });
    assert.ok(!modAfter.data.data.disputed_orders.some((d) => d.id === oH.id));
    return `Hid disputed listing(#${lH.id}) -> order CANCELLED(ADMIN_HIDDEN), VietQR REFUNDED, listing stayed HIDDEN, removed from dispute queue`;
  });

  await runCase("DEEP-ADM-03", "Admin BI Multi-Dimension Filters & Edge Boundary Queries", async () => {
    const queries = [
      "/analytics/overview?weekFrom=-5&weekTo=999",
      "/analytics/overview?week=W01&facultyId=2&category=EQUIPMENT&paymentMethod=VND_CASH_MEETUP&utmSource=direct",
      "/analytics/charts?week=W20&facultyId=1&category=TEXTBOOK&paymentMethod=VND_QR&utmSource=facebook",
      "/analytics/drilldown?type=course",
      "/analytics/drilldown?type=audit&key=NO_SUCH_ACTION",
      "/analytics/drilldown?type=spot&key=MAIN_GATE&weekFrom=1&weekTo=20",
    ];
    for (const q of queries) {
      const r = await req(q, { cookie: adminAuth.cookie, ip: "10.65.2.1" });
      assert.equal(r.status, 200, `Failed query ${q}`);
    }
    return `Verified all ${queries.length} edge BI filter/drilldown permutations -> 200 OK`;
  });

  // ============================================================================
  // SUITE F: FINAL DEEP INVARIANT AUDIT
  // ============================================================================
  startSuite("F. Final Post-Stress Database Invariant & Constraint Audit");

  await runCase("DEEP-INV-01", "Zero financial, state, range, timestamp, review & payment invariants violated", () => {
    const inv = runAllInvariants(db);
    assert.equal(inv.ledgerMismatch.length, 0, `Ledger mismatch: ${JSON.stringify(inv.ledgerMismatch)}`);
    assert.equal(inv.dupCompleted.length, 0, `Dup completed: ${JSON.stringify(inv.dupCompleted)}`);
    assert.equal(inv.badTimestamps.length, 0, `Bad timestamps: ${JSON.stringify(inv.badTimestamps)}`);
    assert.equal(inv.tradeModeMismatches.length, 0, `TradeMode mismatch: ${JSON.stringify(inv.tradeModeMismatches)}`);
    assert.equal(inv.outOfRangeUsers.length, 0, `Out of range users: ${JSON.stringify(inv.outOfRangeUsers)}`);
    assert.equal(inv.dupReviews.length, 0, `Dup reviews: ${JSON.stringify(inv.dupReviews)}`);

    const totals = {
      users: db.prepare("SELECT COUNT(*) AS c FROM users").get().c,
      listings: db.prepare("SELECT COUNT(*) AS c FROM listings").get().c,
      orders: db.prepare("SELECT COUNT(*) AS c FROM orders").get().c,
      ledgerRows: db.prepare("SELECT COUNT(*) AS c FROM credit_ledger").get().c,
      auditRows: db.prepare("SELECT COUNT(*) AS c FROM audit_logs").get().c,
    };
    return `All 6 invariant groups = 0 violations | Final test DB volume: ${JSON.stringify(totals)}`;
  });

  if (currentSuite) currentSuite.end = Date.now();
  log("");
  log(`================================================================================`);
  log(`DEEP STRESS TEST SUMMARY`);
  log(`================================================================================`);
  for (const s of suiteStats) {
    log(`- ${s.name}: ${s.passed} PASSED, ${s.failed} FAILED (${(s.end || Date.now()) - s.start}ms)`);
  }
  log(`--------------------------------------------------------------------------------`);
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
