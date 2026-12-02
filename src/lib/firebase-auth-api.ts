import { auth } from "@/lib/firebase";

export async function getFirebaseIdToken(expectedUid?: string): Promise<string | null> {
  if (!auth.currentUser) await auth.authStateReady();
  const currentUser = auth.currentUser;
  if (expectedUid && currentUser?.uid !== expectedUid) {
    throw new Error("Your session changed. Please try again.");
  }
  if (!currentUser) return null;
  const token = await currentUser.getIdToken();
  if (auth.currentUser?.uid !== currentUser.uid) throw new Error("Your session changed. Please try again.");
  return token;
}

export async function authenticatedFetch(
  input: RequestInfo | URL,
  init: RequestInit = {},
  expectedUid?: string,
) {
  const token = await getFirebaseIdToken(expectedUid);
  const headers = new Headers(init.headers);

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  return fetch(input, {
    ...init,
    headers,
  });
}
