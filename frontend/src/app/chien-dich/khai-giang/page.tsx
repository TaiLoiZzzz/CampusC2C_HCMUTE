import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, Coins, MapPin, ShieldCheck } from "lucide-react";
import { ListingCard } from "@/components/marketplace/ListingCard";
import { SITE_NAME, SITE_URL } from "@/lib/constants";
import { buildBreadcrumbJsonLd } from "@/lib/seoJsonLd";
import { serverGet } from "@/lib/serverApi";
import type { CatalogFilters, ListingCardItem } from "@/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Chiến dịch Khai giảng HCMUTE — Nhận 5 Credit Tân thủ .edu.vn",
  description:
    "Xác thực email .edu.vn nhận ngay 5 Credit và 3 lượt đăng tin miễn phí. Trao đổi giáo trình đại cương & chuyên ngành an toàn tại 7 điểm hẹn HCMUTE.",
  alternates: {
    canonical: `${SITE_URL}/chien-dich/khai-giang`,
  },
  openGraph: {
    title: `Chiến dịch Khai giảng HCMUTE (+5 Credit) | ${SITE_NAME}`,
    description: "Trao đổi giáo trình năm nhất & chuyên ngành bằng ví Credit nội bộ và chuyển khoản VietQR.",
    url: `${SITE_URL}/chien-dich/khai-giang`,
    type: "website",
  },
};

export default async function OpeningCampaignPage() {
  const [filtersRes, listingsRes] = await Promise.all([
    serverGet<CatalogFilters>("/catalog/filters"),
    serverGet<ListingCardItem[]>("/listings?category=TEXTBOOK&limit=6"),
  ]);

  const generalCourses = (filtersRes?.data?.courses || []).filter((c) => c.scope_type === "GENERAL");
  const featured = (listingsRes?.data || []).filter((x) => x.trade_mode !== "BARTER").slice(0, 6);

  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Trang chủ", url: "/" },
    { name: "Chiến dịch Khai giảng", url: "/chien-dich/khai-giang" },
  ]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />

      <section className="rounded-[14px] bg-[#17457A] px-6 py-10 text-white sm:px-10">
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFD84D] px-3 py-1 text-xs font-bold text-[#17457A]">
              <Coins className="h-3.5 w-3.5" aria-hidden="true" />
              Ưu đãi Đầu Học kỳ • Độc quyền .edu.vn
            </span>
            <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
              Mùa Khai giảng HCMUTE: Nhận ngay 5 Credit khi xác thực sinh viên
            </h1>
            <p className="mt-3 max-w-2xl text-base leading-7 text-slate-100">
              Dùng Credit để đổi giáo trình khóa trên, đẩy tin nổi bật (Paid Boost 7 ngày) hoặc
              mời bạn học cùng khoa để nhận thêm +1 Credit cho mỗi lượt xác thực thành công.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/dang-ky"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-[10px] bg-[#FFD84D] px-5 text-sm font-bold text-[#17457A] transition hover:bg-[#FACC15]"
              >
                Đăng ký nhận +5 Credit
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/?category=TEXTBOOK"
                className="inline-flex min-h-[44px] items-center rounded-[10px] border border-white/40 bg-white/10 px-5 text-sm font-semibold text-white transition hover:bg-white/20"
              >
                Xem kho giáo trình
              </Link>
            </div>
          </div>

          <div className="rounded-[12px] border border-white/15 bg-white/10 p-5 lg:col-span-4">
            <img
              src="/images/logo_nen_dam.svg"
              alt="Logo CampusC2C_UTE"
              className="mb-4 h-8 w-auto"
            />
            <ul className="space-y-3 text-sm text-slate-100">
              <li className="flex items-start gap-2">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#FFD84D]" aria-hidden="true" />
                <span>100% tài khoản xác thực OTP .edu.vn chính chủ</span>
              </li>
              <li className="flex items-start gap-2">
                <Coins className="mt-0.5 h-4 w-4 shrink-0 text-[#FFD84D]" aria-hidden="true" />
                <span>3 lượt đăng tin miễn phí + 5 Credit tân thủ</span>
              </li>
              <li className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#FFD84D]" aria-hidden="true" />
                <span>Giao nhận trực tiếp kèm mã QR xác nhận tại 7 điểm hẹn HCMUTE</span>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {generalCourses.length > 0 ? (
        <section className="mt-10">
          <h2 className="text-xl font-semibold text-[#0F172A]">
            Học phần Đại cương nhu cầu cao đầu kỳ ({generalCourses.length} môn)
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {generalCourses.map((c) => (
              <Link
                key={c.id}
                href={`/mon-hoc/${c.slug}`}
                className="flex min-h-[72px] flex-col justify-between rounded-[12px] border border-[#E2E8F0] bg-white p-3.5 transition hover:border-[#005A9C]"
              >
                <span className="font-mono text-xs font-bold text-[#005A9C]">{c.course_code}</span>
                <span className="mt-1 line-clamp-2 text-sm font-semibold text-[#0F172A]">
                  {c.course_name}
                </span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {featured.length > 0 ? (
        <section className="mt-10">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-semibold text-[#0F172A]">Giáo trình nổi bật đầu học kỳ</h2>
            <Link href="/" className="text-sm font-semibold text-[#005A9C] hover:underline">
              Xem tất cả →
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {featured.map((item) => (
              <ListingCard key={item.id} item={item} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
