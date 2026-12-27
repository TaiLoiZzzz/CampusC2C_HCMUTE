// cai san log tan cong bao mat + 2 tin bi admin an de dashboard bi co data demo ngay
import { isoAtWeek, randInt } from "./rng.js";

export function seedSecurityAuditSamples(db, { students, vndQrOrderIds }) {
  const insAudit = db.prepare(`INSERT INTO audit_logs (actor_id, action, severity, target_type, target_id, ip_address, details_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
  const insPayTxn = db.prepare(`INSERT INTO payment_transactions (order_id, gateway, idempotency_key, gateway_txn_id, amount_vnd, signature_valid, status, raw_payload_json, created_at) VALUES (?, 'VIETQR_SANDBOX', ?, ?, 45000, 0, 'FAILED', ?, ?)`);
  const hideListing = db.prepare("UPDATE listings SET status = 'HIDDEN', updated_at = ? WHERE id = ?");

  for (let a = 0; a < 8; a++) insAudit.run(null, "LOGIN_FAILED", "LOW", "user", null, `115.79.10.${a + 1}`, JSON.stringify({ email_tried: `2311000${a}@student.hcmute.edu.vn` }), isoAtWeek(randInt(1, 20)));
  for (let a = 0; a < 6; a++) insAudit.run(null, "INVALID_EDU_DOMAIN", "MEDIUM", "user", null, `42.112.5.${a + 1}`, JSON.stringify({ rejected_email: `user${a}@gmail.com` }), isoAtWeek(randInt(1, 20)));

  // gan callback loi chu ky vao dung don vnd_qr that thay vi gan bua
  for (let a = 0; a < 5; a++) {
    const targetOid = vndQrOrderIds[a % vndQrOrderIds.length];
    const tAt = isoAtWeek(randInt(10, 20));
    insAudit.run(null, "PAYMENT_CALLBACK_INVALID", "HIGH", "payment", targetOid, `103.21.40.${a + 10}`, JSON.stringify({ reason: "HMAC_MISMATCH" }), tAt);
    insPayTxn.run(targetOid, `bad_sig_${a + 1}`, `BAD${a + 1}`, JSON.stringify({ fake: true }), tAt);
  }

  for (let a = 0; a < 4; a++) insAudit.run(students[a].id, "PRICE_TAMPER_ATTEMPT", "CRITICAL", "listing", a + 1, `27.64.18.${a + 1}`, JSON.stringify({ client_price: 0, server_price: 50000 }), isoAtWeek(randInt(12, 20)));
  for (let a = 0; a < 3; a++) insAudit.run(students[a + 5].id, "RACE_CONDITION_BLOCKED", "LOW", "listing", 10 + a, `118.69.30.${a + 1}`, JSON.stringify({ reason: "changes_0" }), isoAtWeek(randInt(1, 20)));

  // 2 tin cuoi cung (#99, #100) chuyen sang HIDDEN
  for (let a = 0; a < 2; a++) {
    const hiddenId = 99 + a;
    hideListing.run(isoAtWeek(18 + a), hiddenId);
    insAudit.run(1, "LISTING_HIDDEN", "MEDIUM", "listing", hiddenId, "127.0.0.1", JSON.stringify({ reason: "Admin gỡ tin vi phạm mẫu" }), isoAtWeek(18 + a));
  }
}
