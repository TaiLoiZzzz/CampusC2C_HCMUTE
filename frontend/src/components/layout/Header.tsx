"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Menu, PlusCircle, Search, ShieldCheck, ShoppingBag, User, X } from "lucide-react";
import { CreditChip } from "@/components/ui/CreditChip";
import { useAuth } from "@/providers/AuthProvider";

export function Header() {
  const router = useRouter();
  const { user, loading, logout } = useAuth();
  const [query, setQuery] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = query.trim();
    router.push(trimmed ? `/?q=${encodeURIComponent(trimmed)}` : "/");
    setMobileOpen(false);
  }

  async function handleLogout() {
    await logout();
    setMobileOpen(false);
    router.push("/");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-40 border-b border-[#E2E8F0] bg-white/95 backdrop-blur-sm shadow-[0_1px_3px_rgba(15,23,42,0.05)]">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          aria-label="Trang chủ CampusC2C_UTE"
          className="flex shrink-0 items-center gap-2 rounded-lg py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#005A9C]"
        >
          <img
            src="/images/bieu_tuong.svg"
            alt="Biểu tượng CampusC2C_UTE"
            width={32}
            height={32}
            className="h-8 w-8 sm:hidden"
          />
          <img
            src="/images/logo_ngang.svg"
            alt="CampusC2C_UTE Logo"
            className="hidden h-8 w-auto sm:block"
          />
        </Link>

        <form onSubmit={handleSearch} className="hidden flex-1 max-w-md md:flex" role="search">
          <label htmlFor="header-search-input" className="sr-only">
            Tìm kiếm giáo trình hoặc mã học phần
          </label>
          <div className="flex w-full items-center overflow-hidden rounded-full border border-[#CBD5E1] bg-[#F8FAFC] transition focus-within:border-[#005A9C] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#005A9C]/20">
            <input
              id="header-search-input"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm tên sách, mã môn (VD: ECOM430984)..."
              className="h-11 w-full bg-transparent px-4 text-sm text-[#0F172A] placeholder:text-[#475569] focus:outline-none"
            />
            <button
              type="submit"
              aria-label="Tìm kiếm"
              className="inline-flex h-11 min-w-[44px] items-center justify-center bg-[#005A9C] px-4 text-white transition hover:bg-[#004477]"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </form>

        <nav aria-label="Điều hướng chính" className="hidden items-center gap-2 lg:flex">
          <Link
            href="/chien-dich/khai-giang"
            className="inline-flex min-h-[44px] items-center rounded-[10px] px-3 text-sm font-medium text-[#475569] transition hover:bg-[#F1F5F9] hover:text-[#0F172A]"
          >
            Khai giảng
          </Link>

          {user?.role === "ADMIN" ? (
            <Link
              href="/admin/dashboard"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[10px] border border-[#CBD5E1] bg-[#F0F9FF] px-3.5 text-sm font-semibold text-[#0369A1] transition hover:bg-[#E0F2FE]"
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              Admin BI
            </Link>
          ) : (
            <>
              <Link
                href="/don-hang"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[10px] px-3 text-sm font-medium text-[#475569] transition hover:bg-[#F1F5F9] hover:text-[#0F172A]"
              >
                <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                Đơn hàng
              </Link>
              <Link
                href="/dang-tin"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[10px] bg-[#005A9C] px-4 text-sm font-semibold text-white transition hover:bg-[#004477]"
              >
                <PlusCircle className="h-4 w-4" aria-hidden="true" />
                Đăng tin
              </Link>
            </>
          )}

          {loading ? (
            <div className="h-11 w-28 animate-pulse rounded-[10px] bg-[#F1F5F9]" />
          ) : user ? (
            <div className="flex items-center gap-2 pl-1">
              {user.role === "STUDENT" ? (
                <Link href="/tai-khoan" aria-label="Ví Credit của tôi">
                  <CreditChip amount={user.credit_balance} size="md" />
                </Link>
              ) : null}
              <Link
                href="/tai-khoan"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[10px] border border-[#CBD5E1] bg-white px-3 text-sm font-semibold text-[#0F172A] transition hover:bg-[#F8FAFC]"
              >
                <User className="h-4 w-4 text-[#005A9C]" aria-hidden="true" />
                <span className="max-w-[120px] truncate">{user.full_name}</span>
              </Link>
            </div>
          ) : (
            <div className="flex items-center gap-2 pl-1">
              <Link
                href="/dang-nhap"
                className="inline-flex min-h-[44px] items-center rounded-[10px] border border-[#CBD5E1] bg-white px-3.5 text-sm font-semibold text-[#0F172A] transition hover:bg-[#F8FAFC]"
              >
                Đăng nhập
              </Link>
              <Link
                href="/dang-ky"
                className="inline-flex min-h-[44px] items-center rounded-[10px] border border-[#005A9C] bg-[#F0F9FF] px-3.5 text-sm font-semibold text-[#005A9C] transition hover:bg-[#E0F2FE]"
              >
                Đăng ký .edu.vn
              </Link>
            </div>
          )}
        </nav>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? "Đóng menu" : "Mở menu"}
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] border border-[#CBD5E1] bg-white text-[#0F172A] lg:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen ? (
        <div className="border-t border-[#E2E8F0] bg-white px-4 py-4 lg:hidden">
          <form onSubmit={handleSearch} className="mb-3 flex gap-2" role="search">
            <label htmlFor="mobile-search-input" className="sr-only">
              Tìm sách hoặc mã học phần
            </label>
            <input
              id="mobile-search-input"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm tên sách, mã môn..."
              className="min-h-[44px] flex-1 rounded-[10px] border border-[#CBD5E1] bg-[#F8FAFC] px-3 text-sm text-[#0F172A] focus:border-[#005A9C] focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] bg-[#005A9C] px-4 text-sm font-semibold text-white"
            >
              Tìm
            </button>
          </form>

          <div className="flex flex-col gap-2">
            <Link
              href="/chien-dich/khai-giang"
              onClick={() => setMobileOpen(false)}
              className="inline-flex min-h-[44px] items-center rounded-[10px] px-3 text-sm font-medium text-[#0F172A] hover:bg-[#F1F5F9]"
            >
              Chiến dịch Khai giảng (+5 Credit)
            </Link>
            {user?.role === "ADMIN" ? (
              <Link
                href="/admin/dashboard"
                onClick={() => setMobileOpen(false)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-[10px] bg-[#F0F9FF] px-3 text-sm font-semibold text-[#0369A1]"
              >
                <ShieldCheck className="h-4 w-4" />
                Admin BI Dashboard & Kiểm duyệt
              </Link>
            ) : (
              <>
                <Link
                  href="/dang-tin"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-[10px] bg-[#005A9C] px-3 text-sm font-semibold text-white"
                >
                  <PlusCircle className="h-4 w-4" />
                  Đăng tin bán / đổi sách
                </Link>
                <Link
                  href="/don-hang"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-[10px] px-3 text-sm font-medium text-[#0F172A] hover:bg-[#F1F5F9]"
                >
                  <ShoppingBag className="h-4 w-4" />
                  Quản lý đơn hàng O2O
                </Link>
              </>
            )}

            {user ? (
              <>
                <Link
                  href="/tai-khoan"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex min-h-[44px] items-center justify-between rounded-[10px] border border-[#E2E8F0] px-3 text-sm font-semibold text-[#0F172A]"
                >
                  <span className="truncate">{user.full_name}</span>
                  {user.role === "STUDENT" ? <CreditChip amount={user.credit_balance} /> : null}
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] border border-[#FECACA] bg-[#FEE2E2] px-3 text-sm font-semibold text-[#B91C1C]"
                >
                  Đăng xuất
                </button>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-2 pt-1">
                <Link
                  href="/dang-nhap"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] border border-[#CBD5E1] text-sm font-semibold text-[#0F172A]"
                >
                  Đăng nhập
                </Link>
                <Link
                  href="/dang-ky"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] bg-[#F0F9FF] text-sm font-semibold text-[#005A9C]"
                >
                  Đăng ký .edu.vn
                </Link>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </header>
  );
}
