import { Coins } from "lucide-react";

interface CreditChipProps {
  amount: number;
  label?: string;
  size?: "sm" | "md";
}

export function CreditChip({ amount, label, size = "sm" }: CreditChipProps) {
  const pad = size === "md" ? "px-3 py-1.5 text-sm" : "px-2.5 py-1 text-xs";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border border-[#F59E0B] bg-[#FEF3C7] font-semibold text-[#78350F] tabular-nums ${pad}`}
    >
      <Coins className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{amount.toLocaleString("vi-VN")} Credit</span>
      {label ? <span className="font-normal text-[#92400E]">{label}</span> : null}
    </span>
  );
}
