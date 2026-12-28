import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/constants";
import { serverGet } from "@/lib/serverApi";
import type { CatalogFilters, ListingCardItem } from "@/types";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const entries: MetadataRoute.Sitemap = [
    {
      url: SITE_URL,
      lastModified: now,
      changeFrequency: "hourly",
      priority: 1.0,
    },
    {
      url: `${SITE_URL}/chien-dich/khai-giang`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.9,
    },
  ];

  const [filtersRes, listingsRes] = await Promise.all([
    serverGet<CatalogFilters>("/catalog/filters"),
    serverGet<ListingCardItem[]>("/listings?limit=48"),
  ]);

  if (filtersRes?.data?.courses) {
    for (const course of filtersRes.data.courses) {
      entries.push({
        url: `${SITE_URL}/mon-hoc/${course.slug}`,
        lastModified: now,
        changeFrequency: "daily",
        priority: 0.85,
      });
    }
  }

  if (listingsRes?.data) {
    for (const item of listingsRes.data) {
      entries.push({
        url: `${SITE_URL}/tin-dang/${item.slug}`,
        lastModified: item.created_at ? new Date(item.created_at) : now,
        changeFrequency: "daily",
        priority: 0.8,
      });
    }
  }

  return entries;
}
