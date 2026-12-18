import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MacroLens | 거시경제 뉴스 다차원 분석 대시보드",
  description:
    "실시간 거시경제 지표를 바탕으로 경제 뉴스의 파급효과, 과거 사례, 경제학 이론, 정책 해석을 입문·중급·심화 수준별로 분석합니다.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body className="antialiased min-h-screen bg-slate-50 text-slate-900">
        {children}
      </body>
    </html>
  );
}
