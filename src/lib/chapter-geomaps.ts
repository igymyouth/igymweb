import configJson from "../data/chapter-geomap-config.json";

/**
 * Hardcoded per-chapter GeoMap parameters (extracted verbatim from the bespoke
 * Geological Sites atlas pages/apps in `public/<code>/` + `public/scripts/
 * <code>-atlas-app.js`). GeoHive stays the site-data ingest only
 * (`chapter_geo_maps`); everything bespoke-only — admin-1 basemap asset URL,
 * projection/graticule, curated labels, hero, highlights, footer — lives here
 * in igymweb and is passed to the common GeoMap component from the chapter
 * page (`src/pages/[country].astro`) and the standalone chapter atlas page
 * (`src/pages/[country]/geological-sites.astro`).
 */

export interface ChapterGeoMapProjection {
  type: string;
  parallels?: number[];
  rotate?: number[];
}

export interface ChapterGeoMapGraticule {
  extent: [[number, number], [number, number]];
  step: [number, number];
}

export interface ChapterGeoMapHeroStat {
  num: string;
  label: string;
  id?: string;
}

export interface ChapterGeoMapHighlight {
  siteId: string;
  img: string;
  alt: string;
  imgWidth: number;
  imgHeight: number;
  eyebrow: string;
  title: string;
  text: string;
  statNum: string;
  statUnit: string;
  statLabel: string;
  creditSiteId: string;
}

export interface ChapterGeoMapFooterSection {
  heading: string;
  text: string;
}

export interface ChapterGeoMapConfig {
  code: string;
  basemapUrl: string;
  legacyHtml: string;
  legacyCsv: string;
  legacyCredits: string;
  standalonePath: string;
  projection: ChapterGeoMapProjection;
  graticule: ChapterGeoMapGraticule | null;
  projectionLabel: string;
  brandSub: string;
  provinces: Array<[string, string]>;
  labels: {
    provinces: Array<[string, number, number, number]>;
    water: Array<[string, number, number, number] | [string, number, number, number, boolean]>;
    nation: Array<[string, number, number]>;
  };
  hero: {
    title: string;
    lede: string;
    stats: ChapterGeoMapHeroStat[];
  };
  highlightsIntro: { title: string; text: string };
  hasToTop: boolean;
  toTopLabel: string;
  footerSections: ChapterGeoMapFooterSection[];
  highlights: ChapterGeoMapHighlight[];
}

const CONFIGS = configJson as unknown as Record<string, ChapterGeoMapConfig>;

export function getChapterGeoMapConfig(
  code: string | null | undefined,
): ChapterGeoMapConfig | undefined {
  if (!code) return undefined;
  return CONFIGS[code.trim().toLowerCase()];
}

export const CHAPTER_GEOMAP_CODES: string[] = Object.keys(CONFIGS);

/** The subset the client engine (`geo-map-app.js`) consumes, via `data-geomap-config`. */
export interface ChapterGeoMapClientConfig {
  basemapUrl: string;
  projection: ChapterGeoMapProjection;
  graticule: ChapterGeoMapGraticule | null;
  provinces: Array<[string, string]>;
  labels: ChapterGeoMapConfig["labels"];
}

export function chapterGeoMapClientConfig(
  config: ChapterGeoMapConfig,
): ChapterGeoMapClientConfig {
  return {
    basemapUrl: config.basemapUrl,
    projection: config.projection,
    graticule: config.graticule,
    provinces: config.provinces,
    labels: config.labels,
  };
}
