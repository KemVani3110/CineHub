'use client';

import Header from '@/components/common/Header';
import Footer from '@/components/common/Footer';
import BackToTop from '@/components/common/BackToTop';

export default function TVShowLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col">
      <div className="grid flex-1 grid-cols-1">
        <Header appearance="detail" />
        <main className="col-start-1 row-start-1 min-w-0 bg-background">
          {children}
        </main>
      </div>
      <Footer />
      <BackToTop />
    </div>
  );
} 