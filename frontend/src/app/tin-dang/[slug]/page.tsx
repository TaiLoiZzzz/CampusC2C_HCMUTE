import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ListingDetailClient } from "@/components/marketplace/ListingDetailClient";
import { SITE_NAME, SITE_URL } from "@/lib/constants";
import { formatVnd, resolveListingImage } from "@/lib/formatters";
import { buildBreadcrumbJsonLd, buildProductJsonLd } from "@/lib/seoJsonLd";
import { serverGet } from "@/lib/serverApi";
import type { CatalogFilters, ListingDetailResponse } from "@/types";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const res = await serverGet<ListingDetailResponse>(`/listings/${encodeURIComponent(slug)}`);
  if (!res?.data?.listing) {
    return { title: "Không tìm thấy tin đăng" };
  }
  const l = res.data.listing;
  const title = `${l.title} (${l.course_code})`;
  const priceLabel = l.trade_mode === "CREDIT" ? `${l.price_credit} Credit` : formatVnd(l.price_vnd);
  const description = `${l.title} — Học phần ${l.course_code} ${l.course_name}, mới ${l.condition_percent}%, giá ${priceLabel}. Giao nhận trực tiếp tại ${l.spot_name}, HCMUTE.`;
  const canonical = `${SITE_URL}/tin-dang/${l.slug}`;
  const imgUrl = resolveListingImage(l.image_url, l.category);

  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      title: `${title} | ${SITE_NAME}`,
      description,
      url: canonical,
      type: "website",
      images: [{ url: imgUrl, alt: l.title }],
    },
  };
}

export default async function ListingDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [detailRes, filtersRes] = await Promise.all([
    serverGet<ListingDetailResponse>(`/listings/${encodeURIComponent(slug)}`),
    serverGet<CatalogFilters>("/catalog/filters"),
  ]);

  if (!detailRes?.data?.listing) {
    notFound();
  }

  const { listing, aggregate_rating, reviews, alternative_listings } = detailRes.data;
  const spots = filtersRes?.data?.meetup_spots || [];
  const facultyLabel = listing.course_faculty_code || "Đại cương";

  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Trang chủ", url: "/" },
    {
      name: facultyLabel,
      url: listing.course_faculty_code ? `/?faculty=${listing.course_faculty_code}` : "/",
    },
    { name: listing.course_code, url: `/mon-hoc/${listing.course_slug}` },
    { name: listing.title, url: `/tin-dang/${listing.slug}` },
  ]);

  const productJsonLd = buildProductJsonLd(listing, aggregate_rating);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
      />

      <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-2 text-xs text-[#475569]">
        <Link href="/" className="hover:text-[#005A9C]">
          Trang chủ
        </Link>
        <span>/</span>
        <Link
          href={listing.course_faculty_code ? `/?faculty=${listing.course_faculty_code}` : "/"}
          className="hover:text-[#005A9C]"
        >
          {facultyLabel}
        </Link>
        <span>/</span>
        <Link href={`/mon-hoc/${listing.course_slug}`} className="font-mono hover:text-[#005A9C]">
          {listing.course_code}
        </Link>
        <span>/</span>
        <span className="truncate font-semibold text-[#0F172A]">{listing.title}</span>
      </nav>

      <h1 className="mb-6 text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">
        {listing.title}
      </h1>

      <ListingDetailClient
        detail={listing}
        aggregateRating={aggregate_rating}
        reviews={reviews}
        spots={spots}
        alternatives={alternative_listings.filter((a) => a.trade_mode !== "BARTER")}
      />
    </div>
  );
}
