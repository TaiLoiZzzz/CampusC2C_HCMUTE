import crypto from "node:crypto";

// kho sql cho giao dich thanh toan vietqr sandbox, idempotency & hoan tien
export function findSucceededByKey(db, idempotencyKey) {
  return db.prepare("SELECT id, status FROM payment_transactions WHERE idempotency_key = ? AND status IN ('SUCCESS','REFUNDED')").get(idempotencyKey);
}

export function existsByKey(db, idempotencyKey) {
  return Boolean(db.prepare("SELECT id FROM payment_transactions WHERE idempotency_key = ?").get(idempotencyKey));
}

export function insertTransaction(db, { orderId, idempotencyKey, gatewayTxnId = null, amountVnd, signatureValid, status, rawPayloadJson = null, now }) {
  // phong truong hop idempotencyKey da ton tai thi doi sang key khac tranh loi unique khi ghi log failed
  const safeKey = existsByKey(db, idempotencyKey) ? `${status.toLowerCase()}_${crypto.randomUUID()}` : idempotencyKey;
  db.prepare(`
    INSERT INTO payment_transactions (order_id, gateway, idempotency_key, gateway_txn_id, amount_vnd, signature_valid, status, raw_payload_json, created_at)
    VALUES (?, 'VIETQR_SANDBOX', ?, ?, ?, ?, ?, ?, ?)
  `).run(orderId, safeKey, gatewayTxnId, amountVnd, signatureValid, status, rawPayloadJson, now);
}

// cap nhat dong INITIATED sang SUCCESS khi webhook chuan, ko co dong INITIATED thi insert moi
export function markWebhookSuccess(db, { orderId, idempotencyKey, gatewayTxnId, amountVnd, rawPayloadJson, now }) {
  const upd = db.prepare(`
    UPDATE payment_transactions SET idempotency_key = ?, gateway_txn_id = ?, signature_valid = 1, status = 'SUCCESS', raw_payload_json = ?
    WHERE order_id = ? AND status = 'INITIATED'
  `).run(idempotencyKey, gatewayTxnId, rawPayloadJson, orderId);

  if (upd.changes === 0) {
    insertTransaction(db, { orderId, idempotencyKey, gatewayTxnId, amountVnd, signatureValid: 1, status: "SUCCESS", rawPayloadJson, now });
  }
}

export function markInitiatedFailed(db, orderId, rawPayloadJson = null) {
  if (rawPayloadJson) {
    db.prepare("UPDATE payment_transactions SET status = 'FAILED', raw_payload_json = ? WHERE order_id = ? AND status = 'INITIATED'").run(rawPayloadJson, orderId);
  } else {
    db.prepare("UPDATE payment_transactions SET status = 'FAILED' WHERE order_id = ? AND status = 'INITIATED'").run(orderId);
  }
}

// gom het logic hoan tien vietqr sandbox cho no_show / tranh chap / admin hidden ve 1 cho
export function markOrderRefunded(db, orderId, reason) {
  const rows = db.prepare("SELECT id, raw_payload_json FROM payment_transactions WHERE order_id = ? AND status = 'SUCCESS'").all(orderId);
  for (const r of rows) {
    let payload = {};
    try { payload = r.raw_payload_json ? JSON.parse(r.raw_payload_json) : {}; } catch { payload = {}; }
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) payload = {};
    payload.refund_reason = reason;
    db.prepare("UPDATE payment_transactions SET status = 'REFUNDED', raw_payload_json = ? WHERE id = ?").run(JSON.stringify(payload), r.id);
  }
  markInitiatedFailed(db, orderId);
}

export function listPublicByOrderId(db, orderId) {
  return db.prepare("SELECT id, gateway, amount_vnd, signature_valid, status, raw_payload_json, created_at FROM payment_transactions WHERE order_id = ? ORDER BY id DESC").all(orderId);
}
