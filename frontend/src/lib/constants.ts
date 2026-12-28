import type { AuditSeverity, FacultyCode, ZoneType } from "@/types";

export const SITE_NAME = "CampusC2C_UTE";
export const SITE_TITLE = "CampusC2C_UTE — Sàn Trao đổi Giáo trình & Dụng cụ Học tập HCMUTE";
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

// Toa do trung tam HCMUTE mac dinh theo permission design GPS
export const HCMUTE_CENTER: [number, number] = [10.8518, 106.7718];
export const HCMUTE_DEFAULT_ZOOM = 17;

export const ZONE_BADGE_MAP: Record<ZoneType, { label: string; shortLabel: string; className: string; pinColor: string }> = {
  CAMPUS_SAFE: {
    label: "An toàn trong sân trường",
    shortLabel: "Trong trường",
    className: "bg-[#DCFCE7] text-[#166534] border-[#BBF7D0]",
    pinColor: "#16A34A",
  },
  DORM: {
    label: "Khu vực Ký túc xá",
    shortLabel: "Ký túc xá",
    className: "bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]",
    pinColor: "#D97706",
  },
  OUTER_GATE: {
    label: "Cổng ngoài — ưu tiên ban ngày",
    shortLabel: "Cổng ngoài",
    className: "bg-[#FEE2E2] text-[#B91C1C] border-[#FECACA]",
    pinColor: "#DC2626",
  },
};

export const FACULTY_META: Record<FacultyCode, { name: string; chartColor: string; pillClass: string }> = {
  FIT: { name: "Công nghệ Thông tin", chartColor: "#005A9C", pillClass: "bg-[#DBEAFE] text-[#1D4ED8]" },
  FME: { name: "Cơ khí Chế tạo máy", chartColor: "#D97706", pillClass: "bg-[#FEF3C7] text-[#92400E]" },
  FEEE: { name: "Điện - Điện tử", chartColor: "#0F766E", pillClass: "bg-[#CCFBF1] text-[#0F766E]" },
  FE: { name: "Kinh tế", chartColor: "#7C3AED", pillClass: "bg-[#EDE9FE] text-[#6D28D9]" },
  FCE: { name: "Xây dựng", chartColor: "#BE123C", pillClass: "bg-[#FFE4E6] text-[#9F1239]" },
};

export const CATEGORY_LABELS: Record<string, string> = {
  TEXTBOOK: "Giáo trình",
  EQUIPMENT: "Dụng cụ thực hành",
  NOTES: "Tài liệu / Ghi chú",
};

export const TRADE_MODE_LABELS: Record<string, string> = {
  VND: "Thanh toán VND",
  CREDIT: "Đổi bằng Credit",
  BOTH: "Hỗ trợ VND & Credit",
};

export const PAYMENT_METHOD_META: Record<string, { label: string; desc: string }> = {
  VND_QR: {
    label: "Chuyển khoản VietQR",
    desc: "Thanh toán qua mã QR ngân hàng, tiền được hệ thống giữ an toàn đến khi nhận sách.",
  },
  VND_CASH_MEETUP: {
    label: "Tiền mặt khi gặp mặt",
    desc: "Kiểm tra sách trực tiếp tại điểm hẹn trong trường và thanh toán tiền mặt.",
  },
  CREDIT_SWAP: {
    label: "Đổi bằng ví Credit",
    desc: "Tạm giữ điểm Credit và tự động chuyển cho người bán sau khi bạn quét QR nhận sách.",
  },
};

export const STATUS_BADGE_MAP: Record<string, { label: string; className: string }> = {
  ACTIVE: { label: "Đang mở bán", className: "bg-[#DCFCE7] text-[#166534]" },
  RESERVED: { label: "Đã có người đặt", className: "bg-[#FEF3C7] text-[#92400E]" },
  SOLD: { label: "Đã bán", className: "bg-[#E2E8F0] text-[#334155]" },
  HIDDEN: { label: "Đã ẩn", className: "bg-[#FEE2E2] text-[#B91C1C]" },
  PENDING: { label: "Chờ xử lý", className: "bg-[#FEF3C7] text-[#92400E]" },
  CONFIRMED: { label: "Người bán đã nhận lịch", className: "bg-[#DBEAFE] text-[#1D4ED8]" },
  PAID_ESCROW: { label: "Đã thanh toán giữ tiền", className: "bg-[#CCFBF1] text-[#0F766E]" },
  MEETUP_SCHEDULED: { label: "Chờ gặp & quét QR", className: "bg-[#CCFBF1] text-[#0F766E]" },
  COMPLETED: { label: "Hoàn tất", className: "bg-[#DCFCE7] text-[#166534]" },
  DISPUTED: { label: "Đang hỗ trợ xử lý", className: "bg-[#EDE9FE] text-[#6D28D9]" },
  CANCELLED: { label: "Đã hủy", className: "bg-[#E2E8F0] text-[#334155]" },
  INITIATED: { label: "Chờ thanh toán", className: "bg-[#FEF3C7] text-[#92400E]" },
  SUCCESS: { label: "Thành công", className: "bg-[#DCFCE7] text-[#166534]" },
  REFUNDED: { label: "Đã hoàn tiền", className: "bg-[#E2E8F0] text-[#334155]" },
  FAILED: { label: "Thất bại", className: "bg-[#FEE2E2] text-[#B91C1C]" },
};

export const CANCEL_REASON_LABELS: Record<string, string> = {
  STOCK_RACE: "Đã có người đặt giữ trước",
  EXPIRED_PAYMENT: "Quá hạn 15 phút chưa thanh toán",
  NO_SHOW: "Đối tác không tới điểm hẹn (-15 điểm uy tín)",
  CONDITION_MISMATCH: "Sản phẩm không đúng mô tả",
  USER_CANCEL: "Sinh viên hủy đơn",
  ADMIN_HIDDEN: "Quản trị viên ẩn tin & hoàn tiền",
};

export const LEDGER_TYPE_LABELS: Record<string, string> = {
  SIGNUP_BONUS: "Quà chào mừng tân sinh viên",
  REFERRAL_BONUS: "Thưởng giới thiệu bạn mới",
  ESCROW_LOCK: "Tạm giữ Credit đặt mua",
  RELEASE: "Nhận Credit từ bán sách",
  REFUND: "Hoàn lại điểm Credit",
  BOOST_SPEND: "Đẩy tin nổi bật (7 ngày)",
};

export const SEVERITY_BADGE_MAP: Record<AuditSeverity, string> = {
  LOW: "bg-[#E2E8F0] text-[#334155]",
  MEDIUM: "bg-[#FEF3C7] text-[#92400E]",
  HIGH: "bg-[#FFEDD5] text-[#9A3412]",
  CRITICAL: "bg-[#FEE2E2] text-[#B91C1C]",
};

export const SAMPLE_IMAGES = [
  { label: "Sách CNTT", url: "/images/products/book-it.webp" },
  { label: "Sách Toán đại cương", url: "/images/products/book-math.webp" },
  { label: "Sách Kinh tế / TMĐT", url: "/images/products/book-econ.webp" },
  { label: "Máy tính Casio", url: "/images/products/gear-calculator.webp" },
  { label: "Kit mạch điện tử", url: "/images/products/gear-electronics.webp" },
  { label: "Tài liệu ôn thi", url: "/images/products/notes-pack.webp" },
];
