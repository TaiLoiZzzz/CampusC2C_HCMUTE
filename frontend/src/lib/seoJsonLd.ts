import type { AggregateRating, ListingDetail } from "@/types";
import { SITE_NAME, SITE_URL } from "./constants";
import { resolveListingImage } from "./formatters";

export interface BreadcrumbItem {
  name: string;
  url: string;
}

export function buildBreadcrumbJsonLd(items: BreadcrumbItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: item.url.startsWith("http") ? item.url : `${SITE_URL}${item.url}`,
    })),
  };
}

export function buildProductJsonLd(listing: ListingDetail, aggregateRating: AggregateRating) {
  const imgUrl = resolveListingImage(listing.image_url, listing.category);
  const fullImg = imgUrl.startsWith("http") ? imgUrl : `${SITE_URL}${imgUrl}`;
  const isVndOffer = listing.trade_mode === "VND" || listing.trade_mode === "BOTH";

  const schema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: listing.title,
    description: listing.description || `Giáo trình học phần ${listing.course_code} tại HCMUTE`,
    image: [fullImg],
    sku: listing.course_code,
    category: listing.category,
    offers: {
      "@type": "Offer",
      url: `${SITE_URL}/tin-dang/${listing.slug}`,
      priceCurrency: "VND",
      price: isVndOffer ? listing.price_vnd : 0,
      itemCondition: "https://schema.org/UsedCondition",
      availability:
        listing.status === "ACTIVE" ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      seller: {
        "@type": "Person",
        name: listing.seller_name,
      },
    },
  };

  if (aggregateRating.review_count > 0 && aggregateRating.avg_csat) {
    schema.aggregateRating = {
      "@type": "AggregateRating",
      ratingValue: aggregateRating.avg_csat,
      bestRating: 5,
      worstRating: 1,
      reviewCount: aggregateRating.review_count,
    };
  }

  return schema;
}

export function buildWebsiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    url: SITE_URL,
    description: "Sàn trao đổi giáo trình & dụng cụ học tập nội bộ sinh viên HCMUTE (.edu.vn)",
    potentialAction: {
      "@type": "SearchAction",
      target: `${SITE_URL}/?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  };
}
