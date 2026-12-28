import type { ZoneType } from "./catalog";
import type { ListingCategory, ListingStatus } from "./listing";
import type { CancelReason, OrderStatus, PaymentMethod } from "./order";

export type AuditSeverity = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export interface AnalyticsFilterParams {
  weekFrom?: number;
  weekTo?: number;
  week?: string;
  facultyId?: string;
  category?: string;
  paymentMethod?: string;
  utmSource?: string;
}

export interface OverviewKpis {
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

export interface HeatmapData {
  weeks: string[];
  courses: string[];
  values: [number, number, number][];
}

export interface NetworkFacultyNode {
  id: number;
  code: string;
  name: string;
  total_orders: number;
}

export interface NetworkFacultyLink {
  source: number;
  target: number;
  general_cnt: number;
  weight: number;
}

export interface MeetupSpotStat {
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
}

export interface FunnelStep {
  step: "page_view" | "product_view" | "initiate_trade" | "begin_checkout" | "purchase";
  sessions: number;
}

export interface WeeklySeriesPoint {
  wk: number;
  week: string;
  vnd_revenue: number;
  credit_volume: number;
  orders_count: number;
}

export interface AuditLogRow {
  id: number;
  actor_id: number | null;
  action: string;
  severity: AuditSeverity;
  target_type: string | null;
  target_id: number | null;
  ip_address: string | null;
  details_json: string | null;
  created_at: string;
}

export interface ChartsData {
  heatmap_20w: HeatmapData;
  network_graph_faculties: {
    nodes: NetworkFacultyNode[];
    links: NetworkFacultyLink[];
  };
  meetup_spots_stats: MeetupSpotStat[];
  funnel_and_timeseries: {
    funnel: FunnelStep[];
    weekly_series: WeeklySeriesPoint[];
  };
  security_audit: {
    summary: { action: string; severity: AuditSeverity; count: number }[];
    fraud_ips: { ip_address: string; attempts: number }[];
    recent_logs: AuditLogRow[];
  };
}

export interface DisputedOrderRow {
  id: number;
  order_code: string;
  listing_id: number;
  listing_title: string;
  course_code: string;
  spot_name: string;
  payment_method: PaymentMethod | "BARTER_1_1";
  amount_vnd: number;
  amount_credit: number;
  status: OrderStatus;
  cancel_reason: CancelReason | null;
  buyer_name: string;
  buyer_trust: number;
  seller_name: string;
  seller_trust: number;
  created_at: string;
}

export interface ModerationListingRow {
  id: number;
  slug: string;
  title: string;
  category: ListingCategory;
  status: ListingStatus;
  trade_mode: string;
  price_vnd: number;
  price_credit: number;
  created_at: string;
  course_code: string;
  seller_name: string;
}

export interface ModerationQueue {
  disputed_orders: DisputedOrderRow[];
  listings_for_review: ModerationListingRow[];
}
