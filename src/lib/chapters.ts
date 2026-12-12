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

export interface Chapter {
  id: string;
  name: string;
  flag: string;
  code: string | null;
  lat: number | null;
  lng: number | null;
  members: ChapterMember[];
  customHtml?: string;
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

const SRI_LANKA_SHOWCASE_FALLBACK_HTML = `<div class="custom-header">
  <div>
    <p class="eyebrow">Chapter showcase</p>
    <h2>Geological Sites of Sri Lanka</h2>
    <p class="custom-copy">An interactive atlas from the I-GYM Sri Lankan Chapter featuring 42 fossil sites, rock and mineral localities, landforms, and museums across all 9 provinces.</p>
  </div>
  <div class="custom-actions">
    <a href="/lk/geological-sites-of-sri-lanka.html" target="_blank" rel="noopener noreferrer" class="btn btn-primary">Open full-screen <span aria-hidden="true">&#8599;</span></a>
    <a href="/lk/geological-sites-of-sri-lanka.csv" download="geological-sites-of-sri-lanka.csv" class="btn btn-ghost">Download CSV</a>
    <a href="/lk/photo-credits.txt" target="_blank" rel="noopener noreferrer" class="btn btn-ghost">Photo credits <span aria-hidden="true">&#8599;</span></a>
  </div>
</div>
<div class="card custom-shell">
  <iframe src="/lk/geological-sites-of-sri-lanka.html" title="Geological Sites of Sri Lanka — I-GYM Sri Lankan Chapter" class="custom-frame" loading="lazy"></iframe>
</div>`;

/** Built-in chapter showcases, used when GeoHive has no custom_html for the chapter. */
const SHOWCASE_FALLBACK_HTML: Record<string, string> = {
  ca: CANADA_SHOWCASE_FALLBACK_HTML,
  lk: SRI_LANKA_SHOWCASE_FALLBACK_HTML,
};

const CANADA_FALLBACK: Chapter = {
  id: "canada",
  name: "Canada",
  flag: "🇨🇦",
  code: "ca",
  lat: 56.1304,
  lng: -106.3468,
  members: [],
  customHtml: CANADA_SHOWCASE_FALLBACK_HTML,
};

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

function normalizeFirestoreMember(entry: unknown): ChapterMember | null {
  if (typeof entry === "string" && entry.trim()) {
    return { name: entry.trim() };
  }
  if (entry && typeof entry === "object" && "name" in entry && typeof entry.name === "string") {
    const bio = "bio" in entry && typeof entry.bio === "string" ? entry.bio : undefined;
    return { name: entry.name, bio };
  }
  return null;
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
    sanitizedCustomHtml || (code ? SHOWCASE_FALLBACK_HTML[code] : undefined);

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
  };
}

function fromFirestoreChapter(id: string, data: Record<string, unknown>): Chapter {
  const flag = typeof data.flag === "string" ? data.flag : "";
  const explicitCode =
    typeof data.code === "string" && /^[a-z]{2}$/i.test(data.code.trim())
      ? data.code.trim().toLowerCase()
      : null;
  const code = explicitCode ?? flagToIsoCode(flag);
  const rawMembers = Array.isArray(data.memberList) ? data.memberList : [];

  return {
    id,
    name: typeof data.name === "string" ? data.name : id,
    flag,
    code,
    lat: typeof data.lat === "number" ? data.lat : null,
    lng: typeof data.lng === "number" ? data.lng : null,
    members: rawMembers
      .map(normalizeFirestoreMember)
      .filter((m): m is ChapterMember => m !== null),
    customHtml: code ? SHOWCASE_FALLBACK_HTML[code] : undefined,
  };
}

/**
 * Fetch all I-GYM chapters from GeoHive's edge-cached /api/public/chapters feed.
 * Falls back to Firestore Service Account during offline/local static builds if configured.
 */
export async function getChapters(runtimeEnv?: Record<string, unknown>): Promise<Chapter[]> {
  const bundle = await fetchGeoHiveChaptersBundle(runtimeEnv);
  let chapters: Chapter[] = [];

  if (bundle) {
    // A successful GeoHive answer (even legitimately empty) is authoritative:
    // never fall through to the legacy Firestore replica.
    chapters = bundle.chapters.map((c) => fromGeoHiveChapter(c, runtimeEnv));
  } else {
    const saInput =
      typeof process !== "undefined"
        ? process.env?.FIREBASE_SERVICE_ACCOUNT?.trim() ||
          process.env?.GOOGLE_APPLICATION_CREDENTIALS?.trim()
        : undefined;
    if (saInput) {
      try {
        const { fetchCollectionWithServiceAccount } = await import("./firestore-rest.js");
        const rawDocs = await fetchCollectionWithServiceAccount(saInput, "Chapters");
        chapters = rawDocs.map((doc) => fromFirestoreChapter(doc.id, doc.data));
      } catch {
        // Fall through to CANADA_FALLBACK
      }
    }
  }

  // Only synthesize Canada during a GeoHive outage (null bundle). A
  // successful bundle that simply has no `ca` chapter must not gain a phantom.
  if (!bundle && !chapters.some((c) => c.code === "ca")) {
    chapters.push({ ...CANADA_FALLBACK });
  }

  return chapters.sort((a, b) => a.name.localeCompare(b.name));
}
