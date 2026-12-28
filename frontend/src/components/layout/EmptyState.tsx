import Link from "next/link";
import { SearchX } from "lucide-react";

interface EmptyStateProps {
  title?: string;
  description?: string;
  actionLabel?: string;
  actionHref?: string;
  onAction?: () => void;
}

export function EmptyState({
  title = "Không tìm thấy tin đăng phù hợp",
  description = "Thử bỏ bớt điều kiện lọc hoặc tìm theo mã môn học gần nhất trong cùng Khoa của bạn.",
  actionLabel = "Xóa tất cả bộ lọc",
  actionHref,
  onAction,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[14px] border border-dashed border-[#CBD5E1] bg-white px-6 py-12 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#F1F5F9] text-[#475569]">
        <SearchX className="h-6 w-6" aria-hidden="true" />
      </div>
      <h3 className="text-base font-semibold text-[#0F172A]">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm text-[#475569]">{description}</p>
      {onAction ? (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 inline-flex min-h-[44px] items-center rounded-[10px] bg-[#005A9C] px-5 text-sm font-semibold text-white transition hover:bg-[#004477]"
        >
          {actionLabel}
        </button>
      ) : actionHref ? (
        <Link
          href={actionHref}
          className="mt-5 inline-flex min-h-[44px] items-center rounded-[10px] bg-[#005A9C] px-5 text-sm font-semibold text-white transition hover:bg-[#004477]"
        >
          {actionLabel}
        </Link>
      ) : null}
    </div>
  );
}
