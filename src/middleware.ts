import { defineMiddleware } from "astro:middleware";
import { getRuntimeEnv } from "./lib/cf-env";
import { fetchGeoHiveConfig } from "./lib/geohive";

const CSP_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' blob: https://cdnjs.cloudflare.com https://www.google.com https://www.gstatic.com https://static.cloudflareinsights.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data: blob: https://cdn.jsdelivr.net https://www.gstatic.com https://geohive.i-gymyouth.org",
  "connect-src 'self' https://firestore.googleapis.com https://*.googleapis.com https://www.google.com https://cloudflareinsights.com https://geohive.i-gymyouth.org",
  "worker-src 'self' blob:",
  "child-src 'self' blob:",
  "frame-src 'self' https://www.google.com",
  "frame-ancestors 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

export const onRequest = defineMiddleware(async (context, next) => {
  const { request, url } = context;
  const runtimeEnv = await getRuntimeEnv();

  if (request.method === "GET" || request.method === "HEAD") {
    const cleanPath = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, "") : url.pathname;
    // Skip redirect fetch for static assets with extensions
    if (!/\.[a-z0-9]{2,8}$/i.test(cleanPath)) {
      const cfg = await fetchGeoHiveConfig(runtimeEnv);
      const target = cfg.redirects[cleanPath] ?? cfg.redirects[url.pathname];
      if (typeof target === "string" && target.startsWith("/")) {
        const dest = new URL(target, url.origin);
        dest.search = url.search;
        return new Response(null, {
          status: 301,
          headers: {
            Location: dest.pathname + dest.search,
            "Cache-Control": "public, max-age=60, s-maxage=300",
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

  const contentType = headers.get("content-type") || "";
  if (contentType.includes("text/html")) {
    if (!headers.has("Content-Security-Policy")) {
      headers.set("Content-Security-Policy", CSP_POLICY);
    }
    if (!headers.has("Cache-Control")) {
      headers.set("Cache-Control", "no-cache");
    }
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
});
