import { fetchWithTimeout } from "./adapters";

/**
 * Looks for a publicly published contact email on an organizer's own page.
 * Never guesses addresses; only returns what the page itself exposes.
 */

const BLOCKED_DOMAINS = new Set([
  "ticketmaster.com",
  "livenation.com",
  "example.com",
  "sentry.io",
  "wixpress.com",
  "cloudflare.com",
  "schema.org",
]);

const BLOCKED_PAGE_HOSTS = [
  "ticketmaster.com",
  "livenation.com",
  "ticketweb.com",
  "facebook.com",
  "instagram.com",
  "twitter.com",
  "x.com",
];

const MAILTO_RE = /mailto:([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/gi;
const EMAIL_RE = /\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/g;
const IMAGE_SUFFIX_RE = /\.(png|jpe?g|gif|webp|svg)$/i;

const CACHE_TTL_MS = 12 * 60 * 60 * 1000;
const cache = new Map<string, { at: number; email: string | null }>();

function isAcceptable(email: string): boolean {
  const parts = email.split("@");
  if (parts.length !== 2) return false;
  const domain = parts[1].toLowerCase();
  if (BLOCKED_DOMAINS.has(domain)) return false;
  if (IMAGE_SUFFIX_RE.test(domain)) return false;
  return true;
}

export function extractFirstPublicEmail(html: string): string | null {
  for (const re of [MAILTO_RE, EMAIL_RE]) {
    re.lastIndex = 0;
    for (const m of html.matchAll(re)) {
      const raw = re === MAILTO_RE ? m[1] : m[0];
      let decoded = raw;
      try {
        decoded = decodeURIComponent(raw);
      } catch {
        // keep raw
      }
      const email = decoded.trim().replace(/[.,;)]+$/, "");
      if (isAcceptable(email)) return email;
    }
  }
  return null;
}

function probeable(url: string | null): url is string {
  if (!url) return false;
  try {
    const host = new URL(url).hostname.toLowerCase();
    return !BLOCKED_PAGE_HOSTS.some((h) => host === h || host.endsWith(`.${h}`));
  } catch {
    return false;
  }
}

async function probeUrl(url: string): Promise<string | null> {
  const hit = cache.get(url);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.email;

  let email: string | null = null;
  try {
    const res = await fetchWithTimeout(url, {}, 6000);
    if (res.ok) {
      const html = await res.text();
      email = extractFirstPublicEmail(html);
    }
  } catch {
    // Network errors just mean "not found".
  }
  cache.set(url, { at: Date.now(), email });
  return email;
}

/** True when at least one URL is an organizer-owned page worth checking. */
export function canProbe(urls: Array<string | null>): boolean {
  return urls.some((u) => probeable(u));
}

/** Tries the organizer page and its /contact page. */
export async function findPublicEmail(
  candidateUrls: Array<string | null>,
): Promise<{ email: string | null; status: string }> {
  const urls = new Set<string>();
  for (const u of candidateUrls) {
    if (!probeable(u)) continue;
    urls.add(u);
    try {
      urls.add(new URL("/contact", u).toString());
    } catch {
      // ignore
    }
  }
  for (const url of urls) {
    const email = await probeUrl(url);
    if (email) return { email, status: "found_on_public_page" };
  }
  return { email: null, status: urls.size ? "not_found" : "no_public_page" };
}
