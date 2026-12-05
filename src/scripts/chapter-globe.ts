// Interactive chapter globe for the homepage (#map).
// A minimal MapLibre style drawn only from Natural Earth country shapes
// (src/data/countries.geojson), styled with the site's colour tokens.
import "maplibre-gl/dist/maplibre-gl.css";
import { Map, Marker, NavigationControl, LngLatBounds, setWorkerUrl } from "maplibre-gl";
import type { GeoJSONSource, MapMouseEvent, StyleSpecification } from "maplibre-gl";
import countriesUrl from "../data/countries.geojson?url";
import { countryKey, normName } from "./country-names";
// MapLibre 6 looks for its worker next to its own file, which doesn't exist once Vite
// bundles the site. Bundle the worker (with its shared chunk) as one file and point to it.
import maplibreWorkerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";

setWorkerUrl(maplibreWorkerUrl);

export type Chapter = { name: string; members: number; lat: number; lng: number };

type Position = [number, number];
type CountryFeature = {
  type: "Feature";
  id?: number;
  properties: { name: string; admin: string; iso_a3: string; iso_a2: string; chapter?: number };
  geometry: { type: "Polygon"; coordinates: Position[][] } | { type: "MultiPolygon"; coordinates: Position[][][] };
};

const RESUME_AFTER_MS = 4000;
const DEGREES_PER_SECOND = 3;
const MAX_COUNTRY_ZOOM = 4.2; // keeps tiny countries (Singapore, Hong Kong) from zooming in too far

// Same slug rule as the Youth Leaders page ("Sri Lanka" -> "sri-lanka")
const slugify = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const norm = normName;

// ---- colours: read the site's CSS variables so the globe follows the palette ----
const cssVar = (name: string, fallback: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;

const parseColor = (c: string): [number, number, number] => {
  const s = c.trim();
  if (s.startsWith("#")) {
    let hex = s.slice(1);
    if (hex.length === 3) hex = [...hex].map((ch) => ch + ch).join("");
    if (hex.length >= 6) {
      return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
    }
  }
  const rgb = s.match(/rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/i);
  if (rgb) return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])];
  return [0, 0, 0];
};

const mix = (a: string, b: string, t: number) => {
  const [ca, cb] = [parseColor(a), parseColor(b)];
  return "#" + ca.map((v, i) => Math.round(v + (cb[i] - v) * t).toString(16).padStart(2, "0")).join("");
};

// ---- geometry helpers ----
const ringArea = (ring: Position[]) => {
  // planar shoelace on lon/lat, scaled by cos(lat): rough, but fine for ranking polygons
  let sum = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    sum += (ring[j][0] - ring[i][0]) * (ring[j][1] + ring[i][1]);
  }
  const lat = ring.reduce((s, p) => s + p[1], 0) / ring.length;
  return Math.abs(sum / 2) * Math.cos((lat * Math.PI) / 180);
};

// Bounds for flying to a country: ignore far-flung small territories
// (e.g. French Guiana for France) and handle shapes that cross the antimeridian.
const countryBounds = (f: CountryFeature): LngLatBounds => {
  const polys = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
  const areas = polys.map((p) => ringArea(p[0]));
  const largest = Math.max(...areas);
  const points = polys.filter((_, i) => areas[i] >= largest * 0.2).flatMap((p) => p[0]);

  const box = (pts: Position[]) => {
    let [w, s, e, n] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const [x, y] of pts) { w = Math.min(w, x); e = Math.max(e, x); s = Math.min(s, y); n = Math.max(n, y); }
    return { w, s, e, n };
  };
  let b = box(points);
  if (b.e - b.w > 180) {
    const shifted = box(points.map(([x, y]) => [x < 0 ? x + 360 : x, y] as Position));
    if (shifted.e - shifted.w < b.e - b.w) b = shifted;
  }
  return new LngLatBounds([b.w, b.s], [b.e, b.n]);
};

// Faint latitude/longitude lines every 30°
const graticule = () => {
  const lines: Position[][] = [];
  for (let lng = -180; lng < 180; lng += 30) {
    lines.push(Array.from({ length: 37 }, (_, i) => [lng, -90 + i * 5] as Position));
  }
  for (let lat = -60; lat <= 60; lat += 30) {
    lines.push(Array.from({ length: 73 }, (_, i) => [-180 + i * 5, lat] as Position));
  }
  return {
    type: "FeatureCollection" as const,
    features: lines.map((coordinates) => ({
      type: "Feature" as const,
      properties: {},
      geometry: { type: "LineString" as const, coordinates },
    })),
  };
};

export function initChapterGlobe(mapEl: HTMLElement, chapters: Chapter[]) {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const coarsePointer = window.matchMedia("(pointer: coarse)").matches;

  const paper = cssVar("--paper", "#FFFBF3");
  const stone = cssVar("--stone", "#F8F1E3");
  const rust = cssVar("--rust", "#B04E17");
  const rustDark = cssVar("--rust-dark", "#873A0F");
  const ochre = cssVar("--ochre", "#E3A52B");
  const ink = cssVar("--ink", "#2B1D12");
  const brown = cssVar("--brown", "#8A6A45");
  const yellow = cssVar("--yellow", "#F2C14E");
  const orangeLight = cssVar("--orange-light", "#F6C08E");
  const brownLight = cssVar("--brown-light", "#D8BE9C");

  // Colours drawn from the site's orange / yellow / brown map-sheet palette:
  // a tan sea, pale cream-and-amber land, chapter countries in burnt orange
  const ocean = mix(stone, brown, 0.42);
  const space = mix(stone, brown, 0.2); // the area around the globe, a shade darker than the page
  const landTones = [
    mix(paper, yellow, 0.3), // pale yellow
    mix(paper, orangeLight, 0.38), // apricot
    mix(stone, ochre, 0.18), // sand
    mix(paper, brownLight, 0.45), // light tan
    mix(stone, yellow, 0.18), // cream
  ];

  // Zoom at which the whole globe fits the box (globe radius = 512 * 2^z / 2π px)
  const fitZoom = () => {
    const size = Math.max(1, Math.min(mapEl.clientWidth, mapEl.clientHeight));
    return Math.log2((size * 0.52) / (512 / (2 * Math.PI)));
  };
  const homeZoom = fitZoom();

  const style: StyleSpecification = {
    version: 8,
    sources: {
      // a little extra simplification at globe scale; buffer/maxzoom keep tiles light
      countries: { type: "geojson", data: { type: "FeatureCollection", features: [] }, tolerance: 0.6, buffer: 32, maxzoom: 6 },
      graticule: { type: "geojson", data: graticule() },
    },
    sky: {
      "sky-color": space,
      "horizon-color": mix(space, paper, 0.55),
      "fog-color": space,
      "atmosphere-blend": ["interpolate", ["linear"], ["zoom"], 0, 0.8, 4, 0.5, 6, 0],
    },
    layers: [
      { id: "ocean", type: "background", paint: { "background-color": ocean } },
      {
        id: "graticule",
        type: "line",
        source: "graticule",
        paint: { "line-color": paper, "line-width": 0.6, "line-opacity": 0.35 },
      },
      {
        id: "land",
        type: "fill",
        source: "countries",
        paint: {
          "fill-color": [
            "case",
            ["boolean", ["feature-state", "selected"], false], rustDark,
            ["==", ["get", "chapter"], 1], rust,
            ["match", ["get", "tone"], 0, landTones[0], 1, landTones[1], 2, landTones[2], 3, landTones[3], 4, landTones[4], stone],
          ],
          "fill-opacity": [
            "case",
            ["boolean", ["feature-state", "selected"], false], 1,
            ["boolean", ["feature-state", "hover"], false], 0.95,
            ["==", ["get", "chapter"], 1], 0.85,
            1,
          ],
        },
      },
      {
        id: "borders",
        type: "line",
        source: "countries",
        paint: { "line-color": mix(stone, ink, 0.35), "line-width": 0.5, "line-opacity": 0.8 },
      },
      {
        id: "selected-glow",
        type: "line",
        source: "countries",
        filter: ["==", ["id"], -1], // set to the selected country only
        paint: { "line-color": ochre, "line-width": 9, "line-blur": 7, "line-opacity": 0.9 },
      },
      {
        id: "selected-outline",
        type: "line",
        source: "countries",
        filter: ["==", ["id"], -1],
        paint: { "line-color": ochre, "line-width": 1.6 },
      },
    ],
  };

  const map = new Map({
    container: mapEl,
    style,
    center: [40, 18],
    zoom: homeZoom,
    minZoom: Math.min(homeZoom, 1),
    maxZoom: 6,
    // On touch screens one finger scrolls the page; two fingers move the globe
    cooperativeGestures: coarsePointer,
    pixelRatio: Math.min(window.devicePixelRatio || 1, 2),
    attributionControl: { compact: false, customAttribution: "Map data: Natural Earth" },
  });

  map.on("style.load", () => map.setProjection({ type: "globe" }));
  map.addControl(new NavigationControl({ showCompass: false }), "top-right");

  // ---- auto-rotation: pauses on interaction, resumes after a few idle seconds ----
  let lastInteraction = 0;
  let hoveringMarker = false;
  let onScreen = true;
  let selected: { chapter: Chapter; featureId: number | null } | null = null;

  let stopSpinRef = () => {};
  const pause = () => { lastInteraction = performance.now(); stopSpinRef(); };
  ["pointerdown", "wheel", "touchstart", "keydown"].forEach((type) =>
    mapEl.addEventListener(type, pause, { passive: true })
  );
  map.on("move", (e) => { if ((e as { originalEvent?: Event }).originalEvent) pause(); });
  // Rotation runs as long linear easeTo segments, so MapLibre moves the camera inside its
  // own render loop (smooth) instead of us nudging it from a separate timer every frame.
  const SEGMENT_MS = 12000;
  let spinning = false;
  const canSpin = () =>
    !reduceMotion && onScreen && !selected && !hoveringMarker && performance.now() - lastInteraction > RESUME_AFTER_MS;
  const spinStep = () => {
    if (!canSpin()) { spinning = false; return; }
    spinning = true;
    const center = map.getCenter();
    center.lng -= (DEGREES_PER_SECOND * SEGMENT_MS) / 1000;
    map.easeTo({ center, duration: SEGMENT_MS, easing: (t) => t });
  };
  const stopSpin = () => { if (spinning) { spinning = false; map.stop(); } };
  stopSpinRef = stopSpin;
  map.on("moveend", () => { if (spinning) spinStep(); });
  if (!reduceMotion) {
    // (re)start once things have been idle for a few seconds
    window.setInterval(() => { if (!spinning && !map.isMoving() && canSpin()) spinStep(); }, 300);
  }

  new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    if (!onScreen) stopSpin();
  }).observe(mapEl);

  // ---- info card (created once, reused) ----
  const card = document.createElement("div");
  card.className = "globe-card";
  card.hidden = true;
  card.setAttribute("role", "dialog");
  card.innerHTML = `
    <button type="button" class="globe-card-close" aria-label="Close">
      <svg viewBox="0 0 14 14" aria-hidden="true"><path d="M1 1l12 12M13 1L1 13" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>
    </button>
    <p class="globe-card-eyebrow">Chapter</p>
    <h3 class="globe-card-title"></h3>
    <p class="globe-card-count"></p>
    <a class="btn btn-primary globe-card-link" href="/youth-leaders">View youth leaders</a>
  `;
  mapEl.appendChild(card);
  const cardTitle = card.querySelector(".globe-card-title") as HTMLElement;
  const cardCount = card.querySelector(".globe-card-count") as HTMLElement;
  const cardLink = card.querySelector(".globe-card-link") as HTMLAnchorElement;
  card.querySelector(".globe-card-close")!.addEventListener("click", () => clearSelection());
  card.setAttribute("aria-labelledby", "globe-card-title");
  cardTitle.id = "globe-card-title";

  // ---- data: chapters matched to country shapes once the GeoJSON arrives ----
  const features: CountryFeature[] = [];
  const chapterFeature = new globalThis.Map<Chapter, number | null>();

  const cardPadding = () => {
    const small = mapEl.clientWidth < 640;
    return small
      ? { top: 40, right: 40, left: 40, bottom: card.offsetHeight + 40 }
      : { top: 50, right: 60, bottom: 50, left: card.offsetWidth + 60 };
  };

  const setOutline = (id: number | null) => {
    const filter = ["==", ["id"], id ?? -1] as never;
    map.setFilter("selected-glow", filter);
    map.setFilter("selected-outline", filter);
  };

  function select(chapter: Chapter, opts: { focusCard?: boolean } = {}) {
    const featureId = chapterFeature.get(chapter) ?? null;
    if (selected?.featureId != null) map.setFeatureState({ source: "countries", id: selected.featureId }, { selected: false });
    selected = { chapter, featureId };
    if (featureId != null) map.setFeatureState({ source: "countries", id: featureId }, { selected: true });
    setOutline(featureId);

    const count = Number(chapter.members) || 0;
    cardTitle.textContent = chapter.name;
    cardCount.textContent = `${count} ${count === 1 ? "member" : "members"}`;
    cardLink.href = `/youth-leaders#${slugify(chapter.name)}`;
    card.hidden = false;
    if (opts.focusCard) cardLink.focus();

    pause();
    if (featureId != null) {
      map.fitBounds(countryBounds(features[featureId]), { padding: cardPadding(), maxZoom: MAX_COUNTRY_ZOOM, duration: 1400 });
    } else {
      map.flyTo({ center: [chapter.lng, chapter.lat], zoom: Math.min(MAX_COUNTRY_ZOOM, 3.5), padding: cardPadding(), duration: 1400 });
    }
  }

  function clearSelection() {
    if (!selected) return;
    if (selected.featureId != null) map.setFeatureState({ source: "countries", id: selected.featureId }, { selected: false });
    selected = null;
    setOutline(null);
    const hadFocus = card.contains(document.activeElement);
    card.hidden = true;
    if (hadFocus) mapEl.querySelector<HTMLElement>(".maplibregl-canvas")?.focus();
    pause(); // rotation resumes a few seconds after the zoom-out
    map.flyTo({ center: [map.getCenter().lng, 18], zoom: fitZoom(), padding: 0, duration: 1200 });
  }

  // Esc closes the card from anywhere on the page
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && selected) clearSelection(); });

  // ---- markers: rust circles with member count; country name on hover ----
  chapters.forEach((chapter) => {
    const count = Number(chapter.members) || 0;
    const el = document.createElement("button");
    el.type = "button";
    el.className = "chapter-marker";
    el.setAttribute("aria-label", `${chapter.name}: ${count} ${count === 1 ? "member" : "members"}`);
    el.style.setProperty("--size", `${Math.round(26 + Math.min(count, 24) * 0.6)}px`);

    const dot = document.createElement("span");
    dot.className = "chapter-marker-dot";
    dot.textContent = String(count);
    const label = document.createElement("span");
    label.className = "chapter-marker-label";
    label.textContent = chapter.name;
    el.append(dot, label);

    el.addEventListener("mouseenter", () => { hoveringMarker = true; stopSpin(); });
    el.addEventListener("mouseleave", () => { hoveringMarker = false; pause(); });
    // detail === 0 means it was activated from the keyboard: move focus into the card
    el.addEventListener("click", (e) => { e.stopPropagation(); select(chapter, { focusCard: e.detail === 0 }); });

    if (Number.isFinite(chapter.lat) && Number.isFinite(chapter.lng)) {
      new Marker({ element: el, anchor: "center" }).setLngLat([chapter.lng, chapter.lat]).addTo(map);
    } else {
      console.warn(`[globe] Chapter "${chapter.name}" has no valid lat/lng; marker skipped.`);
    }
  });

  // ---- country shapes: load without blocking the page, then match chapters ----
  const chapterByFeature = new globalThis.Map<number, Chapter>();

  fetch(countriesUrl)
    .then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json();
    })
    .then((geo: { features: CountryFeature[] }) => {
      const lookup = new globalThis.Map<string, number>();
      geo.features.forEach((f, i) => {
        f.id = i;
        f.properties.chapter = 0;
        // stable "random" earth tone per country
        const key = f.properties.iso_a3 && f.properties.iso_a3 !== "-99" ? f.properties.iso_a3 : f.properties.name;
        (f.properties as Record<string, unknown>).tone = [...key].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7) % 5;
        features.push(f);
        for (const key of [f.properties.name, f.properties.admin]) {
          if (key && !lookup.has(norm(key))) lookup.set(norm(key), i);
        }
      });

      chapters.forEach((chapter) => {
        const wanted = countryKey(chapter.name);
        const id = lookup.get(wanted);
        if (id === undefined) {
          console.warn(`[globe] No country shape matches chapter "${chapter.name}"; showing its marker only.`);
          chapterFeature.set(chapter, null);
          return;
        }
        features[id].properties.chapter = 1;
        chapterFeature.set(chapter, id);
        chapterByFeature.set(id, chapter);
      });

      const update = () =>
        (map.getSource("countries") as GeoJSONSource).setData({ type: "FeatureCollection", features } as never);
      // The style may or may not have finished parsing by the time the shapes arrive
      if (map.getSource("countries")) update();
      else map.once("style.load", update);
    })
    .catch((err) => console.warn("[globe] Could not load country shapes:", err));

  // ---- clicking and hovering countries ----
  const chapterAt = (e: MapMouseEvent) => {
    const hit = map.queryRenderedFeatures(e.point, { layers: ["land"] }).find((f) => f.properties?.chapter === 1);
    return hit ? { id: hit.id as number, chapter: chapterByFeature.get(hit.id as number) } : null;
  };

  map.on("click", (e) => {
    const hit = chapterAt(e);
    if (hit?.chapter) { select(hit.chapter); return; }
    // Off the sphere, MapLibre snaps the point to the globe's edge; treat that as empty space
    const back = map.project(e.lngLat);
    const onGlobe = Math.hypot(back.x - e.point.x, back.y - e.point.y) < 2;
    const onLand = onGlobe && map.queryRenderedFeatures(e.point, { layers: ["land"] }).length > 0;
    if (!onLand) clearSelection(); // empty ocean or space; countries without a chapter do nothing
  });

  let hoveredId: number | null = null;
  map.on("mousemove", (e) => {
    const hit = chapterAt(e);
    const id = hit?.chapter ? hit.id : null;
    if (id === hoveredId) return;
    if (hoveredId != null) map.setFeatureState({ source: "countries", id: hoveredId }, { hover: false });
    hoveredId = id;
    if (id != null) map.setFeatureState({ source: "countries", id }, { hover: true });
    map.getCanvas().style.cursor = id != null ? "pointer" : "";
  });
  map.on("mouseout", () => {
    if (hoveredId != null) map.setFeatureState({ source: "countries", id: hoveredId }, { hover: false });
    hoveredId = null;
    map.getCanvas().style.cursor = "";
  });

  return map;
}

// ---------------------------------------------------------------------------
// Chapter page location map (/<country code>): a flat map in the same style as
// the globe, framed on the chapter's country, which is drawn in the accent colour.
// ---------------------------------------------------------------------------
export type ChapterLocation = { name: string; lat: number; lng: number; members: number };

export function initChapterLocator(mapEl: HTMLElement, chapter: ChapterLocation) {
  const paper = cssVar("--paper", "#FFFBF3");
  const stone = cssVar("--stone", "#F8F1E3");
  const rust = cssVar("--rust", "#B04E17");
  const ink = cssVar("--ink", "#2B1D12");
  const brown = cssVar("--brown", "#8A6A45");
  const yellow = cssVar("--yellow", "#F2C14E");
  const orangeLight = cssVar("--orange-light", "#F6C08E");
  const brownLight = cssVar("--brown-light", "#D8BE9C");
  const ochre = cssVar("--ochre", "#E3A52B");
  const landTones = [
    mix(paper, yellow, 0.3),
    mix(paper, orangeLight, 0.38),
    mix(stone, ochre, 0.18),
    mix(paper, brownLight, 0.45),
    mix(stone, yellow, 0.18),
  ];

  const map = new Map({
    container: mapEl,
    center: [chapter.lng, chapter.lat],
    zoom: 3.5,
    minZoom: 1,
    maxZoom: 7,
    pixelRatio: Math.min(window.devicePixelRatio || 1, 2),
    cooperativeGestures: window.matchMedia("(pointer: coarse)").matches,
    attributionControl: { compact: false, customAttribution: "Map data: Natural Earth" },
    style: {
      version: 8,
      sources: {
        countries: { type: "geojson", data: { type: "FeatureCollection", features: [] }, tolerance: 0.4, buffer: 32, maxzoom: 7 },
      },
      layers: [
        { id: "ocean", type: "background", paint: { "background-color": mix(stone, brown, 0.42) } },
        {
          id: "land",
          type: "fill",
          source: "countries",
          paint: {
            "fill-color": [
              "case",
              ["==", ["get", "chapter"], 1], rust,
              ["match", ["get", "tone"], 0, landTones[0], 1, landTones[1], 2, landTones[2], 3, landTones[3], 4, landTones[4], stone],
            ],
            "fill-opacity": ["case", ["==", ["get", "chapter"], 1], 0.85, 1],
          },
        },
        { id: "borders", type: "line", source: "countries", paint: { "line-color": mix(stone, ink, 0.35), "line-width": 0.6 } },
        {
          id: "chapter-outline",
          type: "line",
          source: "countries",
          filter: ["==", ["get", "chapter"], 1],
          paint: { "line-color": ochre, "line-width": 1.6 },
        },
      ],
    },
  });
  map.addControl(new NavigationControl({ showCompass: false }), "top-right");
  new Marker({ color: rust }).setLngLat([chapter.lng, chapter.lat]).addTo(map);

  fetch(countriesUrl)
    .then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json();
    })
    .then((geo: { type: "FeatureCollection"; features: CountryFeature[] }) => {
      const key = countryKey(chapter.name);
      let match: CountryFeature | undefined;
      geo.features.forEach((f) => {
        const p = f.properties as CountryFeature["properties"] & { tone?: number };
        const toneKey = p.iso_a3 && p.iso_a3 !== "-99" ? p.iso_a3 : p.name; // same tones as the globe
        p.tone = [...toneKey].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7) % 5;
        const hit = norm(p.name) === key || norm(p.admin) === key;
        p.chapter = hit ? 1 : 0;
        if (hit && !match) match = f;
      });
      const apply = () => {
        (map.getSource("countries") as GeoJSONSource).setData(geo as unknown as GeoJSON.FeatureCollection);
        if (match) map.fitBounds(countryBounds(match), { padding: 40, maxZoom: 5.5, duration: 0 });
      };
      if (map.getSource("countries")) apply();
      else map.once("style.load", apply);
    })
    .catch((err) => console.warn("Chapter map: could not load country shapes", err));
}
