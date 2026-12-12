import {
  fetchGeoHiveChaptersBundle,
  resolveGeoHiveUrl,
  type GeoHiveChapter,
} from "./geohive";
import { sanitizeCustomHtml } from "./html-sanitize";

export interface ChapterMember {
  id?: string;
  slug?: string | null;
  name: string;
  role?: string;
  institution?: string;
  bio?: string;
  photo?: string;
  isLead?: boolean;
}

export interface ChapterGeoMap {
  title: string;
  summary: string;
  centerLat: number | null;
  centerLng: number | null;
  zoom: number | null;
  attribution: string;
  featureCount: number;
  sites: Array<{ name: string; lat: number; lng: number; category: string; region: string }>;
}

export interface Chapter {
  id: string;
  name: string;
  flag: string;
  code: string | null;
  lat: number | null;
  lng: number | null;
  members: ChapterMember[];
  customHtml?: string;
  geoMap?: ChapterGeoMap;
}

function finiteOrNull(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function geoMapFromFeed(c: GeoHiveChapter): ChapterGeoMap | undefined {
  const gm = c.geo_map;
  if (!gm || typeof gm !== "object") return undefined;
  const sites = (Array.isArray(gm.sites) ? gm.sites : [])
    .filter(
      (s) =>
        Boolean(s) &&
        typeof (s as { name?: unknown }).name === "string" &&
        typeof (s as { lat?: unknown }).lat === "number" &&
        typeof (s as { lng?: unknown }).lng === "number",
    )
    .slice(0, 200)
    .map((s) => ({
      name: String(s.name).slice(0, 120),
      lat: s.lat as number,
      lng: s.lng as number,
      category: String(s.category || "").slice(0, 60),
      region: String(s.region || "").slice(0, 80),
    }));
  return {
    title: String(gm.title || "").slice(0, 160),
    summary: String(gm.summary || "").slice(0, 1000),
    centerLat: finiteOrNull(gm.center_lat),
    centerLng: finiteOrNull(gm.center_lng),
    zoom: finiteOrNull(gm.zoom),
    attribution: String(gm.attribution || "").slice(0, 300),
    featureCount: typeof gm.feature_count === "number" ? gm.feature_count : sites.length,
    sites,
  };
}

const REGIONAL_INDICATOR_START = 0x1f1e6;
const REGIONAL_INDICATOR_END = 0x1f1ff;

const CANADA_SHOWCASE_FALLBACK_HTML = `<div class="custom-header">
  <div>
    <p class="eyebrow">Chapter showcase</p>
    <h2>Geological Sites of Canada</h2>
    <p class="custom-copy">An interactive atlas built by the I-GYM Canadian Chapter featuring 73 fossil sites, rock and mineral localities, landforms, and museums across all 13 provinces and territories.</p>
  </div>
  <div class="custom-actions">
    <a href="/ca/geological-sites-of-canada.html" target="_blank" rel="noopener noreferrer" class="btn btn-primary">Open full-screen <span aria-hidden="true">&#8599;</span></a>
    <a href="/ca/geological-sites-of-canada.csv" download="geological-sites-of-canada.csv" class="btn btn-ghost">Download CSV</a>
    <a href="/ca/photo-credits.txt" target="_blank" rel="noopener noreferrer" class="btn btn-ghost">Photo credits <span aria-hidden="true">&#8599;</span></a>
  </div>
</div>
<div class="card custom-shell">
  <iframe src="/ca/geological-sites-of-canada.html" title="Geological Sites of Canada — I-GYM Canadian Chapter" class="custom-frame" loading="lazy"></iframe>
</div>`;

/** Convert a two-character regional indicator flag emoji to a lowercase ISO 3166-1 alpha-2 code. */
export function flagToIsoCode(flag?: string): string | null {
  if (!flag) return null;
  const indicators = Array.from(flag.trim())
    .map((ch) => ch.codePointAt(0) ?? 0)
    .filter((cp) => cp >= REGIONAL_INDICATOR_START && cp <= REGIONAL_INDICATOR_END);

  if (indicators.length !== 2) return null;

  return indicators
    .map((cp) => String.fromCharCode(cp - REGIONAL_INDICATOR_START + 97))
    .join("");
}

/** Format decimal latitude/longitude into a compact field-tag coordinate string. */
export function formatCoordinates(lat: number, lng: number): string {
  const latDir = lat >= 0 ? "N" : "S";
  const lngDir = lng >= 0 ? "E" : "W";
  return `${Math.abs(lat).toFixed(2)}° ${latDir}, ${Math.abs(lng).toFixed(2)}° ${lngDir}`;
}

/** CDN SVG flag image URL for a lowercase ISO 3166-1 alpha-2 country code. */
export function flagSrc(code: string): string {
  const safeCode = /^[a-z]{2}$/.test(code) ? code : "xx";
  return `https://cdn.jsdelivr.net/gh/lipis/flag-icons@7.2.3/flags/4x3/${safeCode}.svg`;
}

/**
 * Whether a resolved photo URL's host is allowed by the site CSP img-src
 * (same-origin relative, GeoHive media origin, or the flag/photo CDNs).
 * Anything else falls back to initials avatars instead of a broken,
 * CSP-blocked image. Resolved URLs never carry data: payloads here.
 */
export function isCspAllowedPhotoUrl(value: string): boolean {
  if (!value) return false;
  if (value.startsWith("/") && !value.startsWith("//")) return true;
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== "https:" || parsed.username || parsed.password) return false;
    return ["geohive.i-gymyouth.org", "cdn.jsdelivr.net", "www.gstatic.com"].includes(parsed.hostname);
  } catch {
    return false;
  }
}

/** First and last initials of a member's name for avatar placeholders. */
export function initials(name: string): string {
  return String(name)
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .filter((_, i, a) => i === 0 || i === a.length - 1)
    .join("")
    .toUpperCase();
}

function fromGeoHiveChapter(c: GeoHiveChapter, runtimeEnv?: Record<string, unknown>): Chapter {
  const rawCode = String(c.code ?? "");
  const code =
    typeof c.code === "string" && /^[a-z]{2}$/i.test(rawCode.trim())
      ? rawCode.trim().toLowerCase()
      : flagToIsoCode(c.flag);
  // GeoHive sanitizes at write time, but sanitize again at this render sink
  // so pre-fix or otherwise-compromised rows can never reach `set:html` raw.
  const sanitizedCustomHtml = sanitizeCustomHtml((c.custom_html || "").trim(), {
    chapterCode: code ?? undefined,
  });
  const customHtml =
    sanitizedCustomHtml || (code === "ca" ? CANADA_SHOWCASE_FALLBACK_HTML : undefined);

  const chapterName = String(c.name ?? "");
  const memberList = Array.isArray(c.memberList) ? c.memberList : [];
  return {
    id: code || chapterName.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    name: chapterName,
    flag: c.flag || "",
    code,
    lat: typeof c.lat === "number" ? c.lat : null,
    lng: typeof c.lng === "number" ? c.lng : null,
    members: memberList.map((m) => ({
      id: m?.id,
      slug: m?.slug ?? null,
      name: String(m?.name ?? ""),
      role: m?.role || undefined,
      institution: m?.institution || undefined,
      bio: m?.bio || undefined,
      photo: m?.photoUrl ? resolveGeoHiveUrl(m.photoUrl, runtimeEnv) : undefined,
      isLead: Boolean(m?.isLead),
    })),
    customHtml,
    geoMap: geoMapFromFeed(c),
  };
}

/** Map an already-fetched public bundle to chapters (no re-fetch, so SSR
 * pages that check bundle freshness for outage handling cannot diverge
 * into the Firestore/CANADA fallback between two fetches). */
export function chaptersFromBundle(
  bundle: Awaited<ReturnType<typeof fetchGeoHiveChaptersBundle>>,
  runtimeEnv?: Record<string, unknown>,
): Chapter[] {
  if (!bundle) return [];
  return bundle.chapters
    .map((c) => fromGeoHiveChapter(c, runtimeEnv))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * GeoHive is the only chapter source (the legacy Firestore build fallback
 * was retired 2026-12-12 with the SSR migration): a successful bundle —
 * even legitimately empty — is authoritative, and an outage yields [] so
 * SSR callers can answer 503/no-store instead of rendering phantom data.
 */
export async function getChapters(runtimeEnv?: Record<string, unknown>): Promise<Chapter[]> {
  const bundle = await fetchGeoHiveChaptersBundle(runtimeEnv);
  return chaptersFromBundle(bundle, runtimeEnv);
}
