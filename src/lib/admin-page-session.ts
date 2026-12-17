import { cache } from "react";
import { redirect } from "next/navigation";
import { cookies, headers } from "next/headers";
import { adminAuth } from "@/lib/firebase-admin";
import { getUserFromUid } from "@/lib/firebase-user";
import { loginHref } from "@/lib/login-return";
import { isMobilePath } from "@/lib/mobile-path";

const requireStaffPageSession = cache(async (moderation: boolean) => {
  const sessionCookie = (await cookies()).get("__session")?.value;
  const returnTo = (await headers()).get("x-cinehub-admin-path") ?? (moderation ? "/moderation" : "/admin");
  if (!sessionCookie) redirect(loginHref(returnTo));

  let user;
  try {
    const decoded = await adminAuth.verifySessionCookie(sessionCookie, true);
    user = await getUserFromUid(decoded.uid);
  } catch {
    redirect(loginHref(returnTo));
  }
  if (!user?.is_active) redirect(loginHref(returnTo));
  if (user.role !== "admin" && !(moderation && user.role === "moderator")) {
    redirect(isMobilePath(returnTo) ? "/mobile" : "/home");
  }
  return user;
});

export const requireAdminPageSession = () => requireStaffPageSession(false);
export const requireModerationPageSession = () => requireStaffPageSession(true);
