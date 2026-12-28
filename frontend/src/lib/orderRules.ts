import type { OrderBase } from "@/types";

/** Khớp TTL_RULES.HANDOVER_EARLY_MINUTES ở backend. */
export const HANDOVER_EARLY_MS = 30 * 60 * 1000;

const CANCELLABLE_STATUSES: OrderBase["status"][] = [
  "PENDING",
  "CONFIRMED",
  "PAID_ESCROW",
  "MEETUP_SCHEDULED",
];

/** Đơn đã chốt lịch chỉ được hủy trước khung bàn giao, sau đó dùng báo vắng mặt hoặc khiếu nại. */
export function canCancelOrder(
  order: Pick<OrderBase, "status" | "scheduled_meetup_at">,
  nowMs: number
): boolean {
  if (!CANCELLABLE_STATUSES.includes(order.status)) return false;
  if (order.status !== "MEETUP_SCHEDULED") return true;
  return nowMs < new Date(order.scheduled_meetup_at).getTime() - HANDOVER_EARLY_MS;
}
