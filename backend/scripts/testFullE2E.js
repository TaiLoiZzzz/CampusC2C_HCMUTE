import "dotenv/config";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Chay doc lap tren ban copy DB tam de giu data/campus_c2c.db sach se cho demo web
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = path.resolve(__dirname, "..");
const sourceDbPath = path.resolve(backendRoot, "./data/campus_c2c.db");
const testDbRel = "./data/test_e2e_run.db";
const testDbPath = path.resolve(backendRoot, testDbRel);
const logFilePath = path.resolve(backendRoot, "./full_e2e_test.log");

if (!fs.existsSync(sourceDbPath)) {
  console.error("[FATAL] Chua thay data/campus_c2c.db. Hay chay initDb + seed truoc.");
  process.exit(1);
}

for (const suf of ["", "-wal", "-shm"]) {
  const p = testDbPath + suf;
  if (fs.existsSync(p)) fs.unlinkSync(p);
}
fs.copyFileSync(sourceDbPath, testDbPath);

// Phai set env TRUOC khi dynamic import cac module doc process.env luc khoi tao
process.env.DB_PATH = testDbRel;
process.env.SMTP_MODE = "sandbox_preview";
process.env.AUTH_RATE_LIMIT_MAX = "200";
if (!process.env.JWT_SECRET) process.env.JWT_SECRET = "test_jwt_secret";
if (!process.env.WEBHOOK_HMAC_SECRET) process.env.WEBHOOK_HMAC_SECRET = "test_webhook_secret";
if (!process.env.QR_HMAC_SECRET) process.env.QR_HMAC_SECRET = "test_qr_secret";

const { createApp } = await import("../src/app.js");
const { closeDb, getDb } = await import("../src/db/connection.js");
const { expireOverdueVietQrOrders } = await import("../src/services/orderExpireService.js");

const logLines = [];
const suiteStats = [];
let currentSuite = null;
let totalPassed = 0;
let totalFailed = 0;
const runStart = Date.now();
const STAMP = Date.now().toString().slice(-6);
const futureIso = (hours = 24) => new Date(Date.now() + hours * 3600_000).toISOString();
const nearMeetupIso = (mins = 15) => new Date(Date.now() + mins * 60_000).toISOString();
const soonIso = (ms = 250) => new Date(Date.now() + ms).toISOString();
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

async function req(urlPath, { method = "GET", body, cookie, ip = "10.10.0.1" } = {}) {
  const headers = { "X-Forwarded-For": ip };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (cookie) headers.Cookie = cookie;

  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const rawSetCookie = res.headers.get("set-cookie");
  const nextCookie = rawSetCookie ? rawSetCookie.split(";")[0] : cookie;
  const ct = res.headers.get("content-type") || "";

  if (ct.includes("application/pdf")) {
    const buf = Buffer.from(await res.arrayBuffer());
    return { status: res.status, cookie: nextCookie, setCookieHeader: rawSetCookie, contentType: ct, pdfHeader: buf.subarray(0, 5).toString(), pdfSize: buf.length };
  }
  const data = ct.includes("application/json") ? await res.json() : null;
  return { status: res.status, cookie: nextCookie, setCookieHeader: rawSetCookie, contentType: ct, data };
}

function signWebhook(p) {
  const raw = `${p.order_code}|${p.gateway_txn_id}|${Number(p.amount_vnd)}|${p.idempotency_key}`;
  return crypto.createHmac("sha256", process.env.WEBHOOK_HMAC_SECRET).update(raw, "utf8").digest("hex");
}

function runDbInvariants(db) {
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
    SELECT id, order_code FROM orders WHERE (completed_at IS NOT NULL AND completed_at < created_at)
       OR (confirmed_at IS NOT NULL AND confirmed_at < created_at)
  `).all();
  const tradeModeMismatches = db.prepare(`
    SELECT o.id, o.order_code, l.trade_mode, o.payment_method FROM orders o JOIN listings l ON l.id = o.listing_id
    WHERE (l.trade_mode = 'VND' AND o.payment_method NOT IN ('VND_QR','VND_CASH_MEETUP'))
       OR (l.trade_mode = 'CREDIT' AND o.payment_method != 'CREDIT_SWAP')
       OR (l.trade_mode = 'BARTER' AND o.payment_method != 'BARTER_1_1')
  `).all();
  return { ledgerMismatch, dupCompleted, badTimestamps, tradeModeMismatches };
}

const server = createApp().listen(0);
const db = getDb();

try {
  const port = server.address().port;
  baseUrl = `http://127.0.0.1:${port}/api`;

  log(`CAMPUS C2C HCMUTE - FULL BACKEND E2E & SECURITY TEST LOG`);
  log(`Timestamp (UTC) : ${new Date().toISOString()}`);
  log(`Test Server     : http://127.0.0.1:${port}/api (Isolated SQLite Copy)`);
  log(`Seed Accounts   : Admin=quachtailoi999@gmail.com | HS1=24110260@student.hcmute.edu.vn | HS2=24110276@student.hcmute.edu.vn | HS3=23110004@student.hcmute.edu.vn`);

  // ============================================================================
  // SUITE 0: SCHEMA, SEEDED ACCOUNTS & INITIAL DATABASE INVARIANTS
  // ============================================================================
  startSuite("0. DB Schema Constraints, Seed Accounts & Baseline Invariants");

  await runCase("DB-01", "Verify seeded demo accounts & password roles", () => {
    const adminRow = db.prepare("SELECT id, email, role, is_verified, faculty_id, credit_balance, trust_score FROM users WHERE email = ?").get("quachtailoi999@gmail.com");
    const hs1Row = db.prepare("SELECT id, email, role, is_verified, free_post_quota, credit_balance, trust_score, referral_code FROM users WHERE email = ?").get("24110260@student.hcmute.edu.vn");
    const hs2Row = db.prepare("SELECT id, email, role, is_verified, free_post_quota, credit_balance, trust_score, referral_code FROM users WHERE email = ?").get("24110276@student.hcmute.edu.vn");
    const hs3Row = db.prepare("SELECT id, email, role, is_verified, free_post_quota, credit_balance, trust_score, referral_code FROM users WHERE email = ?").get("23110004@student.hcmute.edu.vn");

    assert.equal(adminRow?.role, "ADMIN");
    assert.equal(adminRow?.is_verified, 1);
    assert.equal(hs1Row?.role, "STUDENT");
    assert.equal(hs1Row?.free_post_quota, 3);
    assert.equal(hs2Row?.role, "STUDENT");
    assert.equal(hs2Row?.free_post_quota, 3);
    assert.equal(hs3Row?.role, "STUDENT");
    assert.equal(hs3Row?.free_post_quota, 3);
    return `Admin(id=${adminRow.id}, credit=${adminRow.credit_balance}), HS1(id=${hs1Row.id}, ref=${hs1Row.referral_code}, credit=${hs1Row.credit_balance}), HS2(id=${hs2Row.id}, credit=${hs2Row.credit_balance}), HS3(id=${hs3Row.id}, credit=${hs3Row.credit_balance})`;
  });

  await runCase("DB-02", "Enforce SQLite CHECK blocking non-.edu.vn STUDENT insert directly", () => {
    assert.throws(() => {
      db.prepare(`
        INSERT INTO users (email, password_hash, full_name, faculty_id, role, is_verified, referral_code)
        VALUES ('student_fake@gmail.com', 'hash', 'Fake', 1, 'STUDENT', 1, 'FAKE99')
      `).run();
    }, /CHECK constraint failed/);
    return "SQLite rejected direct STUDENT insert with @gmail.com while permitting seeded ADMIN quachtailoi999@gmail.com";
  });

  await runCase("DB-03", "Check 12-table baseline counts & 4 financial/data invariants", () => {
    const tables = ["faculties", "courses", "meetup_spots", "users", "listings", "orders", "payment_transactions", "credit_ledger", "events", "referrals", "reviews", "audit_logs"];
    const summary = tables.map((t) => `${t}=${db.prepare(`SELECT COUNT(*) AS c FROM ${t}`).get().c}`).join(", ");
    const inv = runDbInvariants(db);
    assert.equal(inv.ledgerMismatch.length, 0);
    assert.equal(inv.dupCompleted.length, 0);
    assert.equal(inv.badTimestamps.length, 0);
    assert.equal(inv.tradeModeMismatches.length, 0);
    return `Counts: [${summary}] | All 4 invariants = 0`;
  });

  // ============================================================================
  // SUITE 1: AUTHENTICATION, OTP SECURITY, REFERRALS & SESSION FLOWS (A1-A6)
  // ============================================================================
  startSuite("1. Auth, OTP Guard, Referral Viral Loop & Session Cookie Flows (A1-A6)");

  let adminCookie = "";
  let s1Cookie = "";
  let s2Cookie = "";
  let s3Cookie = "";
  let s1User = null;
  let s2User = null;
  let s3User = null;

  await runCase("AUTH-01", "Reject non-.edu.vn register + XSS-only full_name + bad password/faculty (400)", async () => {
    const badMail = await req("/auth/register", { method: "POST", ip: "10.1.0.1", body: { email: "hacker@gmail.com", password: "Password@1", full_name: "Hacker", faculty_id: 1 } });
    assert.equal(badMail.status, 400);
    assert.equal(badMail.data.error.code, "INVALID_EDU_DOMAIN");

    const xssName = await req("/auth/register", { method: "POST", ip: "10.1.0.1", body: { email: `xss${STAMP}@student.hcmute.edu.vn`, password: "Password@1", full_name: "<script>alert(1)</script>", faculty_id: 1 } });
    assert.equal(xssName.status, 400);

    const shortPw = await req("/auth/register", { method: "POST", ip: "10.1.0.1", body: { email: `pw${STAMP}@student.hcmute.edu.vn`, password: "123", full_name: "SV Test", faculty_id: 1 } });
    assert.equal(shortPw.status, 400);

    const badFac = await req("/auth/register", { method: "POST", ip: "10.1.0.1", body: { email: `fac${STAMP}@student.hcmute.edu.vn`, password: "Password@1", full_name: "SV Test", faculty_id: 99 } });
    assert.equal(badFac.status, 400);
    return `BadEmail=${badMail.status}(${badMail.data.error.code}), XSSName=${xssName.status}, ShortPw=${shortPw.status}, BadFaculty=${badFac.status}`;
  });

  await runCase("AUTH-02", "Login seeded Admin & HS1/HS2/HS3 + reject wrong password (audit LOGIN_FAILED)", async () => {
    const badLogin = await req("/auth/login", { method: "POST", ip: "10.1.0.2", body: { email: "24110260@student.hcmute.edu.vn", password: "WrongPassword!" } });
    assert.equal(badLogin.status, 401);
    const auditRow = db.prepare("SELECT action, severity FROM audit_logs WHERE action='LOGIN_FAILED' ORDER BY id DESC LIMIT 1").get();
    assert.equal(auditRow?.action, "LOGIN_FAILED");

    const adminRes = await req("/auth/login", { method: "POST", ip: "10.1.0.3", body: { email: "quachtailoi999@gmail.com", password: "Admin@2026" } });
    const s1Res = await req("/auth/login", { method: "POST", ip: "10.1.0.4", body: { email: "24110260@student.hcmute.edu.vn", password: "Student@2026" } });
    const s2Res = await req("/auth/login", { method: "POST", ip: "10.1.0.5", body: { email: "24110276@student.hcmute.edu.vn", password: "Student@2026" } });
    const s3Res = await req("/auth/login", { method: "POST", ip: "10.1.0.6", body: { email: "23110004@student.hcmute.edu.vn", password: "Student@2026" } });

    assert.equal(adminRes.status, 200);
    assert.equal(s1Res.status, 200);
    assert.equal(s2Res.status, 200);
    assert.equal(s3Res.status, 200);
    assert.equal(adminRes.data.data.user.role, "ADMIN");
    assert.ok(adminRes.setCookieHeader.includes("HttpOnly"));
    assert.equal("password_hash" in s1Res.data.data.user, false);
    assert.equal("otp_code_hash" in s1Res.data.data.user, false);

    adminCookie = adminRes.cookie;
    s1Cookie = s1Res.cookie;
    s2Cookie = s2Res.cookie;
    s3Cookie = s3Res.cookie;
    s1User = s1Res.data.data.user;
    s2User = s2Res.data.data.user;
    s3User = s3Res.data.data.user;
    return `Logged in Admin(id=${adminRes.data.data.user.id}), HS1(id=${s1User.id}), HS2(id=${s2User.id}), HS3(id=${s3User.id}) with HttpOnly JWT cookie`;
  });

  await runCase("AUTH-03", "Unverified user login blocked (403) + pending re-register + 5x wrong OTP lock (429)", async () => {
    const tempEmail = `2499${STAMP}@student.hcmute.edu.vn`;
    const r1 = await req("/auth/register", { method: "POST", ip: "10.1.0.10", body: { email: tempEmail, password: "Password@1", full_name: "SV Lock Test", faculty_id: 1 } });
    assert.equal(r1.status, 201);
    assert.ok(/^\d{6}$/.test(r1.data.data.dev_otp_preview));

    const preLogin = await req("/auth/login", { method: "POST", ip: "10.1.0.10", body: { email: tempEmail, password: "Password@1" } });
    assert.equal(preLogin.status, 403);
    assert.equal(preLogin.data.error.code, "EDU_NOT_VERIFIED");

    // 4 lan sai -> 400 INVALID_OR_EXPIRED_OTP, lan 5 -> 429 OTP_TOO_MANY_ATTEMPTS & xoa OTP
    for (let k = 1; k <= 4; k++) {
      const w = await req("/auth/verify-otp", { method: "POST", ip: "10.1.0.10", body: { email: tempEmail, otp_code: "000000" } });
      assert.equal(w.status, 400);
    }
    const locked = await req("/auth/verify-otp", { method: "POST", ip: "10.1.0.10", body: { email: tempEmail, otp_code: "000000" } });
    assert.equal(locked.status, 429);
    assert.equal(locked.data.error.code, "OTP_TOO_MANY_ATTEMPTS");

    const afterLock = await req("/auth/verify-otp", { method: "POST", ip: "10.1.0.10", body: { email: tempEmail, otp_code: r1.data.data.dev_otp_preview } });
    assert.equal(afterLock.status, 400);
    assert.equal(afterLock.data.error.code, "OTP_NOT_FOUND");

    // Test OTP het han
    const r2 = await req("/auth/register", { method: "POST", ip: "10.1.0.10", body: { email: tempEmail, password: "Password@1", full_name: "SV Expiry Test", faculty_id: 1 } });
    assert.equal(r2.status, 201);
    db.prepare("UPDATE users SET otp_expires_at = '2020-01-01T00:00:00Z' WHERE email = ?").run(tempEmail);
    const expTry = await req("/auth/verify-otp", { method: "POST", ip: "10.1.0.10", body: { email: tempEmail, otp_code: r2.data.data.dev_otp_preview } });
    assert.equal(expTry.status, 400);
    assert.equal(expTry.data.error.code, "INVALID_OR_EXPIRED_OTP");

    return `PreVerifyLogin=403, WrongOTPx4=400, 5thTry=429(OTP_TOO_MANY_ATTEMPTS), ExpiredOTP=400`;
  });

  let freshSv1Cookie = "";
  let freshSv2Cookie = "";

  await runCase("AUTH-04", "Referral click (?ref=) + OTP verify (+5 Signup & +1 Referrer) + Replay block + Dup-IP fraud", async () => {
    const hs1Before = (await req("/auth/me", { cookie: s1Cookie, ip: "10.1.0.4" })).data.data;

    assert.equal((await req("/referrals/track", { method: "POST", ip: "10.1.0.11", body: { referral_code: "NO_EXIST_99" } })).status, 404);
    const trackOk = await req("/referrals/track", { method: "POST", ip: "10.1.0.11", body: { referral_code: s1User.referral_code } });
    assert.equal(trackOk.status, 201);

    const u1Email = `2418${STAMP}@student.hcmute.edu.vn`;
    const u1Reg = await req("/auth/register", { method: "POST", ip: "10.1.0.11", body: { email: u1Email, password: "Password@1", full_name: "SV Moi Hop Le", faculty_id: 1, ref_code: s1User.referral_code } });
    assert.equal(u1Reg.status, 201);

    const u1Verify = await req("/auth/verify-otp", { method: "POST", ip: "10.1.0.11", body: { email: u1Email, otp_code: u1Reg.data.data.dev_otp_preview } });
    assert.equal(u1Verify.status, 200);
    assert.equal(u1Verify.data.data.user.credit_balance, 5);
    assert.equal(u1Verify.data.data.user.is_verified, 1);
    freshSv1Cookie = u1Verify.cookie;

    // Replay OTP hoac dang ky lai email da verify phai bi chan 409
    assert.equal((await req("/auth/verify-otp", { method: "POST", ip: "10.1.0.11", body: { email: u1Email, otp_code: u1Reg.data.data.dev_otp_preview } })).status, 409);
    assert.equal((await req("/auth/register", { method: "POST", ip: "10.1.0.11", body: { email: u1Email, password: "Password@1", full_name: "Overlap", faculty_id: 1 } })).status, 409);

    const hs1AfterOk = (await req("/auth/me", { cookie: s1Cookie, ip: "10.1.0.4" })).data.data;
    assert.equal(hs1AfterOk.user.credit_balance, hs1Before.user.credit_balance + 1);
    assert.equal(hs1AfterOk.referral_stats.verified_count, hs1Before.referral_stats.verified_count + 1);

    // Cung IP 10.1.0.11 cay them nick thu 2 -> bi chan REJECTED_FRAUD, ko tang credit cho HS1
    const u2Email = `2419${STAMP}@student.hcmute.edu.vn`;
    const u2Reg = await req("/auth/register", { method: "POST", ip: "10.1.0.11", body: { email: u2Email, password: "Password@1", full_name: "SV Cay Ref", faculty_id: 2, ref_code: s1User.referral_code } });
    assert.equal(u2Reg.status, 201);
    const u2Verify = await req("/auth/verify-otp", { method: "POST", ip: "10.1.0.11", body: { email: u2Email, otp_code: u2Reg.data.data.dev_otp_preview } });
    assert.equal(u2Verify.status, 200);
    assert.equal(u2Verify.data.data.user.credit_balance, 5);
    freshSv2Cookie = u2Verify.cookie;

    const hs1AfterFraud = (await req("/auth/me", { cookie: s1Cookie, ip: "10.1.0.4" })).data.data;
    assert.equal(hs1AfterFraud.user.credit_balance, hs1AfterOk.user.credit_balance);
    assert.equal(hs1AfterFraud.referral_stats.rejected_fraud, hs1Before.referral_stats.rejected_fraud + 1);

    s1User = hs1AfterFraud.user;
    return `HS1 balance: ${hs1Before.user.credit_balance} -> ${hs1AfterOk.user.credit_balance} (+1 ref bonus), DuplicateIP rejected_fraud=${hs1AfterFraud.referral_stats.rejected_fraud} (no extra bonus)`;
  });

  await runCase("AUTH-05", "Profile /auth/me (unauth vs valid) & Logout cookie clear flow (A4-A5)", async () => {
    assert.equal((await req("/auth/me", { ip: "10.1.0.12" })).status, 401);
    const adminMe = await req("/auth/me", { cookie: adminCookie, ip: "10.1.0.3" });
    assert.equal(adminMe.status, 200);
    assert.equal(adminMe.data.data.user.email, "quachtailoi999@gmail.com");
    assert.equal(adminMe.data.data.user.role, "ADMIN");

    const tmpLogin = await req("/auth/login", { method: "POST", ip: "10.1.0.13", body: { email: "23110004@student.hcmute.edu.vn", password: "Student@2026" } });
    const logoutRes = await req("/auth/logout", { method: "POST", cookie: tmpLogin.cookie, ip: "10.1.0.13" });
    assert.equal(logoutRes.status, 200);
    assert.equal(logoutRes.data.data.logged_out, true);
    assert.ok(logoutRes.setCookieHeader?.includes("Expires=Thu, 01 Jan 1970"));
    assert.equal((await req("/auth/me", { cookie: logoutRes.cookie, ip: "10.1.0.13" })).status, 401);
    return `Unauth=401, Admin(/me)=200, Logout cleared cookie -> subsequent /me=401`;
  });

  // ============================================================================
  // SUITE 2: CATALOG, SEO, LISTINGS, ANTI-PIRACY, XSS & PAID BOOST (B1-B6)
  // ============================================================================
  startSuite("2. Catalog Filters, SEO, Listings, Anti-Piracy, XSS & Paid Boost (B1-B6)");

  await runCase("CAT-01", "Public catalog filters (5 faculties, 30 courses, 7 spots) & SEO course page (B1, B4)", async () => {
    const fRes = await req("/catalog/filters", { ip: "10.2.0.1" });
    assert.equal(fRes.status, 200);
    assert.equal(fRes.data.data.faculties.length, 5);
    assert.equal(fRes.data.data.courses.length, 30);
    assert.equal(fRes.data.data.meetup_spots.length, 7);

    const cOk = await req("/courses/ecom430984-thuong-mai-dien-tu", { ip: "10.2.0.1" });
    assert.equal(cOk.status, 200);
    assert.equal(cOk.data.data.course.course_code, "ECOM430984");
    assert.equal((await req("/courses/mon-khong-ton-tai", { ip: "10.2.0.1" })).status, 404);
    return `Faculties=${fRes.data.data.faculties.length}, Courses=${fRes.data.data.courses.length}, Spots=${fRes.data.data.meetup_spots.length}, ECOM430984 listings=${cOk.data.data.listings.length}`;
  });

  await runCase("CAT-02", "Search/filter listings + query NaN guards + zero PII leak + seller_id=me guard (B2, B3)", async () => {
    assert.equal((await req("/listings?seller_id=me", { ip: "10.2.0.2" })).status, 401);
    const nanQ = await req("/listings?page=abc&limit=xyz", { ip: "10.2.0.2" });
    assert.equal(nanQ.status, 200);
    assert.equal(nanQ.data.meta.page, 1);
    assert.equal(nanQ.data.meta.limit, 12);

    const filtered = await req("/listings?faculty=FIT&category=TEXTBOOK&limit=5", { ip: "10.2.0.2" });
    assert.equal(filtered.status, 200);
    assert.ok(filtered.data.data.every((item) => !("email" in item) && !("seller_email" in item) && !("password_hash" in item)));
    return `Total active=${nanQ.data.meta.total}, FIT TEXTBOOK sample=${filtered.data.data.length} (Zero PII fields exposed)`;
  });

  let listingBothId, listingBothSlug;
  let listingVnd2Id, listingCashId, listingCreditId, listingBarterId;

  await runCase("LST-01", "Reject PDF/ZIP uploads, bad price, unauth/non-.edu.vn Admin post (B5)", async () => {
    assert.equal((await req("/listings", { method: "POST", ip: "10.2.0.3", body: { course_id: 16, preferred_spot_id: 4, title: "Unauth Post", category: "TEXTBOOK", condition_percent: 90, trade_mode: "VND", price_vnd: 50000 } })).status, 401);

    // Admin gmail bi chan o route danh cho sinh vien .edu.vn
    const adminPost = await req("/listings", { method: "POST", cookie: adminCookie, ip: "10.2.0.3", body: { course_id: 16, preferred_spot_id: 4, title: "Admin Post", category: "TEXTBOOK", condition_percent: 90, trade_mode: "VND", price_vnd: 50000 } });
    assert.equal(adminPost.status, 403);
    assert.equal(adminPost.data.error.code, "EDU_NOT_VERIFIED");

    for (const badUrl of ["https://evil.com/sach.pdf", "https://evil.com/archive.zip", "javascript:alert(1)", "//evil.com/a.jpg"]) {
      const r = await req("/listings", { method: "POST", cookie: s1Cookie, ip: "10.2.0.3", body: { course_id: 16, preferred_spot_id: 4, title: "Sách Lậu Check", category: "TEXTBOOK", condition_percent: 90, trade_mode: "VND", price_vnd: 50000, image_url: badUrl } });
      assert.equal(r.status, 400);
      assert.equal(r.data.error.code, "INVALID_FILE_TYPE");
    }

    const zeroPrice = await req("/listings", { method: "POST", cookie: s1Cookie, ip: "10.2.0.3", body: { course_id: 16, preferred_spot_id: 4, title: "Sách 0 VND", category: "TEXTBOOK", condition_percent: 90, trade_mode: "VND", price_vnd: 0 } });
    assert.equal(zeroPrice.status, 400);
    assert.equal(zeroPrice.data.error.code, "INVALID_PRICE");
    return `AdminBlocked=403(EDU_NOT_VERIFIED), PDF/ZIP/XSS_URL=400(INVALID_FILE_TYPE), ZeroVnd=400`;
  });

  await runCase("LST-02", "Create listings across BOTH/VND/CREDIT/BARTER + XSS strip + quota check (B3, B5)", async () => {
    // HS1 (24110260) tao 3 tin (dung het 3 free_post_quota), tin thu 4 bi chan QUOTA_EXHAUSTED
    const c1 = await req("/listings", { method: "POST", cookie: s1Cookie, ip: "10.2.0.4", body: { course_id: 16, preferred_spot_id: 4, title: `Giáo trình ECOM E2E ${STAMP}`, description: "<script>alert('xss')</script>Sách mới 95%, đầy đủ chương.", category: "TEXTBOOK", condition_percent: 95, trade_mode: "BOTH", price_vnd: 60000, price_credit: 4, image_url: "/images/sample-textbook.webp" } });
    assert.equal(c1.status, 201);
    assert.ok(!c1.data.data.listing.description.includes("<script>"));
    listingBothId = c1.data.data.listing.id;
    listingBothSlug = c1.data.data.listing.slug;

    const c2 = await req("/listings", { method: "POST", cookie: s1Cookie, ip: "10.2.0.4", body: { course_id: 16, preferred_spot_id: 2, title: `Sách VND_QR Flow2 ${STAMP}`, category: "TEXTBOOK", condition_percent: 90, trade_mode: "VND", price_vnd: 45000 } });
    assert.equal(c2.status, 201);
    listingVnd2Id = c2.data.data.listing.id;

    const c3 = await req("/listings", { method: "POST", cookie: s1Cookie, ip: "10.2.0.4", body: { course_id: 16, preferred_spot_id: 3, title: `Máy tính Cash/QR ${STAMP}`, category: "EQUIPMENT", condition_percent: 88, trade_mode: "VND", price_vnd: 90000 } });
    assert.equal(c3.status, 201);
    listingCashId = c3.data.data.listing.id;

    const c4Quota = await req("/listings", { method: "POST", cookie: s1Cookie, ip: "10.2.0.4", body: { course_id: 16, preferred_spot_id: 1, title: `Vượt Quota ${STAMP}`, category: "NOTES", condition_percent: 80, trade_mode: "BARTER" } });
    assert.equal(c4Quota.status, 403);
    assert.equal(c4Quota.data.error.code, "QUOTA_EXHAUSTED");

    // freshSv1 tao tin CREDIT + BARTER de test du 4 phuong thuc thanh toan
    const fc1 = await req("/listings", { method: "POST", cookie: freshSv1Cookie, ip: "10.2.0.5", body: { course_id: 16, preferred_spot_id: 4, title: `Tài liệu Credit Swap ${STAMP}`, category: "NOTES", condition_percent: 92, trade_mode: "CREDIT", price_credit: 3 } });
    assert.equal(fc1.status, 201);
    listingCreditId = fc1.data.data.listing.id;

    const fc2 = await req("/listings", { method: "POST", cookie: freshSv1Cookie, ip: "10.2.0.5", body: { course_id: 16, preferred_spot_id: 5, title: `Giáo trình Barter 1-1 ${STAMP}`, category: "TEXTBOOK", condition_percent: 85, trade_mode: "BARTER" } });
    assert.equal(fc2.status, 201);
    listingBarterId = fc2.data.data.listing.id;

    const detail = await req(`/listings/${listingBothSlug}`, { ip: "10.2.0.5" });
    assert.equal(detail.status, 200);
    assert.equal(detail.data.data.listing.id, listingBothId);

    const myListings = await req("/listings?seller_id=me", { cookie: s1Cookie, ip: "10.2.0.5" });
    assert.equal(myListings.status, 200);
    assert.equal(myListings.data.data.length, 3);
    return `HS1 created 3 listings (4th -> 403 QUOTA_EXHAUSTED), freshSv1 created CREDIT(#${listingCreditId}) & BARTER(#${listingBarterId})`;
  });

  await runCase("LST-03", "Paid Boost (-5 Credit) + IDOR block + double boost block (B6)", async () => {
    const idor = await req(`/listings/${listingBothId}/boost`, { method: "POST", cookie: s2Cookie, ip: "10.2.0.6" });
    assert.equal(idor.status, 403);
    assert.equal(idor.data.error.code, "IDOR_FORBIDDEN");

    const balBefore = (await req("/auth/me", { cookie: s1Cookie, ip: "10.2.0.6" })).data.data.user.credit_balance;
    const boostOk = await req(`/listings/${listingBothId}/boost`, { method: "POST", cookie: s1Cookie, ip: "10.2.0.6" });
    assert.equal(boostOk.status, 200);
    assert.equal(boostOk.data.data.is_boosted, 1);
    assert.equal(boostOk.data.data.credit_balance_after, balBefore - 5);

    const dupBoost = await req(`/listings/${listingBothId}/boost`, { method: "POST", cookie: s1Cookie, ip: "10.2.0.6" });
    assert.equal(dupBoost.status, 400);
    assert.equal(dupBoost.data.error.code, "ALREADY_BOOSTED");

    const lowBalBoost = await req(`/listings/${listingVnd2Id}/boost`, { method: "POST", cookie: s1Cookie, ip: "10.2.0.6" });
    assert.equal(lowBalBoost.status, 400);
    assert.equal(lowBalBoost.data.error.code, "INSUFFICIENT_CREDIT");
    return `IDOR=403, BoostOK(bal ${balBefore}->${boostOk.data.data.credit_balance_after}), AlreadyBoosted=400, LowBal=400(INSUFFICIENT_CREDIT)`;
  });

  // ============================================================================
  // SUITE 3: FULL ORDER STATE MACHINE, VIETQR HMAC, PDF, QR HANDOVER, EXCEPTIONS
  // ============================================================================
  startSuite("3. Full Order Lifecycle, 4 Payment Methods, HMAC, PDF, QR & Exceptions (C1-C10, D1-D2)");

  await runCase("ORD-01", "Order input validation, self-purchase block & server-truth price tamper rollback (C3)", async () => {
    assert.equal((await req("/orders/not-a-number", { cookie: s2Cookie, ip: "10.3.0.1" })).status, 400);
    assert.equal((await req("/orders", { method: "POST", cookie: s2Cookie, ip: "10.3.0.1", body: { listing_id: listingBothId, meetup_spot_id: 4, scheduled_meetup_at: "2020-01-01T10:00:00Z", payment_method: "VND_QR" } })).status, 400);
    assert.equal((await req("/orders", { method: "POST", cookie: s1Cookie, ip: "10.3.0.1", body: { listing_id: listingBothId, meetup_spot_id: 4, scheduled_meetup_at: futureIso(), payment_method: "VND_QR" } })).status, 400);
    assert.equal((await req("/orders", { method: "POST", cookie: s2Cookie, ip: "10.3.0.1", body: { listing_id: listingBothId, meetup_spot_id: 4, scheduled_meetup_at: futureIso(), payment_method: "BARTER_1_1" } })).status, 400);

    const tamperVnd = await req("/orders", { method: "POST", cookie: s2Cookie, ip: "10.3.0.1", body: { listing_id: listingBothId, meetup_spot_id: 4, scheduled_meetup_at: futureIso(), payment_method: "VND_QR", client_price: 1000 } });
    assert.equal(tamperVnd.status, 403);
    assert.equal(tamperVnd.data.error.code, "PRICE_TAMPERING_DETECTED");

    const tamperCrd = await req("/orders", { method: "POST", cookie: s2Cookie, ip: "10.3.0.1", body: { listing_id: listingBothId, meetup_spot_id: 4, scheduled_meetup_at: futureIso(), payment_method: "CREDIT_SWAP", amount_credit: 0 } });
    assert.equal(tamperCrd.status, 403);

    const audit = db.prepare("SELECT action, severity FROM audit_logs WHERE action='PRICE_TAMPER_ATTEMPT' ORDER BY id DESC LIMIT 1").get();
    assert.equal(audit?.severity, "CRITICAL");
    assert.equal(db.prepare("SELECT status FROM listings WHERE id=?").get(listingBothId).status, "ACTIVE");
    return `BadTime=400, SelfBuy=400, WrongMethod=400, PriceTamper=403(CRITICAL audit saved, listing still ACTIVE)`;
  });

  let orderQr1 = null;
  let orderQr1BuyerCookie = "";
  let orderQr1OutsiderCookie = "";

  await runCase("ORD-02", "Atomic quantity=1 race condition: parallel HS2 vs HS3 -> 1 wins (201), 1 gets 409 conflict (C3)", async () => {
    const [r2, r3] = await Promise.all([
      req("/orders", { method: "POST", cookie: s2Cookie, ip: "10.3.0.2", body: { listing_id: listingBothId, meetup_spot_id: 4, scheduled_meetup_at: nearMeetupIso(), payment_method: "VND_QR", session_id: `sess_${STAMP}`, utm_source: "facebook", utm_medium: "social" } }),
      req("/orders", { method: "POST", cookie: s3Cookie, ip: "10.3.0.3", body: { listing_id: listingBothId, meetup_spot_id: 4, scheduled_meetup_at: nearMeetupIso(), payment_method: "VND_QR" } }),
    ]);
    assert.deepEqual([r2.status, r3.status].sort(), [201, 409]);
    const winner = r2.status === 201 ? r2 : r3;
    const loser = r2.status === 201 ? r3 : r2;
    orderQr1 = winner.data.data.order;
    orderQr1BuyerCookie = r2.status === 201 ? s2Cookie : s3Cookie;
    orderQr1OutsiderCookie = r2.status === 201 ? s3Cookie : s2Cookie;

    assert.equal(loser.data.error.code, "STOCK_RACE_CONFLICT");
    assert.ok(Array.isArray(loser.data.error.details.alternative_listings));
    assert.equal(db.prepare("SELECT status FROM listings WHERE id=?").get(listingBothId).status, "RESERVED");
    return `Winner=${orderQr1.order_code} (buyer_id=${orderQr1.buyer_id}), Loser=409(STOCK_RACE_CONFLICT), Listing=${listingBothId} now RESERVED`;
  });

  await runCase("ORD-03", "VND_QR Pay First -> HMAC Attack x2 + Amount Tamper (403) -> Valid Sandbox -> Idempotent Replay -> Seller Confirm (C2,C4,C5,C6)", async () => {
    // IDOR kiem tra quyen rieng tu don hang
    assert.equal((await req(`/orders/${orderQr1.id}`, { cookie: orderQr1OutsiderCookie, ip: "10.3.0.4" })).status, 403);
    assert.equal((await req(`/orders/${orderQr1.id}/receipt.pdf`, { cookie: orderQr1OutsiderCookie, ip: "10.3.0.4" })).status, 403);
    assert.equal((await req(`/orders/${orderQr1.id}/receipt.pdf`, { cookie: orderQr1BuyerCookie, ip: "10.3.0.4" })).status, 400); // chua co QR
    assert.equal((await req("/payments/sandbox/simulate", { method: "POST", cookie: orderQr1OutsiderCookie, ip: "10.3.0.4", body: { order_code: orderQr1.order_code } })).status, 403);

    // Order detail khi PENDING phai co vietqr_sandbox & che email
    const preDetail = await req(`/orders/${orderQr1.id}`, { cookie: orderQr1BuyerCookie, ip: "10.3.0.4" });
    assert.equal(preDetail.status, 200);
    assert.ok(preDetail.data.data.vietqr_sandbox);
    assert.ok(preDetail.data.data.order.buyer_email.includes("***@"));
    assert.ok(preDetail.data.data.order.seller_email.includes("***@"));

    // Fake signature 2 lan voi idempotency_key sbx_<code > van phai bi chan 403 va KHONG duoc khoa key that
    for (let i = 1; i <= 2; i++) {
      const badSig = await req("/payments/webhook", { method: "POST", ip: "10.3.0.5", body: { order_code: orderQr1.order_code, gateway_txn_id: `BAD${i}`, amount_vnd: orderQr1.amount_vnd, idempotency_key: `sbx_${orderQr1.order_code}`, signature: "bad_sig_deadbeef00" } });
      assert.equal(badSig.status, 403);
      assert.equal(badSig.data.error.code, "INVALID_HMAC_SIGNATURE");
    }

    // Chu ky that nhung sai amount_vnd -> 403 AMOUNT_MISMATCH
    const tamperWh = { order_code: orderQr1.order_code, gateway_txn_id: "TMPR1", amount_vnd: 1000, idempotency_key: `tmp_${orderQr1.order_code}` };
    tamperWh.signature = signWebhook(tamperWh);
    const tamperWhRes = await req("/payments/webhook", { method: "POST", ip: "10.3.0.5", body: tamperWh });
    assert.equal(tamperWhRes.status, 403);
    assert.equal(tamperWhRes.data.error.code, "AMOUNT_MISMATCH");

    // Gia lap thanh toan hop le -> PAID_ESCROW
    const sbxOk = await req("/payments/sandbox/simulate", { method: "POST", cookie: orderQr1BuyerCookie, ip: "10.3.0.6", body: { order_code: orderQr1.order_code } });
    assert.equal(sbxOk.status, 200);
    assert.equal(sbxOk.data.data.order_status, "PAID_ESCROW");

    // Replay cung idempotency_key -> 200 idempotent=true
    const dupWh = { order_code: orderQr1.order_code, gateway_txn_id: "SBX_REPLAY", amount_vnd: orderQr1.amount_vnd, idempotency_key: `sbx_${orderQr1.order_code}` };
    dupWh.signature = signWebhook(dupWh);
    const replayOk = await req("/payments/webhook", { method: "POST", ip: "10.3.0.6", body: dupWh });
    assert.equal(replayOk.status, 200);
    assert.equal(replayOk.data.data.idempotent, true);

    // Confirm: IDOR chan, HS1 (seller) ok -> MEETUP_SCHEDULED + handover_qr_token
    assert.equal((await req(`/orders/${orderQr1.id}/confirm`, { method: "PATCH", cookie: orderQr1BuyerCookie, ip: "10.3.0.7" })).status, 403);
    const confOk = await req(`/orders/${orderQr1.id}/confirm`, { method: "PATCH", cookie: s1Cookie, ip: "10.3.0.7" });
    assert.equal(confOk.status, 200);
    assert.equal(confOk.data.data.status, "MEETUP_SCHEDULED");
    assert.ok(confOk.data.data.handover_qr_token.includes("."));
    orderQr1.handover_qr_token = confOk.data.data.handover_qr_token;
    return `HMAC attacks blocked(403), TamperAmount=403, SandboxPaid=PAID_ESCROW, Replay=idempotent, SellerConfirm=MEETUP_SCHEDULED`;
  });

  await runCase("ORD-04", "Seller-only QR Token & PDF + Invalid QR blocked (403) + Valid QR Handover -> COMPLETED + Review + Events (C7,C8,C1,D1,D2)", async () => {
    // Buyer khong duoc thay handover_qr_token qua GET /orders/:id hoac GET /orders
    const buyerDetail = await req(`/orders/${orderQr1.id}`, { cookie: orderQr1BuyerCookie, ip: "10.3.0.8" });
    assert.equal(buyerDetail.data.data.order.handover_qr_token, null);
    assert.equal(buyerDetail.data.data.order.has_handover_qr, true);
    const buyerList = await req("/orders?role=buyer", { cookie: orderQr1BuyerCookie, ip: "10.3.0.8" });
    const listedOrd = buyerList.data.data.find((o) => o.id === orderQr1.id);
    assert.equal(listedOrd.handover_qr_token, null);
    assert.equal(listedOrd.has_handover_qr, true);
    // Seller duoc xem handover_qr_token
    const sellerDetail = await req(`/orders/${orderQr1.id}`, { cookie: s1Cookie, ip: "10.3.0.8" });
    assert.equal(sellerDetail.data.data.order.handover_qr_token, orderQr1.handover_qr_token);

    // PDF cua Buyer KHONG nhung anh QR (kích thuoc nho hon ban PDF co anh QR cua Seller)
    const pdf = await req(`/orders/${orderQr1.id}/receipt.pdf`, { cookie: orderQr1BuyerCookie, ip: "10.3.0.8" });
    const sellerPdf = await req(`/orders/${orderQr1.id}/receipt.pdf`, { cookie: s1Cookie, ip: "10.3.0.8" });
    assert.equal(pdf.status, 200);
    assert.equal(sellerPdf.status, 200);
    assert.equal(pdf.pdfHeader, "%PDF-");
    assert.equal(sellerPdf.pdfHeader, "%PDF-");
    assert.ok(pdf.pdfSize > 2000);
    assert.ok(sellerPdf.pdfSize > pdf.pdfSize + 1000, "Seller PDF with QR image should exceed Buyer receipt PDF size");

    // Quet QR gia / nguoi khac quet -> 403
    assert.equal((await req(`/orders/${orderQr1.id}/handover-verify`, { method: "POST", cookie: orderQr1OutsiderCookie, ip: "10.3.0.8", body: { qr_token: orderQr1.handover_qr_token } })).status, 403);
    assert.equal((await req(`/orders/${orderQr1.id}/handover-verify`, { method: "POST", cookie: orderQr1BuyerCookie, ip: "10.3.0.8", body: { qr_token: "ZmFrZS5wYXlsb2Fk.deadbeef0123456789" } })).status, 403);

    // Buyer quet QR chuan -> COMPLETED + Listing SOLD
    const hoOk = await req(`/orders/${orderQr1.id}/handover-verify`, { method: "POST", cookie: orderQr1BuyerCookie, ip: "10.3.0.8", body: { qr_token: orderQr1.handover_qr_token } });
    assert.equal(hoOk.status, 200);
    assert.equal(hoOk.data.data.status, "COMPLETED");
    assert.equal(hoOk.data.data.can_review, true);
    assert.equal(db.prepare("SELECT status FROM listings WHERE id=?").get(listingBothId).status, "SOLD");

    // Danh sach don (C1)
    const listDone = await req("/orders?role=buyer&status=COMPLETED", { cookie: orderQr1BuyerCookie, ip: "10.3.0.8" });
    assert.equal(listDone.status, 200);
    assert.ok(listDone.data.data.some((o) => o.id === orderQr1.id));

    // Review (D1) + chan trung review (409)
    const rev1 = await req("/reviews", { method: "POST", cookie: orderQr1BuyerCookie, ip: "10.3.0.9", body: { order_id: orderQr1.id, csat_score: 5, nps_score: 10, comment: "Giao sách chuẩn đẹp." } });
    assert.equal(rev1.status, 201);
    assert.equal((await req("/reviews", { method: "POST", cookie: orderQr1BuyerCookie, ip: "10.3.0.9", body: { order_id: orderQr1.id, csat_score: 5, nps_score: 10 } })).status, 409);

    // Funnel Events (D2)
    assert.equal((await req("/events", { method: "POST", ip: "10.3.0.9", body: { session_id: `sess_${STAMP}`, event_type: "purchase", listing_id: listingBothId, course_id: 16, utm_source: "facebook", utm_medium: "social", device_type: "mobile" } })).status, 201);
    assert.equal((await req("/events", { method: "POST", ip: "10.3.0.9", body: { session_id: `sess_${STAMP}`, event_type: "product_view", listing_id: 999999, device_type: "desktop" } })).status, 400);

    return `PDF=${pdf.pdfSize}B(${pdf.pdfHeader}), FakeQR=403, ValidQR=COMPLETED(listing->SOLD), Review=201(dup=409), Event=201`;
  });

  await runCase("ORD-05", "VND_QR Reverse Branch + 30m Handover Window Guard (Early 400 -> In-window 200 COMPLETED) (C4,C6,C8)", async () => {
    // 1. Don hen xa 24h phai chan xac nhan som (400 HANDOVER_TOO_EARLY) & chan NoShow som (400 NOSHOW_TOO_EARLY)
    const farLst = await req("/listings", { method: "POST", cookie: s2Cookie, ip: "10.3.0.10", body: { course_id: 16, preferred_spot_id: 2, title: `Early Window Guard ${STAMP}`, category: "TEXTBOOK", condition_percent: 90, trade_mode: "VND", price_vnd: 50000 } });
    assert.equal(farLst.status, 201);
    const farOrd = await req("/orders", { method: "POST", cookie: s3Cookie, ip: "10.3.0.10", body: { listing_id: farLst.data.data.listing.id, meetup_spot_id: 2, scheduled_meetup_at: futureIso(24), payment_method: "VND_CASH_MEETUP" } });
    assert.equal(farOrd.status, 201);
    const farConf = await req(`/orders/${farOrd.data.data.order.id}/confirm`, { method: "PATCH", cookie: s2Cookie, ip: "10.3.0.10" });
    const earlyHo = await req(`/orders/${farOrd.data.data.order.id}/handover-verify`, { method: "POST", cookie: s3Cookie, ip: "10.3.0.10", body: { qr_token: farConf.data.data.handover_qr_token } });
    assert.equal(earlyHo.status, 400);
    assert.equal(earlyHo.data.error.code, "HANDOVER_TOO_EARLY");
    const earlyNs = await req(`/orders/${farOrd.data.data.order.id}/cancel-noshow`, { method: "POST", cookie: s3Cookie, ip: "10.3.0.10", body: { offender_role: "SELLER" } });
    assert.equal(earlyNs.status, 400);
    assert.equal(earlyNs.data.error.code, "NOSHOW_TOO_EARLY");
    const earlyDisp = await req(`/orders/${farOrd.data.data.order.id}/dispute`, { method: "POST", cookie: s3Cookie, ip: "10.3.0.10", body: { reason_note: "Khieu nai som truoc 3 ngay" } });
    assert.equal(earlyDisp.status, 400);
    assert.equal(earlyDisp.data.error.code, "DISPUTE_TOO_EARLY");

    // 2. Don trong cua so 30 phut: Reverse Branch
    const oRes = await req("/orders", { method: "POST", cookie: s2Cookie, ip: "10.3.0.10", body: { listing_id: listingVnd2Id, meetup_spot_id: 2, scheduled_meetup_at: nearMeetupIso(), payment_method: "VND_QR" } });
    assert.equal(oRes.status, 201);
    const oid = oRes.data.data.order.id;
    const oCode = oRes.data.data.order.order_code;

    // Seller confirm truoc -> CONFIRMED (chua thanh toan nen chua co QR)
    const c1 = await req(`/orders/${oid}/confirm`, { method: "PATCH", cookie: s1Cookie, ip: "10.3.0.10" });
    assert.equal(c1.status, 200);
    assert.equal(c1.data.data.status, "CONFIRMED");

    // Buyer thanh toan -> nhay thang sang MEETUP_SCHEDULED nhung KHONG tra handover_qr_token cho Buyer!
    const pOk = await req("/payments/sandbox/simulate", { method: "POST", cookie: s2Cookie, ip: "10.3.0.10", body: { order_code: oCode } });
    assert.equal(pOk.status, 200);
    assert.equal(pOk.data.data.order_status, "MEETUP_SCHEDULED");
    assert.equal(pOk.data.data.handover_qr_token, undefined);
    assert.equal(pOk.data.data.has_handover_qr, true);

    // Seller lay QR token cua minh de dua Buyer quet
    const sView = await req(`/orders/${oid}`, { cookie: s1Cookie, ip: "10.3.0.10" });
    const qrTok = sView.data.data.order.handover_qr_token;
    assert.ok(qrTok);

    const hOk = await req(`/orders/${oid}/handover-verify`, { method: "POST", cookie: s2Cookie, ip: "10.3.0.10", body: { qr_token: qrTok } });
    assert.equal(hOk.status, 200);
    assert.equal(hOk.data.data.status, "COMPLETED");
    return `${oCode}: Early blocked(400), Sandbox hid QR from Buyer, Completed via Seller QR`;
  });

  await runCase("ORD-06", "VND_CASH_MEETUP & BARTER_1_1 end-to-end happy flows (C3,C4,C7,C8)", async () => {
    // Cash meetup tren listingCashId (HS1 -> HS2)
    const cashOrd = await req("/orders", { method: "POST", cookie: s2Cookie, ip: "10.3.0.11", body: { listing_id: listingCashId, meetup_spot_id: 3, scheduled_meetup_at: nearMeetupIso(), payment_method: "VND_CASH_MEETUP" } });
    assert.equal(cashOrd.status, 201);
    const cashConf = await req(`/orders/${cashOrd.data.data.order.id}/confirm`, { method: "PATCH", cookie: s1Cookie, ip: "10.3.0.11" });
    assert.equal(cashConf.data.data.status, "MEETUP_SCHEDULED");
    const cashPdf = await req(`/orders/${cashOrd.data.data.order.id}/receipt.pdf`, { cookie: s2Cookie, ip: "10.3.0.11" });
    assert.equal(cashPdf.pdfHeader, "%PDF-");
    const cashDone = await req(`/orders/${cashOrd.data.data.order.id}/handover-verify`, { method: "POST", cookie: s2Cookie, ip: "10.3.0.11", body: { qr_token: cashConf.data.data.handover_qr_token } });
    assert.equal(cashDone.data.data.status, "COMPLETED");

    // Barter 1-1 tren listingBarterId (freshSv1 -> freshSv2)
    const barOrd = await req("/orders", { method: "POST", cookie: freshSv2Cookie, ip: "10.3.0.11", body: { listing_id: listingBarterId, meetup_spot_id: 5, scheduled_meetup_at: nearMeetupIso(), payment_method: "BARTER_1_1" } });
    assert.equal(barOrd.status, 201);
    assert.equal(barOrd.data.data.order.amount_vnd, 0);
    assert.equal(barOrd.data.data.order.amount_credit, 0);
    const barConf = await req(`/orders/${barOrd.data.data.order.id}/confirm`, { method: "PATCH", cookie: freshSv1Cookie, ip: "10.3.0.11" });
    assert.equal(barConf.data.data.status, "MEETUP_SCHEDULED");
    const barDone = await req(`/orders/${barOrd.data.data.order.id}/handover-verify`, { method: "POST", cookie: freshSv2Cookie, ip: "10.3.0.11", body: { qr_token: barConf.data.data.handover_qr_token } });
    assert.equal(barDone.data.data.status, "COMPLETED");
    return `Cash(${cashOrd.data.data.order.order_code}) & Barter(${barOrd.data.data.order.order_code}) both reached COMPLETED`;
  });

  await runCase("ORD-07", "VND_QR 15-minute TTL Expiry auto-cancels & reopens listing to ACTIVE", async () => {
    const tmpVndListing = await req("/listings", { method: "POST", cookie: s2Cookie, ip: "10.3.0.12", body: { course_id: 16, preferred_spot_id: 4, title: `Sách Test 15m TTL ${STAMP}`, category: "TEXTBOOK", condition_percent: 90, trade_mode: "VND", price_vnd: 55000 } });
    assert.equal(tmpVndListing.status, 201);
    const lid = tmpVndListing.data.data.listing.id;

    const o = await req("/orders", { method: "POST", cookie: s3Cookie, ip: "10.3.0.12", body: { listing_id: lid, meetup_spot_id: 4, scheduled_meetup_at: futureIso(), payment_method: "VND_QR" } });
    assert.equal(o.status, 201);
    const oid = o.data.data.order.id;

    // Gia lap da troi qua 15 phut
    db.prepare("UPDATE orders SET expires_at = '2020-01-01T00:00:00Z' WHERE id = ?").run(oid);
    const expiredCount = expireOverdueVietQrOrders(db);
    assert.ok(expiredCount >= 1);

    const ordRow = db.prepare("SELECT status, cancel_reason FROM orders WHERE id = ?").get(oid);
    const lstRow = db.prepare("SELECT status FROM listings WHERE id = ?").get(lid);
    const payRow = db.prepare("SELECT status FROM payment_transactions WHERE order_id = ?").get(oid);
    assert.equal(ordRow.status, "CANCELLED");
    assert.equal(ordRow.cancel_reason, "EXPIRED_PAYMENT");
    assert.equal(lstRow.status, "ACTIVE");
    assert.equal(payRow.status, "FAILED");
    return `Order#${oid} -> CANCELLED(EXPIRED_PAYMENT), Payment=FAILED, Listing#${lid} reopened ACTIVE`;
  });

  await runCase("ORD-08", "NO_SHOW Penalty (-15 trust_score) & Auto-Refund for both CREDIT_SWAP and VND_QR (C9)", async () => {
    // Case A: CREDIT_SWAP Seller NO_SHOW -> refund credit to buyer (freshSv2), penalize freshSv1 -15
    const crOrd = await req("/orders", { method: "POST", cookie: freshSv2Cookie, ip: "10.3.0.13", body: { listing_id: listingCreditId, meetup_spot_id: 4, scheduled_meetup_at: soonIso(200), payment_method: "CREDIT_SWAP" } });
    assert.equal(crOrd.status, 201);
    const crId = crOrd.data.data.order.id;
    assert.equal((await req("/auth/me", { cookie: freshSv2Cookie, ip: "10.3.0.13" })).data.data.user.credit_balance, 2); // 5 - 3
    assert.equal((await req(`/orders/${crId}/confirm`, { method: "PATCH", cookie: freshSv1Cookie, ip: "10.3.0.13" })).status, 200);

    // Tu bao chinh minh vi pham phai bi chan 400
    assert.equal((await req(`/orders/${crId}/cancel-noshow`, { method: "POST", cookie: freshSv2Cookie, ip: "10.3.0.13", body: { offender_role: "BUYER", note: "Self" } })).status, 400);
    await sleep(250);

    const ns1 = await req(`/orders/${crId}/cancel-noshow`, { method: "POST", cookie: freshSv2Cookie, ip: "10.3.0.13", body: { offender_role: "SELLER", note: "Người bán không tới điểm hẹn" } });
    assert.equal(ns1.status, 200);
    assert.equal(ns1.data.data.cancel_reason, "NO_SHOW");
    assert.equal((await req("/auth/me", { cookie: freshSv2Cookie, ip: "10.3.0.13" })).data.data.user.credit_balance, 5);
    assert.equal((await req("/auth/me", { cookie: freshSv1Cookie, ip: "10.3.0.13" })).data.data.user.trust_score, 85);

    // Case B: VND_QR Buyer NO_SHOW after PAID_ESCROW -> VietQR status REFUNDED, penalize buyer (freshSv2) -15
    const vLst = await req("/listings", { method: "POST", cookie: freshSv1Cookie, ip: "10.3.0.13", body: { course_id: 16, preferred_spot_id: 6, title: `Sách Test NoShow QR ${STAMP}`, category: "TEXTBOOK", condition_percent: 88, trade_mode: "VND", price_vnd: 65000 } });
    assert.equal(vLst.status, 201);
    const vId = vLst.data.data.listing.id;
    const vOrd = await req("/orders", { method: "POST", cookie: freshSv2Cookie, ip: "10.3.0.13", body: { listing_id: vId, meetup_spot_id: 6, scheduled_meetup_at: soonIso(200), payment_method: "VND_QR" } });
    assert.equal(vOrd.status, 201);
    const vOid = vOrd.data.data.order.id;
    assert.equal((await req("/payments/sandbox/simulate", { method: "POST", cookie: freshSv2Cookie, ip: "10.3.0.13", body: { order_code: vOrd.data.data.order.order_code } })).status, 200);
    assert.equal((await req(`/orders/${vOid}/confirm`, { method: "PATCH", cookie: freshSv1Cookie, ip: "10.3.0.13" })).status, 200);
    await sleep(250);
    const ns2 = await req(`/orders/${vOid}/cancel-noshow`, { method: "POST", cookie: freshSv1Cookie, ip: "10.3.0.13", body: { offender_role: "BUYER", note: "Người mua bùng kèo" } });
    assert.equal(ns2.status, 200);

    const txnAfter = db.prepare("SELECT status, raw_payload_json FROM payment_transactions WHERE order_id = ?").get(vOid);
    assert.equal(txnAfter.status, "REFUNDED");
    assert.equal(JSON.parse(txnAfter.raw_payload_json).refund_reason, "NO_SHOW");
    assert.equal((await req("/auth/me", { cookie: freshSv2Cookie, ip: "10.3.0.13" })).data.data.user.trust_score, 85);
    assert.equal(db.prepare("SELECT status FROM listings WHERE id = ?").get(vId).status, "ACTIVE");
    return `CREDIT_SWAP NoShow refunded(+3) & trust 100->85; VND_QR NoShow marked REFUNDED & trust 100->85 & listings reopened ACTIVE`;
  });

  await runCase("ORD-09", "CREDIT_SWAP full happy path: ESCROW_LOCK(-3) -> Handover QR -> COMPLETED + RELEASE(+3 to Seller)", async () => {
    const sellerBefore = (await req("/auth/me", { cookie: freshSv1Cookie, ip: "10.3.0.14" })).data.data.user.credit_balance;
    const buyerBefore = (await req("/auth/me", { cookie: freshSv2Cookie, ip: "10.3.0.14" })).data.data.user.credit_balance;

    const cOrd = await req("/orders", { method: "POST", cookie: freshSv2Cookie, ip: "10.3.0.14", body: { listing_id: listingCreditId, meetup_spot_id: 4, scheduled_meetup_at: nearMeetupIso(), payment_method: "CREDIT_SWAP" } });
    assert.equal(cOrd.status, 201);
    assert.equal(cOrd.data.data.order.status, "PAID_ESCROW");
    const oid = cOrd.data.data.order.id;

    assert.equal((await req("/auth/me", { cookie: freshSv2Cookie, ip: "10.3.0.14" })).data.data.user.credit_balance, buyerBefore - 3);
    assert.equal((await req("/auth/me", { cookie: freshSv1Cookie, ip: "10.3.0.14" })).data.data.user.credit_balance, sellerBefore);

    const conf = await req(`/orders/${oid}/confirm`, { method: "PATCH", cookie: freshSv1Cookie, ip: "10.3.0.14" });
    assert.equal(conf.data.data.status, "MEETUP_SCHEDULED");
    const done = await req(`/orders/${oid}/handover-verify`, { method: "POST", cookie: freshSv2Cookie, ip: "10.3.0.14", body: { qr_token: conf.data.data.handover_qr_token } });
    assert.equal(done.data.data.status, "COMPLETED");

    const sellerAfter = (await req("/auth/me", { cookie: freshSv1Cookie, ip: "10.3.0.14" })).data.data.user.credit_balance;
    assert.equal(sellerAfter, sellerBefore + 3);
    assert.equal(db.prepare("SELECT status FROM listings WHERE id = ?").get(listingCreditId).status, "SOLD");
    return `${cOrd.data.data.order.order_code}: Buyer(${buyerBefore}->${buyerBefore - 3}), Seller(${sellerBefore}->${sellerAfter} via RELEASE ledger)`;
  });

  // ============================================================================
  // SUITE 4: COMPLETE ADMIN FLOWS (RBAC, MODERATION, DISPUTE, HIDE+REFUND, BI)
  // ============================================================================
  startSuite("4. Admin Account (quachtailoi999@gmail.com) RBAC, Moderation, Dispute & Analytics BI (E1-E6)");

  await runCase("ADM-01", "Verify RBAC isolation: guest (401) and student HS1/HS2 (403) blocked from Admin & BI routes", async () => {
    for (const ep of ["/admin/moderation", "/analytics/overview", "/analytics/charts", "/analytics/drilldown?type=faculty&key=FIT"]) {
      assert.equal((await req(ep, { ip: "10.4.0.1" })).status, 401);
      assert.equal((await req(ep, { cookie: s1Cookie, ip: "10.4.0.1" })).status, 403);
      assert.equal((await req(ep, { cookie: s2Cookie, ip: "10.4.0.1" })).status, 403);
    }
    assert.equal((await req("/admin/listings/1/hide", { method: "PATCH", cookie: s1Cookie, ip: "10.4.0.1", body: { reason: "Hack" } })).status, 403);
    assert.equal((await req("/admin/orders/1/resolve", { method: "PATCH", cookie: s2Cookie, ip: "10.4.0.1", body: { decision: "REFUND_TO_BUYER", note: "Hack" } })).status, 403);
    return `All Admin & Analytics routes strictly enforce 401(guest) and 403(student HS1/HS2)`;
  });

  await runCase("ADM-02", "GET /admin/moderation queue (E1) + Buyer open dispute -> Admin resolve BOTH decisions (E3)", async () => {
    const qInitial = await req("/admin/moderation", { cookie: adminCookie, ip: "10.4.0.2" });
    assert.equal(qInitial.status, 200);
    assert.ok(qInitial.data.data.disputed_orders.length >= 2); // 2 seeded disputes w20
    assert.ok(qInitial.data.data.listings_for_review.length > 0);

    // Tao 2 don tranh chap moi (1 CREDIT_SWAP -> REFUND_TO_BUYER, 1 VND_QR -> COMPLETE_TO_SELLER)
    const dLst1 = await req("/listings", { method: "POST", cookie: s3Cookie, ip: "10.4.0.2", body: { course_id: 16, preferred_spot_id: 4, title: `Dispute Credit Test ${STAMP}`, category: "TEXTBOOK", condition_percent: 90, trade_mode: "CREDIT", price_credit: 2 } });
    const dOrd1 = await req("/orders", { method: "POST", cookie: s2Cookie, ip: "10.4.0.2", body: { listing_id: dLst1.data.data.listing.id, meetup_spot_id: 4, scheduled_meetup_at: nearMeetupIso(), payment_method: "CREDIT_SWAP" } });
    const do1 = dOrd1.data.data.order.id;
    assert.equal((await req(`/orders/${do1}/confirm`, { method: "PATCH", cookie: s3Cookie, ip: "10.4.0.2" })).status, 200);
    // Thu khieu nai ly do < 5 ky tu -> 400
    assert.equal((await req(`/orders/${do1}/dispute`, { method: "POST", cookie: s2Cookie, ip: "10.4.0.2", body: { reason_note: "abc" } })).status, 400);
    const disp1 = await req(`/orders/${do1}/dispute`, { method: "POST", cookie: s2Cookie, ip: "10.4.0.2", body: { reason_note: "Sách thiếu 15 trang chương 4." } });
    assert.equal(disp1.data.data.status, "DISPUTED");

    const qWithNew = await req("/admin/moderation", { cookie: adminCookie, ip: "10.4.0.2" });
    assert.ok(qWithNew.data.data.disputed_orders.some((d) => d.id === do1));

    // Decision 1: REFUND_TO_BUYER -> CREDIT hoan ve HS2, tin mo lai ACTIVE
    const hs2BeforeRefund = (await req("/auth/me", { cookie: s2Cookie, ip: "10.4.0.2" })).data.data.user.credit_balance;
    const resRefund = await req(`/admin/orders/${do1}/resolve`, { method: "PATCH", cookie: adminCookie, ip: "10.4.0.2", body: { decision: "REFUND_TO_BUYER", note: "Xác minh thiếu trang, hoàn Credit" } });
    assert.equal(resRefund.status, 200);
    assert.equal((await req("/auth/me", { cookie: s2Cookie, ip: "10.4.0.2" })).data.data.user.credit_balance, hs2BeforeRefund + 2);
    assert.equal(db.prepare("SELECT status FROM listings WHERE id=?").get(dLst1.data.data.listing.id).status, "ACTIVE");
    // Phan xu lai don da xu -> 400 NOT_DISPUTED
    assert.equal((await req(`/admin/orders/${do1}/resolve`, { method: "PATCH", cookie: adminCookie, ip: "10.4.0.2", body: { decision: "COMPLETE_TO_SELLER", note: "Retry" } })).status, 400);

    // Decision 2: COMPLETE_TO_SELLER tren tin VND_QR tranh chap
    const dLst2 = await req("/listings", { method: "POST", cookie: s3Cookie, ip: "10.4.0.2", body: { course_id: 16, preferred_spot_id: 2, title: `Dispute SellerWin Test ${STAMP}`, category: "TEXTBOOK", condition_percent: 90, trade_mode: "VND", price_vnd: 40000 } });
    const dOrd2 = await req("/orders", { method: "POST", cookie: s2Cookie, ip: "10.4.0.2", body: { listing_id: dLst2.data.data.listing.id, meetup_spot_id: 2, scheduled_meetup_at: nearMeetupIso(), payment_method: "VND_QR" } });
    const do2 = dOrd2.data.data.order.id;
    assert.equal((await req("/payments/sandbox/simulate", { method: "POST", cookie: s2Cookie, ip: "10.4.0.2", body: { order_code: dOrd2.data.data.order.order_code } })).status, 200);
    assert.equal((await req(`/orders/${do2}/confirm`, { method: "PATCH", cookie: s3Cookie, ip: "10.4.0.2" })).status, 200);
    assert.equal((await req(`/orders/${do2}/dispute`, { method: "POST", cookie: s2Cookie, ip: "10.4.0.2", body: { reason_note: "Khiếu nại thử để Admin chốt về người bán." } })).status, 200);

    const resSeller = await req(`/admin/orders/${do2}/resolve`, { method: "PATCH", cookie: adminCookie, ip: "10.4.0.2", body: { decision: "COMPLETE_TO_SELLER", note: "Sách đúng mô tả, chốt hoàn tất" } });
    assert.equal(resSeller.status, 200);
    assert.equal(db.prepare("SELECT status FROM orders WHERE id=?").get(do2).status, "COMPLETED");
    assert.equal(db.prepare("SELECT status FROM listings WHERE id=?").get(dLst2.data.data.listing.id).status, "SOLD");
    return `SeededDisputes=${qInitial.data.data.disputed_orders.length}; Tested REFUND_TO_BUYER(+2 credit, listing->ACTIVE) & COMPLETE_TO_SELLER(order->COMPLETED, listing->SOLD)`;
  });

  await runCase("ADM-03", "PATCH /admin/listings/:id/hide auto-cancels open VND_QR & CREDIT_SWAP escrow + auto-refunds (E2)", async () => {
    // 1. Listing co don VND_QR dang PAID_ESCROW -> Admin hide -> CANCELLED(ADMIN_HIDDEN) + VietQR REFUNDED + public slug 404
    const lVnd = await req("/listings", { method: "POST", cookie: s3Cookie, ip: "10.4.0.3", body: { course_id: 16, preferred_spot_id: 1, title: `Vi Pham QR Escrow ${STAMP}`, category: "TEXTBOOK", condition_percent: 80, trade_mode: "VND", price_vnd: 50000 } });
    const lVndObj = lVnd.data.data.listing;
    const oVnd = await req("/orders", { method: "POST", cookie: s2Cookie, ip: "10.4.0.3", body: { listing_id: lVndObj.id, meetup_spot_id: 1, scheduled_meetup_at: futureIso(), payment_method: "VND_QR" } });
    const oVndId = oVnd.data.data.order.id;
    assert.equal((await req("/payments/sandbox/simulate", { method: "POST", cookie: s2Cookie, ip: "10.4.0.3", body: { order_code: oVnd.data.data.order.order_code } })).status, 200);

    const hideVnd = await req(`/admin/listings/${lVndObj.id}/hide`, { method: "PATCH", cookie: adminCookie, ip: "10.4.0.3", body: { reason: "Vi phạm bản quyền tài liệu" } });
    assert.equal(hideVnd.status, 200);
    assert.equal(hideVnd.data.data.status, "HIDDEN");
    assert.equal(hideVnd.data.data.cancelled_orders, 1);
    assert.equal(db.prepare("SELECT status, cancel_reason FROM orders WHERE id=?").get(oVndId).cancel_reason, "ADMIN_HIDDEN");
    assert.equal(db.prepare("SELECT status FROM payment_transactions WHERE order_id=?").get(oVndId).status, "REFUNDED");
    assert.equal((await req(`/listings/${lVndObj.slug}`, { ip: "10.4.0.3" })).status, 404);

    // 2. Listing co don CREDIT_SWAP dang PAID_ESCROW -> Admin hide -> CANCELLED(ADMIN_HIDDEN) + hoan Credit ve HS2
    const lCrd = await req("/listings", { method: "POST", cookie: freshSv2Cookie, ip: "10.4.0.3", body: { course_id: 16, preferred_spot_id: 4, title: `Vi Pham Credit Escrow ${STAMP}`, category: "NOTES", condition_percent: 80, trade_mode: "CREDIT", price_credit: 2 } });
    const lCrdObj = lCrd.data.data.listing;
    const hs2Before = (await req("/auth/me", { cookie: s2Cookie, ip: "10.4.0.3" })).data.data.user.credit_balance;
    const oCrd = await req("/orders", { method: "POST", cookie: s2Cookie, ip: "10.4.0.3", body: { listing_id: lCrdObj.id, meetup_spot_id: 4, scheduled_meetup_at: futureIso(), payment_method: "CREDIT_SWAP" } });
    assert.equal((await req("/auth/me", { cookie: s2Cookie, ip: "10.4.0.3" })).data.data.user.credit_balance, hs2Before - 2);

    const hideCrd = await req(`/admin/listings/${lCrdObj.id}/hide`, { method: "PATCH", cookie: adminCookie, ip: "10.4.0.3", body: { reason: "Gỡ tin rác" } });
    assert.equal(hideCrd.status, 200);
    assert.equal(hideCrd.data.data.cancelled_orders, 1);
    assert.equal((await req("/auth/me", { cookie: s2Cookie, ip: "10.4.0.3" })).data.data.user.credit_balance, hs2Before);
    assert.equal((await req("/admin/listings/999999/hide", { method: "PATCH", cookie: adminCookie, ip: "10.4.0.3", body: { reason: "Missing" } })).status, 404);
    return `Hid VND_QR listing(#${lVndObj.id}) -> order ADMIN_HIDDEN & REFUNDED; Hid CREDIT_SWAP listing(#${lCrdObj.id}) -> +2 credit refunded`;
  });

  await runCase("ADM-04", "Admin Analytics BI Overview (15 KPIs), 5 Charts & Cross-Filters + NaN guards (E4,E5)", async () => {
    const ovDefault = await req("/analytics/overview", { cookie: adminCookie, ip: "10.4.0.4" });
    assert.equal(ovDefault.status, 200);
    const kpis = ovDefault.data.data;
    const expectedKeys = ["net_revenue_vnd", "credit_volume", "aov_vnd", "conversion_rate", "repeat_purchase_rate", "k_factor", "abandonment_rate", "payment_success_rate", "order_cycle_hours", "meetup_success_rate", "p95_latency_ms", "error_rate", "csat_avg", "nps_score", "dispute_rate"];
    for (const k of expectedKeys) assert.ok(typeof kpis[k] === "number" && Number.isFinite(kpis[k]), `Invalid KPI ${k}`);

    const ovCross = await req("/analytics/overview?weekFrom=1&weekTo=20&facultyId=1&category=TEXTBOOK&paymentMethod=VND_QR&utmSource=facebook", { cookie: adminCookie, ip: "10.4.0.4" });
    assert.equal(ovCross.status, 200);
    const ovNan = await req("/analytics/overview?weekFrom=abc&weekTo=xyz&facultyId=bad", { cookie: adminCookie, ip: "10.4.0.4" });
    assert.equal(ovNan.status, 200);

    const charts = await req("/analytics/charts?weekFrom=1&weekTo=20&facultyId=1", { cookie: adminCookie, ip: "10.4.0.4" });
    assert.equal(charts.status, 200);
    const ch = charts.data.data;
    assert.equal(ch.heatmap_20w.weeks.length, 20);
    assert.equal(ch.heatmap_20w.courses.length, 30);
    assert.equal(ch.network_graph_faculties.nodes.length, 5);
    assert.equal(ch.meetup_spots_stats.length, 7);
    assert.equal(ch.funnel_and_timeseries.funnel.length, 5);
    assert.ok(ch.security_audit.summary.length > 0);
    assert.ok(ch.security_audit.recent_logs.length > 0);
    return `15 KPIs valid (NetRev=${kpis.net_revenue_vnd} VND, CreditVol=${kpis.credit_volume}, CSAT=${kpis.csat_avg}, NPS=${kpis.nps_score}), 5 BI charts verified`;
  });

  await runCase("ADM-05", "Admin Analytics Drilldown across course, spot, faculty (ID & code), audit & invalid guard (E6)", async () => {
    const dCourse = await req("/analytics/drilldown?type=course&key=ECOM430984&week=W20", { cookie: adminCookie, ip: "10.4.0.5" });
    const dSpot = await req("/analytics/drilldown?type=spot&key=LIB_ZONE_A", { cookie: adminCookie, ip: "10.4.0.5" });
    const dFacCode = await req("/analytics/drilldown?type=faculty&key=FIT", { cookie: adminCookie, ip: "10.4.0.5" });
    const dFacId = await req("/analytics/drilldown?type=faculty&key=1", { cookie: adminCookie, ip: "10.4.0.5" });
    const dAudit = await req("/analytics/drilldown?type=audit&key=PRICE_TAMPER_ATTEMPT", { cookie: adminCookie, ip: "10.4.0.5" });
    const dBad = await req("/analytics/drilldown?type=invalid_dim&key=X", { cookie: adminCookie, ip: "10.4.0.5" });

    assert.equal(dCourse.status, 200);
    assert.equal(dSpot.status, 200);
    assert.equal(dFacCode.status, 200);
    assert.equal(dFacId.status, 200);
    assert.equal(dAudit.status, 200);
    assert.ok(dCourse.data.data.length > 0);
    assert.ok(dSpot.data.data.length > 0);
    assert.ok(dFacCode.data.data.length > 0);
    assert.ok(dFacId.data.data.length > 0);
    assert.ok(dAudit.data.data.length > 0);
    assert.equal(dBad.status, 400);
    return `Drilldown counts: course=${dCourse.data.data.length}, spot(LIB_ZONE_A)=${dSpot.data.data.length}, faculty(FIT)=${dFacCode.data.data.length}, audit(PRICE_TAMPER)=${dAudit.data.data.length}, invalid=400`;
  });

  // ============================================================================
  // SUITE 5: POST-E2E DATABASE INVARIANT VERIFICATION
  // ============================================================================
  startSuite("5. Post-E2E Database Financial & State Machine Invariant Verification");

  await runCase("INV-01", "Re-verify zero ledger mismatch, zero double-completed, zero timestamp/method anomalies after full run", () => {
    const inv = runDbInvariants(db);
    assert.equal(inv.ledgerMismatch.length, 0, `Ledger mismatch: ${JSON.stringify(inv.ledgerMismatch)}`);
    assert.equal(inv.dupCompleted.length, 0, `Duplicate completed: ${JSON.stringify(inv.dupCompleted)}`);
    assert.equal(inv.badTimestamps.length, 0, `Bad timestamps: ${JSON.stringify(inv.badTimestamps)}`);
    assert.equal(inv.tradeModeMismatches.length, 0, `TradeMode mismatch: ${JSON.stringify(inv.tradeModeMismatches)}`);

    const auditSummary = db.prepare("SELECT action, COUNT(*) AS c FROM audit_logs GROUP BY action ORDER BY c DESC").all()
      .map((r) => `${r.action}=${r.c}`).join(", ");
    return `All 4 invariants PASSED (0 violations) | Audit trail: [${auditSummary}]`;
  });

  if (currentSuite) currentSuite.end = Date.now();
  log("");
  log(`================================================================================`);
  log(`SUMMARY REPORT`);
  log(`================================================================================`);
  for (const s of suiteStats) {
    log(`- ${s.name}: ${s.passed} PASSED, ${s.failed} FAILED (${(s.end || Date.now()) - s.start}ms)`);
  }
  log(`--------------------------------------------------------------------------------`);
  log(`TOTAL TEST CASES : ${totalPassed + totalFailed}`);
  log(`PASSED           : ${totalPassed}`);
  log(`FAILED           : ${totalFailed}`);
  log(`DURATION         : ${Date.now() - runStart}ms`);
  log(`DEMO LOGIN CREDENTIALS (Seeded on clean data/campus_c2c.db for Web testing):`);
  log(`  - Admin          : quachtailoi999@gmail.com / Admin@2026`);
  log(`  - Hoc sinh 1     : 24110260@student.hcmute.edu.vn / Student@2026`);
  log(`  - Hoc sinh 2     : 24110276@student.hcmute.edu.vn / Student@2026`);
  log(`  - Hoc sinh 3     : 23110004@student.hcmute.edu.vn / Student@2026`);
  log(`LOG FILE SAVED   : ${logFilePath}`);
  log(`================================================================================`);
} finally {
  fs.writeFileSync(logFilePath, logLines.join("\n") + "\n", "utf8");
  await new Promise((resolve) => server.close(resolve));
  closeDb();
  for (const suf of ["", "-wal", "-shm"]) {
    const p = testDbPath + suf;
    if (fs.existsSync(p)) fs.unlinkSync(p);
  }
}

if (totalFailed > 0) process.exit(1);
