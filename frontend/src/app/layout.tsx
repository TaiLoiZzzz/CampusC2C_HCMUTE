import React, { Suspense } from "react";
import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { EventTracker } from "@/components/analytics/EventTracker";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { SITE_NAME, SITE_TITLE, SITE_URL } from "@/lib/constants";
import { AuthProvider } from "@/providers/AuthProvider";
import "./globals.css";

const inter = Inter({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin", "vietnamese"],
  weight: ["500", "600"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: SITE_TITLE,
    template: `%s | ${SITE_NAME}`,
  },
  description:
    "Sàn thương mại điện tử C2C + O2O nội bộ sinh viên HCMUTE (.edu.vn): trao đổi giáo trình, dụng cụ thực hành bằng VietQR Sandbox & Credit, bàn giao QR HMAC tại 7 điểm hẹn campus.",
  openGraph: {
    type: "website",
    locale: "vi_VN",
    siteName: SITE_NAME,
    title: SITE_TITLE,
    description:
      "Mua bán và trao đổi giáo trình chính chủ .edu.vn tại 7 điểm hẹn khuôn viên Trường ĐH Sư phạm Kỹ thuật TP.HCM.",
    images: [{ url: "/images/logo_ngang.svg", width: 1200, height: 220, alt: SITE_NAME }],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="flex min-h-screen flex-col bg-[#F8FAFC] text-[#0F172A] antialiased">
        <AuthProvider>
          <Suspense fallback={null}>
            <EventTracker />
          </Suspense>
          <Header />
          <main className="flex-1">{children}</main>
          <Footer />
        </AuthProvider>
      </body>
    </html>
  );
}
