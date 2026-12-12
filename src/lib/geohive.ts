export interface GeoHiveChapterMember {
  id?: string;
  slug?: string | null;
  name: string;
  role?: string;
  institution?: string;
  photoUrl?: string;
  bio?: string;
  isLead?: boolean;
}

export interface GeoHiveGeoMapSite {
  name: string;
  lat: number;
  lng: number;
  category?: string;
  region?: string;
}

/** Lightweight per-chapter geo map summary embedded in the chapters feed. */
export interface GeoHiveChapterGeoMap {
  title?: string;
  summary?: string;
  center_lat?: number | null;
  center_lng?: number | null;
  zoom?: number | null;
  attribution?: string;
  feature_count?: number;
  sites?: GeoHiveGeoMapSite[];
  updated_at?: string;
}

export interface GeoHiveChapter {
  code: string;
  name: string;
  flag: string;
  lat: number | null;
  lng: number | null;
  custom_html?: string;
  geo_map?: GeoHiveChapterGeoMap | null;
  updated_at?: string;
  members: number;
  memberList: GeoHiveChapterMember[];
}

export interface GeoHiveGlobalGeoChapter {
  code: string;
  name: string;
  title?: string;
  summary?: string;
  centerLat?: number | null;
  centerLng?: number | null;
  zoom?: number | null;
  attribution?: string;
  featureCount?: number;
  updatedAt?: string;
}

export interface GeoHiveGlobalGeoMap {
  chapters: GeoHiveGlobalGeoChapter[];
  geojson: { type: string; features: Array<Record<string, unknown>> };
}

export interface GeoHiveOutreachStep {
  title: string;
  text: string;
}

export interface GeoHiveFact {
  label: string;
  value: string;
}

export interface GeoHiveOutreachImage {
  url: string;
  layout: "lead" | "tall" | "wide" | "more";
  alt: string;
  caption: string;
  width?: number;
  height?: number;
}

export interface GeoHiveOutreachItem {
  id: string;
  slug?: string | null;
  chapter_code?: string | null;
  title: string;
  summary: string;
  date_label: string;
  event_url: string;
  kicker?: string;
  byline_text?: string;
  byline_name?: string;
  lede?: string;
  body_md?: string;
  steps?: GeoHiveOutreachStep[];
  facts?: GeoHiveFact[];
  acknowledgements?: string[];
  afterword?: string;
  closing?: string;
  images?: GeoHiveOutreachImage[];
  sort_order?: number;
  updated_at?: string;
}

export interface GeoHivePastEvent {
  id: string;
  slug: string;
  title: string;
  subtitle?: string;
  year_label: string;
  dates_label?: string;
  venue?: string;
  location?: string;
  summary: string;
  body_md: string;
  facts?: GeoHiveFact[];
  sections?: Record<string, unknown>[];
  aims?: string[];
  vision?: string;
  sort_order?: number;
  updated_at?: string;
}

export interface GeoHivePublicEvent {
  id: string;
  slug: string;
  title: string;
  summary: string;
  description_md: string;
  event_type: "flagship" | "workshop" | "outreach" | "webinar" | "fieldtrip";
  chapter_code: string | null;
  location_text: string;
  is_virtual: number;
  starts_at: string;
  ends_at: string | null;
  timezone: string;
  registration_required?: number;
  registration_mode: "open" | "approval" | "closed" | "external";
  external_url: string | null;
  capacity: number | null;
  registered_count: number;
  updated_at: string;
}

export interface GeoHivePublicMember {
  id: string;
  slug: string | null;
  chapterCode: string;
  chapterName: string;
  flag: string;
  fullName: string;
  roleTitle: string;
  institution: string;
  photoUrl: string;
  bio: string;
  bioMd: string;
  researchInterests: string;
  links: Partial<Record<"website" | "orcid" | "linkedin" | "github", string>>;
  isLead: boolean;
  updatedAt: string;
}

export interface GeoHiveCmsPage {
  slug: string;
  title: string;
  eyebrow: string;
  summary: string;
  body_md: string;
  hero_image_url: string;
  seo_title: string;
  seo_description: string;
  sections_json: string;
  updated_at: string;
}

export interface GeoHivePublicConfig {
  featureFlags: {
    eventsApiShimEnabled?: boolean;
    applicationsInboxEnabled?: boolean;
    publicBannerText?: string;
  };
  redirects: Record<string, string>;
}

const DEFAULT_GEOHIVE_BASE = "https://geohive.i-gymyouth.org";

export function getGeoHiveBaseUrl(runtimeEnv?: Record<string, unknown>): string {
  const fromRuntime =
    runtimeEnv && typeof runtimeEnv.GEOHIVE_API_BASE === "string"
      ? runtimeEnv.GEOHIVE_API_BASE
      : "";
  const fromProcess =
    typeof process !== "undefined" && typeof process.env?.GEOHIVE_API_BASE === "string"
      ? process.env.GEOHIVE_API_BASE
      : "";
  const fromImportMeta =
    typeof import.meta !== "undefined" &&
    typeof (import.meta as { env?: Record<string, unknown> }).env?.GEOHIVE_API_BASE === "string"
      ? String((import.meta as { env?: Record<string, unknown> }).env?.GEOHIVE_API_BASE)
      : "";
  const raw = (fromRuntime || fromProcess || fromImportMeta || DEFAULT_GEOHIVE_BASE).trim();
  return raw.replace(/\/+$/, "");
}

export interface GeoHiveServiceBinding {
  fetch: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
}

/**
 * Worker-to-Worker service binding (`GEOHIVE` -> geohive Worker) when wired
 * in wrangler.jsonc. Only used when the configured base is the production
 * GeoHive origin, so local dev/tests against a mock GeoHive over HTTP are
 * never hijacked by a stray binding.
 */
export function getGeoHiveBinding(
  runtimeEnv?: Record<string, unknown>,
): GeoHiveServiceBinding | null {
  const binding = runtimeEnv?.GEOHIVE as GeoHiveServiceBinding | undefined;
  if (!binding || typeof binding.fetch !== "function") return null;
  try {
    if (new URL(getGeoHiveBaseUrl(runtimeEnv)).origin !== DEFAULT_GEOHIVE_BASE) return null;
  } catch {
    return null;
  }
  return binding;
}

export async function fetchGeoHive(
  url: string,
  init: RequestInit,
  runtimeEnv?: Record<string, unknown>,
): Promise<Response> {
  const binding = getGeoHiveBinding(runtimeEnv);
  if (binding) {
    let urlOriginOk = false;
    try {
      urlOriginOk = new URL(url).origin === new URL(DEFAULT_GEOHIVE_BASE).origin;
    } catch {
      urlOriginOk = false;
    }
    if (urlOriginOk) {
      try {
        return await binding.fetch(new Request(url, init));
      } catch (err) {
        const method = (init.method || "GET").toUpperCase();
        const aborted = (init.signal as AbortSignal | undefined)?.aborted === true;
        // Only idempotent reads fall back to HTTPS, and only on fast errors:
        // an aborted signal would instantly reject the retry, and retrying
        // a non-idempotent POST could double-apply it after a lost response.
        if (aborted || (method !== "GET" && method !== "HEAD")) throw err;
      }
    }
  }
  return fetch(url, init);
}

export function resolveGeoHiveUrl(
  rawUrl: string | null | undefined,
  runtimeEnv?: Record<string, unknown>,
): string {
  if (typeof rawUrl !== "string") return "";
  const trimmed = rawUrl.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("/")) {
    // Browser URL parsing resolves `/\evil.example` and `/<TAB>/evil.example`
    // off-site, so reject backslash/control forms outright. `/api/…` paths are
    // pinned to the GeoHive origin; other relative paths must parse back to
    // this origin and are returned as path+query+fragment only.
    if (/[\u0000-\u001f\u007f\\]/.test(trimmed)) return "";
    try {
      const parsed = new URL(trimmed, getGeoHiveBaseUrl(runtimeEnv));
      if (trimmed.toLowerCase().startsWith("/api/")) {
        // Normalized pathname must still be under /api/ (no `..` traversal
        // escaping the pin while staying on the GeoHive origin).
        return parsed.origin === new URL(getGeoHiveBaseUrl(runtimeEnv)).origin &&
          parsed.pathname.toLowerCase().startsWith("/api/")
          ? parsed.toString()
          : "";
      }
      const local = new URL(trimmed, "https://i-gymyouth.org");
      if (local.origin !== "https://i-gymyouth.org") return "";
      return `${local.pathname}${local.search}${local.hash}`;
    } catch {
      return "";
    }
  }
  try {
    const u = new URL(trimmed);
    if (u.username || u.password) return "";
    if (u.protocol === "https:" || u.protocol === "http:") {
      return u.toString();
    }
  } catch {
    // Reject invalid URLs
  }
  return "";
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function renderSafeMarkdown(md: string): string {
  const lines = md.replace(/\r\n/g, "\n").split("\n");
  const blocks: string[] = [];
  let inList = false;

  const closeList = () => {
    if (inList) {
      blocks.push("</ul>");
      inList = false;
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      closeList();
      continue;
    }
    if (line.startsWith("- ") || line.startsWith("* ")) {
      if (!inList) {
        blocks.push("<ul>");
        inList = true;
      }
      blocks.push(`<li>${escapeHtml(line.slice(2))}</li>`);
      continue;
    }
    closeList();
    if (line.startsWith("### ")) {
      blocks.push(`<h4>${escapeHtml(line.slice(4))}</h4>`);
    } else if (line.startsWith("## ")) {
      blocks.push(`<h3>${escapeHtml(line.slice(3))}</h3>`);
    } else {
      blocks.push(`<p>${escapeHtml(line)}</p>`);
    }
  }
  closeList();
  return blocks.join("\n");
}

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const memCache = new Map<string, CacheEntry<unknown>>();

async function fetchGeoHiveJson<T>(
  path: string,
  runtimeEnv?: Record<string, unknown>,
  ttlMs = 30_000,
): Promise<T | null> {
  const base = getGeoHiveBaseUrl(runtimeEnv);
  const url = `${base}${path}`;
  const now = Date.now();
  const cached = memCache.get(url);
  if (cached && cached.expiresAt > now) {
    return cached.value as T;
  }

  try {
    const res = await fetchGeoHive(
      url,
      {
        headers: { accept: "application/json" },
        signal: AbortSignal.timeout(5000),
      },
      runtimeEnv,
    );
    if (!res.ok) return null;
    const data = (await res.json()) as T;
    if (ttlMs > 0) {
      memCache.set(url, { value: data, expiresAt: now + ttlMs });
      while (memCache.size > 200) {
        const oldest = memCache.keys().next().value;
        if (oldest === undefined) break;
        memCache.delete(oldest);
      }
    }
    return data;
  } catch {
    return null;
  }
}

export async function fetchGeoHiveChaptersBundle(runtimeEnv?: Record<string, unknown>): Promise<{
  chapters: GeoHiveChapter[];
  outreach: GeoHiveOutreachItem[];
  pastEvents: GeoHivePastEvent[];
} | null> {
  const data = await fetchGeoHiveJson<{
    chapters?: GeoHiveChapter[];
    outreach?: GeoHiveOutreachItem[];
    pastEvents?: GeoHivePastEvent[];
  }>("/api/public/chapters", runtimeEnv, 30_000);
  if (!data || !Array.isArray(data.chapters)) return null;
  return {
    chapters: data.chapters.filter(
      (c) => Boolean(c) && typeof (c as { name?: unknown }).name === "string",
    ),
    outreach: (Array.isArray(data.outreach) ? data.outreach : [])
      .filter((o) => Boolean(o) && typeof o === "object")
      .map((o) => ({
        ...o,
        images: Array.isArray(o.images) ? o.images.filter((i) => Boolean(i) && typeof i === "object") : [],
        facts: Array.isArray(o.facts) ? o.facts : [],
        steps: Array.isArray(o.steps) ? o.steps : [],
      })),
    pastEvents: (Array.isArray(data.pastEvents) ? data.pastEvents : [])
      .filter((p) => Boolean(p) && typeof p === "object")
      .map((p) => ({
        ...p,
        facts: Array.isArray(p.facts) ? p.facts : [],
        sections: Array.isArray(p.sections) ? p.sections : [],
        aims: Array.isArray(p.aims) ? p.aims : [],
      })),
  };
}

export async function fetchGeoHiveGlobalGeoMap(
  runtimeEnv?: Record<string, unknown>,
): Promise<GeoHiveGlobalGeoMap | null> {
  const data = await fetchGeoHiveJson<{
    chapters?: GeoHiveGlobalGeoChapter[];
    geojson?: { type?: string; features?: Array<Record<string, unknown>> };
  }>("/api/public/geo-map", runtimeEnv, 30_000);
  if (!data || !Array.isArray(data.chapters) || !Array.isArray(data.geojson?.features)) return null;
  // Pass the collection through untouched (no literal type string here: the
  // bundle-size guard scans server chunks for embedded GeoJSON payloads).
  return {
    chapters: data.chapters.filter(
      (c) =>
        Boolean(c) &&
        typeof (c as { code?: unknown }).code === "string" &&
        typeof (c as { name?: unknown }).name === "string",
    ),
    geojson: {
      type: data.geojson.type || "",
      features: data.geojson.features.filter((f) => Boolean(f) && typeof f === "object"),
    },
  };
}

export interface GeoHiveGeoMapSitePoint {
  name: string;
  category: string;
  region: string;
  chapterName: string;
  lat: number;
  lng: number;
}

/** Point sites from a global geo map bundle, for SSR fallback lists (capped). */
export function globalGeoMapSites(map: GeoHiveGlobalGeoMap | null): GeoHiveGeoMapSitePoint[] {
  if (!map) return [];
  return map.geojson.features
    .flatMap((f) => {
      const geometry = f.geometry as { type?: string; coordinates?: unknown } | undefined;
      const props = (f.properties ?? {}) as Record<string, unknown>;
      if (geometry?.type !== "Point" || !Array.isArray(geometry.coordinates)) return [];
      const [lng, lat] = geometry.coordinates as [number, number];
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return [];
      return [
        {
          name: String(props.name || "Site"),
          category: String(props.category || ""),
          region: String(props.region || ""),
          chapterName: String(props.chapterName || ""),
          lat,
          lng,
        },
      ];
    })
    .slice(0, 300);
}

export async function fetchGeoHiveEvents(
  params: { chapter?: string; upcoming?: boolean } = {},
  runtimeEnv?: Record<string, unknown>,
): Promise<GeoHivePublicEvent[] | null> {
  const qs = new URLSearchParams();
  if (params.chapter) qs.set("chapter", params.chapter);
  if (params.upcoming) qs.set("upcoming", "1");
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  const data = await fetchGeoHiveJson<{ events?: GeoHivePublicEvent[] }>(
    `/api/public/events${suffix}`,
    runtimeEnv,
    20_000,
  );
  // null = fetch failure (callers must not edge-cache an outage empty state);
  // [] = GeoHive answered and there legitimately are no events.
  if (!data) return null;
  if (!Array.isArray(data.events)) return [];
  // Drop malformed rows (missing identity fields) instead of rendering
  // "undefined registered" fragments downstream.
  return data.events.filter(
    (e) =>
      !!e &&
      typeof e.slug === "string" &&
      typeof e.title === "string" &&
      typeof e.starts_at === "string",
  );
}

/**
 * Returns the member, null for authoritative 404 (unknown/unpublished slug),
 * or undefined for transport failures so pages can answer 503 instead of a
 * misleading 404 during a GeoHive outage.
 */
export async function fetchGeoHiveMemberBySlug(
  slug: string,
  runtimeEnv?: Record<string, unknown>,
): Promise<GeoHivePublicMember | null | undefined> {
  const base = getGeoHiveBaseUrl(runtimeEnv);
  try {
    const res = await fetchGeoHive(
      `${base}/api/public/members?slug=${encodeURIComponent(slug)}`,
      {
        headers: { accept: "application/json" },
        signal: AbortSignal.timeout(5000),
      },
      runtimeEnv,
    );
    if (res.status === 404) return null;
    if (!res.ok) return undefined;
    const data = (await res.json().catch(() => null)) as { member?: GeoHivePublicMember } | null;
    if (!data?.member || typeof data.member !== "object") return null;
    return data.member;
  } catch {
    return undefined;
  }
}

export async function fetchGeoHivePage(
  slug: string,
  runtimeEnv?: Record<string, unknown>,
  options?: { previewToken?: string | null },
): Promise<GeoHiveCmsPage | null> {
  const previewToken = options?.previewToken?.trim() || "";
  if (previewToken) {
    // Draft preview: bypass the in-isolate cache entirely and forward the
    // middleware-verified token so GeoHive returns the unpublished row.
    const base = getGeoHiveBaseUrl(runtimeEnv);
    try {
      const res = await fetchGeoHive(
        `${base}/api/public/pages?slug=${encodeURIComponent(slug)}`,
        {
          headers: { accept: "application/json", "x-geohive-preview": previewToken },
          signal: AbortSignal.timeout(5000),
        },
        runtimeEnv,
      );
      if (!res.ok) return null;
      const data = (await res.json().catch(() => null)) as { page?: GeoHiveCmsPage } | null;
      return data?.page ?? null;
    } catch {
      return null;
    }
  }
  const data = await fetchGeoHiveJson<{ page?: GeoHiveCmsPage }>(
    `/api/public/pages?slug=${encodeURIComponent(slug)}`,
    runtimeEnv,
    60_000,
  );
  return data?.page ?? null;
}

export async function fetchGeoHiveConfig(
  runtimeEnv?: Record<string, unknown>,
): Promise<GeoHivePublicConfig> {
  const data = await fetchGeoHiveJson<{
    featureFlags?: GeoHivePublicConfig["featureFlags"];
    redirects?: Record<string, string>;
  }>("/api/public/config", runtimeEnv, 60_000);
  return {
    featureFlags:
      data?.featureFlags && typeof data.featureFlags === "object" ? data.featureFlags : {},
    redirects: data?.redirects && typeof data.redirects === "object" ? data.redirects : {},
  };
}
