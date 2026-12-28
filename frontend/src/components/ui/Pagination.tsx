import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface PaginationProps {
  page: number;
  limit: number;
  total: number;
  basePath?: string;
  query?: Record<string, string | undefined>;
}

function makeHref(basePath: string, query: Record<string, string | undefined>, nextPage: number): string {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v && k !== "page") params.set(k, v);
  }
  params.set("page", String(nextPage));
  return `${basePath}?${params.toString()}`;
}

export function Pagination({
  page,
  limit,
  total,
  basePath = "/",
  query = {},
}: PaginationProps) {
  const totalPages = Math.max(1, Math.ceil(total / limit));
  if (totalPages <= 1) return null;

  const pages = Array.from({ length: totalPages }, (_, i) => i + 1).filter(
    (p) => p === 1 || p === totalPages || Math.abs(p - page) <= 1
  );

  return (
    <nav aria-label="Phân trang danh sách tin" className="mt-8 flex flex-wrap items-center justify-center gap-2">
      {page > 1 ? (
        <Link
          href={makeHref(basePath, query, page - 1)}
          className="inline-flex min-h-[44px] items-center gap-1 rounded-[10px] border border-[#CBD5E1] bg-white px-3.5 text-sm font-semibold text-[#0F172A] transition hover:bg-[#F1F5F9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#005A9C]"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          Trước
        </Link>
      ) : null}

      {pages.map((p, idx) => {
        const prev = pages[idx - 1];
        const showGap = prev !== undefined && p - prev > 1;
        const active = p === page;
        return (
          <span key={p} className="inline-flex items-center gap-2">
            {showGap ? <span className="px-1 text-sm text-[#475569]">...</span> : null}
            <Link
              href={makeHref(basePath, query, p)}
              aria-current={active ? "page" : undefined}
              className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] border px-3 text-sm font-semibold tabular-nums transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#005A9C] ${
                active
                  ? "border-[#005A9C] bg-[#005A9C] text-white"
                  : "border-[#CBD5E1] bg-white text-[#0F172A] hover:bg-[#F1F5F9]"
              }`}
            >
              {p}
            </Link>
          </span>
        );
      })}

      {page < totalPages ? (
        <Link
          href={makeHref(basePath, query, page + 1)}
          className="inline-flex min-h-[44px] items-center gap-1 rounded-[10px] border border-[#CBD5E1] bg-white px-3.5 text-sm font-semibold text-[#0F172A] transition hover:bg-[#F1F5F9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#005A9C]"
        >
          Sau
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      ) : null}
    </nav>
  );
}
