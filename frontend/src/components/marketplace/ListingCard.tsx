import Link from "next/link";
import { MapPin, ShieldCheck, Sparkles } from "lucide-react";
import { CATEGORY_LABELS, FACULTY_META, ZONE_BADGE_MAP } from "@/lib/constants";
import { formatCredit, formatVnd, resolveListingImage } from "@/lib/formatters";
import type { ListingCardItem, ZoneType } from "@/types";

interface ListingCardProps {
  item: ListingCardItem;
}

export function ListingCard({ item }: ListingCardProps) {
  const zoneKey = (item.zone_type || item.spot_zone || "CAMPUS_SAFE") as ZoneType;
  const zoneCfg = ZONE_BADGE_MAP[zoneKey] || ZONE_BADGE_MAP.CAMPUS_SAFE;
  const facMeta = FACULTY_META[item.seller_faculty];
  const imgSrc = resolveListingImage(item.image_url, item.category);
  const courseCode = item.course_code || "HCMUTE";

  return (
    <article className="group flex flex-col overflow-hidden rounded-[14px] border border-[#E2E8F0] bg-white transition-all hover:border-[#94A3B8] hover:shadow-[0_4px_12px_rgba(15,23,42,0.06)]">
      <Link
        href={`/tin-dang/${item.slug}`}
        className="relative block aspect-[4/3] w-full overflow-hidden bg-[#F1F5F9]"
      >
        <img
          src={imgSrc}
          alt={`${item.title} - ${courseCode}`}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
        />

        {item.is_boosted === 1 ? (
          <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full border border-[#F59E0B] bg-[#FEF3C7] px-2.5 py-0.5 text-xs font-semibold text-[#78350F] shadow-sm">
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            Đẩy tin nổi bật
          </span>
        ) : null}

        <span className="absolute right-3 top-3 rounded-full border border-[#E2E8F0] bg-white/95 px-2.5 py-0.5 text-xs font-semibold text-[#0F172A] tabular-nums shadow-sm">
          Mới {item.condition_percent}%
        </span>
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {item.course_code ? (
            <span className="rounded-md bg-[#F1F5F9] px-2 py-0.5 font-mono text-xs font-semibold text-[#0F172A]">
              {item.course_code}
            </span>
          ) : null}
          {facMeta ? (
            <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${facMeta.pillClass}`}>
              {item.seller_faculty}
            </span>
          ) : null}
          <span className="rounded-md bg-[#F8FAFC] px-2 py-0.5 text-xs font-medium text-[#475569]">
            {CATEGORY_LABELS[item.category] || item.category}
          </span>
        </div>

        <Link href={`/tin-dang/${item.slug}`} className="mt-2.5 block">
          <h3 className="line-clamp-2 min-h-[2.75rem] text-base font-semibold leading-snug text-[#0F172A] transition-colors group-hover:text-[#005A9C]">
            {item.title}
          </h3>
        </Link>

        <div className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          {item.trade_mode === "VND" || item.trade_mode === "BOTH" ? (
            <span className="text-lg font-bold text-[#0F172A] tabular-nums">
              {formatVnd(item.price_vnd)}
            </span>
          ) : null}
          {item.trade_mode === "CREDIT" || item.trade_mode === "BOTH" ? (
            <span className="text-base font-bold text-[#B45309] tabular-nums">
              {formatCredit(item.price_credit)}
            </span>
          ) : null}
        </div>

        <div className="mt-auto border-t border-[#E2E8F0] pt-3 text-xs text-[#475569]">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex min-w-0 items-center gap-1 truncate">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#005A9C]" aria-hidden="true" />
              <span className="truncate">{item.spot_name}</span>
            </span>
            <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${zoneCfg.className}`}>
              {zoneCfg.shortLabel}
            </span>
          </div>

          <div className="mt-2 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 truncate font-medium text-[#0F172A]">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#0369A1]" aria-hidden="true" />
              <span className="truncate">{item.seller_name}</span>
            </span>
            <span className="shrink-0 font-semibold text-[#0369A1] tabular-nums">
              Uy tín {item.seller_trust}/100
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}
