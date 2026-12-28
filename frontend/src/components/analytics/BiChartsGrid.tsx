"use client";

import React, { useMemo } from "react";
import type { EChartsOption } from "echarts";
import { SeverityBadge, ZoneBadge } from "@/components/ui/StatusBadge";
import { FACULTY_META } from "@/lib/constants";
import { formatDateTimeVi } from "@/lib/formatters";
import type { AnalyticsCharts } from "@/types";
import { EChartsPanelDynamic } from "./EChartsPanelDynamic";
import { SpotSuccessMapDynamic } from "./SpotSuccessMapDynamic";

interface BiChartsGridProps {
  charts: AnalyticsCharts;
  onDrilldown: (spec: { type: "course" | "spot" | "faculty" | "audit"; key: string; week?: string; title: string }) => void;
}

export function BiChartsGrid({ charts, onDrilldown }: BiChartsGridProps) {
  const heatmapOption = useMemo<EChartsOption>(() => {
    const maxVal = Math.max(1, ...charts.heatmap_20w.values.map((v) => v[2]));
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
          return `<strong>${c}</strong> (${w})<br/>Tương tác: <strong>${p.value[2]}</strong>`;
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
          data: charts.heatmap_20w.values,
        },
      ],
    };
  }, [charts.heatmap_20w]);

  const networkOption = useMemo<EChartsOption>(() => {
    const nodes = charts.network_graph_faculties.nodes.map((n) => ({
      id: String(n.id),
      name: `${n.code}\n(${n.total_orders})`,
      value: n.total_orders,
      symbolSize: Math.max(36, Math.min(68, 30 + Math.sqrt(n.total_orders) * 2.2)),
      itemStyle: { color: FACULTY_META[n.code]?.chartColor || "#005A9C" },
      facultyCode: n.code,
    }));
    const links = charts.network_graph_faculties.links.map((l) => ({
      source: String(l.source),
      target: String(l.target),
      value: l.weight,
      lineStyle: { width: Math.max(1.5, Math.min(7, l.weight / 10)), opacity: 0.65, curveness: 0.18 },
    }));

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
  }, [charts.network_graph_faculties]);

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
          color: ["#DBEAFE", "#93C5FD", "#60A5FA", "#2563EB", "#005A9C"],
          data: charts.funnel_and_timeseries.funnel.map((f) => ({
            name: `${f.step} (${f.sessions})`,
            value: f.sessions,
          })),
        },
      ],
    };
  }, [charts.funnel_and_timeseries.funnel]);

  const timeseriesOption = useMemo<EChartsOption>(() => {
    const series = charts.funnel_and_timeseries.weekly_series;
    return {
      tooltip: { trigger: "axis", backgroundColor: "#0F172A", textStyle: { color: "#FFFFFF" } },
      legend: { data: ["Doanh thu VND", "Khối lượng Credit"], bottom: 0, textStyle: { fontSize: 11 } },
      grid: { top: 20, bottom: 42, left: 65, right: 45 },
      xAxis: { type: "category", data: series.map((s) => s.week), axisLabel: { fontSize: 10, color: "#475569" } },
      yAxis: [
        { type: "value", name: "VND", axisLabel: { fontSize: 10, color: "#475569" } },
        { type: "value", name: "Credit", axisLabel: { fontSize: 10, color: "#B45309" } },
      ],
      series: [
        {
          name: "Doanh thu VND",
          type: "bar",
          data: series.map((s) => s.vnd_revenue),
          itemStyle: { color: "#005A9C", borderRadius: [4, 4, 0, 0] },
        },
        {
          name: "Khối lượng Credit",
          type: "line",
          yAxisIndex: 1,
          data: series.map((s) => s.credit_volume),
          itemStyle: { color: "#D97706" },
          lineStyle: { width: 2.5 },
        },
      ],
    };
  }, [charts.funnel_and_timeseries.weekly_series]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <section className="rounded-[14px] border border-[#E2E8F0] bg-white p-5 xl:col-span-7">
          <div className="mb-2">
            <h2 className="text-base font-semibold text-[#0F172A]">
              1. Heatmap Mùa vụ 20 Tuần × 30 Học phần
            </h2>
            <p className="text-xs text-[#475569]">
              Bấm vào ô bất kỳ để xem Drill-down danh sách đơn theo mã học phần & tuần tương ứng.
            </p>
          </div>
          <EChartsPanelDynamic
            option={heatmapOption}
            heightClass="h-[440px]"
            onChartClick={(p) => {
              const val = p.value as [number, number, number] | undefined;
              if (!val) return;
              const week = charts.heatmap_20w.weeks[val[0]];
              const courseCode = charts.heatmap_20w.courses[val[1]];
              if (courseCode) {
                onDrilldown({
                  type: "course",
                  key: courseCode,
                  week,
                  title: `Chi tiết đơn học phần ${courseCode} (${week})`,
                });
              }
            }}
          />
        </section>

        <section className="rounded-[14px] border border-[#E2E8F0] bg-white p-5 xl:col-span-5">
          <div className="mb-2">
            <h2 className="text-base font-semibold text-[#0F172A]">
              2. Network Graph Giao dịch Liên khoa (5 Khoa)
            </h2>
            <p className="text-xs text-[#475569]">
              Môn Đại cương đóng vai trò cầu nối liên khoa. Bấm vào nút Khoa để xem đơn hàng liên quan.
            </p>
          </div>
          <EChartsPanelDynamic
            option={networkOption}
            heightClass="h-[440px]"
            onChartClick={(p) => {
              const data = p.data as { facultyCode?: string } | undefined;
              if (data?.facultyCode) {
                onDrilldown({
                  type: "faculty",
                  key: data.facultyCode,
                  title: `Giao dịch liên quan Khoa ${data.facultyCode}`,
                });
              }
            }}
          />
        </section>
      </div>

      <section className="rounded-[14px] border border-[#E2E8F0] bg-white p-5">
        <div className="mb-4">
          <h2 className="text-base font-semibold text-[#0F172A]">
            3. Bản đồ & Tỷ lệ Giao dịch Thành công tại 7 Điểm hẹn O2O
          </h2>
          <p className="text-xs text-[#475569]">
            Đối chiếu tỷ lệ hoàn tất và bom kèo NO_SHOW giữa khu vực trong trường với cổng ngoài. Bấm
            vào từng điểm hẹn để Drill-down.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <SpotSuccessMapDynamic
              spots={charts.meetup_spots_stats}
              onSelectSpotCode={(code) =>
                onDrilldown({ type: "spot", key: code, title: `Đơn hàng tại điểm hẹn ${code}` })
              }
            />
          </div>
          <div className="space-y-2.5 lg:col-span-6">
            {charts.meetup_spots_stats.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() =>
                  onDrilldown({
                    type: "spot",
                    key: s.code,
                    title: `Đơn hàng tại ${s.name}`,
                  })
                }
                className="flex min-h-[44px] w-full flex-col gap-1.5 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-left transition hover:border-[#005A9C]"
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
            ))}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-[14px] border border-[#E2E8F0] bg-white p-5 lg:col-span-5">
          <h2 className="mb-2 text-base font-semibold text-[#0F172A]">
            4a. Phễu Chuyển đổi 5 Bước (Funnel Sessions)
          </h2>
          <EChartsPanelDynamic option={funnelOption} heightClass="h-[310px]" />
        </section>

        <section className="rounded-[14px] border border-[#E2E8F0] bg-white p-5 lg:col-span-7">
          <h2 className="mb-2 text-base font-semibold text-[#0F172A]">
            4b. Xu hướng Doanh thu VND & Credit qua 20 Tuần
          </h2>
          <EChartsPanelDynamic option={timeseriesOption} heightClass="h-[310px]" />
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
