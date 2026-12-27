import { z } from "zod";
import { cleanText } from "../middleware/sanitize.js";

// dat don giu cho client_price/amount_* chi de server soi xem client co sua gia bay ko
export const createOrderSchema = z.object({
  listing_id: z.coerce.number().int().min(1),
  meetup_spot_id: z.coerce.number().int().min(1),
  scheduled_meetup_at: z.string().min(10),
  payment_method: z.enum(["VND_QR", "VND_CASH_MEETUP", "CREDIT_SWAP", "BARTER_1_1"]),
  session_id: z.string().max(100).optional().nullable(),
  utm_source: z.string().max(60).optional().nullable(),
  utm_medium: z.string().max(60).optional().nullable(),
  utm_campaign: z.string().max(80).optional().nullable(),
  client_price: z.coerce.number().optional(),
  amount_vnd: z.coerce.number().optional(),
  amount_credit: z.coerce.number().optional(),
});

export const simulatePaymentSchema = z.object({ order_code: z.string().trim().min(4) });

// webhook thanh toan vietqr sandbox bat buoc co signature hmac voi idempotency_key
export const webhookSchema = z.object({
  order_code: z.string().trim().min(4),
  gateway_txn_id: z.string().trim().min(2),
  amount_vnd: z.coerce.number().int().min(0),
  idempotency_key: z.string().trim().min(4),
  signature: z.string().trim().min(8),
});

export const handoverSchema = z.object({ qr_token: z.string().trim().min(10) });

export const noShowSchema = z.object({
  offender_role: z.enum(["BUYER", "SELLER"]),
  note: z.string().max(300).optional().default("").transform(cleanText),
});

export const disputeSchema = z.object({ reason_note: z.string().transform(cleanText).pipe(z.string().min(5).max(500)) });
