import type { Metadata } from "next";
import { AdminDashboardView } from "@/components/analytics/AdminDashboardView";
import { AuthGuard } from "@/components/layout/AuthGuard";

export const metadata: Metadata = {
  title: "Admin BI Dashboard & Kiểm duyệt",
  robots: { index: false, follow: false },
};

export default function AdminDashboardPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <AuthGuard mode="admin">
        <AdminDashboardView />
      </AuthGuard>
    </div>
  );
}
