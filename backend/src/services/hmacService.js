import crypto from "node:crypto";
import { TTL_RULES } from "../config/constants.js";

// tao chu ky hmac-sha256 dang hex cho webhook voi qr ban giao
export function signHmac(rawString, secret) {
  return crypto.createHmac("sha256", secret).update(rawString, "utf8").digest("hex");
}

// doi chieu chu ky bang timingSafeEqual chong do tung ky tu qua do tre mang
export function verifyHmac(rawString, receivedSig, secret) {
  if (typeof receivedSig !== "string" || !secret) return false;
  const a = Buffer.from(signHmac(rawString, secret), "utf8");
  const b = Buffer.from(receivedSig, "utf8");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// ghep chuoi canonical chuan de ca webhook voi sandbox cung ky theo 1 thu tu
export function buildWebhookCanonical({ order_code, gateway_txn_id, amount_vnd, idempotency_key }) {
  return `${order_code}|${gateway_txn_id}|${Number(amount_vnd)}|${idempotency_key}`;
}

// ky payload qr ban giao gom ma don + 2 ben + cho hen + han dung 14 ngay
export function signHandoverQrToken(order) {
  const payload = {
    order_code: order.order_code,
    buyer_id: order.buyer_id,
    seller_id: order.seller_id,
    meetup_spot_id: order.meetup_spot_id,
    exp: new Date(Date.now() + TTL_RULES.HANDOVER_QR_DAYS * 24 * 3600 * 1000).toISOString(),
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  return `${encoded}.${signHmac(encoded, process.env.QR_HMAC_SECRET)}`;
}

// xac minh chu ky qr luc nguoi mua quet nhan sach, het han hoac sua payload la tra null
export function verifyHandoverQrToken(token) {
  if (typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!verifyHmac(encoded, sig, process.env.QR_HMAC_SECRET)) return null;
  try {
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    return payload?.order_code && new Date(payload.exp).getTime() > Date.now() ? payload : null;
  } catch {
    return null;
  }
}
