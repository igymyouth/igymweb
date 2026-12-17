import type { APIRoute } from "astro";
import { getRuntimeEnv } from "../lib/cf-env";
import { getChapterGeoMapConfig } from "../lib/chapter-geomaps";
import { getChapters } from "../lib/chapters";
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
  "/get-involved",
  "/geo-map",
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

export const GET: APIRoute = async () => {
  // Canonical production origin regardless of the request host (preview
  // deployments must not mint preview-host sitemap locs).
  const origin = "https://i-gymyouth.org";
  const paths = new Set(STATIC_PATHS);
  let degraded = false;

  try {
    const runtimeEnv = await getRuntimeEnv();
    const [chapters, bundle] = await Promise.all([
      getChapters(runtimeEnv),
      fetchGeoHiveChaptersBundle(runtimeEnv),
    ]);
    if (!bundle) degraded = true;
    for (const chapter of chapters) {
      if (chapter.code) paths.add(`/${chapter.code}`);
      // Standalone chapter atlas page exists only with a hardcoded config
      // and a published GeoHive geo map.
      if (chapter.code && chapter.geoMap && getChapterGeoMapConfig(chapter.code)) {
        paths.add(`/${chapter.code}/geological-sites`);
      }
      for (const member of chapter.members) {
        if (member.slug) paths.add(`/members/${encodeURIComponent(member.slug)}`);
      }
    }
    if (bundle) {
      for (const past of bundle.pastEvents) {
        const slug = String(past.slug ?? "").trim();
        if (slug) paths.add(`/events/past/${encodeURIComponent(slug)}`);
      }
    }
    // Upcoming GeoHive events have no igymweb detail route (they live on
    // GeoHive), so only past-event slugs are listed for this origin.
  } catch {
    degraded = true;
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
      "Cache-Control": degraded
        ? "private, no-store"
        : "public, max-age=60, s-maxage=300, stale-while-revalidate=600",
    },
  });
};
