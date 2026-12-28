import assert from "node:assert/strict";
import crypto from "node:crypto";
import "dotenv/config";

const BASE = process.env.TEST_BASE_URL || `http://localhost:${process.env.PORT || 4000}/api`;
const STAMP = Date.now().toString().slice(-6);

// helper goi http fetch kem tu dong luu/gui cookie phien va phan biet pdf vs json
async function req(path, { method = "GET", body, cookie } = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { ...(body ? { "Content-Type": "application/json" } : {}), ...(cookie ? { Cookie: cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const setCookie = res.headers.get("set-cookie")?.split(";")[0];
  const ct = res.headers.get("content-type") || "";
  if (ct.includes("application/pdf")) {
    const buf = Buffer.from(await res.arrayBuffer());
    return { status: res.status, cookie: setCookie || cookie, pdfHeader: buf.subarray(0, 5).toString() };
  }
  return { status: res.status, cookie: setCookie || cookie, data: ct.includes("application/json") ? await res.json() : null };
}

async function run() {
  // 1. Chan @gmail.com & ten chi chua the XSS -> 400
  const badEmail = await req("/auth/register", { method: "POST", body: { email: "hacker@gmail.com", password: "Password1", full_name: "Hacker", faculty_id: 1 } });
  assert.equal(badEmail.status, 400);
  assert.equal(badEmail.data.error.code, "INVALID_EDU_DOMAIN");
  assert.equal((await req("/auth/register", { method: "POST", body: { email: "xssonly@hcmute.edu.vn", password: "Password1", full_name: "<script>alert(1)</script>", faculty_id: 1 } })).status, 400);

  // 2. Dang nhap Admin + Sinh vien mau da seed
  const admin = await req("/auth/login", { method: "POST", body: { email: "quachtailoi999@gmail.com", password: "Admin@2026" } });
  const s1 = await req("/auth/login", { method: "POST", body: { email: "24110260@student.hcmute.edu.vn", password: "Student@2026" } });
  const s2 = await req("/auth/login", { method: "POST", body: { email: "24110276@student.hcmute.edu.vn", password: "Student@2026" } });
  const s3 = await req("/auth/login", { method: "POST", body: { email: "23110004@student.hcmute.edu.vn", password: "Student@2026" } });
  assert.equal(admin.status, 200);
  assert.equal(s1.status, 200);
  assert.equal(s2.status, 200);
  assert.equal(s3.status, 200);

  // 3. RBAC & Catalog + Referral Track + Edge Query Guards
  assert.equal((await req("/analytics/overview", { cookie: s1.cookie })).status, 403);
  const filters = await req("/catalog/filters");
  assert.equal(filters.data.data.faculties.length, 5);
  assert.equal(filters.data.data.courses.length, 30);
  assert.equal(filters.data.data.meetup_spots.length, 7);
  assert.equal((await req("/courses/ecom430984-thuong-mai-dien-tu")).status, 200);
  assert.equal((await req("/referrals/track", { method: "POST", body: { referral_code: s1.data.data.user.referral_code } })).status, 201);
  assert.equal((await req("/listings?page=abc&limit=xyz")).status, 200);
  assert.equal((await req("/listings?seller_id=me")).status, 401);

  // 4. OTP & Viral Loop (+5 Credit Signup + Chan login chua verify + Chan trung IP REJECTED_FRAUD)
  const u1Email = `2319${STAMP}@student.hcmute.edu.vn`;
  const u1Reg = await req("/auth/register", { method: "POST", body: { email: u1Email, password: "Password@1", full_name: "SV Test E2E", faculty_id: 1, ref_code: s1.data.data.user.referral_code } });
  assert.equal(u1Reg.status, 201);
  assert.equal((await req("/auth/login", { method: "POST", body: { email: u1Email, password: "Password@1" } })).status, 403);
  const u1Otp = await req("/auth/verify-otp", { method: "POST", body: { email: u1Email, otp_code: u1Reg.data.data.dev_otp_preview } });
  assert.equal(u1Otp.status, 200);
  assert.equal(u1Otp.data.data.user.credit_balance, 5);

  const u2Email = `2329${STAMP}@student.hcmute.edu.vn`;
  const u2Reg = await req("/auth/register", { method: "POST", body: { email: u2Email, password: "Password@1", full_name: "SV Duplicate IP", faculty_id: 1, ref_code: s1.data.data.user.referral_code } });
  const u2Otp = await req("/auth/verify-otp", { method: "POST", body: { email: u2Email, otp_code: u2Reg.data.data.dev_otp_preview } });
  assert.equal(u2Otp.status, 200);
  assert.ok((await req("/auth/me", { cookie: s1.cookie })).data.data.referral_stats.rejected_fraud >= 1);

  // 5. Chan upload .pdf & PII check cong khai
  const badPdf = await req("/listings", { method: "POST", cookie: u1Otp.cookie, body: { course_id: 16, preferred_spot_id: 4, title: "Sách PDF Lậu", category: "TEXTBOOK", condition_percent: 90, trade_mode: "VND", price_vnd: 50000, image_url: "https://evil.com/sach.pdf" } });
  assert.equal(badPdf.status, 400);
  assert.equal(badPdf.data.error.code, "INVALID_FILE_TYPE");

  const catalog = await req("/listings?limit=5");
  assert.ok(catalog.data.data.every((item) => !("email" in item) && !("seller_email" in item)));

  // 6. XSS Strip + Paid Boost (-5 Credit) + IDOR Boost
  const created = await req("/listings", { method: "POST", cookie: u1Otp.cookie, body: { course_id: 16, preferred_spot_id: 4, title: `Sách ECOM Test ${STAMP}`, description: "<script>alert(1)</script>Sách sạch đẹp", category: "TEXTBOOK", condition_percent: 95, trade_mode: "BOTH", price_vnd: 50000, price_credit: 4 } });
  assert.equal(created.status, 201);
  assert.ok(!created.data.data.listing.description.includes("<script>"));
  const lid = created.data.data.listing.id;
  assert.equal((await req(`/listings/${created.data.data.listing.slug}`)).status, 200);

  assert.equal((await req(`/listings/${lid}/boost`, { method: "POST", cookie: s2.cookie })).status, 403);
  const okBoost = await req(`/listings/${lid}/boost`, { method: "POST", cookie: u1Otp.cookie });
  assert.equal(okBoost.data.data.credit_balance_after, 0);

  // 7. Sua client_price / amount_credit -> 403 PRICE_TAMPERING_DETECTED + Bad ID -> 400
  const nearTime = new Date(Date.now() + 15 * 60_000).toISOString();
  const soonTime = () => new Date(Date.now() + 200).toISOString();
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  assert.equal((await req("/orders/abc", { cookie: s2.cookie })).status, 400);
  const tamper = await req("/orders", { method: "POST", cookie: s2.cookie, body: { listing_id: lid, meetup_spot_id: 4, scheduled_meetup_at: nearTime, payment_method: "VND_QR", client_price: 0 } });
  assert.equal(tamper.status, 403);
  assert.equal((await req("/orders", { method: "POST", cookie: s2.cookie, body: { listing_id: lid, meetup_spot_id: 4, scheduled_meetup_at: nearTime, payment_method: "CREDIT_SWAP", amount_credit: 0 } })).status, 403);

  // 8. Race condition song song -> 1 thang (201), 1 thua (409)
  const [r1, r2] = await Promise.all([
    req("/orders", { method: "POST", cookie: s2.cookie, body: { listing_id: lid, meetup_spot_id: 4, scheduled_meetup_at: nearTime, payment_method: "VND_QR" } }),
    req("/orders", { method: "POST", cookie: s3.cookie, body: { listing_id: lid, meetup_spot_id: 4, scheduled_meetup_at: nearTime, payment_method: "VND_QR" } }),
  ]);
  assert.deepEqual([r1.status, r2.status].sort(), [201, 409]);
  const buyerCookie = r1.status === 201 ? s2.cookie : s3.cookie;
  const outsiderCookie = r1.status === 201 ? s3.cookie : s2.cookie;
  const winOrder = (r1.status === 201 ? r1 : r2).data.data.order;

  // 9. IDOR xem don & tai PDF -> 403
  assert.equal((await req(`/orders/${winOrder.id}`, { cookie: outsiderCookie })).status, 403);
  assert.equal((await req(`/orders/${winOrder.id}/receipt.pdf`, { cookie: outsiderCookie })).status, 403);

  // 10. Webhook sai HMAC 2 lan (ke ca trung key sbx_) van 403 & khong khoa Sandbox (200) + Idempotency (200) + Seller Confirm
  assert.equal((await req("/payments/webhook", { method: "POST", body: { order_code: winOrder.order_code, gateway_txn_id: "FAKE", amount_vnd: 50000, idempotency_key: `sbx_${winOrder.order_code}`, signature: "chu_ky_gia_000000" } })).status, 403);
  assert.equal((await req("/payments/webhook", { method: "POST", body: { order_code: winOrder.order_code, gateway_txn_id: "FAKE2", amount_vnd: 50000, idempotency_key: `sbx_${winOrder.order_code}`, signature: "chu_ky_gia_000000" } })).status, 403);
  assert.equal((await req("/payments/sandbox/simulate", { method: "POST", cookie: buyerCookie, body: { order_code: winOrder.order_code } })).status, 200);

  const whPayload = { order_code: winOrder.order_code, gateway_txn_id: "SBX_DUP", amount_vnd: 50000, idempotency_key: `sbx_${winOrder.order_code}` };
  whPayload.signature = crypto.createHmac("sha256", process.env.WEBHOOK_HMAC_SECRET).update(`${whPayload.order_code}|${whPayload.gateway_txn_id}|${whPayload.amount_vnd}|${whPayload.idempotency_key}`).digest("hex");
  assert.equal((await req("/payments/webhook", { method: "POST", body: whPayload })).data.data.idempotent, true);

  const okConfirm = await req(`/orders/${winOrder.id}/confirm`, { method: "PATCH", cookie: u1Otp.cookie });
  assert.equal(okConfirm.status, 200);
  assert.equal(okConfirm.data.data.status, "MEETUP_SCHEDULED");
  const qrToken = okConfirm.data.data.handover_qr_token;

  // 11. PDF Bien nhan (%PDF-) + Quet QR Ban giao -> COMPLETED -> Danh sach C1 + Danh gia D1 + Funnel Events D2
  const pdfRes = await req(`/orders/${winOrder.id}/receipt.pdf`, { cookie: buyerCookie });
  assert.equal(pdfRes.pdfHeader, "%PDF-");
  assert.equal((await req(`/orders/${winOrder.id}/handover-verify`, { method: "POST", cookie: buyerCookie, body: { qr_token: "fake.qr_token" } })).status, 403);
  assert.equal((await req(`/orders/${winOrder.id}/handover-verify`, { method: "POST", cookie: buyerCookie, body: { qr_token: qrToken } })).data.data.status, "COMPLETED");
  assert.ok((await req("/orders?role=buyer&status=COMPLETED", { cookie: buyerCookie })).data.data.some((o) => o.id === winOrder.id));
  assert.equal((await req("/reviews", { method: "POST", cookie: buyerCookie, body: { order_id: winOrder.id, csat_score: 5, nps_score: 10, comment: "Đúng hẹn" } })).status, 201);
  assert.equal((await req("/events", { method: "POST", body: { session_id: `sess_${STAMP}`, event_type: "product_view", listing_id: lid, course_id: 16, device_type: "desktop" } })).status, 201);
  assert.equal((await req("/events", { method: "POST", body: { session_id: `sess_${STAMP}`, event_type: "product_view", listing_id: 999999, device_type: "desktop" } })).status, 400);

  // 12. CREDIT_SWAP + NO_SHOW Refund + Dispute C10 + Admin E1/E3/E2
  const l2 = await req("/listings", { method: "POST", cookie: u1Otp.cookie, body: { course_id: 16, preferred_spot_id: 1, title: `Sách Credit ${STAMP}`, category: "TEXTBOOK", condition_percent: 90, trade_mode: "CREDIT", price_credit: 3 } });
  const lid2 = l2.data.data.listing.id;

  const ordNoShow = await req("/orders", { method: "POST", cookie: u2Otp.cookie, body: { listing_id: lid2, meetup_spot_id: 1, scheduled_meetup_at: soonTime(), payment_method: "CREDIT_SWAP" } });
  assert.equal((await req(`/orders/${ordNoShow.data.data.order.id}/confirm`, { method: "PATCH", cookie: u1Otp.cookie })).status, 200);
  await sleep(250);
  assert.equal((await req(`/orders/${ordNoShow.data.data.order.id}/cancel-noshow`, { method: "POST", cookie: u2Otp.cookie, body: { offender_role: "SELLER", note: "Vắng mặt" } })).status, 200);
  assert.equal((await req("/auth/me", { cookie: u2Otp.cookie })).data.data.user.credit_balance, 5);

  const ordDisp = await req("/orders", { method: "POST", cookie: u2Otp.cookie, body: { listing_id: lid2, meetup_spot_id: 4, scheduled_meetup_at: nearTime, payment_method: "CREDIT_SWAP" } });
  assert.equal((await req(`/orders/${ordDisp.data.data.order.id}/confirm`, { method: "PATCH", cookie: u1Otp.cookie })).status, 200);
  assert.equal((await req(`/orders/${ordDisp.data.data.order.id}/dispute`, { method: "POST", cookie: u2Otp.cookie, body: { reason_note: "Thiếu 10 trang cuối." } })).data.data.status, "DISPUTED");
  assert.ok((await req("/admin/moderation", { cookie: admin.cookie })).data.data.disputed_orders.some((d) => d.id === ordDisp.data.data.order.id));
  assert.equal((await req(`/admin/orders/${ordDisp.data.data.order.id}/resolve`, { method: "PATCH", cookie: admin.cookie, body: { decision: "REFUND_TO_BUYER", note: "Hoàn Credit" } })).status, 200);
  assert.equal((await req("/auth/me", { cookie: u2Otp.cookie })).data.data.user.credit_balance, 5);
  assert.equal((await req(`/admin/listings/${lid2}/hide`, { method: "PATCH", cookie: admin.cookie, body: { reason: "Gỡ tin test" } })).data.data.status, "HIDDEN");

  // 13. Admin Analytics BI (Overview + Charts Cross-Filter + Drilldown + NaN Query Guards)
  assert.equal((await req("/analytics/overview?weekFrom=1&weekTo=20&facultyId=1", { cookie: admin.cookie })).status, 200);
  assert.equal((await req("/analytics/overview?weekFrom=abc&weekTo=xyz", { cookie: admin.cookie })).status, 200);
  assert.equal((await req("/analytics/charts?weekFrom=1&weekTo=3&facultyId=1", { cookie: admin.cookie })).status, 200);
  assert.equal((await req("/analytics/drilldown?type=course&key=ECOM430984&week=W15", { cookie: admin.cookie })).status, 200);
  assert.equal((await req("/analytics/drilldown?type=faculty&key=FIT", { cookie: admin.cookie })).status, 200);

  console.log("ALL DOT 2 CLEAN ARCHITECTURE E2E & SECURITY TESTS (13 SUITES) PASSED!");
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
