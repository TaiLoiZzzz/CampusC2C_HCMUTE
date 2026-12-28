"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Lock, ShieldAlert } from "lucide-react";
import { useAuth } from "@/providers/AuthProvider";

interface AuthGuardProps {
  mode: "auth" | "student" | "admin";
  children: React.ReactNode;
}

export function AuthGuard({ mode, children }: AuthGuardProps) {
  const pathname = usePathname();
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12">
        <div className="h-44 animate-pulse rounded-[14px] border border-[#E2E8F0] bg-white" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16">
        <div className="rounded-[14px] border border-[#E2E8F0] bg-white p-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#F0F9FF] text-[#005A9C]">
            <Lock className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-xl font-bold text-[#0F172A]">Yêu cầu đăng nhập</h1>
          <p className="mt-2 text-sm text-[#475569]">
            Bạn cần đăng nhập tài khoản đã xác thực để truy cập khu vực này.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href={`/dang-nhap?returnUrl=${encodeURIComponent(pathname)}`}
              className="inline-flex min-h-[44px] items-center rounded-[10px] bg-[#005A9C] px-5 text-sm font-semibold text-white hover:bg-[#004477]"
            >
              Đăng nhập ngay
            </Link>
            <Link
              href="/dang-ky"
              className="inline-flex min-h-[44px] items-center rounded-[10px] border border-[#CBD5E1] bg-white px-5 text-sm font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
            >
              Đăng ký .edu.vn
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (mode === "admin" && user.role !== "ADMIN") {
    return (
      <div className="mx-auto max-w-lg px-4 py-16">
        <div className="rounded-[14px] border border-[#FECACA] bg-white p-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#FEE2E2] text-[#B91C1C]">
            <ShieldAlert className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-xl font-bold text-[#0F172A]">403 — Chỉ dành cho Quản trị viên</h1>
          <p className="mt-2 text-sm text-[#475569]">
            Tài khoản sinh viên không có quyền truy cập trang thống kê BI và kiểm duyệt hệ thống.
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex min-h-[44px] items-center rounded-[10px] bg-[#005A9C] px-5 text-sm font-semibold text-white hover:bg-[#004477]"
          >
            Quay về trang chủ
          </Link>
        </div>
      </div>
    );
  }

  if (mode === "student" && (user.is_verified !== 1 || !user.email.toLowerCase().endsWith(".edu.vn"))) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16">
        <div className="rounded-[14px] border border-[#FDE68A] bg-white p-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#FEF3C7] text-[#92400E]">
            <ShieldAlert className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-xl font-bold text-[#0F172A]">Chức năng dành riêng cho sinh viên .edu.vn</h1>
          <p className="mt-2 text-sm text-[#475569]">
            Chỉ tài khoản sinh viên HCMUTE đã xác thực OTP email <code className="font-mono">.edu.vn</code> mới
            được đăng bán, đặt mua và giao nhận O2O.
          </p>
          <Link
            href={user.role === "ADMIN" ? "/admin/dashboard" : "/dang-ky"}
            className="mt-6 inline-flex min-h-[44px] items-center rounded-[10px] bg-[#005A9C] px-5 text-sm font-semibold text-white hover:bg-[#004477]"
          >
            {user.role === "ADMIN" ? "Về Admin Dashboard" : "Xác thực tài khoản .edu.vn"}
          </Link>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
