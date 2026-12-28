export type UserRole = "STUDENT" | "ADMIN";

export type CreditEntryType =
  | "SIGNUP_BONUS"
  | "REFERRAL_BONUS"
  | "ESCROW_LOCK"
  | "RELEASE"
  | "REFUND"
  | "BOOST_SPEND";

export interface User {
  id: number;
  email: string;
  full_name: string;
  faculty_id: number;
  role: UserRole;
  is_verified: number;
  free_post_quota: number;
  credit_balance: number;
  trust_score: number;
  referral_code: string;
  faculty_code?: string;
  faculty_name?: string;
}

export interface ReferralStats {
  verified_count: number;
  max_reward_cap: number;
  rejected_fraud: number;
}

export interface CreditLedgerEntry {
  id: number;
  order_id: number | null;
  entry_type: CreditEntryType;
  delta_credit: number;
  balance_after: number;
  note: string | null;
  created_at: string;
}

export interface ProfileDashboard {
  user: User;
  referral_stats: ReferralStats;
  recent_ledger: CreditLedgerEntry[];
}
