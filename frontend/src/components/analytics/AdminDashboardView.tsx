"use client";

import React, { useCallback, useEffect, useState } from "react";
import { BarChart3, FilterX, Scale, X } from "lucide-react";
import { apiFetch } from "@/lib/apiClient";
import { FACULTY_META } from "@/lib/constants";
import type { AnalyticsCharts, AnalyticsFilters, AnalyticsOverview, FacultyCode } from "@/types";
import { AdminFilterBar } from "./AdminFilterBar";
import { BiChartsGrid } from "./BiChartsGrid";
import { DrilldownDrawer } from "./DrilldownDrawer";
import { KpiCardGrid } from "./KpiCardGrid";
import { ModerationPanel } from "./ModerationPanel";

const DEFAULT_FILTERS: AnalyticsFilters = {
  weekFrom: 1,
  weekTo: 20,
  facultyId: "",
  courseCode: "",
  spotCode: "",
  funnelStep: "",
  category: "",
  paymentMethod: "",
  utmSource: "",
};

const FACULTY_CODES: FacultyCode[] = ["FIT", "FME", "FEEE", "FE", "FCE"];

export function AdminDashboardView() {
  const [tab, setTab] = useState<"bi" | "moderation">("bi");
  const [filters, setFilters] = useState<AnalyticsFilters>(DEFAULT_FILTERS);
  const [overview, setOverview] = useState<AnalyticsOverview | null>(null);
  const [charts, setCharts] = useState<AnalyticsCharts | null>(null);
  const [loading, setLoading] = useState(true);
  const [drillSpec, setDrillSpec] = useState<{
    type: "course" | "spot" | "faculty" | "audit";
    key: string;
    week?: string;
    title: string;
  } | null>(null);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (filters.weekFrom) params.set("weekFrom", String(filters.weekFrom));
    if (filters.weekTo) params.set("weekTo", String(filters.weekTo));
    if (filters.facultyId) params.set("facultyId", filters.facultyId);
    if (filters.courseCode) params.set("courseCode", filters.courseCode);
    if (filters.spotCode) params.set("spotCode", filters.spotCode);
    if (filters.funnelStep) params.set("funnelStep", filters.funnelStep);
    if (filters.category) params.set("category", filters.category);
    if (filters.paymentMethod) params.set("paymentMethod", filters.paymentMethod);
    if (filters.utmSource) params.set("utmSource", filters.utmSource);

    try {
      const qs = params.toString();
      const [ovRes, chRes] = await Promise.all([
        apiFetch<AnalyticsOverview>(`/analytics/overview?${qs}`, { cache: "no-store" }),
        apiFetch<AnalyticsCharts>(`/analytics/charts?${qs}`, { cache: "no-store" }),
      ]);
      setOverview(ovRes.data);
      setCharts(chRes.data);
    } catch {
      setOverview(null);
      setCharts(null);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  const activeChips: { label: string; clear: () => void }[] = [];
  if (filters.weekFrom && filters.weekTo && (filters.weekFrom !== 1 || filters.weekTo !== 20)) {
    activeChips.push({
      label:
        filters.weekFrom === filters.weekTo
          ? `Tuần: W${String(filters.weekFrom).padStart(2, "0")}`
          : `Tuần: W${String(filters.weekFrom).padStart(2, "0")}–W${String(filters.weekTo).padStart(2, "0")}`,
      clear: () => setFilters((f) => ({ ...f, weekFrom: 1, weekTo: 20 })),
    });
  }
  if (filters.facultyId) {
    const code = FACULTY_CODES[Number(filters.facultyId) - 1];
    const name = code ? `${code} — ${FACULTY_META[code].name}` : `Khoa #${filters.facultyId}`;
    activeChips.push({
      label: `Khoa: ${name}`,
      clear: () => setFilters((f) => ({ ...f, facultyId: "" })),
    });
  }
  if (filters.courseCode) {
    activeChips.push({
      label: `Học phần: ${filters.courseCode}`,
      clear: () => setFilters((f) => ({ ...f, courseCode: "" })),
    });
  }
  if (filters.spotCode) {
    activeChips.push({
      label: `Điểm hẹn: ${filters.spotCode}`,
      clear: () => setFilters((f) => ({ ...f, spotCode: "" })),
    });
  }
  if (filters.funnelStep) {
    activeChips.push({
      label: `Bước phễu: ${filters.funnelStep}`,
      clear: () => setFilters((f) => ({ ...f, funnelStep: "" })),
    });
  }
  if (filters.category) {
    activeChips.push({
      label: `Danh mục: ${filters.category}`,
      clear: () => setFilters((f) => ({ ...f, category: "" })),
    });
  }
  if (filters.paymentMethod) {
    activeChips.push({
      label: `Thanh toán: ${filters.paymentMethod}`,
      clear: () => setFilters((f) => ({ ...f, paymentMethod: "" })),
    });
  }
  if (filters.utmSource) {
    activeChips.push({
      label: `UTM: ${filters.utmSource}`,
      clear: () => setFilters((f) => ({ ...f, utmSource: "" })),
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">
            Admin BI Dashboard & Kiểm duyệt Sàn HCMUTE
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Giám sát 6 nhóm KPI thương mại điện tử, lọc chéo trực tiếp giữa 5 biểu đồ và xử lý tranh chấp O2O.
          </p>
        </div>

        <div className="flex rounded-[10px] border border-[#CBD5E1] bg-white p-1">
          <button
            type="button"
            onClick={() => setTab("bi")}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-[8px] px-4 text-xs font-semibold transition ${
              tab === "bi" ? "bg-[#005A9C] text-white" : "text-[#475569] hover:text-[#0F172A]"
            }`}
          >
            <BarChart3 className="h-4 w-4" aria-hidden="true" />
            Thống kê BI
          </button>
          <button
            type="button"
            onClick={() => setTab("moderation")}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-[8px] px-4 text-xs font-semibold transition ${
              tab === "moderation" ? "bg-[#005A9C] text-white" : "text-[#475569] hover:text-[#0F172A]"
            }`}
          >
            <Scale className="h-4 w-4" aria-hidden="true" />
            Kiểm duyệt & Tranh chấp
          </button>
        </div>
      </div>

      {tab === "bi" ? (
        <>
          <AdminFilterBar
            filters={filters}
            onChange={setFilters}
            onReset={() => setFilters(DEFAULT_FILTERS)}
          />

          {activeChips.length > 0 ? (
            <div
              aria-label="Bộ lọc chéo đang áp dụng"
              className="flex flex-wrap items-center gap-2 rounded-[12px] border border-[#BAE6FD] bg-[#F0F9FF] px-4 py-2.5"
            >
              <span className="text-xs font-semibold text-[#0369A1]">Đang lọc chéo toàn Dashboard:</span>
              {activeChips.map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  onClick={chip.clear}
                  className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full border border-[#005A9C]/30 bg-white px-3 text-xs font-semibold text-[#005A9C] hover:bg-[#FEE2E2] hover:text-[#B91C1C]"
                >
                  <span>{chip.label}</span>
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ))}
              <button
                type="button"
                onClick={() => setFilters(DEFAULT_FILTERS)}
                className="ml-auto inline-flex min-h-[32px] items-center gap-1 rounded-[8px] px-2.5 text-xs font-semibold text-[#475569] hover:bg-white hover:text-[#0F172A]"
              >
                <FilterX className="h-3.5 w-3.5" aria-hidden="true" />
                Xóa tất cả
              </button>
            </div>
          ) : null}

          {!overview && !loading ? (
            <div className="rounded-[14px] border border-[#FECACA] bg-white p-6 text-sm text-[#B91C1C]">
              Không thể tải dữ liệu thống kê BI cho tổ hợp lọc này. Hãy bấm Đặt lại lọc.
            </div>
          ) : !overview || !charts ? (
            <div className="space-y-4">
              <div className="h-40 animate-pulse rounded-[14px] bg-white" />
              <div className="h-80 animate-pulse rounded-[14px] bg-white" />
            </div>
          ) : (
            <div className={loading ? "opacity-65 transition-opacity" : "transition-opacity"}>
              <div className="space-y-6">
                <KpiCardGrid kpi={overview} />
                <BiChartsGrid
                  charts={charts}
                  filters={filters}
                  onFiltersChange={setFilters}
                  onDrilldown={setDrillSpec}
                />
              </div>
            </div>
          )}
        </>
      ) : (
        <ModerationPanel onChanged={() => void loadAnalytics()} />
      )}

      <DrilldownDrawer
        spec={drillSpec}
        filters={filters}
        onClose={() => setDrillSpec(null)}
      />
    </div>
  );
}