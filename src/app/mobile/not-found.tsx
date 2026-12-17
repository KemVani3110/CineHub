import Link from "@/components/mobile/MobileNavigation";

export default function MobileNotFound() {
  return (
    <main className="cine-mobile-page">
      <h1 className="cine-mobile-heading">Page not found</h1>
      <div><Link href="/mobile" className="cine-mobile-primary">Go to Home</Link></div>
    </main>
  );
}
