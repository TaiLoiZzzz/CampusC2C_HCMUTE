"use client";

import React, { useEffect, useState } from "react";
import { X } from "lucide-react";
import { apiFetch } from "@/lib/apiClient";
import type { AnalyticsFilters } from "@/types";
import { formatCellValue, getCellClass, getColumnLabel } from "./drilldownColumns";

interface DrilldownDrawerProps {
  spec: { type: "course" | "spot" | "faculty" | "audit"; key: string; week?: string; title: string } | null;
  filters: AnalyticsFilters;
  onClose: () => void;
}

export function DrilldownDrawer({ spec, filters, onClose }: DrilldownDrawerProps) {
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!spec) return;
    setLoading(true);
    const params = new URLSearchParams({ type: spec.type, key: spec.key });
    if (spec.week) params.set("week", spec.week);
    else {
      if (filters.weekFrom) params.set("weekFrom", String(filters.weekFrom));
      if (filters.weekTo) params.set("weekTo", String(filters.weekTo));
    }
    if (filters.facultyId) params.set("facultyId", filters.facultyId);
    if (filters.courseCode && spec.type !== "course") params.set("courseCode", filters.courseCode);
    if (filters.spotCode && spec.type !== "spot") params.set("spotCode", filters.spotCode);
    if (filters.funnelStep) params.set("funnelStep", filters.funnelStep);
    if (filters.category) params.set("category", filters.category);
    if (filters.paymentMethod) params.set("paymentMethod", filters.paymentMethod);
    if (filters.utmSource) params.set("utmSource", filters.utmSource);

    apiFetch<Record<string, unknown>[]>(`/analytics/drilldown?${params.toString()}`, {
      cache: "no-store",
    })
      .then(({ data }) => setRows(data))
      .catch(() => setRows([]))
      .finally(() => setLoading(false));
  }, [spec, filters]);

  if (!spec) return null;
  const cols = rows[0] ? Object.keys(rows[0]) : [];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="drilldown-title"
      className="fixed inset-0 z-50 !mt-0 flex justify-end bg-slate-900/40"
    >
      <div className="flex h-full w-full max-w-5xl flex-col border-l border-[#E2E8F0] bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-4">
          <h2 id="drilldown-title" className="text-base font-bold text-[#0F172A]">
            {spec.title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng bảng chi tiết"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] text-[#475569] hover:bg-[#F1F5F9]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-auto p-5">
          {loading ? (
            <div className="h-40 animate-pulse rounded-[12px] bg-[#F1F5F9]" />
          ) : rows.length === 0 ? (
            <p className="rounded-[12px] bg-[#F8FAFC] p-5 text-sm text-[#475569]">
              Không có bản ghi chi tiết khớp điều kiện lọc này.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] uppercase text-[#475569]">
                    {cols.map((c) => (
                      <th key={c} className="whitespace-nowrap px-3 py-2 font-semibold">
                        {getColumnLabel(c)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {rows.map((r, i) => (
                    <tr key={i}>
                      {cols.map((c) => (
                        <td key={c} className={`px-3 py-2.5 text-[#0F172A] tabular-nums ${getCellClass(c)}`}>
                          {formatCellValue(c, r[c])}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
