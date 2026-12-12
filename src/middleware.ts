import { defineMiddleware } from "astro:middleware";
import { getRuntimeEnv } from "./lib/cf-env";
import { fetchGeoHiveConfig } from "./lib/geohive";
import { verifyPreviewToken } from "./lib/preview";

const CSP_POLICY = [
  "default-src 'self'",
  // 'unsafe-inline' removed 2026-12-12: all scripts are external bundles
  // except the Layout pre-paint scroll script, pinned by hash below.
  "script-src 'self' 'sha256-/6Kj6RMydhQddl/xgPCAnO5Lj467WmsxxPJDMnWvzl0=' blob: https://www.google.com https://www.gstatic.com https://static.cloudflareinsights.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data: blob: https://cdn.jsdelivr.net https://www.gstatic.com https://geohive.i-gymyouth.org",
  "connect-src 'self' https://firestore.googleapis.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://appcheck.googleapis.com https://www.google.com https://cloudflareinsights.com https://geohive.i-gymyouth.org",
  "worker-src 'self' blob:",
  "child-src 'self' blob:",
  "frame-src 'self' https://www.google.com https://geohive.i-gymyouth.org",
  "frame-ancestors 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

// SSR /ca additionally allows the Canada atlas D3 script from cdnjs (the
// chapter-scoped sanitizer allowlist emits it there); the static /ca/*
// document gets the same allowance via public/_headers (`!` detaches).
const CSP_POLICY_CA = CSP_POLICY.replace(
  "blob: https://www.google.com",
  "blob: https://cdnjs.cloudflare.com https://www.google.com",
);

const HSTS_POLICY = "max-age=31536000; includeSubDomains";
const STATIC_EXTENSIONS = new Set([
  "html", "json", "xml", "svg", "css", "js", "mjs", "png", "jpg", "jpeg", "webp",
  "gif", "ico", "txt", "csv", "pdf", "woff", "woff2", "ttf",
]);

function getWorkersDefaultCache(): Cache | undefined {
  if (typeof caches === "undefined") return undefined;
  return (caches as unknown as { default?: Cache }).default;
}

export const onRequest = defineMiddleware(async (context, next) => {
  const { request, url } = context;
  const runtimeEnv = await getRuntimeEnv();
  const isGetOrHead = request.method === "GET" || request.method === "HEAD";
  const cleanPath = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, "") : url.pathname;
  const lastSegment = cleanPath.split("/").pop() ?? "";
  const dotIndex = lastSegment.lastIndexOf(".");
  const extension = dotIndex >= 0 ? lastSegment.slice(dotIndex + 1).toLowerCase() : "";
  // /sitemap.xml is dynamic (GeoHive-backed) despite its .xml extension and
  // must stay edge-cacheable like other SSR pages.
  const isStaticAsset = STATIC_EXTENSIONS.has(extension) && cleanPath !== "/sitemap.xml";

  // Canonical-case country paths (/CA -> /ca) redirect before any cache
  // lookup, preserving the query string. Only fires for GET/HEAD.
  if (isGetOrHead) {
    const upperCountry = /^\/([A-Za-z]{2})$/.exec(cleanPath);
    if (upperCountry && upperCountry[1] !== upperCountry[1].toLowerCase()) {
      return new Response(null, {
        status: 301,
        headers: {
          Location: `/${upperCountry[1].toLowerCase()}${url.search}`,
          "Cache-Control": "public, max-age=60, s-maxage=300",
          "Strict-Transport-Security": HSTS_POLICY,
          "X-Content-Type-Options": "nosniff",
          "X-Frame-Options": "SAMEORIGIN",
          "Referrer-Policy": "strict-origin-when-cross-origin",
          "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
        },
      });
    }
  }

  // Signed draft preview: only a cryptographically valid, unexpired preview
  // token (verified against PREVIEW_SIGNING_SECRET, slug-bound on /p/<slug>)
  // may bypass caches.default. Invalid/expired tokens are ignored and the
  // request takes the normal cached path — unauthenticated callers cannot
  // bust the edge cache with arbitrary ?preview= values.
  let previewToken: string | null = null;
  if (isGetOrHead) {
    const rawPreview = url.searchParams.get("preview")?.trim() || "";
    if (rawPreview) {
      // Path-scoped: a token only ever takes effect on its own slug's
      // preview surface (/p/<slug>, or /about for the about page), never as
      // a generic cache-bypass on arbitrary paths.
      const pMatch = /^\/p\/([^/]+)$/.exec(cleanPath);
      let scopedSlug: string | null = null;
      if (pMatch) {
        try {
          scopedSlug = decodeURIComponent(pMatch[1]);
        } catch {
          scopedSlug = null;
        }
      } else if (cleanPath === "/about") {
        scopedSlug = "about";
      } else if (cleanPath === "/i-gym-committee") {
        scopedSlug = "i-gym-committee";
      }
      if (scopedSlug) {
        const claims = await verifyPreviewToken(runtimeEnv, rawPreview, scopedSlug);
        if (claims) {
          previewToken = rawPreview;
          (context.locals as unknown as Record<string, unknown>).previewToken = rawPreview;
        }
      }
    }
  }

  const cache = request.method === "GET" && !isStaticAsset ? getWorkersDefaultCache() : undefined;
  // Cache keys are pathname-only: no SSR page reads query params, and letting
  // arbitrary query strings into the key would let any unauthenticated caller
  // bust caches.default at will (signed preview tokens must be verified
  // explicitly before they may bypass the cache — see TODO Phase 1). The cache
  // is also consulted before the GeoHive config fetch so HITs never pay a
  // cold-isolate round-trip; redirects are evaluated on MISS only (a new
  // redirect over an existing cached 200 takes effect on cache expiry/purge).
  const cacheKey = cache ? new Request(`${url.origin}${cleanPath}`, { method: "GET" }) : null;

  if (cache && cacheKey && !previewToken) {
    try {
      const cached = await cache.match(cacheKey);
      if (cached) {
        const hitHeaders = new Headers(cached.headers);
        hitHeaders.set("X-Edge-Cache", "HIT");
        return new Response(cached.body, {
          status: cached.status,
          statusText: cached.statusText,
          headers: hitHeaders,
        });
      }
    } catch {
      // Ignore cache lookup errors in local/non-CF environments
    }
  }

  if (isGetOrHead && !isStaticAsset && !previewToken) {
    const cfg = await fetchGeoHiveConfig(runtimeEnv);
    const banner = cfg.featureFlags?.publicBannerText;
    if (typeof banner === "string" && banner.trim()) {
      (context.locals as unknown as Record<string, unknown>).publicBannerText = banner.trim().slice(0, 200);
    }
    const target = cfg.redirects[cleanPath] ?? cfg.redirects[url.pathname];
    if (typeof target === "string" && target.startsWith("/")) {
      const dest = new URL(target, url.origin);
      if (dest.origin === url.origin) {
        // Merge: configured target query params are preserved; incoming
        // params override on conflict (instead of being overwritten).
        const merged = new URLSearchParams(dest.search);
        for (const [k, v] of url.searchParams) merged.set(k, v);
        dest.search = merged.toString();
        return new Response(null, {
          status: 301,
          headers: {
            Location: dest.pathname + dest.search,
            "Cache-Control": "public, max-age=60, s-maxage=300",
            "Strict-Transport-Security": HSTS_POLICY,
            "X-Content-Type-Options": "nosniff",
            "X-Frame-Options": "SAMEORIGIN",
            "Referrer-Policy": "strict-origin-when-cross-origin",
            "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
          },
        });
      }
    }
  }

  const response = await next();
  const headers = new Headers(response.headers);

  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("X-Frame-Options", "SAMEORIGIN");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  headers.set("Strict-Transport-Security", HSTS_POLICY);
  if (url.hostname.endsWith(".workers.dev")) {
    headers.set("X-Robots-Tag", "noindex");
  }

  const contentType = headers.get("content-type") || "";
  if (contentType.includes("text/html")) {
    if (!headers.has("Content-Security-Policy")) {
      headers.set("Content-Security-Policy", cleanPath === "/ca" ? CSP_POLICY_CA : CSP_POLICY);
    }
    if (!headers.has("Cache-Control")) {
      headers.set("Cache-Control", "no-cache");
    }
  }

  if (previewToken) {
    // Drafts are private: never edge-cached, never indexed.
    headers.set("Cache-Control", "private, no-store");
    headers.set("X-Robots-Tag", "noindex");
  }

  const cacheControl = headers.get("cache-control") || "";
  const isCacheableSsr =
    Boolean(cache && cacheKey) &&
    response.status === 200 &&
    cacheControl.includes("s-maxage=");

  if (isCacheableSsr && cache && cacheKey) {
    headers.set("X-Edge-Cache", "MISS");
    const finalResponse = new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
    try {
      await cache.put(cacheKey, finalResponse.clone());
    } catch {
      // Ignore cache write errors in local/non-CF environments
    }
    return finalResponse;
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
});
