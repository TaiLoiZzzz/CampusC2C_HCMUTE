import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { PlusCircle } from "lucide-react";
import { EmptyState } from "@/components/layout/EmptyState";
import { ListingCard } from "@/components/marketplace/ListingCard";
import { SITE_NAME, SITE_URL } from "@/lib/constants";
import { buildBreadcrumbJsonLd } from "@/lib/seoJsonLd";
import { serverGet } from "@/lib/serverApi";
import type { Course, ListingCardItem } from "@/types";

export const dynamic = "force-dynamic";

interface CourseDetailPayload {
  course: Course;
  listings: ListingCardItem[];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const res = await serverGet<CourseDetailPayload>(`/courses/${encodeURIComponent(slug)}`);
  if (!res?.data?.course) {
    return { title: "Không tìm thấy học phần" };
  }
  const c = res.data.course;
  const title = `[${c.course_code}] Giáo trình & Tài liệu ${c.course_name}`;
  const description = `Mua bán, trao đổi giáo trình và dụng cụ môn ${c.course_name} (${c.course_code}, ${c.credits} tín chỉ) giữa sinh viên HCMUTE.`;
  const canonical = `${SITE_URL}/mon-hoc/${c.slug}`;

  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      title: `${title} | ${SITE_NAME}`,
      description,
      url: canonical,
      type: "website",
    },
  };
}

export default async function CourseSeoPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const res = await serverGet<CourseDetailPayload>(`/courses/${encodeURIComponent(slug)}`);
  if (!res?.data?.course) {
    notFound();
  }

  const { course, listings } = res.data;
  const activeItems = listings.filter((x) => x.trade_mode !== "BARTER");
  const facultyLabel = course.faculty_name || "Kiến thức Đại cương";

  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Trang chủ", url: "/" },
    { name: facultyLabel, url: course.faculty_code ? `/?faculty=${course.faculty_code}` : "/" },
    { name: `${course.course_code} - ${course.course_name}`, url: `/mon-hoc/${course.slug}` },
  ]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />

      <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-2 text-xs text-[#475569]">
        <Link href="/" className="hover:text-[#005A9C]">
          Trang chủ
        </Link>
        <span>/</span>
        <Link
          href={course.faculty_code ? `/?faculty=${course.faculty_code}` : "/"}
          className="hover:text-[#005A9C]"
        >
          {facultyLabel}
        </Link>
        <span>/</span>
        <span className="font-mono font-semibold text-[#0F172A]">{course.course_code}</span>
      </nav>

      <header className="mb-6 flex flex-col justify-between gap-4 rounded-[14px] border border-[#E2E8F0] bg-white p-6 md:flex-row md:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-[#F0F9FF] px-2.5 py-1 font-mono text-xs font-bold text-[#0369A1]">
              {course.course_code}
            </span>
            <span className="rounded-md bg-[#F1F5F9] px-2.5 py-1 text-xs font-semibold text-[#475569] tabular-nums">
              {course.credits} tín chỉ • {course.scope_type === "GENERAL" ? "Đại cương" : facultyLabel}
            </span>
          </div>
          <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">
            Giáo trình & Tài liệu {course.course_name}
          </h1>
          <p className="mt-1 text-sm text-[#475569] tabular-nums">
            Hiện có <strong>{activeItems.length}</strong> tin đăng đang mở giao dịch tại campus HCMUTE.
          </p>
        </div>

        <Link
          href={`/dang-tin?course_id=${course.id}`}
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-[10px] bg-[#005A9C] px-5 text-sm font-semibold text-white transition hover:bg-[#004477]"
        >
          <PlusCircle className="h-4 w-4" aria-hidden="true" />
          Có sách môn này? Đăng bán ngay
        </Link>
      </header>

      {activeItems.length === 0 ? (
        <EmptyState
          title={`Chưa có tin đăng cho môn ${course.course_code}`}
          description="Hãy là sinh viên đầu tiên đăng bán giáo trình môn này để giúp các bạn khóa dưới và nhận Credit."
          actionLabel="Xem môn học khác"
          actionHref="/"
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {activeItems.map((item) => (
            <ListingCard key={item.id} item={{ ...item, course_code: course.course_code }} />
          ))}
        </div>
      )}
    </div>
  );
}
