// Zero-dependency style/hygiene lint (runs in CI and locally).
// Checks src/ and tests/ for merge-conflict markers, tab indentation,
// stray `debugger` statements, and `@ts-ignore` escapes. Also rejects
// raster binaries under src/media/ and public/ca/photos/ — photos live
// in GeoHive B2 public media (see src/data/*-media manifests).
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const SCAN_DIRS = ["src", "tests"];
const CODE_EXTS = new Set([".ts", ".tsx", ".astro", ".mjs", ".js", ".css", ".json", ".sql"]);
const SKIP_DIRS = new Set(["node_modules", "dist", ".astro", ".wrangler", ".git"]);

const errors = [];

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full);
      continue;
    }
    const ext = path.extname(entry.name);
    if (!CODE_EXTS.has(ext)) continue;

    const text = fs.readFileSync(full, "utf8");
    const rel = path.relative(ROOT, full).replace(/\\/g, "/");
    const lines = text.split(/\r?\n/);

    lines.forEach((line, idx) => {
      const lineNo = idx + 1;
      if (/^(<{7}|={7}|>{7})(\s|$)/.test(line)) {
        errors.push(`${rel}:${lineNo}: unresolved merge conflict marker`);
      }
      if (/^\t+/.test(line) && ext !== ".sql") {
        errors.push(`${rel}:${lineNo}: tab indentation found (expected 2 spaces)`);
      }
      if (
        /\bdebugger\b/.test(line) &&
        (ext === ".ts" || ext === ".tsx" || ext === ".js" || ext === ".mjs")
      ) {
        errors.push(`${rel}:${lineNo}: debugger statement found`);
      }
      if (/@ts-ignore\b/.test(line)) {
        errors.push(`${rel}:${lineNo}: @ts-ignore found (fix types or use narrow @ts-expect-error with reason)`);
      }
    });
  }
}

const MEDIA_GUARD_DIRS = ["src/media", "public/ca/photos"];
const RASTER_EXTS = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif", ".bmp", ".tiff"]);

function walkMedia(dir) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkMedia(full);
      continue;
    }
    if (RASTER_EXTS.has(path.extname(entry.name).toLowerCase())) {
      const rel = path.relative(ROOT, full).replace(/\\/g, "/");
      errors.push(
        `${rel}: raster binary in repo (media lives in GeoHive B2 public media; ` +
          `upload via the GeoHive Media Library and reference it from src/data/*-media manifests)`,
      );
    }
  }
}

for (const dir of MEDIA_GUARD_DIRS) walkMedia(path.join(ROOT, dir));

for (const dir of SCAN_DIRS) {
  const full = path.join(ROOT, dir);
  if (fs.existsSync(full)) walk(full);
}

if (errors.length > 0) {
  console.error(`Style/hygiene lint failed with ${errors.length} issue(s):\n` + errors.join("\n"));
  process.exit(1);
}

console.log(`Style/hygiene lint passed: ${path.basename(ROOT)} (0 issues).`);
