import { Suspense } from "react";
import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/LoginForm";

export const metadata: Metadata = {
  title: "Đăng nhập",
  robots: { index: false, follow: false },
};

export default function LoginPage() {
  return (
    <div className="px-4 py-10 sm:px-6 lg:px-8">
      <Suspense fallback={<div className="mx-auto h-80 max-w-md animate-pulse rounded-[14px] bg-white" />}>
        <LoginForm />
      </Suspense>
    </div>
  );
}
