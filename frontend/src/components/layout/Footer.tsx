import Link from "next/link";
import { MapPin, ShieldCheck } from "lucide-react";

export function Footer() {
  return (
    <footer className="mt-14 border-t border-[#E2E8F0] bg-white">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
          <div>
            <div className="inline-flex rounded-[10px] bg-[#17457A] px-3.5 py-2">
              <img
                src="/images/logo_nen_dam.svg"
                alt="CampusC2C_UTE Logo nền đậm"
                className="h-7 w-auto"
              />
            </div>
            <p className="mt-3 text-sm leading-6 text-[#475569]">
              Sàn trao đổi giáo trình, dụng cụ thực hành và tài liệu học tập dành riêng cho sinh viên
              Trường Đại học Sư phạm Kỹ thuật TP.HCM (HCMUTE).
            </p>
            <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#F0F9FF] px-3 py-1 text-xs font-semibold text-[#0369A1]">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Khép kín .edu.vn • Xác thực HMAC-SHA256
            </div>
          </div>

          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wide text-[#0F172A]">
              Điều hướng chính
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-[#475569]">
              <li>
                <Link href="/" className="inline-flex min-h-[44px] items-center hover:text-[#005A9C]">
                  Danh mục Giáo trình & Dụng cụ
                </Link>
              </li>
              <li>
                <Link href="/chien-dich/khai-giang" className="inline-flex min-h-[44px] items-center hover:text-[#005A9C]">
                  Chiến dịch Khai giảng (+5 Credit)
                </Link>
              </li>
              <li>
                <Link href="/dang-tin" className="inline-flex min-h-[44px] items-center hover:text-[#005A9C]">
                  Đăng tin độc bản (quantity = 1)
                </Link>
              </li>
              <li>
                <Link href="/don-hang" className="inline-flex min-h-[44px] items-center hover:text-[#005A9C]">
                  Quản lý đơn hàng & QR bàn giao
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wide text-[#0F172A]">
              Giao nhận trực tiếp (O2O Campus)
            </h2>
            <p className="mt-3 flex items-start gap-2 text-sm leading-6 text-[#475569]">
              <MapPin className="mt-1 h-4 w-4 shrink-0 text-[#005A9C]" aria-hidden="true" />
              <span>
                Số 1 Võ Văn Ngân, P. Linh Chiểu, TP. Thủ Đức, TP.HCM — Hỗ trợ 7 điểm hẹn chuẩn quanh
                khuôn viên trường HCMUTE.
              </span>
            </p>
            <p className="mt-3 text-xs text-[#475569]">
              Thanh toán VietQR Sandbox mô phỏng kết hợp Credit Ledger nội bộ, không lưu tệp PDF sách lậu.
            </p>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-start justify-between gap-2 border-t border-[#E2E8F0] pt-6 text-xs text-[#475569] sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} CampusC2C_UTE — Đồ án Thương mại Điện tử HCMUTE.</p>
          <p>Chuẩn WCAG 2.2 AA • Next.js SSR + Express + SQLite WAL</p>
        </div>
      </div>
    </footer>
  );
}
