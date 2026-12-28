"use client";

import React, { useMemo } from "react";
import type { EChartsOption } from "echarts";
import { ListFilter } from "lucide-react";
import { SeverityBadge, ZoneBadge } from "@/components/ui/StatusBadge";
import { FACULTY_META } from "@/lib/constants";
import { formatDateTimeVi } from "@/lib/formatters";
import type { AnalyticsCharts, AnalyticsFilters } from "@/types";
import { EChartsPanelDynamic } from "./EChartsPanelDynamic";
import { SpotSuccessMapDynamic } from "./SpotSuccessMapDynamic";

interface BiChartsGridProps {
  charts: AnalyticsCharts;
  filters: AnalyticsFilters;
  onFiltersChange: (next: AnalyticsFilters) => void;
  onDrilldown: (spec: { type: "course" | "spot" | "faculty" | "audit"; key: string; week?: string; title: string }) => void;
}

const FUNNEL_STEP_LABELS: Record<string, string> = {
  page_view: "Xem trang",
  product_view: "Xem tin sách",
  initiate_trade: "Chọn thanh toán",
  begin_checkout: "Tạo đơn hàng",
  purchase: "Hoàn tất mua",
};

export function BiChartsGrid({ charts, filters, onFiltersChange, onDrilldown }: BiChartsGridProps) {
  const heatmapOption = useMemo<EChartsOption>(() => {
    const maxVal = Math.max(1, ...charts.heatmap_20w.values.map((v) => v[2]));
    const activeWeekIdx =
      filters.weekFrom && filters.weekFrom === filters.weekTo ? filters.weekFrom - 1 : -1;
    const activeCourseIdx = filters.courseCode
      ? charts.heatmap_20w.courses.indexOf(filters.courseCode)
      : -1;

    return {
      tooltip: {
        position: "top",
        backgroundColor: "#0F172A",
        borderColor: "#334155",
        textStyle: { color: "#FFFFFF", fontSize: 12 },
        formatter: (params: unknown) => {
          const p = params as { value: [number, number, number] };
          const w = charts.heatmap_20w.weeks[p.value[0]] || "";
          const c = charts.heatmap_20w.courses[p.value[1]] || "";
          return `<strong>${c}</strong> (${w})<br/>Tương tác: <strong>${p.value[2]}</strong><br/><span style="color:#93C5FD;font-size:11px">Nhấp để lọc chéo toàn Dashboard</span>`;
        },
      },
      grid: { top: 20, bottom: 32, left: 95, right: 20 },
      xAxis: { type: "category", data: charts.heatmap_20w.weeks, axisLabel: { fontSize: 10, color: "#475569" } },
      yAxis: { type: "category", data: charts.heatmap_20w.courses, axisLabel: { fontSize: 10, color: "#0F172A" } },
      visualMap: {
        min: 0,
        max: maxVal,
        show: false,
        inRange: { color: ["#F1F5F9", "#DBEAFE", "#93C5FD", "#2563EB", "#004477"] },
      },
      series: [
        {
          name: "Mùa vụ Học phần",
          type: "heatmap",
          data: charts.heatmap_20w.values.map(([wIdx, cIdx, val]) => {
            const isSelectedCell =
              (activeCourseIdx === -1 || cIdx === activeCourseIdx) &&
              (activeWeekIdx === -1 || wIdx === activeWeekIdx);
            return {
              value: [wIdx, cIdx, val],
              itemStyle:
                activeCourseIdx !== -1 || activeWeekIdx !== -1
                  ? isSelectedCell
                    ? { borderColor: "#0F172A", borderWidth: 1.5, opacity: 1 }
                    : { opacity: 0.35 }
                  : undefined,
            };
          }),
        },
      ],
    };
  }, [charts.heatmap_20w, filters.courseCode, filters.weekFrom, filters.weekTo]);

  const networkOption = useMemo<EChartsOption>(() => {
    const selectedFacId = filters.facultyId ? Number(filters.facultyId) : null;
    const nodes = charts.network_graph_faculties.nodes.map((n) => {
      const isSelected = selectedFacId === n.id;
      const dimmed = selectedFacId !== null && !isSelected;
      return {
        id: String(n.id),
        name: `${n.code}\n(${n.total_orders})`,
        value: n.total_orders,
        symbolSize: Math.max(36, Math.min(68, 30 + Math.sqrt(n.total_orders) * 2.2)),
        itemStyle: {
          color: FACULTY_META[n.code]?.chartColor || "#005A9C",
          borderColor: isSelected ? "#0F172A" : "#FFFFFF",
          borderWidth: isSelected ? 4 : 2,
          opacity: dimmed ? 0.35 : 1,
        },
        facultyId: n.id,
        facultyCode: n.code,
      };
    });
    const links = charts.network_graph_faculties.links.map((l) => {
      const connected = selectedFacId === null || l.source === selectedFacId || l.target === selectedFacId;
      return {
        source: String(l.source),
        target: String(l.target),
        value: l.weight,
        lineStyle: {
          width: Math.max(1.5, Math.min(7, l.weight / 10)),
          opacity: connected ? 0.7 : 0.12,
          curveness: 0.18,
        },
      };
    });

    return {
      tooltip: {
        backgroundColor: "#0F172A",
        textStyle: { color: "#FFFFFF", fontSize: 12 },
      },
      series: [
        {
          type: "graph",
          layout: "circular",
          roam: false,
          label: { show: true, position: "inside", color: "#FFFFFF", fontSize: 11, fontWeight: "bold" },
          edgeSymbol: ["none", "arrow"],
          edgeSymbolSize: 7,
          data: nodes,
          links,
        },
      ],
    };
  }, [charts.network_graph_faculties, filters.facultyId]);

  const funnelOption = useMemo<EChartsOption>(() => {
    return {
      tooltip: { trigger: "item", backgroundColor: "#0F172A", textStyle: { color: "#FFFFFF" } },
      series: [
        {
          type: "funnel",
          left: "8%",
          width: "84%",
          top: 16,
          bottom: 16,
          label: { show: true, position: "inside", color: "#0F172A", fontWeight: "bold" },
          data: charts.funnel_and_timeseries.funnel.map((f, idx) => {
            const palette = ["#DBEAFE", "#93C5FD", "#60A5FA", "#2563EB", "#005A9C"];
            const isSelected = filters.funnelStep === f.step;
            const dimmed = Boolean(filters.funnelStep && !isSelected);
            return {
              name: `${FUNNEL_STEP_LABELS[f.step] || f.step} (${f.sessions})`,
              value: f.sessions,
              stepKey: f.step,
              itemStyle: {
                color: palette[idx % palette.length],
                borderColor: isSelected ? "#0F172A" : "transparent",
                borderWidth: isSelected ? 2 : 0,
                opacity: dimmed ? 0.38 : 1,
              },
            };
          }),
        },
      ],
    };
  }, [charts.funnel_and_timeseries.funnel, filters.funnelStep]);

  const timeseriesOption = useMemo<EChartsOption>(() => {
    const series = charts.funnel_and_timeseries.weekly_series;
    const singleWeek =
      filters.weekFrom && filters.weekFrom === filters.weekTo ? `W${String(filters.weekFrom).padStart(2, "0")}` : null;

    return {
      tooltip: { trigger: "axis", backgroundColor: "#0F172A", textStyle: { color: "#FFFFFF" } },
      legend: { data: ["Doanh thu VND", "Khối lượng Credit"], bottom: 0, textStyle: { fontSize: 11 } },
      grid: { top: 34, bottom: 42, left: 65, right: 48 },
      xAxis: { type: "category", data: series.map((s) => s.week), axisLabel: { fontSize: 10, color: "#475569" } },
      yAxis: [
        { type: "value", name: "VND", axisLabel: { fontSize: 10, color: "#475569" } },
        { type: "value", name: "Credit", axisLabel: { fontSize: 10, color: "#B45309" } },
      ],
      series: [
        {
          name: "Doanh thu VND",
          type: "bar",
          data: series.map((s) => ({
            value: s.vnd_revenue,
            weekNum: s.wk,
            itemStyle: {
              color: "#005A9C",
              borderRadius: [4, 4, 0, 0],
              opacity: singleWeek && singleWeek !== s.week ? 0.35 : 1,
              borderColor: singleWeek === s.week ? "#0F172A" : "transparent",
              borderWidth: singleWeek === s.week ? 1.5 : 0,
            },
          })),
        },
        {
          name: "Khối lượng Credit",
          type: "line",
          yAxisIndex: 1,
          data: series.map((s) => ({ value: s.credit_volume, weekNum: s.wk })),
          itemStyle: { color: "#D97706" },
          lineStyle: { width: 2.5 },
        },
      ],
    };
  }, [charts.funnel_and_timeseries.weekly_series, filters.weekFrom, filters.weekTo]);

  function toggleSpotFilter(code: string) {
    onFiltersChange({
      ...filters,
      spotCode: filters.spotCode === code ? "" : code,
    });
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <section className="rounded-[14px] border border-[#E2E8F0] bg-white p-5 xl:col-span-7">
          <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[#0F172A]">
                1. Heatmap Mùa vụ 20 Tuần × 30 Học phần
              </h2>
              <p className="text-xs text-[#475569]">
                Nhấp ô để lọc chéo toàn bộ biểu đồ theo học phần & tuần (nhấp lại để bỏ lọc).
              </p>
            </div>
            {filters.courseCode ? (
              <button
                type="button"
                onClick={() =>
                  onDrilldown({
                    type: "course",
                    key: filters.courseCode!,
                    week:
                      filters.weekFrom && filters.weekFrom === filters.weekTo
                        ? `W${String(filters.weekFrom).padStart(2, "0")}`
                        : undefined,
                    title: `Chi tiết đơn học phần ${filters.courseCode}`,
                  })
                }
                className="inline-flex min-h-[36px] items-center gap-1 rounded-[8px] border border-[#005A9C] bg-[#F0F9FF] px-3 text-xs font-semibold text-[#005A9C] hover:bg-[#E0F2FE]"
              >
                <ListFilter className="h-3.5 w-3.5" aria-hidden="true" />
                Xem bảng {filters.courseCode}
              </button>
            ) : null}
          </div>
          <EChartsPanelDynamic
            option={heatmapOption}
            heightClass="h-[440px]"
            onChartClick={(p) => {
              const val = p.value as [number, number, number] | undefined;
              if (!val) return;
              const wkNum = val[0] + 1;
              const courseCode = charts.heatmap_20w.courses[val[1]];
              if (!courseCode) return;

              const isSame =
                filters.courseCode === courseCode &&
                filters.weekFrom === wkNum &&
                filters.weekTo === wkNum;
              onFiltersChange({
                ...filters,
                courseCode: isSame ? "" : courseCode,
                weekFrom: isSame ? 1 : wkNum,
                weekTo: isSame ? 20 : wkNum,
              });
            }}
          />
        </section>

        <section className="rounded-[14px] border border-[#E2E8F0] bg-white p-5 xl:col-span-5">
          <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[#0F172A]">
                2. Network Graph Giao dịch Liên khoa (5 Khoa)
              </h2>
              <p className="text-xs text-[#475569]">
                Nhấp nút Khoa để lọc chéo KPI & các biểu đồ khác (nhấp lại để hiện đủ 5 Khoa).
              </p>
            </div>
            {filters.facultyId ? (
              <button
                type="button"
                onClick={() =>
                  onDrilldown({
                    type: "faculty",
                    key: filters.facultyId!,
                    title: `Giao dịch liên quan Khoa #${filters.facultyId}`,
                  })
                }
                className="inline-flex min-h-[36px] items-center gap-1 rounded-[8px] border border-[#005A9C] bg-[#F0F9FF] px-3 text-xs font-semibold text-[#005A9C] hover:bg-[#E0F2FE]"
              >
                <ListFilter className="h-3.5 w-3.5" aria-hidden="true" />
                Xem đơn Khoa
              </button>
            ) : null}
          </div>
          <EChartsPanelDynamic
            option={networkOption}
            heightClass="h-[440px]"
            onChartClick={(p) => {
              const data = p.data as { facultyId?: number } | undefined;
              if (!data?.facultyId) return;
              const nextId = String(data.facultyId);
              onFiltersChange({
                ...filters,
                facultyId: filters.facultyId === nextId ? "" : nextId,
              });
            }}
          />
        </section>
      </div>

      <section className="rounded-[14px] border border-[#E2E8F0] bg-white p-5">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">
              3. Bản đồ & Tỷ lệ Giao dịch Thành công tại 7 Điểm hẹn O2O
            </h2>
            <p className="text-xs text-[#475569]">
              Nhấp điểm hẹn trên bản đồ hoặc thanh bên phải để lọc chéo toàn Dashboard; bấm &quot;Chi tiết&quot; để mở danh sách đơn.
            </p>
          </div>
          {filters.spotCode ? (
            <button
              type="button"
              onClick={() =>
                onDrilldown({
                  type: "spot",
                  key: filters.spotCode!,
                  title: `Đơn hàng tại điểm hẹn ${filters.spotCode}`,
                })
              }
              className="inline-flex min-h-[36px] items-center gap-1 rounded-[8px] border border-[#005A9C] bg-[#F0F9FF] px-3 text-xs font-semibold text-[#005A9C] hover:bg-[#E0F2FE]"
            >
              <ListFilter className="h-3.5 w-3.5" aria-hidden="true" />
              Xem đơn tại {filters.spotCode}
            </button>
          ) : null}
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <SpotSuccessMapDynamic
              spots={charts.meetup_spots_stats}
              selectedSpotCode={filters.spotCode}
              onSelectSpotCode={toggleSpotFilter}
            />
          </div>
          <div className="space-y-2.5 lg:col-span-6">
            {charts.meetup_spots_stats.map((s) => {
              const isSelected = filters.spotCode === s.code;
              const dimmed = Boolean(filters.spotCode && !isSelected);
              return (
                <div
                  key={s.id}
                  className={`flex items-stretch gap-2 rounded-[10px] border p-3 transition ${
                    isSelected
                      ? "border-[#005A9C] bg-[#EFF6FF] ring-1 ring-[#005A9C]"
                      : dimmed
                      ? "border-[#E2E8F0] bg-[#F8FAFC] opacity-55 hover:opacity-100"
                      : "border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#005A9C]"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleSpotFilter(s.code)}
                    className="flex min-h-[44px] flex-1 flex-col gap-1.5 text-left"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#0F172A]">{s.name}</span>
                      <div className="flex items-center gap-2">
                        <ZoneBadge zone={s.zone_type} />
                        <span className="font-bold text-[#005A9C] tabular-nums">{s.success_rate}%</span>
                      </div>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
                      <div
                        className="h-full rounded-full bg-[#005A9C]"
                        style={{ width: `${Math.min(100, s.success_rate)}%` }}
                      />
                    </div>
                    <span className="text-[11px] text-[#475569] tabular-nums">
                      Thành công: {s.completed} • NO_SHOW: {s.no_show} • Tổng: {s.total} đơn
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onDrilldown({
                        type: "spot",
                        key: s.code,
                        title: `Đơn hàng tại ${s.name}`,
                      })
                    }
                    className="inline-flex min-h-[44px] shrink-0 items-center rounded-[8px] border border-[#CBD5E1] bg-white px-2.5 text-xs font-semibold text-[#0F172A] hover:border-[#005A9C] hover:text-[#005A9C]"
                  >
                    Chi tiết
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-[14px] border border-[#E2E8F0] bg-white p-5 lg:col-span-5">
          <div className="mb-2">
            <h2 className="text-base font-semibold text-[#0F172A]">
              4a. Phễu Chuyển đổi 5 Bước (Funnel Sessions)
            </h2>
            <p className="text-xs text-[#475569]">
              Nhấp từng tầng phễu để lọc chéo nhóm phiên chuyển đổi trên toàn Dashboard.
            </p>
          </div>
          <EChartsPanelDynamic
            option={funnelOption}
            heightClass="h-[310px]"
            onChartClick={(p) => {
              const d = p.data as { stepKey?: string } | undefined;
              if (!d?.stepKey) return;
              onFiltersChange({
                ...filters,
                funnelStep: filters.funnelStep === d.stepKey ? "" : d.stepKey,
              });
            }}
          />
        </section>

        <section className="rounded-[14px] border border-[#E2E8F0] bg-white p-5 lg:col-span-7">
          <div className="mb-2">
            <h2 className="text-base font-semibold text-[#0F172A]">
              4b. Xu hướng Doanh thu VND & Credit qua 20 Tuần
            </h2>
            <p className="text-xs text-[#475569]">
              Nhấp cột tuần (W01–W20) để thu hẹp toàn bộ KPI & biểu đồ về tuần đó.
            </p>
          </div>
          <EChartsPanelDynamic
            option={timeseriesOption}
            heightClass="h-[310px]"
            onChartClick={(p) => {
              const d = p.data as { weekNum?: number } | undefined;
              const wkNum = d?.weekNum || (typeof p.dataIndex === "number" ? charts.funnel_and_timeseries.weekly_series[p.dataIndex]?.wk : undefined);
              if (!wkNum) return;
              const isSame = filters.weekFrom === wkNum && filters.weekTo === wkNum;
              onFiltersChange({
                ...filters,
                weekFrom: isSame ? 1 : wkNum,
                weekTo: isSame ? 20 : wkNum,
              });
            }}
          />
        </section>
      </div>

      <section className="rounded-[14px] border border-[#E2E8F0] bg-white p-5">
        <div className="mb-4">
          <h2 className="text-base font-semibold text-[#0F172A]">
            5. Giám sát An toàn Hệ thống & Nhật ký Audit Logs
          </h2>
          <p className="text-xs text-[#475569]">
            Bấm vào từng nhóm cảnh báo bên dưới để xem chi tiết địa chỉ IP và payload vi phạm.
          </p>
        </div>

        <div className="mb-4 flex flex-wrap gap-2">
          {charts.security_audit.summary.map((s) => (
            <button
              key={`${s.action}-${s.severity}`}
              type="button"
              onClick={() =>
                onDrilldown({
                  type: "audit",
                  key: s.action,
                  title: `Nhật ký sự kiện bảo mật: ${s.action}`,
                })
              }
              className="inline-flex min-h-[44px] items-center gap-2 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#0F172A] hover:border-[#005A9C]"
            >
              <SeverityBadge severity={s.severity} />
              <span className="font-mono">{s.action}</span>
              <span className="rounded-full bg-white px-2 py-0.5 text-[#005A9C] tabular-nums">
                {s.count}
              </span>
            </button>
          ))}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead>
              <tr className="border-b border-[#E2E8F0] uppercase text-[#475569]">
                <th className="py-2 pr-3">Thời gian</th>
                <th className="py-2 pr-3">Mức độ</th>
                <th className="py-2 pr-3">Hành động</th>
                <th className="py-2 pr-3">IP Client</th>
                <th className="py-2">Chi tiết JSON</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {charts.security_audit.recent_logs.slice(0, 12).map((log) => (
                <tr key={log.id}>
                  <td className="py-2.5 pr-3 text-[#475569] tabular-nums">
                    {formatDateTimeVi(log.created_at)}
                  </td>
                  <td className="py-2.5 pr-3">
                    <SeverityBadge severity={log.severity} />
                  </td>
                  <td className="py-2.5 pr-3 font-mono font-semibold text-[#0F172A]">
                    {log.action}
                  </td>
                  <td className="py-2.5 pr-3 font-mono text-[#475569]">{log.ip_address || "—"}</td>
                  <td className="max-w-md truncate py-2.5 font-mono text-[11px] text-[#475569]">
                    {log.details_json || "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}