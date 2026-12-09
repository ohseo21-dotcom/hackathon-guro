import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ExcelLiveProvider } from "@/components/live/ExcelLiveProvider";
import { LiveNotice } from "@/components/live/LiveNotice";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "NULOOK",
  description: "누룩코리아 NULOOK — 샘플 세일 · 재고 현황 · 광고 인사이트",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ko"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-white text-zinc-800 break-keep">
        {/* 엑셀 실시간 연동: 사이트 전체가 연결 하나를 같이 씁니다. */}
        <ExcelLiveProvider>
          <LiveNotice />
          <SiteHeader />
          {children}
          <SiteFooter />
        </ExcelLiveProvider>
      </body>
    </html>
  );
}
