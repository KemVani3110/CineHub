import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Đánh giá của tôi",
  description: "Xem lại điểm sao và nhận xét của bạn trên CineHub.",
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
