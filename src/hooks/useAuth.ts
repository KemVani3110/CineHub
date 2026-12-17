import { useCallback, useEffect } from "react";
import { useAppRouter as useRouter, useMobileHref } from "@/components/mobile/MobileNavigation";
import { toast } from "@/components/ui/use-toast";
import { currentReturnPath, loginHref } from "@/lib/login-return";
import { authService } from "@/services/auth/authService";
import { changeSession, retrySession, useAuthStore, waitForSession } from "@/store/authStore";
import { useSearchStore } from "@/store/searchStore";

export function useAuth() {
  const { user, loading, sessionError } = useAuthStore();
  const resolveHref = useMobileHref();

  const authenticate = useCallback(async <T extends Awaited<ReturnType<typeof authService.login>>>(
    action: () => Promise<T>,
    success: string,
    failure: string,
  ) => {
    try {
      const result = await changeSession(action, (response) => response.user);
      toast({ title: success });
      return result;
    } catch (error) {
      let description = error instanceof Error ? error.message : undefined;
      if (description?.includes("auth/invalid-credential")) description = "Invalid email or password";
      if (description?.includes("auth/email-already-in-use")) description = "This email is already in use.";
      toast({ title: failure, description, variant: "destructive" });
      throw error;
    }
  }, []);

  const login = useCallback((email: string, password: string) =>
    authenticate(() => authService.login({ email, password }), "Login Successful", "Login Failed"), [authenticate]);

  const register = useCallback((name: string, email: string, password: string) =>
    authenticate(() => authService.register({ name, email, password }), "Registration Successful", "Registration Failed"), [authenticate]);

  const socialLogin = useCallback((
    provider: "google" | "facebook",
    token: string,
    user: { email: string | null; name: string | null; avatar?: string | null; providerId: string },
  ) => authenticate(() => authService.socialLogin({
    provider,
    token,
    user: {
      email: user.email ?? "",
      name: user.name ?? "",
      avatar: user.avatar ?? undefined,
      providerId: user.providerId,
    },
  }), "Login Successful", "Login Failed"), [authenticate]);

  const logout = useCallback(async () => {
    try {
      await changeSession(() => authService.logout(), () => null);
      useSearchStore.getState().resetStore();
      toast({ title: "Logout Successful" });
      window.location.assign(resolveHref("/login"));
    } catch {
      toast({ title: "Logout Failed", description: "Please try again.", variant: "destructive" });
    }
  }, [resolveHref]);

  return { user, loading, sessionError, retrySession, login, register, socialLogin, logout };
}

export function useRequireSession() {
  const router = useRouter();

  return useCallback(async (returnTo?: string) => {
    const initial = await waitForSession();
    if (initial.sessionError) await retrySession();
    const session = await waitForSession();
    if (session.sessionError) {
      toast({ title: session.sessionError, variant: "destructive" });
    } else if (!session.user) {
      router.push(loginHref(returnTo ?? currentReturnPath()));
    }
    return session.sessionError ? null : session.user;
  }, [router]);
}

export function useProtectedPage(returnTo: string) {
  const router = useRouter();
  const session = useAuth();
  const { user, loading, sessionError } = session;

  useEffect(() => {
    if (!loading && !sessionError && !user) {
      router.replace(loginHref(currentReturnPath() ?? returnTo));
    }
  }, [loading, sessionError, user, router, returnTo]);

  return session;
}
