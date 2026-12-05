"use server";

import { requireAdminPageSession } from "@/lib/admin-page-session";
import type { CheckId, CheckResult, CheckStatus, ServiceHealthResult } from "@/lib/admin-service-health";
import { getContactEmail, getContactSender, isEmailConfigured, verifyEmailConnection } from "@/lib/email";
import { adminAuth, adminDb } from "@/lib/firebase-admin";
import { listRecentPasswordResetRequests } from "@/lib/password-reset-activity";
import { defaultVietnameseFilms, vietnameseFilmScheduleCollection } from "@/lib/vietnamese-film-schedule";
import { getImageUrl, TMDB_API_KEY, TMDB_IMAGE_BASE_URL, verifyTmdbConnection } from "@/services/tmdb";

type LiveCheck = (signal: AbortSignal) => Promise<unknown>;

function statusOnly(id: CheckId, status: CheckStatus): CheckResult {
  return { id, status, durationMs: null };
}

async function probe(id: CheckId, check: LiveCheck): Promise<CheckResult> {
  const start = performance.now();
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const status = await Promise.race([
      Promise.resolve().then(() => check(controller.signal)).then(() => "passed" as const, () => "failed" as const),
      new Promise<"timed out">((resolve) => {
        timer = setTimeout(() => {
          resolve("timed out");
          controller.abort();
        }, 8_000);
      }),
    ]);
    return { id, status, durationMs: Math.round(performance.now() - start) };
  } finally {
    clearTimeout(timer);
  }
}

function publicOrigin(value: string) {
  try {
    const url = new URL(value);
    if ((url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password && !url.search && !url.hash && url.pathname === "/") return url.origin;
  } catch {
    return null;
  }
  return null;
}

async function checkHttp(url: string, signal: AbortSignal, validate: (response: Response) => boolean | Promise<boolean>, method = "GET") {
  const response = await fetch(url, { signal, method, cache: "no-store", redirect: "manual" });
  try {
    if (!response.ok || !(await validate(response))) throw new Error("Unexpected HTTP response");
  } finally {
    if (response.body && !response.bodyUsed) await response.body.cancel();
  }
}

function checkSitePage(id: CheckId, origin: string | null, path: string, validate: (response: Response) => boolean | Promise<boolean>) {
  return origin ? probe(id, (signal) => checkHttp(new URL(path, origin).href, signal, validate)) : statusOnly(id, "skipped");
}

function environmentName() {
  const value = process.env.VERCEL_ENV || process.env.NODE_ENV;
  return value && ["production", "preview", "development", "test"].includes(value) ? value : "unknown";
}

export async function runServiceChecks(): Promise<ServiceHealthResult> {
  const user = await requireAdminPageSession();
  const siteSetting = process.env.NEXT_PUBLIC_APP_URL?.trim() || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "");
  const site = publicOrigin(siteSetting);
  const firebaseProject = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim();
  const adminProject = process.env.FIREBASE_ADMIN_PROJECT_ID?.trim() || firebaseProject;
  const clientConfigPresent = [
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY, process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    firebaseProject, process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID, process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  ].every((value) => value?.trim());
  const sender = getContactSender();
  const inbox = getContactEmail();
  const emailAddress = /^(?:[^<>]*<[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+>|[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+)$/;
  const imageUrl = TMDB_IMAGE_BASE_URL && getImageUrl(defaultVietnameseFilms[0].backdrop);

  const checks = await Promise.all([
    probe("auth", async () => {
      const account = await adminAuth.getUser(user.uid);
      if (account.disabled) throw new Error("Admin account is disabled");
    }),
    probe("firestore", () => adminDb.collection("users").select().limit(1).get()),
    statusOnly("firebaseConfig", !clientConfigPresent ? "not configured" : firebaseProject === adminProject ? "passed" : "failed"),
    TMDB_API_KEY ? probe("tmdb", verifyTmdbConnection) : statusOnly("tmdb", "not configured"),
    imageUrl ? probe("artwork", (signal) => checkHttp(imageUrl, signal, (res) => res.headers.get("content-type")?.startsWith("image/") === true, "HEAD")) : statusOnly("artwork", "not configured"),
    probe("schedule", () => adminDb.collection(vietnameseFilmScheduleCollection).select().limit(1).get()),
    isEmailConfigured() ? probe("smtp", verifyEmailConnection) : statusOnly("smtp", "not configured"),
    statusOnly("contact", !sender ? "not configured" : [sender, inbox].every((address) => emailAddress.test(address.trim())) ? "passed" : "failed"),
    probe("recovery", listRecentPasswordResetRequests),
    statusOnly("siteUrl", site ? "passed" : siteSetting ? "failed" : "not configured"),
    checkSitePage("homepage", site, "/home", (res) => res.headers.get("content-type")?.includes("text/html") === true),
    checkSitePage("robots", site, "/robots.txt", async (res) => {
      const text = await res.text();
      return /^User-agent:/im.test(text) && /^Sitemap:/im.test(text);
    }),
    checkSitePage("sitemap", site, "/sitemap.xml", async (res) => {
      const text = await res.text();
      return /<urlset\b/i.test(text) && /<loc>/i.test(text);
    }),
  ]);

  return { checkedAt: new Date().toISOString(), environment: environmentName(), checks };
}
