import type { Metadata } from "next";
import { AccountDashboard } from "@/components/auth/AccountDashboard";
import { AuthGuard } from "@/components/layout/AuthGuard";

export const metadata: Metadata = {
  title: "Tài khoản & Ví Credit",
  robots: { index: false, follow: false },
};

export default function AccountPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <AuthGuard mode="auth">
        <AccountDashboard />
      </AuthGuard>
    </div>
  );
}
