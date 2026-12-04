import { sendPasswordResetEmail, type Auth } from "firebase/auth";

function errorCode(error: unknown) {
  return error && typeof error === "object" && "code" in error ? error.code : undefined;
}

export async function requestPasswordReset(auth: Auth, email: string, origin: string) {
  const address = email.trim();
  const returnToSignIn = new URL("/login", origin).href;

  try {
    try {
      await sendPasswordResetEmail(auth, address, { url: returnToSignIn });
    } catch (error) {
      // Preview deployments may not be on Firebase's allowed list. Use its hosted flow there.
      if (errorCode(error) !== "auth/unauthorized-continue-uri") throw error;
      await sendPasswordResetEmail(auth, address);
    }
  } catch (error) {
    // Keep the confirmation the same when Firebase discloses that the address is unknown.
    if (errorCode(error) !== "auth/user-not-found") throw error;
  }
}

export function passwordResetError(error: unknown) {
  switch (errorCode(error)) {
    case "auth/invalid-email":
      return "Enter a valid email address.";
    case "auth/network-request-failed":
      return "Check your connection and try again.";
    case "auth/too-many-requests":
      return "Too many requests. Wait a few minutes and try again.";
    default:
      return "Could not request a reset link. Please try again.";
  }
}
