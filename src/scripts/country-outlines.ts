// Helper for the Youth Leaders page: turns a country's Natural Earth
// shape into a small SVG path (viewBox 0 0 100 100) for the chapter cards.
// The GeoJSON payloads are loaded lazily at SSR runtime as static assets
// (via the ASSETS binding when available) instead of being inlined into
// the Worker bundle with ?raw — call loadCountryOutlines(runtimeEnv) once
// before using the outline/context/pin helpers.
import countriesUrl from "../data/countries.geojson?url";
// Higher-detail shapes (Natural Earth 1:10m, public domain) for countries too small
// to read at the default scale, e.g. Singapore and Hong Kong. These take priority.
import detailUrl from "../data/countries-detail.geojson?url";
import { countryKey, normName } from "./country-names";
import { outlineArt } from "../data/outline-art.js";

type Position = [number, number];
type Feature = {
  properties: { name: string; admin: string };
  geometry: { type: "Polygon"; coordinates: Position[][] } | { type: "MultiPolygon"; coordinates: Position[][][] };
};

let lookup = new Map<string, Feature>();
let uniqueFeatures: Feature[] = [];
let loadPromise: Promise<void> | null = null;

async function fetchAssetJson(urlPath: string, runtimeEnv?: Record<string, unknown>): Promise<{ features?: Feature[] }> {
  // Fresh timeout signal per attempt: reusing one signal would leave the
  // HTTPS fallback born-aborted if the ASSETS attempt consumed it.
  const makeInit = (): RequestInit => ({ signal: AbortSignal.timeout(5000) });
  const assets = runtimeEnv?.ASSETS as
    | { fetch?: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response> }
    | undefined;
  if (assets && typeof assets.fetch === "function") {
    try {
      const res = await assets.fetch(new Request(new URL(urlPath, "https://i-gymyouth.org"), makeInit()));
      if (res.ok) return (await res.json()) as { features?: Feature[] };
    } catch {
      // Fall through to plain HTTPS fetch below.
    }
  }
  const res = await fetch(new URL(urlPath, "https://i-gymyouth.org"), makeInit());
  if (!res.ok) throw new Error(`GeoJSON asset ${urlPath} failed: HTTP ${res.status}`);
  return (await res.json()) as { features?: Feature[] };
}

export async function loadCountryOutlines(runtimeEnv?: Record<string, unknown>): Promise<void> {
  if (!loadPromise) {
    loadPromise = (async () => {
      let failed = false;
      const [detail, countries] = await Promise.all([
        fetchAssetJson(detailUrl, runtimeEnv).catch(() => {
          failed = true;
          return { features: [] };
        }),
        fetchAssetJson(countriesUrl, runtimeEnv).catch(() => {
          failed = true;
          return { features: [] };
        }),
      ]);
      try {
        const features: Feature[] = [
          ...(Array.isArray(detail.features) ? detail.features : []),
          ...(Array.isArray(countries.features) ? countries.features : []),
        ];
        const next = new Map<string, Feature>();
        for (const f of features) {
          if (!f || typeof f !== "object" || !f.properties) continue;
          for (const key of [f.properties.name, f.properties.admin]) {
            if (key && !next.has(normName(key))) next.set(normName(key), f);
          }
        }
        // Never regress a good partial lookup with an empty retry result.
        if (next.size > 0) {
          lookup = next;
          uniqueFeatures = [...lookup.values()].filter((f, i, all) => all.indexOf(f) === i);
        }
      } catch {
        failed = true;
      }
      // Never poison the isolate with a transient empty/partial load: the
      // next request retries (current request keeps whatever loaded).
      if (failed || lookup.size === 0) loadPromise = null;
    })();
  }
  return loadPromise;
}

const ringArea = (ring: Position[]) => {
  let sum = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    sum += (ring[j][0] - ring[i][0]) * (ring[j][1] + ring[i][1]);
  }
  const lat = ring.reduce((s, p) => s + p[1], 0) / ring.length;
  return Math.abs(sum / 2) * Math.cos((lat * Math.PI) / 180);
};

const bbox = (pts: Position[]) => {
  let [w, s, e, n] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of pts) { w = Math.min(w, x); e = Math.max(e, x); s = Math.min(s, y); n = Math.max(n, y); }
  return { w, s, e, n };
};

// Ramer–Douglas–Peucker simplification (on projected points)
const simplify = (pts: Position[], tol: number): Position[] => {
  if (pts.length < 4) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack: [number, number][] = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    const [ax, ay] = pts[a];
    const [bx, by] = pts[b];
    const dx = bx - ax, dy = by - ay;
    const len = Math.hypot(dx, dy);
    let maxD = 0, idx = -1;
    for (let i = a + 1; i < b; i++) {
      // closed rings start and end on the same point: then measure distance to that point
      const d = len === 0
        ? Math.hypot(pts[i][0] - ax, pts[i][1] - ay)
        : Math.abs(dy * pts[i][0] - dx * pts[i][1] + bx * ay - by * ax) / len;
      if (d > maxD) { maxD = d; idx = i; }
    }
    if (maxD > tol && idx > 0) { keep[idx] = 1; stack.push([a, idx], [idx, b]); }
  }
  return pts.filter((_, i) => keep[i]);
};

type Frame = {
  kept: Position[][][];
  bounds: { w: number; s: number; e: number; n: number };
  place: (p: Position) => Position;
};

// The country's main polygons and the projection that fits them into the 100×100 box.
function frame(chapterName: string): Frame | null {
  const f = lookup.get(countryKey(chapterName));
  if (!f) return null;

  const polys = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
  const areas = polys.map((p) => ringArea(p[0]));
  const largest = Math.max(...areas);

  // main area = bbox of the big polygons; keep any polygon that sits inside it (with a margin)
  const main = bbox(polys.filter((_, i) => areas[i] >= largest * 0.2).flatMap((p) => p[0]));
  const mx = (main.e - main.w) * 0.15 + 0.5;
  const my = (main.n - main.s) * 0.15 + 0.5;
  const kept = polys.filter((p) => {
    const b = bbox(p[0]);
    return b.w >= main.w - mx && b.e <= main.e + mx && b.s >= main.s - my && b.n <= main.n + my;
  });

  // equirectangular projection scaled by cos(latitude) at the shape's centre
  const all = bbox(kept.flatMap((p) => p[0]));
  const k = Math.cos((((all.n + all.s) / 2) * Math.PI) / 180);
  const project = ([x, y]: Position): Position => [x * k, -y];
  const pw = (all.e - all.w) * k;
  const ph = all.n - all.s;
  const scale = 100 / Math.max(pw, ph);
  const ox = (100 - pw * scale) / 2;
  const oy = (100 - ph * scale) / 2;
  const toBox = ([x, y]: Position): Position => [(x - all.w * k) * scale + ox, (y + all.n) * scale + oy];
  return { kept, bounds: all, place: (p) => toBox(project(p)) };
}

/**
 * SVG path data for a chapter's country, fitted into a 100×100 box, or null if the
 * chapter can't be matched. Far-flung small territories (e.g. French Guiana for
 * France) are left out so the main shape fills the card.
 */
export function countryOutline(chapterName: string): string | null {
  const fr = frame(chapterName);
  if (!fr) return null;
  const { kept, place } = fr;

  const tol = 0.35; // in box units (0–100): plenty of detail for a card
  const parts: string[] = [];
  for (const poly of kept) {
    for (const ring of poly.slice(0, 1)) { // outer rings only: holes don't matter at this size
      const pts = simplify(ring.map(place), tol);
      if (pts.length < 3) continue;
      const [x0, y0] = pts[0];
      // skip specks smaller than about a pixel
      const b = bbox(pts);
      if (b.e - b.w < 0.6 && b.n - b.s < 0.6) continue;
      parts.push(
        `M${x0.toFixed(1)} ${y0.toFixed(1)}` +
          pts.slice(1).map(([x, y]) => `L${x.toFixed(1)} ${y.toFixed(1)}`).join("") +
          "Z"
      );
    }
  }
  return parts.join("") || null;
}

/** Supplied outline for a chapter's country, if one has been drawn (see outline-art.js). */
export function countryLineArt(chapterName: string): string | null {
  return (outlineArt as Record<string, string>)[countryKey(chapterName)] ?? null;
}

/** The map projection a supplied outline picture was drawn in. */
export type PictureProjection = "merc" | "eq";

const mercY = (lat: number) => (Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) * 180) / Math.PI;

/**
 * Where a point (longitude, latitude) falls in the card's 100×100 box: on the drawn
 * outline, or, given its projection, on a supplied picture (fitted with a 4% margin).
 */
export function countryPin(chapterName: string, lon: number, lat: number, pic?: PictureProjection | null): Position | null {
  const fr = frame(chapterName);
  if (!fr) return null;
  if (!pic) return fr.place([lon, lat]);
  const { w, s, e, n } = fr.bounds;
  const k = pic === "eq" ? Math.cos((((n + s) / 2) * Math.PI) / 180) : 1;
  const y = pic === "merc" ? mercY : (v: number) => v;
  const pw = (e - w) * k;
  const ph = y(n) - y(s);
  const scale = 92 / Math.max(pw, ph);
  return [(100 - pw * scale) / 2 + (lon - w) * k * scale, (100 - ph * scale) / 2 + (y(n) - y(lat)) * scale];
}

// ---- Context maps: the country plus the land around it ----------------------

// every country once (the detailed shapes win where both files have one);
// populated by loadCountryOutlines()

// Sutherland–Hodgman: clip a ring to the box [lo, hi] on both axes
const clipRing = (pts: Position[], lo: number, hi: number): Position[] => {
  const edges: [(p: Position) => boolean, (a: Position, b: Position) => Position][] = [
    [(p) => p[0] >= lo, (a, b) => [lo, a[1] + ((b[1] - a[1]) * (lo - a[0])) / (b[0] - a[0])]],
    [(p) => p[0] <= hi, (a, b) => [hi, a[1] + ((b[1] - a[1]) * (hi - a[0])) / (b[0] - a[0])]],
    [(p) => p[1] >= lo, (a, b) => [a[0] + ((b[0] - a[0]) * (lo - a[1])) / (b[1] - a[1]), lo]],
    [(p) => p[1] <= hi, (a, b) => [a[0] + ((b[0] - a[0]) * (hi - a[1])) / (b[1] - a[1]), hi]],
  ];
  let out = pts;
  for (const [inside, cross] of edges) {
    if (!out.length) break;
    const input = out;
    out = [];
    for (let i = 0; i < input.length; i++) {
      const cur = input[i];
      const prev = input[(i + input.length - 1) % input.length];
      if (inside(cur)) {
        if (!inside(prev)) out.push(cross(prev, cur));
        out.push(cur);
      } else if (inside(prev)) {
        out.push(cross(prev, cur));
      }
    }
  }
  return out;
};

const toPath = (rings: Position[][], tol = 0.35) =>
  rings
    .map((pts) => simplify(pts, tol))
    .filter((pts) => {
      if (pts.length < 3) return false;
      const b = bbox(pts);
      return b.e - b.w >= 0.6 || b.n - b.s >= 0.6;
    })
    .map((pts) => `M${pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}Z`)
    .join("");

export type ContextMap = { country: string; land: string; place: (p: Position) => Position };

/**
 * The country centred in a wider window that also shows the surrounding land
 * (e.g. the tip of India beside Sri Lanka). `margin` is how far the window extends
 * beyond the country, as a share of its size on each side.
 */
export function countryContext(chapterName: string, margin = 0.6): ContextMap | null {
  const fr = frame(chapterName);
  const self = lookup.get(countryKey(chapterName));
  if (!fr || !self) return null;
  const { w, s, e, n } = fr.bounds;
  // measure on the map (longitude shrinks with latitude), not in raw degrees
  const k = Math.cos((((n + s) / 2) * Math.PI) / 180);
  const pw = (e - w) * k;
  const ph = n - s;
  const pad = Math.max(pw, ph) * margin;
  const win = { w: w - pad / k, e: e + pad / k, s: s - pad, n: n + pad };

  const cx = ((w + e) / 2) * k;
  const cy = -(n + s) / 2;
  const scale = 100 / (Math.max(pw, ph) + 2 * pad);
  const place = ([x, y]: Position): Position => [50 + (x * k - cx) * scale, 50 + (-y - cy) * scale];

  const country = toPath(fr.kept.map((p) => p[0].map(place)));

  const land: Position[][] = [];
  for (const f of uniqueFeatures) {
    if (f === self) continue;
    const polys = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
    for (const poly of polys) {
      const b = bbox(poly[0]);
      const padX = (win.e - win.w) * 0.3;
      const padY = (win.n - win.s) * 0.3;
      if (b.e < win.w - padX || b.w > win.e + padX || b.n < win.s - padY || b.s > win.n + padY) continue;
      // land runs past the square so it can fill a wider card; the card fades the edges
      const clipped = clipRing(poly[0].map(place), -30, 130);
      if (clipped.length >= 3) land.push(clipped);
    }
  }
  return { country, land: toPath(land, 0.5), place };
}
