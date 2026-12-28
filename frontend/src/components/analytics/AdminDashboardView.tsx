"use client";

import React, { useCallback, useEffect, useState } from "react";
import { BarChart3, Scale } from "lucide-react";
import { apiFetch } from "@/lib/apiClient";
import type { AnalyticsCharts, AnalyticsFilters, AnalyticsOverview } from "@/types";
import { AdminFilterBar } from "./AdminFilterBar";
import { BiChartsGrid } from "./BiChartsGrid";
import { DrilldownDrawer } from "./DrilldownDrawer";
import { KpiCardGrid } from "./KpiCardGrid";
import { ModerationPanel } from "./ModerationPanel";

const DEFAULT_FILTERS: AnalyticsFilters = {
  weekFrom: 1,
  weekTo: 20,
  facultyId: "",
  category: "",
  paymentMethod: "",
  utmSource: "",
};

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

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">
            Admin BI Dashboard & Kiểm duyệt Sàn HCMUTE
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Giám sát 6 nhóm KPI thương mại điện tử, 5 biểu đồ cross-filter và xử lý tranh chấp O2O.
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
          {loading || !overview || !charts ? (
            <div className="space-y-4">
              <div className="h-40 animate-pulse rounded-[14px] bg-white" />
              <div className="h-80 animate-pulse rounded-[14px] bg-white" />
            </div>
          ) : (
            <>
              <KpiCardGrid kpi={overview} />
              <BiChartsGrid charts={charts} onDrilldown={setDrillSpec} />
            </>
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
