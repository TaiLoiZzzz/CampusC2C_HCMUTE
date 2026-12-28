import type { CourseScopeType, ZoneType } from "./catalog";

export type ListingCategory = "TEXTBOOK" | "EQUIPMENT" | "NOTES";
export type TradeMode = "VND" | "CREDIT" | "BOTH";
export type ListingStatus = "ACTIVE" | "RESERVED" | "SOLD" | "HIDDEN";

export interface ListingCardItem {
  id: number;
  slug: string;
  title: string;
  category: ListingCategory;
  condition_percent: number;
  trade_mode: TradeMode | "BARTER";
  price_vnd: number;
  price_credit: number;
  quantity: number;
  status: ListingStatus;
  is_boosted: number;
  boost_expires_at: string | null;
  image_url: string | null;
  created_at: string;
  course_id?: number;
  course_code?: string;
  course_name?: string;
  course_slug?: string;
  scope_type?: CourseScopeType;
  spot_id?: number;
  spot_code: string;
  spot_name: string;
  zone_type?: ZoneType;
  spot_zone?: ZoneType;
  lat?: number;
  lng?: number;
  seller_id: number;
  seller_name: string;
  seller_faculty: string;
  seller_trust: number;
  seller_verified?: number;
}

export interface ListingDetail {
  id: number;
  seller_id: number;
  course_id: number;
  preferred_spot_id: number;
  slug: string;
  title: string;
  description: string | null;
  category: ListingCategory;
  condition_percent: number;
  trade_mode: TradeMode | "BARTER";
  price_vnd: number;
  price_credit: number;
  quantity: number;
  status: ListingStatus;
  is_boosted: number;
  boost_expires_at: string | null;
  image_url: string | null;
  created_at: string;
  course_code: string;
  course_name: string;
  credits: number;
  course_slug: string;
  scope_type: CourseScopeType;
  course_faculty_code: string | null;
  spot_code: string;
  spot_name: string;
  lat: number;
  lng: number;
  zone_type: ZoneType;
  seller_name: string;
  seller_faculty: string;
  seller_trust: number;
  seller_verified: number;
}

export interface AggregateRating {
  avg_csat: number | null;
  review_count: number;
}

export interface SellerReview {
  csat_score: number;
  comment: string | null;
  created_at: string;
  reviewer_name: string;
}

export interface AlternativeListing {
  id: number;
  slug: string;
  title: string;
  condition_percent: number;
  trade_mode: TradeMode | "BARTER";
  price_vnd: number;
  price_credit: number;
  image_url: string | null;
}

export interface ListingDetailResponse {
  listing: ListingDetail;
  aggregate_rating: AggregateRating;
  reviews: SellerReview[];
  alternative_listings: AlternativeListing[];
}

export interface CreateListingPayload {
  course_id: number;
  preferred_spot_id: number;
  title: string;
  description?: string;
  category: ListingCategory;
  condition_percent: number;
  trade_mode: TradeMode;
  price_vnd: number;
  price_credit: number;
  image_url?: string | null;
}

export interface BoostListingResponse {
  listing_id: number;
  is_boosted: number;
  boost_expires_at: string;
  credit_balance_after: number;
}
