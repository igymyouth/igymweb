// Build-time helper for the Youth Leaders page: turns a country's Natural Earth
// shape into a small SVG path (viewBox 0 0 100 100) for the chapter cards.
// Runs in Astro's frontmatter only, so no map data is shipped to the browser.
import countriesRaw from "../data/countries.geojson?raw";
// Higher-detail shapes (Natural Earth 1:10m, public domain) for countries too small
// to read at the default scale, e.g. Singapore and Hong Kong. These take priority.
import detailRaw from "../data/countries-detail.geojson?raw";
import { countryKey, normName } from "./country-names";
import { outlineArt } from "../data/outline-art.js";

type Position = [number, number];
type Feature = {
  properties: { name: string; admin: string };
  geometry: { type: "Polygon"; coordinates: Position[][] } | { type: "MultiPolygon"; coordinates: Position[][][] };
};

const features: Feature[] = [...JSON.parse(detailRaw).features, ...JSON.parse(countriesRaw).features];
const lookup = new Map<string, Feature>();
for (const f of features) {
  for (const key of [f.properties.name, f.properties.admin]) {
    if (key && !lookup.has(normName(key))) lookup.set(normName(key), f);
  }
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
