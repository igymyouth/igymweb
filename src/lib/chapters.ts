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

const AUSTRIA_SHOWCASE_FALLBACK_HTML = `<div class="custom-header">
  <div>
    <p class="eyebrow">Chapter showcase</p>
    <h2>Geological Sites of Austria</h2>
    <p class="custom-copy">An interactive atlas from the I-GYM Austrian Chapter featuring 63 fossil sites, rock and mineral localities, landforms, and a geopark across all 9 federal states.</p>
  </div>
  <div class="custom-actions">
    <a href="/at/geological-sites-of-austria.html" target="_blank" rel="noopener noreferrer" class="btn btn-primary">Open full-screen <span aria-hidden="true">&#8599;</span></a>
    <a href="/at/geological-sites-of-austria.csv" download="geological-sites-of-austria.csv" class="btn btn-ghost">Download CSV</a>
    <a href="/at/photo-credits.txt" target="_blank" rel="noopener noreferrer" class="btn btn-ghost">Photo credits <span aria-hidden="true">&#8599;</span></a>
  </div>
</div>
<div class="card custom-shell">
  <iframe src="/at/geological-sites-of-austria.html" title="Geological Sites of Austria — I-GYM Austrian Chapter" class="custom-frame" loading="lazy"></iframe>
</div>`;

const AUSTRALIA_SHOWCASE_FALLBACK_HTML = `<div class="custom-header">
  <div>
    <p class="eyebrow">Chapter showcase</p>
    <h2>Geological Sites of Australia</h2>
    <p class="custom-copy">An interactive atlas from the I-GYM Australian Chapter featuring 79 fossil sites, rock and mineral localities, and landforms across all 6 states and 2 mainland territories.</p>
  </div>
  <div class="custom-actions">
    <a href="/au/geological-sites-of-australia.html" target="_blank" rel="noopener noreferrer" class="btn btn-primary">Open full-screen <span aria-hidden="true">&#8599;</span></a>
    <a href="/au/geological-sites-of-australia.csv" download="geological-sites-of-australia.csv" class="btn btn-ghost">Download CSV</a>
    <a href="/au/photo-credits.txt" target="_blank" rel="noopener noreferrer" class="btn btn-ghost">Photo credits <span aria-hidden="true">&#8599;</span></a>
  </div>
</div>
<div class="card custom-shell">
  <iframe src="/au/geological-sites-of-australia.html" title="Geological Sites of Australia — I-GYM Australian Chapter" class="custom-frame" loading="lazy"></iframe>
</div>`;

/** Built-in chapter showcases, used when GeoHive has no custom_html for the chapter. */
const GERMANY_SHOWCASE_FALLBACK_HTML = `<div class="custom-header">
  <div>
    <p class="eyebrow">Chapter showcase</p>
    <h2>Geological Sites of Germany</h2>
    <p class="custom-copy">An interactive atlas from the I-GYM German Chapter featuring 45 fossil sites, rock and mineral localities, landforms, and museums, from the North Sea coast to the Alps.</p>
  </div>
  <div class="custom-actions">
    <a href="/de/geological-sites-of-germany.html" target="_blank" rel="noopener noreferrer" class="btn btn-primary">Open full-screen <span aria-hidden="true">&#8599;</span></a>
    <a href="/de/geological-sites-of-germany.csv" download="geological-sites-of-germany.csv" class="btn btn-ghost">Download CSV</a>
    <a href="/de/photo-credits.txt" target="_blank" rel="noopener noreferrer" class="btn btn-ghost">Photo credits <span aria-hidden="true">&#8599;</span></a>
  </div>
</div>
<div class="card custom-shell">
  <iframe src="/de/geological-sites-of-germany.html" title="Geological Sites of Germany — I-GYM German Chapter" class="custom-frame" loading="lazy"></iframe>
</div>`;

const FRANCE_SHOWCASE_FALLBACK_HTML = `<div class="custom-header">
  <div>
    <p class="eyebrow">Chapter showcase</p>
    <h2>Geological Sites of France</h2>
    <p class="custom-copy">An interactive atlas from the I-GYM French Chapter featuring 41 fossil sites, rock and mineral localities, landforms, and museums across the 13 regions of metropolitan France.</p>
  </div>
  <div class="custom-actions">
    <a href="/fr/geological-sites-of-france.html" target="_blank" rel="noopener noreferrer" class="btn btn-primary">Open full-screen <span aria-hidden="true">&#8599;</span></a>
    <a href="/fr/geological-sites-of-france.csv" download="geological-sites-of-france.csv" class="btn btn-ghost">Download CSV</a>
    <a href="/fr/photo-credits.txt" target="_blank" rel="noopener noreferrer" class="btn btn-ghost">Photo credits <span aria-hidden="true">&#8599;</span></a>
  </div>
</div>
<div class="card custom-shell">
  <iframe src="/fr/geological-sites-of-france.html" title="Geological Sites of France — I-GYM French Chapter" class="custom-frame" loading="lazy"></iframe>
</div>`;

const ITALY_SHOWCASE_FALLBACK_HTML = `<div class="custom-header">
  <div>
    <p class="eyebrow">Chapter showcase</p>
    <h2>Geological Sites of Italy</h2>
    <p class="custom-copy">An interactive atlas from the I-GYM Italian Chapter featuring 46 fossil sites, rock and mineral localities, landforms, and museums across the 20 regions of Italy.</p>
  </div>
  <div class="custom-actions">
    <a href="/it/geological-sites-of-italy.html" target="_blank" rel="noopener noreferrer" class="btn btn-primary">Open full-screen <span aria-hidden="true">&#8599;</span></a>
    <a href="/it/geological-sites-of-italy.csv" download="geological-sites-of-italy.csv" class="btn btn-ghost">Download CSV</a>
    <a href="/it/photo-credits.txt" target="_blank" rel="noopener noreferrer" class="btn btn-ghost">Photo credits <span aria-hidden="true">&#8599;</span></a>
  </div>
</div>
<div class="card custom-shell">
  <iframe src="/it/geological-sites-of-italy.html" title="Geological Sites of Italy — I-GYM Italian Chapter" class="custom-frame" loading="lazy"></iframe>
</div>`;

const SPAIN_SHOWCASE_FALLBACK_HTML = `<div class="custom-header">
  <div>
    <p class="eyebrow">Chapter showcase</p>
    <h2>Geological Sites of Spain</h2>
    <p class="custom-copy">An interactive atlas from the I-GYM Spanish Chapter featuring 44 fossil sites, rock and mineral localities, landforms, and museums across mainland Spain and the Balearic Islands.</p>
  </div>
  <div class="custom-actions">
    <a href="/es/geological-sites-of-spain.html" target="_blank" rel="noopener noreferrer" class="btn btn-primary">Open full-screen <span aria-hidden="true">&#8599;</span></a>
    <a href="/es/geological-sites-of-spain.csv" download="geological-sites-of-spain.csv" class="btn btn-ghost">Download CSV</a>
    <a href="/es/photo-credits.txt" target="_blank" rel="noopener noreferrer" class="btn btn-ghost">Photo credits <span aria-hidden="true">&#8599;</span></a>
  </div>
</div>
<div class="card custom-shell">
  <iframe src="/es/geological-sites-of-spain.html" title="Geological Sites of Spain — I-GYM Spanish Chapter" class="custom-frame" loading="lazy"></iframe>
</div>`;

const SHOWCASE_FALLBACK_HTML: Record<string, string> = {
  ca: CANADA_SHOWCASE_FALLBACK_HTML,
  lk: SRI_LANKA_SHOWCASE_FALLBACK_HTML,
  at: AUSTRIA_SHOWCASE_FALLBACK_HTML,
  au: AUSTRALIA_SHOWCASE_FALLBACK_HTML,
  de: GERMANY_SHOWCASE_FALLBACK_HTML,
  fr: FRANCE_SHOWCASE_FALLBACK_HTML,
  it: ITALY_SHOWCASE_FALLBACK_HTML,
  es: SPAIN_SHOWCASE_FALLBACK_HTML,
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
