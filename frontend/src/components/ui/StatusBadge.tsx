import {
  CANCEL_REASON_LABELS,
  SEVERITY_BADGE_MAP,
  STATUS_BADGE_MAP,
  ZONE_BADGE_MAP,
} from "@/lib/constants";
import type { AuditSeverity, ZoneType } from "@/types";

interface StatusBadgeProps {
  status: string;
  cancelReason?: string | null;
  className?: string;
}

export function StatusBadge({ status, cancelReason, className = "" }: StatusBadgeProps) {
  const isPenaltyCancel =
    status === "CANCELLED" && (cancelReason === "NO_SHOW" || cancelReason === "ADMIN_HIDDEN");
  const entry = STATUS_BADGE_MAP[status] || {
    label: status,
    className: "bg-[#E2E8F0] text-[#334155]",
  };
  const pillStyle = isPenaltyCancel ? "bg-[#FEE2E2] text-[#B91C1C]" : entry.className;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold leading-5 ${pillStyle} ${className}`}
      title={cancelReason ? CANCEL_REASON_LABELS[cancelReason] || cancelReason : entry.label}
    >
      {entry.label}
    </span>
  );
}

export function ZoneBadge({ zone }: { zone: ZoneType }) {
  const cfg = ZONE_BADGE_MAP[zone] || ZONE_BADGE_MAP.CAMPUS_SAFE;
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold leading-5 ${cfg.className}`}
    >
      {cfg.label}
    </span>
  );
}

export function SeverityBadge({ severity }: { severity: AuditSeverity }) {
  const style = SEVERITY_BADGE_MAP[severity] || SEVERITY_BADGE_MAP.LOW;
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-mono text-xs font-semibold leading-5 ${style}`}
    >
      {severity}
    </span>
  );
}
