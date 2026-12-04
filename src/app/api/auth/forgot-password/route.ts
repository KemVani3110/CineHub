import { isIP } from "node:net";
import { getApps, initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { after, NextRequest, NextResponse } from "next/server";
import { requestPasswordReset } from "@/lib/password-reset";
import { recordPasswordResetRequest, reservePasswordReset } from "@/lib/password-reset-activity";

const APP_NAME = "cinehub-password-reset";

function recordOutcome(outcome: Parameters<typeof recordPasswordResetRequest>[0]) {
  after(async () => {
    try {
      await recordPasswordResetRequest(outcome);
    } catch {
      console.error("Could not record password reset activity");
    }
  });
}

export async function POST(request: NextRequest) {
  const data = await request.json().catch(() => null);
  const email = typeof data?.email === "string" ? data.email.trim() : "";
  if (email.length > 254 || !/^[^\s@<>]+@[^\s@<>]+$/.test(email)) {
    return NextResponse.json({ code: "auth/invalid-email" }, { status: 400 });
  }

  const forwarded = process.env.VERCEL === "1"
    ? request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim()
    : undefined;
  const source = forwarded && isIP(forwarded) ? forwarded : "direct";

  try {
    if (!(await reservePasswordReset(source))) {
      recordOutcome("limited");
      return NextResponse.json({ code: "auth/too-many-requests" }, { status: 429 });
    }
  } catch {
    // A monitoring outage must not block password recovery.
    console.error("Could not reserve a password reset request");
  }

  try {
    const app = getApps().find((entry) => entry.name === APP_NAME) ?? initializeApp({
      apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
      authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    }, APP_NAME);
    const auth = getAuth(app);
    auth.languageCode = "en";
    await requestPasswordReset(auth, email, process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin);
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error ? error.code : undefined;
    if (code === "auth/too-many-requests") recordOutcome("limited");
    else if (code !== "auth/invalid-email") recordOutcome("firebaseError");
    return NextResponse.json({ code }, { status: code === "auth/too-many-requests" ? 429 : 502 });
  }

  recordOutcome("accepted");
  return NextResponse.json({ ok: true });
}
