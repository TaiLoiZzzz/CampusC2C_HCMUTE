import { getLatencyStats } from "../middleware/latencyTracker.js";
import * as analyticsRepo from "../repositories/analyticsRepository.js";
import { AppError } from "../utils/AppError.js";
import { parsePositiveId } from "../utils/response.js";

const DAY_MS = 24 * 3600 * 1000;
const VALID_DRILLDOWN_TYPES = new Set(["course", "spot", "faculty", "audit"]);
const VALID_FUNNEL_STEPS = new Set(["page_view", "product_view", "initiate_trade", "begin_checkout", "purchase"]);

// dung bo loc da chieu dung chung cho overview, charts va drilldown (ho tro cross-filtering giua tat ca bieu do)
function buildFilterSpec(db, query = {}) {
  const winStart = analyticsRepo.getMinEventIso(db) || new Date(Date.now() - 140 * DAY_MS).toISOString();
  const rawFrom = Number(query.weekFrom);
  const rawTo = Number(query.weekTo);
  let weekFrom = Number.isFinite(rawFrom) ? Math.min(20, Math.max(1, Math.trunc(rawFrom))) : 1;
  let weekTo = Number.isFinite(rawTo) ? Math.min(20, Math.max(weekFrom, Math.trunc(rawTo))) : 20;
  if (query.week && /^W\d{1,2}$/i.test(String(query.week))) {
    weekFrom = weekTo = Math.min(20, Math.max(1, Number(String(query.week).slice(1))));
  }

  const startMs = new Date(winStart).getTime();
  const fromIso = new Date(startMs + (weekFrom - 1) * 7 * DAY_MS).toISOString().replace(/\.\d{3}Z$/, "Z");
  // mo rong den hien tai neu chon den tuan 20 (ke ca click o W20 tren heatmap) de don hang demo truc tiep luc bao ve ko bi lot ra ngoai
  const windowEndMs = startMs + weekTo * 7 * DAY_MS;
  const toMs = weekTo === 20 ? Math.max(windowEndMs, Date.now() + 60_000) : windowEndMs;
  const toIso = new Date(toMs).toISOString().replace(/\.\d{3}Z$/, "Z");

  let facultyId = query.facultyId ? parsePositiveId(query.facultyId) : null;
  if (!facultyId && query.facultyCode) {
    facultyId = analyticsRepo.findFacultyIdByCode(db, String(query.facultyCode).trim().toUpperCase());
  }
  const courseCode = query.courseCode ? String(query.courseCode).trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "") : "";
  const spotCode = query.spotCode ? String(query.spotCode).trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "") : "";
  const funnelStep = query.funnelStep && VALID_FUNNEL_STEPS.has(String(query.funnelStep)) ? String(query.funnelStep) : "";

  const extraOrderWhere = [], extraOrderParams = [];
  if (facultyId) { extraOrderWhere.push("(bu.faculty_id = ? OR su.faculty_id = ?)"); extraOrderParams.push(facultyId, facultyId); }
  if (courseCode) { extraOrderWhere.push("c.course_code = ?"); extraOrderParams.push(courseCode); }
  if (spotCode) { extraOrderWhere.push("ms.code = ?"); extraOrderParams.push(spotCode); }
  if (query.category) { extraOrderWhere.push("l.category = ?"); extraOrderParams.push(query.category); }
  if (query.paymentMethod) { extraOrderWhere.push("o.payment_method = ?"); extraOrderParams.push(query.paymentMethod); }
  if (query.utmSource) { extraOrderWhere.push("o.utm_source = ?"); extraOrderParams.push(query.utmSource); }
  if (funnelStep) {
    extraOrderWhere.push("o.session_id IN (SELECT DISTINCT session_id FROM events WHERE event_type = ? AND session_id IS NOT NULL)");
    extraOrderParams.push(funnelStep);
  }

  const eventWhere = ["e.created_at >= ?", "e.created_at <= ?"], eventParams = [fromIso, toIso];
  if (query.utmSource) { eventWhere.push("e.utm_source = ?"); eventParams.push(query.utmSource); }
  if (facultyId) { eventWhere.push("(c.faculty_id = ? OR u_sel.faculty_id = ?)"); eventParams.push(facultyId, facultyId); }
  if (courseCode) { eventWhere.push("c.course_code = ?"); eventParams.push(courseCode); }
  if (spotCode) {
    eventWhere.push("(ms.code = ? OR e.session_id IN (SELECT DISTINCT o2.session_id FROM orders o2 JOIN meetup_spots m2 ON m2.id = o2.meetup_spot_id WHERE m2.code = ? AND o2.session_id IS NOT NULL))");
    eventParams.push(spotCode, spotCode);
  }
  if (query.paymentMethod) {
    eventWhere.push("e.session_id IN (SELECT DISTINCT session_id FROM orders WHERE payment_method = ? AND session_id IS NOT NULL)");
    eventParams.push(query.paymentMethod);
  }
  if (funnelStep) {
    eventWhere.push("e.session_id IN (SELECT DISTINCT session_id FROM events WHERE event_type = ? AND session_id IS NOT NULL)");
    eventParams.push(funnelStep);
  }

  return {
    winStart, fromIso, toIso,
    whereSql: ["o.created_at >= ?", "o.created_at <= ?", ...extraOrderWhere].join(" AND "),
    params: [fromIso, toIso, ...extraOrderParams],
    extraOrderSql: extraOrderWhere.length ? `AND ${extraOrderWhere.join(" AND ")}` : "",
    extraOrderParams,
    eventWhereSql: eventWhere.join(" AND "),
    eventParams,
  };
}

// e4: 6 nhom chi so kpi chuan hoc phan cho the tong quan dashboard
export function getOverviewKpis(db, query = {}) {
  const f = buildFilterSpec(db, query);
  const ord = analyticsRepo.queryOrderMetrics(db, f);
  const funnelRows = analyticsRepo.queryFunnelSummary(db, f, query.category);
  const sessMap = new Map(funnelRows.map((r) => [r.event_type, r.sessions]));
  const viewSess = sessMap.get("page_view") || 0;
  const checkoutSess = sessMap.get("begin_checkout") || 0;
  const purchaseSess = sessMap.get("purchase") || 0;

  const rep = analyticsRepo.queryRepeatBuyers(db, f);
  const ref = analyticsRepo.queryReferralMetrics(db, f.fromIso, f.toIso);
  const pay = analyticsRepo.queryPaymentStats(db, f);
  const rev = analyticsRepo.queryReviewStats(db, f);
  const { p95_latency_ms, error_rate } = getLatencyStats();

  const netRev = ord.net_revenue_vnd || 0;
  const vndCnt = ord.vnd_completed_cnt || 0;
  const completed = ord.completed_cnt || 0;
  const noShow = ord.noshow_cnt || 0;

  return {
    net_revenue_vnd: netRev,
    credit_volume: ord.credit_volume || 0,
    aov_vnd: vndCnt > 0 ? Math.round(netRev / vndCnt) : 0,
    conversion_rate: viewSess > 0 ? Number(((purchaseSess / viewSess) * 100).toFixed(2)) : 0,
    repeat_purchase_rate: rep.buyers > 0 ? Number(((rep.repeat_buyers / rep.buyers) * 100).toFixed(2)) : 0,
    k_factor: ref.total_users > 0 && ref.click_cnt > 0 ? Number(((ref.reg_cnt / ref.total_users) * (ref.ver_cnt / ref.click_cnt)).toFixed(2)) : 0,
    abandonment_rate: checkoutSess > 0 ? Number(((1 - purchaseSess / checkoutSess) * 100).toFixed(2)) : 0,
    payment_success_rate: pay.valid_attempts > 0 ? Number(((pay.valid_ok / pay.valid_attempts) * 100).toFixed(1)) : 100,
    order_cycle_hours: ord.avg_cycle_hours ? Number(ord.avg_cycle_hours.toFixed(1)) : 0,
    meetup_success_rate: completed + noShow > 0 ? Number(((completed / (completed + noShow)) * 100).toFixed(1)) : 100,
    p95_latency_ms,
    error_rate,
    csat_avg: rev.csat_avg ? Number(rev.csat_avg.toFixed(2)) : 0,
    nps_score: rev.total_rev > 0 ? Math.round(((rev.promoters - rev.detractors) / rev.total_rev) * 100) : 0,
    dispute_rate: ord.total_orders > 0 ? Number(((ord.dispute_cnt / ord.total_orders) * 100).toFixed(2)) : 0,
  };
}

// e5: du lieu cho 5 bieu do echarts/leaflet (heatmap, network graph, ban do 7 diem, pheu+series, giam sat audit)
export function getChartsData(db, query = {}) {
  const f = buildFilterSpec(db, query);
  const weeks = Array.from({ length: 20 }, (_, i) => `W${String(i + 1).padStart(2, "0")}`);
  const { courses, raw } = analyticsRepo.queryHeatmap(db, f.winStart, f, query.category);
  const courseIdx = new Map(courses.map((c, idx) => [c.course_code, idx]));

  const funnelSteps = ["page_view", "product_view", "initiate_trade", "begin_checkout", "purchase"];
  const funnelMap = new Map(analyticsRepo.queryFunnelSummary(db, f, query.category).map((r) => [r.event_type, r.sessions]));
  const spots = analyticsRepo.queryMeetupSpotStats(db, f).map((m) => ({
    ...m,
    success_rate: m.completed + m.no_show > 0 ? Number(((m.completed / (m.completed + m.no_show)) * 100).toFixed(1)) : 100,
  }));

  return {
    heatmap_20w: { weeks, courses: courses.map((c) => c.course_code), values: raw.map((r) => [r.wk - 1, courseIdx.get(r.course_code), r.cnt]) },
    network_graph_faculties: analyticsRepo.queryNetworkGraph(db, f),
    meetup_spots_stats: spots,
    funnel_and_timeseries: {
      funnel: funnelSteps.map((step) => ({ step, sessions: funnelMap.get(step) || 0 })),
      weekly_series: analyticsRepo.queryWeeklyTimeseries(db, f.winStart, f).map((r) => ({
        ...r,
        week: `W${String(r.wk).padStart(2, "0")}`,
      })),
    },
    security_audit: analyticsRepo.querySecurityAudit(db, f.fromIso, f.toIso),
  };
}

// e6: drilldown chi tiet don/log khi click vao bieu do hoac bang an toan
export function getDrilldownRows(db, query = {}) {
  const type = String(query.type || "course");
  if (!VALID_DRILLDOWN_TYPES.has(type)) {
    throw new AppError(400, "VALIDATION_ERROR", "Loại drilldown không hợp lệ.");
  }
  const f = buildFilterSpec(db, query);
  return analyticsRepo.queryDrilldownRows(db, type, String(query.key || "").trim(), f);
}
