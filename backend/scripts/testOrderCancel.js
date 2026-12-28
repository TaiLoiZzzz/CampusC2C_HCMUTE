import "dotenv/config";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Kiem tra huy don chu dong, tin thay the, gio viet nam va gioi han truy cap tren ban sao csdl
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = path.resolve(__dirname, "..");
const sourceDbPath = path.join(backendRoot, "data/campus_c2c.db");
const testDbPath = path.join(backendRoot, "data/test_cancel_run.db");
const READ_LIMIT = 200;
const UPLOAD_LIMIT = 3;

function removeTestDb() {
  for (const suffix of ["", "-wal", "-shm"]) fs.rmSync(testDbPath + suffix, { force: true });
}

if (!fs.existsSync(sourceDbPath)) {
  console.error("[FATAL] Chua thay data/campus_c2c.db. Hay chay reset-db truoc.");
  process.exit(1);
}
removeTestDb();
fs.copyFileSync(sourceDbPath, testDbPath);

process.env.DB_PATH = "./data/test_cancel_run.db";
process.env.SMTP_MODE = "sandbox_preview";
process.env.AUTH_RATE_LIMIT_MAX = "200";
process.env.API_READ_RATE_LIMIT_MAX = String(READ_LIMIT);
process.env.UPLOAD_RATE_LIMIT_MAX = String(UPLOAD_LIMIT);
process.env.JWT_SECRET ||= "cancel_jwt_secret";
process.env.WEBHOOK_HMAC_SECRET ||= "cancel_webhook_secret";
process.env.QR_HMAC_SECRET ||= "cancel_qr_secret";

const { createApp } = await import("../src/app.js");
const { closeDb, getDb } = await import("../src/db/connection.js");
const { formatVnDateTime } = await import("../src/utils/dateTime.js");

const STAMP = Date.now().toString().slice(-6);
const minutesFromNow = (minutes) => new Date(Date.now() + minutes * 60_000).toISOString();
const db = getDb();
const server = createApp().listen(0);
const baseUrl = `http://127.0.0.1:${server.address().port}/api`;

async function req(urlPath, { method = "GET", body, cookie, ip = "10.80.0.1" } = {}) {
  const headers = { "X-Forwarded-For": ip };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (cookie) headers.Cookie = cookie;
  const res = await fetch(`${baseUrl}${urlPath}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: res.status, cookie: res.headers.get("set-cookie")?.split(";")[0], body: await res.json() };
}

async function registerStudent(prefix) {
  const reg = await req("/auth/register", {
    method: "POST",
    body: { email: `${prefix}_${STAMP}@student.hcmute.edu.vn`, password: "Password@1", full_name: `SV ${prefix}`, faculty_id: 1 },
  });
  assert.equal(reg.status, 201);
  const verified = await req("/auth/verify-otp", {
    method: "POST",
    body: { email: reg.body.data.email, otp_code: reg.body.data.dev_otp_preview },
  });
  assert.equal(verified.status, 200);
  return { id: verified.body.data.user.id, cookie: verified.cookie };
}

const post = (urlPath, user, body) => req(urlPath, { method: "POST", cookie: user.cookie, body });
const listingStatus = (id) => db.prepare("SELECT status FROM listings WHERE id = ?").get(id).status;
const userRow = (id) => db.prepare("SELECT credit_balance, trust_score FROM users WHERE id = ?").get(id);

async function createListing(seller, fields) {
  const res = await post("/listings", seller, {
    course_id: 16, preferred_spot_id: 4, title: `Tin thu huy don ${STAMP}`, category: "TEXTBOOK", condition_percent: 90, ...fields,
  });
  assert.equal(res.status, 201);
  return res.body.data.listing;
}

async function placeOrder(buyer, listing, paymentMethod, minutes = 24 * 60) {
  const res = await post("/orders", buyer, {
    listing_id: listing.id, meetup_spot_id: 4, scheduled_meetup_at: minutesFromNow(minutes), payment_method: paymentMethod,
  });
  assert.equal(res.status, 201);
  return res.body.data.order;
}

async function confirmOrder(seller, order) {
  const res = await req(`/orders/${order.id}/confirm`, { method: "PATCH", cookie: seller.cookie });
  assert.equal(res.status, 200);
}

function assertCancelled(res) {
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.data, { status: "CANCELLED", cancel_reason: "USER_CANCEL" });
}

try {
  const seller = await registerStudent("huyban");
  const buyer = await registerStudent("huymua");
  const stranger = await registerStudent("huyla");
  const vndListing = await createListing(seller, { trade_mode: "VND", price_vnd: 90000 });
  const creditListing = await createListing(seller, { trade_mode: "CREDIT", price_credit: 3 });

  const cases = {
    "Don tien mat dang cho: nguoi ngoai bi chan, nguoi mua huy duoc, tin mo lai": async () => {
      const order = await placeOrder(buyer, vndListing, "VND_CASH_MEETUP");
      assert.equal(listingStatus(vndListing.id), "RESERVED");
      assert.equal((await post(`/orders/${order.id}/cancel`, stranger)).status, 403);
      assertCancelled(await post(`/orders/${order.id}/cancel`, buyer));
      assert.equal(listingStatus(vndListing.id), "ACTIVE");
      assert.equal((await post(`/orders/${order.id}/cancel`, buyer)).status, 400);
    },
    "Don Credit da chot lich: nguoi ban huy, hoan du Credit, khong tru uy tin": async () => {
      const before = [userRow(buyer.id), userRow(seller.id)];
      const order = await placeOrder(buyer, creditListing, "CREDIT_SWAP");
      assert.equal(userRow(buyer.id).credit_balance, before[0].credit_balance - 3);
      await confirmOrder(seller, order);
      assertCancelled(await post(`/orders/${order.id}/cancel`, seller));
      assert.deepEqual([userRow(buyer.id), userRow(seller.id)], before);
      const ledgerSum = db.prepare("SELECT SUM(delta_credit) AS total FROM credit_ledger WHERE order_id = ?").get(order.id).total;
      assert.equal(ledgerSum, 0);
    },
    "Don VietQR: chua tra thi giao dich FAILED, da tra thi REFUNDED": async () => {
      const txnStatus = (id) => db.prepare("SELECT status FROM payment_transactions WHERE order_id = ?").get(id).status;
      const unpaid = await placeOrder(buyer, vndListing, "VND_QR");
      assertCancelled(await post(`/orders/${unpaid.id}/cancel`, buyer));
      assert.equal(txnStatus(unpaid.id), "FAILED");
      assert.equal((await post("/payments/sandbox/simulate", buyer, { order_code: unpaid.order_code })).status, 409);

      const paid = await placeOrder(buyer, vndListing, "VND_QR");
      assert.equal((await post("/payments/sandbox/simulate", buyer, { order_code: paid.order_code })).status, 200);
      assertCancelled(await post(`/orders/${paid.id}/cancel`, buyer));
      assert.equal(txnStatus(paid.id), "REFUNDED");
    },
    "Da vao khung ban giao thi khong duoc huy": async () => {
      const order = await placeOrder(buyer, vndListing, "VND_CASH_MEETUP", 15);
      await confirmOrder(seller, order);
      const res = await post(`/orders/${order.id}/cancel`, buyer);
      assert.equal(res.status, 400);
      assert.equal(res.body.error.code, "CANCEL_TOO_LATE");
      assert.equal(listingStatus(vndListing.id), "RESERVED");
    },
    "Tin thay the co du nguoi ban va diem hen that": async () => {
      const res = await req(`/listings/${vndListing.slug}`);
      const alternative = res.body.data.alternative_listings.find((item) => item.id === creditListing.id);
      assert.equal(alternative.seller_id, seller.id);
      assert.equal(alternative.seller_name, "SV huyban");
      assert.ok(alternative.spot_name && alternative.zone_type && alternative.course_code);
      assert.equal("seller_email" in alternative, false);
    },
    "Thong bao dung gio Viet Nam": async () => {
      assert.match(formatVnDateTime("2026-12-31T18:05:00Z"), /01:05.*01\/01\/2027/);
    },
    "Gioi han doc tinh rieng tung IP, gioi han tai anh tinh theo tai khoan": async () => {
      const batch = await Promise.all(Array.from({ length: READ_LIMIT + 5 }, () => req("/catalog/filters", { ip: "10.80.9.1" })));
      assert.equal(batch.filter((r) => r.status === 429).length, 5);
      assert.equal((await req("/catalog/filters", { ip: "10.80.9.2" })).status, 200);

      const upload = (user) => post("/listings/upload-image", user, { data_url: "khong-phai-anh" });
      for (let i = 0; i < UPLOAD_LIMIT; i++) assert.equal((await upload(buyer)).status, 400);
      assert.equal((await upload(buyer)).status, 429);
      assert.equal((await upload(seller)).status, 400);
    },
  };

  for (const [title, run] of Object.entries(cases)) {
    await run();
    console.log(`[PASS] ${title}`);
  }
  console.log(`TAT CA ${Object.keys(cases).length} CA DEU DAT`);
} finally {
  server.closeAllConnections?.();
  await new Promise((resolve) => server.close(resolve));
  closeDb();
  removeTestDb();
}
