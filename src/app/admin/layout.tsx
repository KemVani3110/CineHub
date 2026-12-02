import { redirect } from "next/navigation";
import { cookies, headers } from "next/headers";
import AdminSidebar from "@/components/admin/AdminSidebar";
import { adminAuth } from "@/lib/firebase-admin";
import { getUserFromUid } from "@/lib/firebase-user";
import { loginHref } from "@/lib/login-return";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get("__session")?.value;
  const returnTo = (await headers()).get("x-cinehub-admin-path") ?? "/admin";

  if (!sessionCookie) {
    redirect(loginHref(returnTo));
  }

  let user;
  try {
    const decodedToken = await adminAuth.verifySessionCookie(sessionCookie, true);
    user = await getUserFromUid(decodedToken.uid);
  } catch {
    redirect(loginHref(returnTo));
  }
  if (!user?.is_active) redirect(loginHref(returnTo));
  if (user.role !== "admin") redirect("/home");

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
