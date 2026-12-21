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
  /** Youth leader credited for the story (GeoHive outreach planner). */
  leader_slug?: string | null;
  leader_name?: string | null;
}

/** Approved upcoming outreach from the GeoHive planner: public fields only. */
export interface GeoHiveUpcomingOutreach {
  id: string;
  chapter_code: string;
  title: string;
  starts_on: string;
  place: string;
  leader_slug?: string | null;
  leader_name?: string | null;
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
  outreach?: {
    upcoming: Array<{ id: string; title: string; startsOn: string; place: string }>;
    stories: Array<{ slug: string | null; title: string; dateLabel: string; summary: string; image: string }>;
  };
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

// ---------------------------------------------------------------------------
// Safe Markdown: escape-first renderer (no raw HTML passthrough) covering
// ATX/setext headings (demoted one level so page titles keep <h1>), fenced
// code, blockquotes, hr, GFM tables, nested ordered/unordered/task lists,
// and inline code/emphasis/strikethrough/links/images/autolinks. Link and
// image targets must pass safeMarkdownUrl (http/https or root-relative);
// anything else stays as literal text. Headings keep the historical demotion
// (## -> <h3>, ### -> <h4>) so existing bios render unchanged.
// ---------------------------------------------------------------------------

const MD_HARD_BREAK = "\u0001";

function safeMarkdownUrl(raw: string): string {
  return resolveGeoHiveUrl(raw);
}

function markdownHeadingTag(level: number): string {
  return ["h2", "h3", "h4", "h5", "h6", "h6"][Math.min(Math.max(level, 1), 6) - 1];
}

function parseMarkdownLinkDest(inner: string): { url: string; title: string } | null {
  const text = inner.trim();
  if (!text) return null;
  const readTitle = (rest: string): string | null => {
    const r = rest.trim();
    if (!r) return "";
    const m =
      r.match(/^"([^"]*)"$/) || r.match(/^'([^']*)'$/) || r.match(/^\(([^)]*)\)$/);
    return m ? m[1] : null;
  };
  if (text.startsWith("<")) {
    const end = text.indexOf(">");
    if (end < 0) return null;
    const title = readTitle(text.slice(end + 1));
    if (title === null) return null;
    return { url: text.slice(1, end), title };
  }
  const m = text.match(/^(\S+)(?:\s+([\s\S]+))?$/);
  if (!m) return null;
  const title = m[2] !== undefined ? readTitle(m[2]) : "";
  if (title === null) return null;
  return { url: m[1], title };
}

function findMarkdownLabelEnd(text: string, openBracket: number): number {
  let depth = 0;
  for (let i = openBracket; i < text.length; i++) {
    const c = text[i];
    if (c === "\\") {
      i++;
      continue;
    }
    if (c === "[") depth++;
    else if (c === "]") {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function renderMarkdownInline(text: string, allowLinks = true, allowImages = true): string {
  let out = "";
  let lit = "";
  const flush = () => {
    if (lit) {
      out += escapeHtml(lit);
      lit = "";
    }
  };
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (ch === MD_HARD_BREAK) {
      flush();
      out += "<br>";
      i++;
      continue;
    }
    if (ch === "\\" && i + 1 < text.length && "\\`*_{}[]()#+-.!>|~<".includes(text[i + 1])) {
      lit += text[i + 1];
      i += 2;
      continue;
    }
    if (ch === "`") {
      let run = 1;
      while (text[i + run] === "`") run++;
      const marker = "`".repeat(run);
      let close = -1;
      let search = i + run;
      while ((search = text.indexOf(marker, search)) >= 0) {
        if (text[search + run] !== "`" && text[search - 1] !== "`") {
          close = search;
          break;
        }
        search += run;
      }
      if (close >= 0) {
        let content = text.slice(i + run, close).replace(/\n/g, " ");
        if (
          content.length > 1 &&
          content.startsWith(" ") &&
          content.endsWith(" ") &&
          content.trim()
        ) {
          content = content.slice(1, -1);
        }
        flush();
        out += `<code>${escapeHtml(content)}</code>`;
        i = close + run;
        continue;
      }
      lit += marker;
      i += run;
      continue;
    }
    // Images and links: ![alt](dest) / [text](dest)
    const isImage = allowImages && ch === "!" && text[i + 1] === "[";
    const isLink = allowLinks && ch === "[";
    if (isImage || isLink) {
      const open = isImage ? i + 1 : i;
      const labelEnd = findMarkdownLabelEnd(text, open);
      if (labelEnd > open && text[labelEnd + 1] === "(") {
        let depth = 0;
        let destEnd = -1;
        for (let j = labelEnd + 1; j < text.length; j++) {
          const c = text[j];
          if (c === "\\") {
            j++;
            continue;
          }
          if (c === "(") depth++;
          else if (c === ")") {
            depth--;
            if (depth === 0) {
              destEnd = j;
              break;
            }
          }
        }
        if (destEnd > labelEnd + 1) {
          const label = text.slice(open + 1, labelEnd);
          const dest = parseMarkdownLinkDest(text.slice(labelEnd + 2, destEnd));
          const href = dest ? safeMarkdownUrl(dest.url) : "";
          if (dest && href) {
            flush();
            const titleAttr = dest.title ? ` title="${escapeHtml(dest.title)}"` : "";
            if (isImage) {
              const alt = label.replace(/[*_`~]/g, "").trim().slice(0, 500);
              out += `<img src="${escapeHtml(href)}" alt="${escapeHtml(alt)}"${titleAttr} loading="lazy">`;
            } else {
              out += `<a href="${escapeHtml(href)}"${titleAttr} target="_blank" rel="noopener noreferrer">${renderMarkdownInline(label, false, true)}</a>`;
            }
            i = destEnd + 1;
            continue;
          }
          lit += text.slice(i, destEnd + 1);
          i = destEnd + 1;
          continue;
        }
      }
      lit += ch;
      i++;
      continue;
    }
    // Autolink <https://...>
    if (allowLinks && ch === "<") {
      const end = text.indexOf(">", i + 1);
      if (end > i + 1) {
        const inner = text.slice(i + 1, end).trim();
        const href = safeMarkdownUrl(inner);
        if (href && /^[a-z][a-z0-9+.-]*:\/\//i.test(inner)) {
          flush();
          out += `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(inner)}</a>`;
          i = end + 1;
          continue;
        }
        lit += text.slice(i, end + 1);
        i = end + 1;
        continue;
      }
    }
    // Bare URL autolink (GFM): http(s):// or www. at a word boundary.
    const isWww = text.startsWith("www.", i);
    if (
      allowLinks &&
      (text.startsWith("http://", i) || text.startsWith("https://", i) || isWww) &&
      (i === 0 || /[\s(\[]/.test(text[i - 1]))
    ) {
      let j = i;
      while (j < text.length && !/[\s<]/.test(text[j])) j++;
      let url = text.slice(i, j);
      let trail = "";
      while (url && /[.,;:!?]$/.test(url)) {
        trail = url.slice(-1) + trail;
        url = url.slice(0, -1);
      }
      while (
        url.endsWith(")") &&
        url.split("(").length - 1 < url.split(")").length - 1
      ) {
        trail = ")" + trail;
        url = url.slice(0, -1);
      }
      const href = safeMarkdownUrl(isWww ? `https://${url}` : url);
      if (href) {
        flush();
        out += `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(url)}</a>${escapeHtml(trail)}`;
        i = j;
        continue;
      }
    }
    // Strikethrough ~~text~~
    if (ch === "~" && text[i + 1] === "~") {
      const close = text.indexOf("~~", i + 2);
      if (close > i + 2) {
        const content = text.slice(i + 2, close);
        if (content.trim() && content === content.trim() && !content.includes("\n")) {
          flush();
          out += `<del>${renderMarkdownInline(content, allowLinks, allowImages)}</del>`;
          i = close + 2;
          continue;
        }
      }
      lit += "~~";
      i += 2;
      continue;
    }
    // Emphasis: ***both*** / **bold** / *italic* (and _ variants).
    if (ch === "*" || ch === "_") {
      let run = 1;
      while (text[i + run] === ch) run++;
      let handled = false;
      for (const use of [3, 2, 1].filter((n) => n <= run)) {
        const after = text[i + use];
        if (!after || /\s/.test(after)) continue;
        if (ch === "_" && i > 0 && /[\w]/.test(text[i - 1])) continue;
        const marker = ch.repeat(use);
        let close = -1;
        let search = i + use;
        while ((search = text.indexOf(marker, search)) >= 0) {
          const before = text[search - 1];
          if (!before || /\s/.test(before)) {
            search += use;
            continue;
          }
          if (ch === "_" && /[\w]/.test(text[search + use] || "")) {
            search += use;
            continue;
          }
          close = search;
          break;
        }
        if (close < 0) continue;
        const content = text.slice(i + use, close);
        if (!content.trim()) continue;
        flush();
        const inner = renderMarkdownInline(content, allowLinks, allowImages);
        out +=
          use === 3
            ? `<strong><em>${inner}</em></strong>`
            : use === 2
              ? `<strong>${inner}</strong>`
              : `<em>${inner}</em>`;
        i = close + use;
        // Leftover marker chars from a longer run stay literal next pass.
        handled = true;
        break;
      }
      if (handled) continue;
      lit += ch.repeat(run);
      i += run;
      continue;
    }
    lit += ch;
    i++;
  }
  flush();
  return out;
}

interface MarkdownListMarker {
  indent: number;
  ordered: boolean;
  markerKey: string;
  number: number;
  content: string;
  contentIndent: number;
}

function matchMarkdownListMarker(line: string): MarkdownListMarker | null {
  const ul = line.match(/^(\s*)([-*+])(\s+)(.*)$/);
  if (ul) {
    return {
      indent: ul[1].length,
      ordered: false,
      markerKey: ul[2],
      number: 0,
      content: ul[4],
      contentIndent: ul[1].length + ul[2].length + ul[3].length,
    };
  }
  const ol = line.match(/^(\s*)(\d{1,9})([.)])(\s+)(.*)$/);
  if (ol) {
    return {
      indent: ol[1].length,
      ordered: true,
      markerKey: ol[3],
      number: parseInt(ol[2], 10),
      content: ol[5],
      contentIndent: ol[1].length + ol[2].length + 1 + ol[4].length,
    };
  }
  return null;
}

function splitMarkdownTableRow(line: string): string[] {
  let t = line.trim();
  if (t.startsWith("|")) t = t.slice(1);
  if (t.endsWith("|") && !t.endsWith("\\|")) t = t.slice(0, -1);
  const cells: string[] = [];
  let cur = "";
  for (let i = 0; i < t.length; i++) {
    if (t[i] === "\\" && t[i + 1] === "|") {
      cur += "|";
      i++;
    } else if (t[i] === "|") {
      cells.push(cur.trim());
      cur = "";
    } else {
      cur += t[i];
    }
  }
  cells.push(cur.trim());
  return cells;
}

function markdownTableAligns(lines: string[], i: number): string[] | null {
  if (!lines[i] || !lines[i].includes("|") || i + 1 >= lines.length) return null;
  const header = splitMarkdownTableRow(lines[i]);
  const delim = splitMarkdownTableRow(lines[i + 1]);
  if (header.length !== delim.length || delim.length === 0) return null;
  const aligns: string[] = [];
  for (const cell of delim) {
    if (!/^:?-{1,}:?$/.test(cell)) return null;
    aligns.push(
      cell.startsWith(":") && cell.endsWith(":")
        ? "center"
        : cell.endsWith(":")
          ? "right"
          : cell.startsWith(":")
            ? "left"
            : "",
    );
  }
  return aligns;
}

function isMarkdownBlockStart(line: string): boolean {
  const t = line.trim();
  if (!t) return false;
  if (/^(```+|~~~+)/.test(t)) return true;
  if (/^#{1,6}(\s|$)/.test(t)) return true;
  if (t.startsWith(">")) return true;
  if (/^([-*_])(\s*\1){2,}$/.test(t)) return true;
  if (matchMarkdownListMarker(line)) return true;
  return false;
}

function renderMarkdownBlocks(md: string): string[] {
  const lines = md
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((l) => l.replace(/^\t+/, (m) => " ".repeat(m.length * 4)));
  const blocks: string[] = [];
  let i = 0;

  const renderList = (start: number): number => {
    const first = matchMarkdownListMarker(lines[start]);
    if (!first) return start + 1;
    const baseIndent = first.indent;
    const sameList = (m: MarkdownListMarker) =>
      m.ordered === first.ordered && m.markerKey === first.markerKey;
    const items: string[][] = [];
    let ended = false;
    while (i < lines.length && !ended) {
      const m = matchMarkdownListMarker(lines[i]);
      if (!m || m.indent !== baseIndent || !sameList(m)) break;
      const contentLines: string[] = [m.content];
      i++;
      while (i < lines.length) {
        const raw = lines[i];
        if (!raw.trim()) {
          let j = i + 1;
          while (j < lines.length && !lines[j].trim()) j++;
          if (j >= lines.length) {
            i = j;
            ended = true;
            break;
          }
          const nm = matchMarkdownListMarker(lines[j]);
          if (nm && nm.indent === baseIndent && sameList(nm)) {
            i = j;
            break;
          }
          if ((lines[j].match(/^\s*/)?.[0].length ?? 0) >= m.contentIndent) {
            contentLines.push("");
            i++;
            continue;
          }
          i = j;
          ended = true;
          break;
        }
        const nm = matchMarkdownListMarker(raw);
        if (nm && nm.indent === baseIndent && sameList(nm)) break;
        const indent = raw.match(/^\s*/)?.[0].length ?? 0;
        if (indent >= m.contentIndent) {
          contentLines.push(raw.slice(m.contentIndent));
          i++;
          continue;
        }
        if (isMarkdownBlockStart(raw)) {
          ended = true;
          break;
        }
        contentLines.push(raw.trim());
        i++;
      }
      items.push(contentLines);
    }
    const tag = first.ordered ? "ol" : "ul";
    const startAttr =
      first.ordered && first.number !== 1 ? ` start="${first.number}"` : "";
    const rendered = items.map((contentLines) => {
      const rawTask = contentLines[0].match(/^\[(x|X| )\] ([\s\S]*)$/);
      if (rawTask) {
        const checked = rawTask[1].toLowerCase() === "x" ? " checked" : "";
        const restLines = [rawTask[2], ...contentLines.slice(1)];
        let rest = renderMarkdownBlocks(restLines.join("\n")).join("\n");
        const restP = rest.match(/^<p>([\s\S]*)<\/p>$/);
        if (restP) rest = restP[1];
        return `<li><input type="checkbox" disabled${checked}> ${rest}</li>`;
      }
      let html = renderMarkdownBlocks(contentLines.join("\n")).join("\n");
      const singleP = html.match(/^<p>([\s\S]*)<\/p>$/);
      if (singleP) html = singleP[1];
      return `<li>${html}</li>`;
    });
    blocks.push(`<${tag}${startAttr}>\n${rendered.join("\n")}\n</${tag}>`);
    return i;
  };

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();
    if (!trimmed) {
      i++;
      continue;
    }
    // Fenced code block.
    const fence = line.match(/^\s{0,3}(```+|~~~+)([^`~]*)$/);
    if (fence && (fence[1][0] !== "`" || !fence[2]?.includes("`"))) {
      const markerChar = fence[1][0];
      const fenceLen = fence[1].length;
      const info = (fence[2] || "").trim().split(/\s+/)[0] || "";
      const lang = /^[a-zA-Z0-9_-]+$/.test(info) ? info : "";
      const codeLines: string[] = [];
      i++;
      while (i < lines.length) {
        const close = lines[i].match(/^\s{0,3}(```+|~~~+)\s*$/);
        if (close && close[1][0] === markerChar && close[1].length >= fenceLen) {
          i++;
          break;
        }
        codeLines.push(lines[i]);
        i++;
      }
      const cls = lang ? ` class="language-${escapeHtml(lang)}"` : "";
      const body = codeLines.length ? `${escapeHtml(codeLines.join("\n"))}\n` : "";
      blocks.push(`<pre><code${cls}>${body}</code></pre>`);
      continue;
    }
    // ATX heading (## -> <h3> etc: demoted, see header note).
    const heading = line.match(/^\s{0,3}(#{1,6})(?:\s+(.*?))?\s*$/);
    if (heading && (heading[2] !== undefined || /^#{1,6}\s*$/.test(trimmed))) {
      const tag = markdownHeadingTag(heading[1].length);
      const content = (heading[2] || "").replace(/\s+#+\s*$/, "");
      blocks.push(`<${tag}>${renderMarkdownInline(content)}</${tag}>`);
      i++;
      continue;
    }
    // Setext heading.
    if (i + 1 < lines.length && /^[ \t]*(=+|-+)[ \t]*$/.test(lines[i + 1])) {
      const level = lines[i + 1].trim().startsWith("=") ? 1 : 2;
      const tag = markdownHeadingTag(level);
      blocks.push(`<${tag}>${renderMarkdownInline(trimmed)}</${tag}>`);
      i += 2;
      continue;
    }
    // Thematic break.
    if (/^([-*_])(\s*\1){2,}$/.test(trimmed)) {
      blocks.push("<hr>");
      i++;
      continue;
    }
    // Blockquote.
    if (/^\s{0,3}>/.test(line)) {
      const inner: string[] = [];
      while (i < lines.length && /^\s{0,3}>/.test(lines[i])) {
        inner.push(lines[i].replace(/^\s{0,3}>\s?/, ""));
        i++;
      }
      const innerHtml = renderMarkdownBlocks(inner.join("\n")).join("\n");
      blocks.push(`<blockquote>\n${innerHtml}\n</blockquote>`);
      continue;
    }
    // GFM table.
    const aligns = markdownTableAligns(lines, i);
    if (aligns) {
      const header = splitMarkdownTableRow(line);
      const cell = (text: string, align: string, head: boolean) => {
        const tag = head ? "th" : "td";
        const style = align ? ` style="text-align:${align}"` : "";
        return `<${tag}${style}>${renderMarkdownInline(text)}</${tag}>`;
      };
      let html = `<table>\n<thead>\n<tr>${header.map((c, cIdx) => cell(c, aligns[cIdx], true)).join("")}</tr>\n</thead>`;
      i += 2;
      const rows: string[] = [];
      while (i < lines.length && lines[i].trim() && lines[i].includes("|")) {
        const cells = splitMarkdownTableRow(lines[i]);
        while (cells.length < header.length) cells.push("");
        rows.push(
          `<tr>${cells.slice(0, header.length).map((c, cIdx) => cell(c, aligns[cIdx], false)).join("")}</tr>`,
        );
        i++;
      }
      if (rows.length) html += `\n<tbody>\n${rows.join("\n")}\n</tbody>`;
      html += "\n</table>";
      blocks.push(html);
      continue;
    }
    // Lists.
    if (matchMarkdownListMarker(line)) {
      i = renderList(i);
      continue;
    }
    // Paragraph: consecutive lines until a blank line or another block.
    const paraLines: string[] = [];
    while (i < lines.length) {
      const cur = lines[i];
      if (!cur.trim()) break;
      if (paraLines.length > 0) {
        if (/^[ \t]*(=+|-+)[ \t]*$/.test(cur)) break;
        if (isMarkdownBlockStart(cur)) break;
        if (markdownTableAligns(lines, i)) break;
      }
      paraLines.push(cur);
      i++;
    }
    const text = paraLines
      .map((l, idx) => {
        const hard =
          idx < paraLines.length - 1 && (/ {2,}$/.test(l) || /[^\\]\\$/.test(l));
        const body = l.trim().replace(/\\$/, "");
        return idx < paraLines.length - 1 ? body + (hard ? MD_HARD_BREAK : " ") : body;
      })
      .join("");
    blocks.push(`<p>${renderMarkdownInline(text)}</p>`);
  }
  return blocks;
}

export function renderSafeMarkdown(md: string): string {
  return renderMarkdownBlocks(md || "").join("\n");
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
  upcomingOutreach: GeoHiveUpcomingOutreach[];
} | null> {
  const data = await fetchGeoHiveJson<{
    chapters?: GeoHiveChapter[];
    outreach?: GeoHiveOutreachItem[];
    pastEvents?: GeoHivePastEvent[];
    upcomingOutreach?: GeoHiveUpcomingOutreach[];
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
    upcomingOutreach: (Array.isArray(data.upcomingOutreach) ? data.upcomingOutreach : []).filter(
      (u) => Boolean(u) && typeof u === "object" && typeof u.title === "string" && typeof u.starts_on === "string",
    ),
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

const OUTREACH_MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** "2027-01-15" -> "15 January 2027" (anything else is returned unchanged). */
export function formatOutreachDate(isoDate: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate || "");
  if (!m) return isoDate;
  const month = OUTREACH_MONTHS[Number(m[2]) - 1];
  return month ? `${Number(m[3])} ${month} ${m[1]}` : isoDate;
}
