// Common GeoMap engine shared by the per-chapter embeds and the homepage
// global map. Feature parity (and then some) with the bespoke Canada atlas:
// category legend toggles, full-text search, region + chapter filters,
// grouped site index synced with the map, detail pane (photo, period/age,
// visiting, designations, pinned-at, read-more), zoom/fit controls, CSV and
// GeoJSON downloads, and a suggest-a-site form (mailto to the ops inbox —
// suggestions are checked by a coordinator before becoming map data).
// Rendering is MapLibre on a minimal survey style built only from the fetched
// GeoJSON (no external tiles/glyphs), so the strict CSP needs no new origins:
// the bundle is same-origin, the worker is a blob, and data comes from the
// already-allowed GeoHive origin.
import "maplibre-gl/dist/maplibre-gl.css";
import { Map as MapLibreMap, NavigationControl, Popup, LngLatBounds, setWorkerUrl } from "maplibre-gl";
import maplibreWorkerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import countriesUrl from "../data/countries.geojson?url";

setWorkerUrl(maplibreWorkerUrl);

type AnyFeature = {
  type: "Feature";
  geometry: { type: string; coordinates: unknown };
  properties: Record<string, unknown>;
};

interface Site {
  name: string;
  description: string;
  category: string;
  region: string;
  period: string;
  ageText: string;
  visiting: string;
  designations: string;
  pinnedAt: string;
  linkUrl: string;
  imageUrl: string;
  chapterCode: string;
  chapterName: string;
  feature: AnyFeature;
}

interface ChapterMeta {
  code: string;
  name: string;
  title?: string;
  centerLat?: number | null;
  centerLng?: number | null;
  zoom?: number | null;
  attribution?: string;
  featureCount?: number;
}

const CATEGORY_COLORS = ["#b4552d", "#8a6d2f", "#31557a", "#2a6e4e", "#7a4a6e", "#47585f"];
const DEFAULT_CATEGORY = "Site";

function str(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function safeHttpUrl(value: string): string {
  if (!value) return "";
  if (value.startsWith("/")) return value;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? value : "";
  } catch {
    return "";
  }
}

function normalizeFeature(raw: AnyFeature, chapterCode: string, chapterName: string): Site | null {
  const props = raw.properties || {};
  const geometry = raw.geometry;
  if (!geometry || typeof geometry.type !== "string") return null;
  const category = str(props.category, 60) || DEFAULT_CATEGORY;
  const site: Site = {
    name: str(props.name, 120) || "Unnamed site",
    description: str(props.description, 1200),
    category,
    region: str(props.region, 80),
    period: str(props.period, 80),
    ageText: str(props.ageText, 200),
    visiting: str(props.visiting, 800),
    designations: str(props.designations, 300),
    pinnedAt: str(props.pinnedAt, 200),
    linkUrl: safeHttpUrl(str(props.linkUrl, 500)),
    imageUrl: safeHttpUrl(str(props.imageUrl, 500)),
    chapterCode: str(props.chapterCode, 10) || chapterCode,
    chapterName: str(props.chapterName, 80) || chapterName,
    feature: raw,
  };
  return site;
}

function pointCoords(feature: AnyFeature): [number, number] | null {
  if (feature.geometry.type === "Point" && Array.isArray(feature.geometry.coordinates)) {
    const [lng, lat] = feature.geometry.coordinates as [number, number];
    if (typeof lng === "number" && typeof lat === "number") return [lng, lat];
  }
  if (
    feature.geometry.type === "MultiPoint" &&
    Array.isArray(feature.geometry.coordinates) &&
    Array.isArray(feature.geometry.coordinates[0])
  ) {
    const [lng, lat] = feature.geometry.coordinates[0] as [number, number];
    if (typeof lng === "number" && typeof lat === "number") return [lng, lat];
  }
  return null;
}

function featureBounds(features: AnyFeature[]): LngLatBounds | null {
  // NOTE: never call toArray() on an empty LngLatBounds (MapLibre v6 throws
  // reading the undefined south-west corner) — accumulate min/max manually
  // and construct the bounds only once a valid position has been seen.
  let west = Infinity;
  let south = Infinity;
  let east = -Infinity;
  let north = -Infinity;
  let found = false;
  const visit = (coords: unknown): void => {
    if (!Array.isArray(coords)) return;
    if (typeof coords[0] === "number" && typeof coords[1] === "number") {
      const [lng, lat] = coords as [number, number];
      if (Number.isFinite(lng) && Number.isFinite(lat)) {
        found = true;
        west = Math.min(west, lng);
        east = Math.max(east, lng);
        south = Math.min(south, lat);
        north = Math.max(north, lat);
      }
      return;
    }
    for (const c of coords) visit(c);
  };
  for (const f of features) visit(f.geometry.coordinates);
  return found ? new LngLatBounds([west, south], [east, north]) : null;
}

function csvCell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export async function initGeoMap(root: HTMLElement): Promise<void> {
  const canvasEl = root.querySelector<HTMLElement>("[data-geo-canvas]");
  if (!canvasEl || root.dataset.geoInitialized === "true") return;
  root.dataset.geoInitialized = "true";

  const mode = root.dataset.mode === "global" ? "global" : "chapter";
  const base = (root.dataset.geohiveBase || "https://geohive.i-gymyouth.org").replace(/\/$/, "");
  const endpoint =
    mode === "global"
      ? `${base}/api/public/geo-map`
      : `${base}/api/public/chapters/${encodeURIComponent(root.dataset.code || "")}/geo-map`;

  const searchInput = root.querySelector<HTMLInputElement>("[data-geo-search]");
  const chapterSelect = root.querySelector<HTMLSelectElement>("[data-geo-chapter]");
  const regionSelect = root.querySelector<HTMLSelectElement>("[data-geo-region]");
  const legendEl = root.querySelector<HTMLElement>("[data-geo-legend]");
  const countEl = root.querySelector<HTMLElement>("[data-geo-count]");
  const listEl = root.querySelector<HTMLElement>("[data-geo-list]");
  const detailEl = root.querySelector<HTMLElement>("[data-geo-detail]");
  const attrEl = root.querySelector<HTMLElement>("[data-geo-attr]");
  const csvButton = root.querySelector<HTMLButtonElement>("[data-geo-csv]");
  const geojsonLink = root.querySelector<HTMLAnchorElement>("[data-geo-download]");
  const fitButton = root.querySelector<HTMLButtonElement>("[data-geo-fit]");
  const clearButton = root.querySelector<HTMLButtonElement>("[data-geo-clear]");
  const suggestForm = root.querySelector<HTMLFormElement>("[data-geo-suggest]");

  let sites: Site[] = [];
  let chaptersMeta: ChapterMeta[] = [];

  try {
    const res = await fetch(endpoint, { headers: { accept: "application/json" } });
    if (!res.ok) throw new Error(`geo-map HTTP ${res.status}`);
    const data = (await res.json()) as Record<string, unknown>;
    const rawFeatures = ((data.geojson as { features?: AnyFeature[] } | undefined)?.features ?? []) as AnyFeature[];
    if (mode === "global") {
      chaptersMeta = (Array.isArray(data.chapters) ? (data.chapters as ChapterMeta[]) : []).filter(
        (c) => Boolean(c) && typeof c.code === "string",
      );
    } else {
      chaptersMeta = [
        {
          code: str(data.chapterCode, 10) || root.dataset.code || "",
          name: str(data.chapterName, 80),
          title: str(data.title, 160),
          centerLat: typeof data.centerLat === "number" ? (data.centerLat as number) : null,
          centerLng: typeof data.centerLng === "number" ? (data.centerLng as number) : null,
          zoom: typeof data.zoom === "number" ? (data.zoom as number) : null,
          attribution: str(data.attribution, 300),
        },
      ];
    }
    const nameByCode = new Map(chaptersMeta.map((c) => [c.code, c.name]));
    sites = rawFeatures
      .map((f) => {
        const code = str(f.properties?.chapterCode, 10) || chaptersMeta[0]?.code || "";
        return normalizeFeature(f, code, nameByCode.get(code) || code.toUpperCase());
      })
      .filter((s): s is Site => Boolean(s));
  } catch (err) {
    console.warn("[geo-map]", err);
  }

  if (sites.length === 0) {
    canvasEl.textContent = "The interactive map could not be loaded right now — the site list below is complete.";
    canvasEl.classList.add("geo-map-unavailable");
    return;
  }

  if (geojsonLink) geojsonLink.href = endpoint;

  const categories: string[] = [];
  const regions: string[] = [];
  for (const s of sites) {
    if (!categories.includes(s.category)) categories.push(s.category);
    if (s.region && !regions.includes(s.region)) regions.push(s.region);
  }
  const colorFor = (category: string) => CATEGORY_COLORS[Math.max(0, categories.indexOf(category)) % CATEGORY_COLORS.length];

  // Processed collection fed to MapLibre (normalized properties drive filters).
  const processed: AnyFeature[] = sites.map((s) => ({
    type: "Feature",
    geometry: s.feature.geometry,
    properties: {
      name: s.name,
      description: s.description,
      category: s.category,
      region: s.region,
      chapterCode: s.chapterCode,
      chapterName: s.chapterName,
    },
  }));
  const siteByKey = new Map(sites.map((s, i) => [`${processed[i].properties.name}|${processed[i].properties.chapterCode}`, s]));

  // --- Controls ---
  if (chapterSelect && mode === "global") {
    chapterSelect.replaceChildren();
    const all = el("option", undefined, "All chapters");
    all.value = "all";
    chapterSelect.append(all);
    for (const c of chaptersMeta) {
      const opt = document.createElement("option");
      opt.value = c.code;
      opt.textContent = `${c.name} (${c.featureCount ?? ""})`.replace(/\s*\(\)$/, "");
      chapterSelect.append(opt);
    }
  }
  if (regionSelect) {
    regionSelect.replaceChildren();
    const all = el("option", undefined, "All regions");
    all.value = "all";
    regionSelect.append(all);
    for (const r of regions) {
      const opt = document.createElement("option");
      opt.value = r;
      opt.textContent = r;
      regionSelect.append(opt);
    }
    regionSelect.hidden = regions.length === 0;
    regionSelect.closest(".field")?.classList.toggle("geo-hidden", regions.length === 0);
  }

  let query = "";
  let chapterFilter = "all";
  // Preselect from the URL client-side: igymweb edge-caches by pathname, so
  // SSR HTML cannot vary by ?chapter= — the query is read here instead.
  const initialChapter = (new URLSearchParams(window.location.search).get("chapter") || "").toLowerCase();
  if (
    initialChapter &&
    chapterSelect &&
    [...chapterSelect.options].some((o) => o.value === initialChapter)
  ) {
    chapterFilter = initialChapter;
    chapterSelect.value = initialChapter;
  }
  let regionFilter = "all";
  const hiddenCategories = new Set<string>();
  let visibleSites: Site[] = sites;

  const legendButtons = new Map<string, HTMLButtonElement>();
  if (legendEl) {
    legendEl.replaceChildren();
    for (const category of categories) {
      const btn = el("button", "geo-chip", category);
      btn.type = "button";
      btn.setAttribute("aria-pressed", "true");
      const dot = el("span", "geo-chip-dot");
      dot.style.background = colorFor(category);
      btn.prepend(dot);
      btn.addEventListener("click", () => {
        if (hiddenCategories.has(category)) {
          hiddenCategories.delete(category);
          btn.setAttribute("aria-pressed", "true");
          btn.classList.remove("is-off");
        } else {
          hiddenCategories.add(category);
          btn.setAttribute("aria-pressed", "false");
          btn.classList.add("is-off");
        }
        applyFilters();
      });
      legendButtons.set(category, btn);
      legendEl.append(btn);
    }
  }

  // --- Map ---
  canvasEl.textContent = "Loading map…";
  const allBounds = featureBounds(processed);
  const first = chaptersMeta[0];
  const center: [number, number] = [
    first?.centerLng ?? allBounds?.getWest() ?? 0,
    first?.centerLat ?? allBounds?.getSouth() ?? 20,
  ];
  let map: InstanceType<typeof MapLibreMap>;
  try {
  map = new MapLibreMap({
    container: canvasEl,
    style: {
      version: 8,
      name: "igym-geo-map",
      sources: {
        sites: { type: "geojson", data: { type: "FeatureCollection", features: processed } },
        // Same-origin Natural Earth outlines as a quiet landmass basemap, so
        // the canvas reads as a map even where no sites are nearby.
        countries: { type: "geojson", data: countriesUrl },
      },
      layers: [
        { id: "bg", type: "background", paint: { "background-color": "#f3ecdc" } },
        {
          id: "countries-fill",
          type: "fill",
          source: "countries",
          paint: { "fill-color": "#e9dfc9", "fill-opacity": 0.9 },
        },
        {
          id: "countries-line",
          type: "line",
          source: "countries",
          paint: { "line-color": "#a08c66", "line-width": 1 },
        },
        {
          id: "sites-polygon",
          type: "fill",
          source: "sites",
          filter: ["==", ["geometry-type"], "Polygon"],
          paint: { "fill-color": "#b4552d", "fill-opacity": 0.18 },
        },
        {
          id: "sites-line",
          type: "line",
          source: "sites",
          filter: ["==", ["geometry-type"], "LineString"],
          paint: { "line-color": "#b4552d", "line-width": 2.5 },
        },
        {
          id: "sites-line-outline",
          type: "line",
          source: "sites",
          filter: ["==", ["geometry-type"], "Polygon"],
          paint: { "line-color": "#b4552d", "line-width": 1.8 },
        },
        {
          id: "sites-point",
          type: "circle",
          source: "sites",
          filter: [
            "any",
            ["==", ["geometry-type"], "Point"],
            ["==", ["geometry-type"], "MultiPoint"],
          ],
          paint: {
            "circle-radius": 7,
            "circle-color": [
              "match",
              ["get", "category"],
              ...categories.flatMap((c) => [c, colorFor(c)]),
              "#b4552d",
            ],
            "circle-stroke-color": "#f7f3ea",
            "circle-stroke-width": 2,
          },
        },
        {
          id: "sites-selected",
          type: "circle",
          source: "sites",
          filter: ["==", ["get", "name"], "__geo_map_none__"],
          paint: {
            "circle-radius": 13,
            "circle-color": "rgba(180, 85, 45, 0)",
            "circle-stroke-color": "#b4552d",
            "circle-stroke-width": 2.5,
          },
        },
      ],
    } as never,
    center,
    zoom: first?.zoom ?? 5,
    attributionControl: { compact: true },
    cooperativeGestures: true,
  });
  } catch (err) {
    // e.g. WebGL unavailable in this browser — say so in the canvas instead
    // of leaving it blank; the SSR site list next to it remains complete.
    console.warn("[geo-map] map init failed", err);
    canvasEl.textContent =
      "The interactive map could not be loaded in this browser — the site list beside it is complete.";
    canvasEl.classList.add("geo-map-unavailable");
    return;
  }
  map.addControl(new NavigationControl({ showCompass: false }), "top-right");
  map.on("load", () => {
    if (allBounds && (first?.zoom === null || first?.zoom === undefined)) {
      map.fitBounds(allBounds, { padding: 48, maxZoom: 12 });
    }
  });

  function buildFilter(): unknown[] {
    const parts: unknown[] = [];
    if (chapterFilter !== "all") parts.push(["==", ["get", "chapterCode"], chapterFilter]);
    if (regionFilter !== "all") parts.push(["==", ["get", "region"], regionFilter]);
    if (hiddenCategories.size > 0) {
      parts.push(["!", ["in", ["get", "category"], ["literal", [...hiddenCategories]]]]);
    }
    if (query) {
      const fields = ["name", "description", "category", "region", "chapterName"];
      parts.push([
        "any",
        ...fields.map((f) => ["in", query, ["lower", ["coalesce", ["get", f], ""]]]),
      ]);
    }
    return parts.length ? ["all", ...parts] : ["all"];
  }

  function matches(site: Site): boolean {
    if (chapterFilter !== "all" && site.chapterCode !== chapterFilter) return false;
    if (regionFilter !== "all" && site.region !== regionFilter) return false;
    if (hiddenCategories.has(site.category)) return false;
    if (query) {
      const haystack = [site.name, site.description, site.category, site.region, site.chapterName]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  }

  // --- Detail pane ---
  function openDetail(site: Site): void {
    if (!detailEl) return;
    detailEl.replaceChildren();
    detailEl.hidden = false;

    const close = el("button", "geo-detail-close", "×");
    close.type = "button";
    close.setAttribute("aria-label", "Close site details");
    close.addEventListener("click", () => {
      detailEl.hidden = true;
    });
    detailEl.append(close);

    if (site.imageUrl) {
      const img = el("img", "geo-detail-photo");
      img.src = site.imageUrl;
      img.alt = site.name;
      img.loading = "lazy";
      detailEl.append(img);
    }

    const eyebrowParts = [site.chapterName, site.category, site.region].filter(Boolean);
    if (eyebrowParts.length) detailEl.append(el("p", "eyebrow geo-detail-eyebrow", eyebrowParts.join(" · ")));
    detailEl.append(el("h3", "geo-detail-title", site.name));
    if (site.description) detailEl.append(el("p", "geo-detail-body", site.description));

    const rows: Array<[string, string]> = [
      ["Geologic period", site.period],
      ["Age", site.ageText],
      ["Visiting", site.visiting],
      ["Designations", site.designations],
      ["Pinned at", site.pinnedAt],
    ].filter(([, v]) => Boolean(v)) as Array<[string, string]>;
    if (rows.length) {
      const dl = el("dl", "geo-detail-rows");
      for (const [term, value] of rows) {
        dl.append(el("dt", undefined, term), el("dd", undefined, value));
      }
      detailEl.append(dl);
    }

    const links = el("div", "geo-detail-links");
    const point = pointCoords(site.feature);
    if (point) {
      const [lng, lat] = point;
      const directions = el("a", "btn btn-ghost btn-sm", "Directions (OSM)");
      directions.href = `https://www.openstreetmap.org/directions?to=${encodeURIComponent(`${lat},${lng}`)}`;
      directions.target = "_blank";
      directions.rel = "noopener noreferrer";
      links.append(directions);
    }
    if (site.linkUrl) {
      const more = el("a", "btn btn-ghost btn-sm", "Read more &#8599;".replace("&#8599;", "↗"));
      more.href = site.linkUrl;
      more.target = "_blank";
      more.rel = "noopener noreferrer";
      links.append(more);
    }
    if (links.childNodes.length) detailEl.append(links);
    detailEl.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  let popup: Popup | null = null;
  function selectSite(site: Site, fly: boolean): void {
    openDetail(site);
    const layer = map.getLayer("sites-selected");
    if (layer) {
      map.setFilter("sites-selected", [
        "all",
        ["==", ["get", "name"], site.name],
        ["==", ["get", "chapterCode"], site.chapterCode],
      ] as never);
    }
    const point = pointCoords(site.feature);
    if (point) {
      if (fly) map.flyTo({ center: point, zoom: Math.max(map.getZoom(), 7) });
      const node = el("div", "geo-popup");
      node.append(el("strong", undefined, site.name));
      if (site.description) node.append(el("p", undefined, site.description.slice(0, 240)));
      popup?.remove();
      popup = new Popup({ closeButton: true, maxWidth: "300px" })
        .setLngLat(point)
        .setDOMContent(node)
        .addTo(map);
    }
    listEl?.querySelectorAll(".geo-site.is-active").forEach((n) => n.classList.remove("is-active"));
    listEl
      ?.querySelectorAll(`[data-geo-site-name="${CSS.escape(site.name)}"]`)
      .forEach((n) => n.classList.toggle("is-active", (n as HTMLElement).dataset.geoSiteChapter === site.chapterCode));
  }

  function renderList(): void {
    if (!listEl) return;
    listEl.replaceChildren();
    if (visibleSites.length === 0) {
      listEl.append(el("p", "geo-empty", "No sites match the current filters."));
      return;
    }
    const groups = new Map<string, Site[]>();
    for (const s of visibleSites) {
      const key = mode === "global" ? s.chapterName || s.chapterCode.toUpperCase() : s.category;
      const arr = groups.get(key) ?? [];
      arr.push(s);
      groups.set(key, arr);
    }
    for (const [key, groupSites] of groups) {
      const wrap = el("div", "geo-group");
      wrap.append(el("h4", "geo-group-title", `${key} (${groupSites.length})`));
      const ul = el("ul", "geo-group-list");
      for (const site of groupSites) {
        const li = el("li");
        const btn = el("button", "geo-site");
        btn.type = "button";
        btn.dataset.geoSiteName = site.name;
        btn.dataset.geoSiteChapter = site.chapterCode;
        btn.append(el("strong", undefined, site.name));
        const meta = [site.category, site.region].filter(Boolean).join(" · ");
        if (meta) btn.append(el("span", "geo-site-meta", meta));
        btn.addEventListener("click", () => selectSite(site, true));
        li.append(btn);
        ul.append(li);
      }
      wrap.append(ul);
      listEl.append(wrap);
    }
  }

  function applyFilters(): void {
    visibleSites = sites.filter(matches);
    const filter = buildFilter() as never;
    for (const layerId of ["sites-polygon", "sites-line", "sites-line-outline", "sites-point"]) {
      if (map.getLayer(layerId)) map.setFilter(layerId, filter);
    }
    if (countEl) countEl.textContent = `${visibleSites.length} of ${sites.length} sites`;
    const anyFilter = query || chapterFilter !== "all" || regionFilter !== "all" || hiddenCategories.size > 0;
    if (clearButton) clearButton.hidden = !anyFilter;
    renderList();
  }

  // --- Wire controls ---
  let searchTimer: number | undefined;
  searchInput?.addEventListener("input", () => {
    window.clearTimeout(searchTimer);
    searchTimer = window.setTimeout(() => {
      query = searchInput.value.trim().toLowerCase();
      applyFilters();
    }, 150);
  });
  chapterSelect?.addEventListener("change", () => {
    chapterFilter = chapterSelect.value || "all";
    applyFilters();
  });
  regionSelect?.addEventListener("change", () => {
    regionFilter = regionSelect.value || "all";
    applyFilters();
  });
  clearButton?.addEventListener("click", () => {
    query = "";
    if (searchInput) searchInput.value = "";
    chapterFilter = "all";
    if (chapterSelect) chapterSelect.value = "all";
    regionFilter = "all";
    if (regionSelect) regionSelect.value = "all";
    hiddenCategories.clear();
    for (const btn of legendButtons.values()) {
      btn.setAttribute("aria-pressed", "true");
      btn.classList.remove("is-off");
    }
    applyFilters();
  });
  fitButton?.addEventListener("click", () => {
    const bounds = featureBounds(visibleSites.map((s) => s.feature));
    if (bounds) map.fitBounds(bounds, { padding: 48, maxZoom: 12 });
  });
  csvButton?.addEventListener("click", () => {
    const header = ["name", "category", "region", "period", "ageText", "description", "visiting", "designations", "pinnedAt", "linkUrl", "chapter", "latitude", "longitude"];
    const lines = [header.join(",")];
    for (const s of visibleSites) {
      const point = pointCoords(s.feature);
      lines.push(
        [
          s.name, s.category, s.region, s.period, s.ageText, s.description,
          s.visiting, s.designations, s.pinnedAt, s.linkUrl, s.chapterName,
          point ? String(point[1]) : "", point ? String(point[0]) : "",
        ]
          .map(csvCell)
          .join(","),
      );
    }
    const blob = new Blob([lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = mode === "global" ? "igym-global-geo-map.csv" : `${root.dataset.code || "chapter"}-geo-map.csv`;
    a.click();
    URL.revokeObjectURL(url);
  });

  map.on("click", "sites-point", (e) => {
    const feature = e.features?.[0];
    if (!feature) return;
    const props = feature.properties as Record<string, unknown>;
    const site = siteByKey.get(
      `${str(props.name, 120)}|${str(props.chapterCode, 10)}`,
    );
    if (site) selectSite(site, false);
  });
  map.on("mouseenter", "sites-point", () => {
    canvasEl.style.cursor = "pointer";
  });
  map.on("mouseleave", "sites-point", () => {
    canvasEl.style.cursor = "";
  });

  // Suggest-a-site: no backend — compose a prefilled email to the ops inbox
  // for a coordinator to check (parity with the Canada atlas suggest flow).
  suggestForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    const data = new FormData(suggestForm);
    const lines = [
      `Name: ${str(data.get("name"), 120)}`,
      `Category: ${str(data.get("category"), 60)}`,
      `Region: ${str(data.get("region"), 80)}`,
      `Latitude: ${str(data.get("lat"), 30)}`,
      `Longitude: ${str(data.get("lng"), 30)}`,
      `Link: ${str(data.get("link"), 300)}`,
      `Notes: ${str(data.get("notes"), 600)}`,
      `Chapter: ${mode === "global" ? chapterFilter : root.dataset.code || ""}`,
    ];
    const subject = encodeURIComponent(`Geo map suggestion: ${str(data.get("name"), 120) || "new site"}`);
    window.location.href = `mailto:igymyouth@gmail.com?subject=${subject}&body=${encodeURIComponent(lines.join("\n"))}`;
  });

  if (attrEl) {
    const attributions = [
      ...new Set(
        chaptersMeta
          .map((c) => str(c.attribution, 300))
          .filter(Boolean),
      ),
    ];
    attrEl.textContent = attributions.length
      ? attributions.join(" · ")
      : "Map data: I-GYM chapters (GeoHive).";
  }

  applyFilters();
}
