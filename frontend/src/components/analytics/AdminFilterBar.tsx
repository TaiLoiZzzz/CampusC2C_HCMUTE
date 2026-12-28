"use client";

import { RotateCcw } from "lucide-react";
import { CATEGORY_LABELS, FACULTY_META, PAYMENT_METHOD_META } from "@/lib/constants";
import type { AnalyticsFilters, FacultyCode } from "@/types";

interface AdminFilterBarProps {
  filters: AnalyticsFilters;
  onChange: (next: AnalyticsFilters) => void;
  onReset: () => void;
}

export function AdminFilterBar({ filters, onChange, onReset }: AdminFilterBarProps) {
  const faculties = Object.entries(FACULTY_META) as [FacultyCode, { name: string }][];

  return (
    <section
      aria-label="Bộ lọc BI đa chiều"
      className="rounded-[14px] border border-[#E2E8F0] bg-white p-4"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-7">
        <div>
          <label htmlFor="bi-week-from" className="mb-1 block text-xs font-semibold text-[#475569]">
            Từ tuần (1–20)
          </label>
          <select
            id="bi-week-from"
            value={filters.weekFrom || 1}
            onChange={(e) => {
              const wf = Number(e.target.value);
              const wt = Math.max(wf, filters.weekTo || 20);
              onChange({ ...filters, weekFrom: wf, weekTo: wt });
            }}
            className="min-h-[44px] w-full rounded-[10px] border border-[#CBD5E1] bg-white px-3 text-sm tabular-nums focus:border-[#005A9C] focus:outline-none"
          >
            {Array.from({ length: 20 }, (_, i) => i + 1).map((w) => (
              <option key={w} value={w}>
                Tuần W{String(w).padStart(2, "0")}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="bi-week-to" className="mb-1 block text-xs font-semibold text-[#475569]">
            Đến tuần (1–20)
          </label>
          <select
            id="bi-week-to"
            value={filters.weekTo || 20}
            onChange={(e) => {
              const wt = Number(e.target.value);
              onChange({ ...filters, weekTo: wt });
            }}
            className="min-h-[44px] w-full rounded-[10px] border border-[#CBD5E1] bg-white px-3 text-sm tabular-nums focus:border-[#005A9C] focus:outline-none"
          >
            {Array.from({ length: 20 }, (_, i) => i + 1).map((w) => (
              <option key={w} value={w} disabled={w < (filters.weekFrom || 1)}>
                Tuần W{String(w).padStart(2, "0")}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="bi-faculty" className="mb-1 block text-xs font-semibold text-[#475569]">
            Khoa HCMUTE
          </label>
          <select
            id="bi-faculty"
            value={filters.facultyId || ""}
            onChange={(e) => onChange({ ...filters, facultyId: e.target.value })}
            className="min-h-[44px] w-full rounded-[10px] border border-[#CBD5E1] bg-white px-3 text-sm focus:border-[#005A9C] focus:outline-none"
          >
            <option value="">Tất cả 5 Khoa</option>
            {faculties.map(([code, meta], idx) => (
              <option key={code} value={String(idx + 1)}>
                {code} — {meta.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="bi-category" className="mb-1 block text-xs font-semibold text-[#475569]">
            Danh mục
          </label>
          <select
            id="bi-category"
            value={filters.category || ""}
            onChange={(e) =>
              onChange({
                ...filters,
                category: e.target.value as AnalyticsFilters["category"],
              })
            }
            className="min-h-[44px] w-full rounded-[10px] border border-[#CBD5E1] bg-white px-3 text-sm focus:border-[#005A9C] focus:outline-none"
          >
            <option value="">Tất cả danh mục</option>
            {Object.entries(CATEGORY_LABELS).map(([k, lbl]) => (
              <option key={k} value={k}>
                {lbl}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="bi-method" className="mb-1 block text-xs font-semibold text-[#475569]">
            Thanh toán
          </label>
          <select
            id="bi-method"
            value={filters.paymentMethod || ""}
            onChange={(e) => onChange({ ...filters, paymentMethod: e.target.value })}
            className="min-h-[44px] w-full rounded-[10px] border border-[#CBD5E1] bg-white px-3 text-sm focus:border-[#005A9C] focus:outline-none"
          >
            <option value="">Tất cả kênh</option>
            {Object.entries(PAYMENT_METHOD_META).map(([k, meta]) => (
              <option key={k} value={k}>
                {meta.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="bi-utm" className="mb-1 block text-xs font-semibold text-[#475569]">
            Nguồn UTM
          </label>
          <select
            id="bi-utm"
            value={filters.utmSource || ""}
            onChange={(e) => onChange({ ...filters, utmSource: e.target.value })}
            className="min-h-[44px] w-full rounded-[10px] border border-[#CBD5E1] bg-white px-3 text-sm focus:border-[#005A9C] focus:outline-none"
          >
            <option value="">Tất cả nguồn</option>
            <option value="organic_seo">organic_seo</option>
            <option value="viral_loop">viral_loop</option>
            <option value="facebook">facebook</option>
            <option value="zalo">zalo</option>
            <option value="direct">direct</option>
          </select>
        </div>

        <div className="flex items-end">
          <button
            type="button"
            onClick={onReset}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-[10px] border border-[#CBD5E1] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#0F172A] hover:bg-[#F1F5F9]"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Đặt lại lọc
          </button>
        </div>
      </div>
    </section>
  );
}
