export const serviceChecks = {
  auth: { group: "Firebase & data", name: "Firebase Authentication", kind: "live", detail: "Look up the current admin account in Firebase Auth.", remedy: "Check Firebase Auth and confirm this admin account is still enabled.", href: "/admin/settings" },
  firestore: { group: "Firebase & data", name: "Firestore read", kind: "live", detail: "Read from the users collection with no document fields returned.", remedy: "Check Firestore availability and the server service account permissions.", href: "/admin/settings" },
  firebaseConfig: { group: "Firebase & data", name: "Firebase browser config", kind: "configuration", detail: "Confirm the browser settings are present and point to the same Firebase project as the server.", remedy: "Review the client Firebase variables and align the client and Admin project IDs.", href: "/admin/settings" },
  tmdb: { group: "Catalog & media", name: "TMDB API", kind: "live", detail: "Fetch the TMDB configuration without using the catalog cache.", remedy: "Check the TMDB key, API base URL and TMDB availability.", href: "/admin/settings" },
  artwork: { group: "Catalog & media", name: "TMDB image delivery", kind: "live", detail: "Request headers for a known CineHub catalog image on the configured CDN.", remedy: "Check the configured TMDB image base URL and that the CDN can serve the sample artwork.", href: "/admin/settings" },
  schedule: { group: "Catalog & media", name: "Vietnamese film schedule", kind: "live", detail: "Verify that the schedule collection can be read. An empty collection can use automatic picks.", remedy: "Check Firestore read access for the Vietnamese film schedule.", href: "/admin/vietnamese-films" },
  smtp: { group: "Email & recovery", name: "SMTP authentication", kind: "live", detail: "Connect and authenticate to the mail server without sending email.", remedy: "Check the SMTP host, port, TLS settings and credentials.", href: "/admin/settings" },
  contact: { group: "Email & recovery", name: "Contact email routing", kind: "configuration", detail: "Validate the resolved sender and inbox addresses used by the contact form.", remedy: "Check CONTACT_FROM_EMAIL, CONTACT_TO_EMAIL and the SMTP user fallback.", href: "/admin/settings" },
  recovery: { group: "Email & recovery", name: "Password reset activity", kind: "live", detail: "Read the activity used by the Forgot Password panel without triggering a reset.", remedy: "Check Firestore read access for the password reset activity collection.", href: "/admin/notifications?tab=password" },
  siteUrl: { group: "Public site & SEO", name: "Public site URL", kind: "configuration", detail: "Verify that an HTTP or HTTPS site origin is configured for this deployment.", remedy: "Set NEXT_PUBLIC_APP_URL to the deployed origin, or check the Vercel deployment URL.", href: "/admin/settings" },
  homepage: { group: "Public site & SEO", name: "Public homepage", kind: "live", detail: "Check that /home returns an HTML response on the configured site.", remedy: "Check the deployment, public URL and any deployment protection settings.", href: "/admin/settings" },
  robots: { group: "Public site & SEO", name: "Robots file", kind: "live", detail: "Check that /robots.txt returns a crawler policy with a sitemap entry.", remedy: "Check that the deployed robots.txt route includes a User-agent and Sitemap directive.", href: "/admin/settings" },
  sitemap: { group: "Public site & SEO", name: "Sitemap", kind: "live", detail: "Check that /sitemap.xml returns an XML sitemap with at least one URL.", remedy: "Check that the deployed sitemap.xml route returns your public page URLs.", href: "/admin/settings" },
} as const;

export type CheckId = keyof typeof serviceChecks;
export type CheckStatus = "passed" | "failed" | "timed out" | "not configured" | "skipped";
export type CheckResult = { id: CheckId; status: CheckStatus; durationMs: number | null };
export type ServiceHealthResult = { checkedAt: string; environment: string; checks: CheckResult[] };

export const checkIds = Object.keys(serviceChecks) as CheckId[];

export function checkNextStep(id: CheckId, status: CheckStatus) {
  if (status === "passed") return "";
  if (status === "skipped") return "Configure a valid public site URL, then run the checks again.";
  return serviceChecks[id].remedy;
}

export function makeHealthReport(result: ServiceHealthResult) {
  return {
    checkedAt: result.checkedAt,
    environment: result.environment,
    checks: result.checks.map(({ id, status, durationMs }) => {
      const { group, name, kind, detail } = serviceChecks[id];
      return { id, group, name, kind, status, durationMs, detail, nextStep: checkNextStep(id, status) };
    }),
  };
}
