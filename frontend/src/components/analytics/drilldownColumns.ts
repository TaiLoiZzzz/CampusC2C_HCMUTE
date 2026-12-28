import { CANCEL_REASON_LABELS, PAYMENT_METHOD_META, STATUS_BADGE_MAP } from "@/lib/constants";
import { formatCredit, formatDateTimeVi, formatVnd } from "@/lib/formatters";

const COLUMN_LABELS: Record<string, string> = {
  id: "Mã",
  order_code: "Mã đơn",
  course_code: "Học phần",
  title: "Tin đăng",
  status: "Trạng thái",
  cancel_reason: "Lý do hủy",
  payment_method: "Thanh toán",
  amount_vnd: "Số tiền",
  amount_credit: "Credit",
  spot_name: "Điểm hẹn",
  buyer_faculty: "Khoa mua",
  seller_faculty: "Khoa bán",
  created_at: "Thời điểm",
  actor_id: "Người thực hiện",
  action: "Hành động",
  severity: "Mức độ",
  target_type: "Đối tượng",
  target_id: "Mã đối tượng",
  ip_address: "Địa chỉ IP",
  details_json: "Chi tiết",
};

const VALUE_FORMATTERS: Record<string, (value: string) => string> = {
  status: (value) => STATUS_BADGE_MAP[value]?.label ?? value,
  cancel_reason: (value) => CANCEL_REASON_LABELS[value] ?? value,
  payment_method: (value) =>
    value === "BARTER_1_1" ? "Đổi ngang 1-1" : PAYMENT_METHOD_META[value]?.label ?? value,
  amount_vnd: (value) => formatVnd(Number(value)),
  amount_credit: (value) => formatCredit(Number(value)),
  created_at: formatDateTimeVi,
};

/** Các cột văn bản dài được phép xuống dòng, cột còn lại giữ trên một dòng. */
const WRAPPING_COLUMNS = new Set(["title", "cancel_reason", "spot_name", "details_json"]);

export function getColumnLabel(column: string): string {
  return COLUMN_LABELS[column] ?? column;
}

export function formatCellValue(column: string, value: unknown): string {
  if (value === null || value === undefined) return "—";
  const text = String(value);
  return VALUE_FORMATTERS[column]?.(text) ?? text;
}

export function getCellClass(column: string): string {
  return WRAPPING_COLUMNS.has(column) ? "min-w-[140px] break-words" : "whitespace-nowrap";
}
