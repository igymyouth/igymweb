import type { APIRoute } from "astro";
import { getRuntimeEnv } from "../lib/cf-env";
import { fetchGeoHiveChaptersBundle } from "../lib/geohive";

export const prerender = false;

const STATIC_PATHS = [
  "/",
  "/about",
  "/i-gym-committee",
  "/youth-leaders",
  "/events",
  "/events/outreach",
  "/events/past",
  "/events/past/igym-2025",
  "/events/past/igym-2026",
  "/get-involved",
  "/privacy",
];

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export const GET: APIRoute = async ({ url }) => {
  const origin = url.origin;
  const paths = new Set(STATIC_PATHS);

  try {
    const runtimeEnv = await getRuntimeEnv();
    const bundle = await fetchGeoHiveChaptersBundle(runtimeEnv);
    if (bundle) {
      for (const chapter of bundle.chapters) {
        const code = String(chapter.code ?? "").trim().toLowerCase();
        if (/^[a-z]{2}$/.test(code)) paths.add(`/${code}`);
        const members = Array.isArray(chapter.memberList) ? chapter.memberList : [];
        for (const member of members) {
          const slug = member?.slug;
          if (typeof slug === "string" && slug.trim()) {
            paths.add(`/members/${encodeURIComponent(slug.trim())}`);
          }
        }
      }
      for (const past of bundle.pastEvents) {
        const slug = String(past.slug ?? "").trim();
        if (slug) paths.add(`/events/past/${encodeURIComponent(slug)}`);
      }
      // Upcoming GeoHive events have no igymweb detail route (they live on
      // GeoHive), so only past-event slugs are listed for this origin.
    }
  } catch {
    // Degrade to the static-only list on fetch failure.
  }

  const body = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...[...paths].map((path) => `  <url><loc>${escapeXml(new URL(path, origin).toString())}</loc></url>`),
    "</urlset>",
    "",
  ].join("\n");

  return new Response(body, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=600",
    },
  });
};
