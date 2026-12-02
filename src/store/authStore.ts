import { onIdTokenChanged, type User as FirebaseUser } from "firebase/auth";
import { create } from "zustand";
import { auth } from "@/lib/firebase";
import { authService } from "@/services/auth/authService";
import type { User } from "@/types/user";

type SessionState = {
  user: User | null;
  loading: boolean;
  sessionError: string | null;
};

export const useAuthStore = create<SessionState>(() => ({
  user: null,
  loading: true,
  sessionError: null,
}));

let verifiedUid: string | undefined;
let requestVersion = 0;
let changingCredentials = false;

async function verifySession(firebaseUser: FirebaseUser | null) {
  const version = ++requestVersion;
  useAuthStore.setState({
    loading: true,
    sessionError: null,
    ...(firebaseUser?.uid !== verifiedUid ? { user: null } : {}),
  });
  try {
    const user = firebaseUser ? await authService.getCurrentUser(firebaseUser) : null;
    if (version !== requestVersion) return;
    verifiedUid = user ? firebaseUser?.uid : undefined;
    useAuthStore.setState({ user, loading: false, sessionError: null });
  } catch (error) {
    if (version !== requestVersion) return;
    useAuthStore.setState({
      loading: false,
      sessionError: error instanceof Error ? error.message : "Couldn’t verify your session. Please try again.",
    });
  }
}

export function observeSession() {
  const unsubscribe = onIdTokenChanged(auth, (firebaseUser) => {
    if (!changingCredentials) void verifySession(firebaseUser);
  });
  function checkOnReturn() {
    if (document.visibilityState === "visible" && !useAuthStore.getState().loading) {
      void retrySession();
    }
  }
  document.addEventListener("visibilitychange", checkOnReturn);
  return () => {
    requestVersion++;
    unsubscribe();
    document.removeEventListener("visibilitychange", checkOnReturn);
  };
}

export async function retrySession() {
  if (!changingCredentials) await verifySession(auth.currentUser);
}

export async function changeSession<T>(action: () => Promise<T>, getUser: (result: T) => User | null) {
  if (changingCredentials) throw new Error("Sign-in is already in progress. Please try again.");
  changingCredentials = true;
  requestVersion++;
  useAuthStore.setState({ loading: true, sessionError: null });
  try {
    const result = await action();
    const user = getUser(result);
    verifiedUid = user ? auth.currentUser?.uid : undefined;
    useAuthStore.setState({ user, loading: false, sessionError: null });
    return result;
  } catch (error) {
    await verifySession(auth.currentUser);
    throw error;
  } finally {
    changingCredentials = false;
  }
}

export function waitForSession(): Promise<SessionState> {
  const current = useAuthStore.getState();
  if (!current.loading) return Promise.resolve(current);

  return new Promise((resolve) => {
    const unsubscribe = useAuthStore.subscribe((state) => {
      if (state.loading) return;
      unsubscribe();
      resolve(state);
    });
  });
}
