import Link from "next/link";
import type { Metadata } from "next";
import { BookOpen, Sparkles } from "lucide-react";
import { EmptyState } from "@/components/layout/EmptyState";
import { ListingCard } from "@/components/marketplace/ListingCard";
import { SearchFilterBar } from "@/components/marketplace/SearchFilterBar";
import { Pagination } from "@/components/ui/Pagination";
import { SITE_NAME, SITE_URL } from "@/lib/constants";
import { buildWebsiteJsonLd } from "@/lib/seoJsonLd";
import { serverGet } from "@/lib/serverApi";
import type { CatalogFilters, ListingCardItem } from "@/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Chợ Giáo trình & Dụng cụ Sinh viên HCMUTE (.edu.vn)",
  description:
    "Tìm kiếm, trao đổi giáo trình và dụng cụ thực hành theo 30 mã học phần HCMUTE. Khóa đơn độc bản quantity = 1, giao nhận trực tiếp tại 7 điểm hẹn campus.",
  alternates: {
    canonical: SITE_URL,
  },
};

interface HomeSearchParams {
  q?: string;
  faculty?: string;
  scope?: string;
  course?: string;
  category?: string;
  trade_mode?: string;
  spot_id?: string;
  page?: string;
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<HomeSearchParams>;
}) {
  const sp = await searchParams;
  const apiQuery = new URLSearchParams();
  if (sp.q) apiQuery.set("q", sp.q);
  if (sp.faculty) apiQuery.set("faculty", sp.faculty);
  if (sp.course) apiQuery.set("course", sp.course);
  if (sp.category) apiQuery.set("category", sp.category);
  if (sp.trade_mode && sp.trade_mode !== "BARTER") apiQuery.set("trade_mode", sp.trade_mode);
  if (sp.spot_id) apiQuery.set("spot_id", sp.spot_id);
  apiQuery.set("page", sp.page || "1");
  apiQuery.set("limit", "12");

  const [filtersRes, listingsRes] = await Promise.all([
    serverGet<CatalogFilters>("/catalog/filters"),
    serverGet<ListingCardItem[]>(`/listings?${apiQuery.toString()}`),
  ]);

  const filtersData: CatalogFilters = filtersRes?.data || {
    faculties: [],
    courses: [],
    meetup_spots: [],
  };

  const rawItems = listingsRes?.data || [];
  const items = rawItems.filter((item) => item.trade_mode !== "BARTER");
  const meta = listingsRes?.meta || { page: 1, limit: 12, total: items.length };

  const buildPageHref = (nextPage: number) => {
    const p = new URLSearchParams();
    if (sp.q) p.set("q", sp.q);
    if (sp.faculty) p.set("faculty", sp.faculty);
    if (sp.scope) p.set("scope", sp.scope);
    if (sp.course) p.set("course", sp.course);
    if (sp.category) p.set("category", sp.category);
    if (sp.trade_mode) p.set("trade_mode", sp.trade_mode);
    if (sp.spot_id) p.set("spot_id", sp.spot_id);
    p.set("page", String(nextPage));
    return `/?${p.toString()}`;
  };

  const quickCourses = filtersData.courses.slice(0, 6);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(buildWebsiteJsonLd()) }}
      />

      <section className="mb-6 rounded-[14px] border border-[#17457A] bg-[#17457A] px-5 py-6 text-white sm:px-7">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-[#FFD84D] px-3 py-0.5 text-xs font-bold text-[#17457A]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              {SITE_NAME} • Khép kín sinh viên .edu.vn
            </div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Giáo trình & Dụng cụ Thực hành Chính chủ HCMUTE
            </h1>
            <p className="mt-1.5 text-sm leading-6 text-slate-100">
              Chuẩn hóa theo 5 Khoa và 30 Mã học phần. Khóa đơn độc bản <code className="font-mono">quantity = 1</code>, thanh toán VietQR Sandbox / Credit và quét QR HMAC tại 7 điểm hẹn campus.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/chien-dich/khai-giang"
              className="inline-flex min-h-[44px] items-center rounded-[10px] bg-[#FFD84D] px-4 text-sm font-bold text-[#17457A] transition hover:bg-[#FACC15]"
            >
              Chiến dịch Khai giảng (+5 Credit)
            </Link>
            <Link
              href="/dang-tin"
              className="inline-flex min-h-[44px] items-center rounded-[10px] border border-white/40 bg-white/10 px-4 text-sm font-semibold text-white transition hover:bg-white/20"
            >
              Đăng bán tài liệu
            </Link>
          </div>
        </div>
      </section>

      <SearchFilterBar filtersData={filtersData} initialQuery={sp} />

      {quickCourses.length > 0 ? (
        <section aria-label="Trang SEO học phần phổ biến" className="mt-5 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#475569]">
            <BookOpen className="h-3.5 w-3.5 text-[#005A9C]" aria-hidden="true" />
            Môn học nhanh:
          </span>
          {quickCourses.map((c) => (
            <Link
              key={c.id}
              href={`/mon-hoc/${c.slug}`}
              className="inline-flex min-h-[36px] items-center rounded-full border border-[#CBD5E1] bg-white px-3 font-mono text-xs font-semibold text-[#0F172A] transition hover:border-[#005A9C] hover:text-[#005A9C]"
            >
              {c.course_code}
            </Link>
          ))}
        </section>
      ) : null}

      <section className="mt-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-semibold text-[#0F172A]">
            Tin đăng đang mở bán{" "}
            <span className="font-normal text-sm text-[#475569] tabular-nums">
              ({meta.total} kết quả)
            </span>
          </h2>
          {sp.course ? (
            <Link
              href={`/mon-hoc/${
                filtersData.courses.find((c) => c.course_code === sp.course)?.slug || ""
              }`}
              className="text-sm font-semibold text-[#005A9C] hover:underline"
            >
              Mở trang SEO môn {sp.course} →
            </Link>
          ) : null}
        </div>

        {items.length === 0 ? (
          <EmptyState
            actionLabel="Xóa tất cả bộ lọc"
            actionHref="/"
            description="Không có tin đăng khớp với bộ lọc hiện tại. Hãy xóa bộ lọc để xem toàn bộ giáo trình đang mở."
          />
        ) : (
          <>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {items.map((item) => (
                <ListingCard key={item.id} item={item} />
              ))}
            </div>
            <Pagination
              page={meta.page}
              limit={meta.limit}
              total={meta.total}
              buildHref={buildPageHref}
            />
          </>
        )}
      </section>
    </div>
  );
}
