import type { FacultyCode, ZoneType } from "./catalog";
import type { ListingCategory, ListingStatus, TradeMode } from "./listing";
import type { OrderBase } from "./order";

export type AuditSeverity = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export interface AnalyticsFilters {
  weekFrom?: number;
  weekTo?: number;
  week?: string;
  facultyId?: string;
  courseCode?: string;
  spotCode?: string;
  funnelStep?: string;
  category?: ListingCategory | "";
  paymentMethod?: string;
  utmSource?: string;
}

export interface AnalyticsOverview {
  net_revenue_vnd: number;
  credit_volume: number;
  aov_vnd: number;
  conversion_rate: number;
  repeat_purchase_rate: number;
  k_factor: number;
  abandonment_rate: number;
  payment_success_rate: number;
  order_cycle_hours: number;
  meetup_success_rate: number;
  p95_latency_ms: number;
  error_rate: number;
  csat_avg: number;
  nps_score: number;
  dispute_rate: number;
}

export interface AnalyticsCharts {
  heatmap_20w: {
    weeks: string[];
    courses: string[];
    values: [number, number, number][];
  };
  network_graph_faculties: {
    nodes: { id: number; code: FacultyCode; name: string; total_orders: number }[];
    links: { source: number; target: number; general_cnt: number; weight: number }[];
  };
  meetup_spots_stats: {
    id: number;
    code: string;
    name: string;
    lat: number;
    lng: number;
    zone_type: ZoneType;
    completed: number;
    no_show: number;
    total: number;
    success_rate: number;
  }[];
  funnel_and_timeseries: {
    funnel: { step: string; sessions: number }[];
    weekly_series: {
      wk: number;
      week: string;
      vnd_revenue: number;
      credit_volume: number;
      orders_count: number;
    }[];
  };
  security_audit: {
    summary: { action: string; severity: AuditSeverity; count: number }[];
    fraud_ips: { ip_address: string; attempts: number }[];
    recent_logs: {
      id: number;
      actor_id: number | null;
      action: string;
      severity: AuditSeverity;
      target_type: string | null;
      target_id: number | null;
      ip_address: string | null;
      details_json: string | null;
      created_at: string;
    }[];
  };
}

export interface ModerationDisputedOrder extends OrderBase {
  listing_title: string;
  course_code: string;
  spot_name: string;
  buyer_name: string;
  buyer_trust: number;
  seller_name: string;
  seller_trust: number;
}

export interface ModerationListing {
  id: number;
  slug: string;
  title: string;
  category: ListingCategory;
  status: ListingStatus;
  trade_mode: TradeMode;
  price_vnd: number;
  price_credit: number;
  created_at: string;
  course_code: string;
  seller_name: string;
}

export interface ModerationQueue {
  disputed_orders: ModerationDisputedOrder[];
  listings_for_review: ModerationListing[];
}
