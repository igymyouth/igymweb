import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const root = process.cwd();
const distDir = path.join(root, "dist");

function readDist(relPath) {
  return fs.readFileSync(path.join(distDir, relPath), "utf8");
}

test("data modules and GeoJSON assets are valid", async () => {
  const eventsMod = await import(pathToFileURL(path.join(root, "src/data/events.js")).href);
  assert.ok(Array.isArray(eventsMod.past), "events.js should export a past array");
  assert.ok(Array.isArray(eventsMod.outreach), "events.js should export an outreach array");

  const membersMod = await import(pathToFileURL(path.join(root, "src/data/member-details.js")).href);
  assert.equal(typeof membersMod.memberDetails, "object");
  assert.notEqual(membersMod.memberDetails, null);

  const outlineMod = await import(pathToFileURL(path.join(root, "src/data/outline-art.js")).href);
  assert.ok(typeof outlineMod.outlineArt.singapore === "string" && outlineMod.outlineArt.singapore.length > 20);

  for (const geoFile of ["src/data/countries.geojson", "src/data/countries-detail.geojson"]) {
    const geo = JSON.parse(fs.readFileSync(path.join(root, geoFile), "utf8"));
    assert.equal(geo.type, "FeatureCollection", `${geoFile} should be a FeatureCollection`);
    assert.ok(Array.isArray(geo.features) && geo.features.length > 0, `${geoFile} should contain features`);
  }
});

test("public/favicon.svg is optimized and well-formed", () => {
  const favPath = path.join(root, "public/favicon.svg");
  const stat = fs.statSync(favPath);
  assert.ok(stat.size < 32_768, `Expected favicon.svg < 32 KB, got ${stat.size} bytes`);
  const svg = fs.readFileSync(favPath, "utf8");
  assert.match(svg, /^<svg\b/);
});

test("built dist contains all core routes and custom 404 without Firebase boilerplate", () => {
  assert.ok(fs.existsSync(distDir), "dist/ directory must exist (run npm run build first)");

  const expectedPages = [
    "index.html",
    "404.html",
    "about/index.html",
    "mentors/index.html",
    "youth-leaders/index.html",
    "events/index.html",
    "events/past/index.html",
    "events/past/igym-2025/index.html",
    "events/outreach/index.html",
    "get-involved/index.html",
    "ca/index.html",
  ];

  for (const rel of expectedPages) {
    assert.ok(fs.existsSync(path.join(distDir, rel)), `Expected built page dist/${rel}`);
  }

  const indexHtml = readDist("index.html");
  const notFoundHtml = readDist("404.html");
  assert.doesNotMatch(indexHtml, /Welcome to Firebase Hosting/);
  assert.doesNotMatch(notFoundHtml, /Welcome to Firebase Hosting/);
  assert.match(notFoundHtml, /404 — Off the Map/);
});

test("built HTML uses optimized images, descriptive alt text, accessible controls, and valid local assets", () => {
  const pagesToCheck = [
    "index.html",
    "404.html",
    "about/index.html",
    "mentors/index.html",
    "youth-leaders/index.html",
    "events/index.html",
    "get-involved/index.html",
    "ca/index.html",
  ];

  const indexHtml = readDist("index.html");
  assert.doesNotMatch(indexHtml, /alt="IGYM gallery photo"/);
  assert.match(indexHtml, /<button type="button" class="nav-toggle" aria-expanded="false" aria-controls="primary-nav"/);
  assert.doesNotMatch(indexHtml, /maplibre-gl\.css/);

  const youthHtml = readDist("youth-leaders/index.html");
  assert.match(youthHtml, /<dialog class="chapter-dialog"/);

  const aboutHtml = readDist("about/index.html");
  assert.doesNotMatch(aboutHtml, /timeline-year/);

  const getInvolvedHtml = readDist("get-involved/index.html");
  assert.doesNotMatch(getInvolvedHtml, /path-id|Welcome to/);
  assert.match(getInvolvedHtml, /igymyouth@gmail\.com/);

  for (const rel of pagesToCheck) {
    const html = readDist(rel);
    const assetMatches = html.match(/\/_astro\/[^"'\s)>]+/g) ?? [];
    for (const ref of assetMatches) {
      const decoded = decodeURIComponent(ref).replace(/^\//, "");
      assert.ok(fs.existsSync(path.join(distDir, decoded)), `Missing referenced asset ${ref} in dist/${rel}`);
    }
    const rasterMatches = assetMatches.filter((m) => /\.(png|jpe?g|webp)$/i.test(m));
    for (const imgRef of rasterMatches) {
      assert.match(imgRef, /\.webp$/i, `Expected WebP asset instead of ${imgRef} in dist/${rel}`);
    }
  }
});

test("heavy globe bundle is dynamically imported rather than statically linked in index.html entry", () => {
  const indexHtml = readDist("index.html");
  const entryScripts = indexHtml.match(/\/_astro\/hoisted\.[^"'\s>]+\.js/g) ?? [];
  assert.ok(entryScripts.length >= 1, "Expected hoisted entry module script on index.html");

  for (const src of entryScripts) {
    const content = fs.readFileSync(path.join(distDir, src.replace(/^\//, "")), "utf8");
    assert.match(content, /import\(["']\.\/chapter-globe\.[^"']+\.js["']\)/, "Expected dynamic import for chapter-globe");
    assert.doesNotMatch(content, /Natural Earth/, "chapter-globe should not be statically inlined in entry chunk");
  }
});
