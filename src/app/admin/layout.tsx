import AdminSidebar from "@/components/admin/AdminSidebar";
import { requireAdminPageSession } from "@/lib/admin-page-session";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireAdminPageSession();

  return (
    <div className="flex min-h-dvh bg-background">
      <AdminSidebar />
      <main className="min-w-0 flex-1 overflow-y-auto">
        <div className="container mx-auto px-3 py-16 sm:px-4 md:px-6 md:py-6">
          {children}
        </div>
      </main>
    </div>
  );
}
