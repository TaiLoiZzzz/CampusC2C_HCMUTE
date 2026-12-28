import type { FacultyCode, ZoneType } from "./catalog";
import type { ListingCategory } from "./listing";

export type OrderStatus =
  | "PENDING"
  | "CONFIRMED"
  | "PAID_ESCROW"
  | "MEETUP_SCHEDULED"
  | "COMPLETED"
  | "CANCELLED"
  | "DISPUTED";

export type PaymentMethod = "VND_QR" | "VND_CASH_MEETUP" | "CREDIT_SWAP";

export type CancelReason =
  | "STOCK_RACE"
  | "EXPIRED_PAYMENT"
  | "NO_SHOW"
  | "CONDITION_MISMATCH"
  | "USER_CANCEL"
  | "ADMIN_HIDDEN";

export type PaymentTxnStatus = "INITIATED" | "SUCCESS" | "FAILED" | "REFUNDED";

export interface OrderBase {
  id: number;
  order_code: string;
  listing_id: number;
  buyer_id: number;
  seller_id: number;
  meetup_spot_id: number;
  scheduled_meetup_at: string;
  payment_method: PaymentMethod | "BARTER_1_1";
  amount_vnd: number;
  amount_credit: number;
  status: OrderStatus;
  cancel_reason: CancelReason | null;
  handover_qr_token: string | null;
  has_handover_qr?: boolean;
  expires_at: string | null;
  created_at: string;
  confirmed_at: string | null;
  paid_at: string | null;
  completed_at: string | null;
}

export interface OrderSummary extends OrderBase {
  listing_title: string;
  listing_slug: string;
  listing_image: string | null;
  course_code: string;
  spot_name: string;
  spot_zone: ZoneType;
  buyer_name: string;
  seller_name: string;
}

export interface OrderDetail extends OrderBase {
  listing_title: string;
  listing_slug: string;
  listing_image: string | null;
  listing_category: ListingCategory;
  condition_percent: number;
  course_id: number;
  course_code: string;
  course_name: string;
  spot_name: string;
  zone_type: ZoneType;
  lat: number;
  lng: number;
  buyer_name: string;
  buyer_email: string;
  buyer_trust: number;
  buyer_faculty: FacultyCode;
  seller_name: string;
  seller_email: string;
  seller_trust: number;
  seller_faculty: FacultyCode;
}

export interface PaymentTransactionPublic {
  id: number;
  gateway: "VIETQR_SANDBOX" | "CREDIT_INTERNAL";
  amount_vnd: number;
  signature_valid: number;
  status: PaymentTxnStatus;
  raw_payload_json: string | null;
  created_at: string;
}

export interface VietQrSandboxInfo {
  bank_bin: string;
  account_no: string;
  amount_vnd: number;
  content: string;
  expires_at: string | null;
}

export interface OrderDetailResponse {
  order: OrderDetail;
  transactions: PaymentTransactionPublic[];
  vietqr_sandbox?: VietQrSandboxInfo;
}
