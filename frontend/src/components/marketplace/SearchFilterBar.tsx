"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Filter, RotateCcw, Search } from "lucide-react";
import { CATEGORY_LABELS, TRADE_MODE_LABELS } from "@/lib/constants";
import type { CatalogFilters } from "@/types";

interface SearchFilterBarProps {
  filtersData: CatalogFilters;
  initialQuery: {
    q?: string;
    faculty?: string;
    scope?: string;
    course?: string;
    category?: string;
    trade_mode?: string;
    spot_id?: string;
  };
}

export function SearchFilterBar({ filtersData, initialQuery }: SearchFilterBarProps) {
  const router = useRouter();
  const [q, setQ] = useState(initialQuery.q || "");
  const [faculty, setFaculty] = useState(initialQuery.faculty || "");
  const [scope, setScope] = useState(initialQuery.scope || "");
  const [course, setCourse] = useState(initialQuery.course || "");
  const [category, setCategory] = useState(initialQuery.category || "");
  const [tradeMode, setTradeMode] = useState(initialQuery.trade_mode || "");
  const [spotId, setSpotId] = useState(initialQuery.spot_id || "");

  const filteredCourses = useMemo(() => {
    return filtersData.courses.filter((c) => {
      if (scope && c.scope_type !== scope) return false;
      if (faculty) {
        const matchFac = filtersData.faculties.find((f) => f.code === faculty);
        if (matchFac && c.scope_type === "MAJOR" && c.faculty_id !== matchFac.id) {
          return false;
        }
      }
      return true;
    });
  }, [filtersData.courses, filtersData.faculties, scope, faculty]);

  function applyFilters(overrides: Partial<Record<string, string>> = {}) {
    const state = {
      q: overrides.q ?? q,
      faculty: overrides.faculty ?? faculty,
      scope: overrides.scope ?? scope,
      course: overrides.course ?? course,
      category: overrides.category ?? category,
      trade_mode: overrides.trade_mode ?? tradeMode,
      spot_id: overrides.spot_id ?? spotId,
    };

    const params = new URLSearchParams();
    if (state.q.trim()) params.set("q", state.q.trim());
    if (state.faculty) params.set("faculty", state.faculty);
    if (state.scope) params.set("scope", state.scope);
    if (state.course) params.set("course", state.course);
    if (state.category) params.set("category", state.category);
    if (state.trade_mode) params.set("trade_mode", state.trade_mode);
    if (state.spot_id) params.set("spot_id", state.spot_id);

    const qs = params.toString();
    router.push(qs ? `/?${qs}` : "/");
  }

  function handleClearAll() {
    setQ("");
    setFaculty("");
    setScope("");
    setCourse("");
    setCategory("");
    setTradeMode("");
    setSpotId("");
    router.push("/");
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    applyFilters();
  }

  const hasActiveFilters = Boolean(q.trim() || faculty || scope || course || category || tradeMode || spotId);

  return (
    <section
      aria-label="Bộ lọc tin đăng đa chiều"
      className="rounded-[14px] border border-[#E2E8F0] bg-white p-4 sm:p-5"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <label htmlFor="catalog-q" className="sr-only">
              Từ khóa tìm kiếm
            </label>
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#475569]"
              aria-hidden="true"
            />
            <input
              id="catalog-q"
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Nhập tên sách, dụng cụ hoặc mã học phần (VD: ECOM430984, Giải tích)..."
              className="min-h-[44px] w-full rounded-[10px] border border-[#CBD5E1] bg-[#F8FAFC] pl-10 pr-4 text-sm text-[#0F172A] placeholder:text-[#475569] focus:border-[#005A9C] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#005A9C]/20"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-[10px] bg-[#005A9C] px-5 text-sm font-semibold text-white transition hover:bg-[#004477] sm:flex-none"
            >
              <Filter className="h-4 w-4" aria-hidden="true" />
              Lọc kết quả
            </button>
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={handleClearAll}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[10px] border border-[#CBD5E1] bg-white px-4 text-sm font-semibold text-[#0F172A] transition hover:bg-[#F8FAFC]"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Xóa bộ lọc
              </button>
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-[#475569]">Khoa:</span>
          <button
            type="button"
            onClick={() => {
              setFaculty("");
              applyFilters({ faculty: "" });
            }}
            className={`min-h-[44px] rounded-full border px-3.5 text-xs font-semibold transition ${
              !faculty
                ? "border-[#005A9C] bg-[#005A9C] text-white"
                : "border-[#CBD5E1] bg-white text-[#0F172A] hover:bg-[#F1F5F9]"
            }`}
          >
            Tất cả Khoa
          </button>
          {filtersData.faculties.map((f) => {
            const active = faculty === f.code;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  const next = active ? "" : f.code;
                  setFaculty(next);
                  setCourse("");
                  applyFilters({ faculty: next, course: "" });
                }}
                className={`min-h-[44px] rounded-full border px-3.5 text-xs font-semibold transition ${
                  active
                    ? "border-[#005A9C] bg-[#005A9C] text-white"
                    : "border-[#CBD5E1] bg-white text-[#0F172A] hover:bg-[#F1F5F9]"
                }`}
              >
                {f.code} — {f.name}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label htmlFor="filter-scope" className="mb-1 block text-xs font-semibold text-[#475569]">
              Hệ học phần
            </label>
            <select
              id="filter-scope"
              value={scope}
              onChange={(e) => {
                const next = e.target.value;
                setScope(next);
                setCourse("");
                applyFilters({ scope: next, course: "" });
              }}
              className="min-h-[44px] w-full rounded-[10px] border border-[#CBD5E1] bg-white px-3 text-sm text-[#0F172A] focus:border-[#005A9C] focus:outline-none"
            >
              <option value="">Tất cả hệ môn</option>
              <option value="GENERAL">Đại cương (GENERAL)</option>
              <option value="MAJOR">Chuyên ngành (MAJOR)</option>
            </select>
          </div>

          <div>
            <label htmlFor="filter-course" className="mb-1 block text-xs font-semibold text-[#475569]">
              Học phần (30 môn)
            </label>
            <select
              id="filter-course"
              value={course}
              onChange={(e) => {
                const next = e.target.value;
                setCourse(next);
                applyFilters({ course: next });
              }}
              className="min-h-[44px] w-full rounded-[10px] border border-[#CBD5E1] bg-white px-3 text-sm text-[#0F172A] focus:border-[#005A9C] focus:outline-none"
            >
              <option value="">Tất cả học phần ({filteredCourses.length})</option>
              {filteredCourses.map((c) => (
                <option key={c.id} value={c.course_code}>
                  {c.course_code} — {c.course_name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-category" className="mb-1 block text-xs font-semibold text-[#475569]">
              Loại sản phẩm
            </label>
            <select
              id="filter-category"
              value={category}
              onChange={(e) => {
                const next = e.target.value;
                setCategory(next);
                applyFilters({ category: next });
              }}
              className="min-h-[44px] w-full rounded-[10px] border border-[#CBD5E1] bg-white px-3 text-sm text-[#0F172A] focus:border-[#005A9C] focus:outline-none"
            >
              <option value="">Tất cả loại</option>
              {Object.entries(CATEGORY_LABELS).map(([k, lbl]) => (
                <option key={k} value={k}>
                  {lbl}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-trademode" className="mb-1 block text-xs font-semibold text-[#475569]">
              Hình thức giao dịch
            </label>
            <select
              id="filter-trademode"
              value={tradeMode}
              onChange={(e) => {
                const next = e.target.value;
                setTradeMode(next);
                applyFilters({ trade_mode: next });
              }}
              className="min-h-[44px] w-full rounded-[10px] border border-[#CBD5E1] bg-white px-3 text-sm text-[#0F172A] focus:border-[#005A9C] focus:outline-none"
            >
              <option value="">Tất cả (VND & Credit)</option>
              {Object.entries(TRADE_MODE_LABELS).map(([k, lbl]) => (
                <option key={k} value={k}>
                  {lbl}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-spot" className="mb-1 block text-xs font-semibold text-[#475569]">
              Điểm hẹn O2O (7 điểm)
            </label>
            <select
              id="filter-spot"
              value={spotId}
              onChange={(e) => {
                const next = e.target.value;
                setSpotId(next);
                applyFilters({ spot_id: next });
              }}
              className="min-h-[44px] w-full rounded-[10px] border border-[#CBD5E1] bg-white px-3 text-sm text-[#0F172A] focus:border-[#005A9C] focus:outline-none"
            >
              <option value="">Tất cả điểm hẹn</option>
              {filtersData.meetup_spots.map((s) => (
                <option key={s.id} value={String(s.id)}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </form>
    </section>
  );
}
