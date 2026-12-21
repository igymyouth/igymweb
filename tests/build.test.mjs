import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, createVerify, createHmac, createHash } from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { unstable_startWorker } from "wrangler";

const root = process.cwd();
const distDir = path.join(root, "dist");
const clientDir = path.join(distDir, "client");
const builtWranglerConfig = path.join(distDir, "server", "wrangler.json");

function readClient(relPath) {
  return fs.readFileSync(path.join(clientDir, relPath), "utf8");
}

const TEST_PREVIEW_SECRET = "test-preview-signing-secret-32ch";

function mintPreviewToken(slug) {
  const payload = { kind: "preview", slug, exp: Math.floor(Date.now() / 1000) + 900 };
  const body = Buffer.from(JSON.stringify(payload), "utf8")
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  const sig = createHmac("sha256", TEST_PREVIEW_SECRET)
    .update(body)
    .digest("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  return `${body}.${sig}`;
}

test("data modules, GeoJSON assets, and wrangler.jsonc are valid", async () => {
  const outlineMod = await import(pathToFileURL(path.join(root, "src/data/outline-art.js")).href);
  assert.ok(typeof outlineMod.outlineArt.singapore === "string" && outlineMod.outlineArt.singapore.length > 20);

  for (const geoFile of ["src/data/countries.geojson", "src/data/countries-detail.geojson"]) {
    const geo = JSON.parse(fs.readFileSync(path.join(root, geoFile), "utf8"));
    assert.equal(geo.type, "FeatureCollection", `${geoFile} should be a FeatureCollection`);
    assert.ok(Array.isArray(geo.features) && geo.features.length > 0, `${geoFile} should contain features`);
  }

  // Sanitizer mirror pin: normalized (LF) SHA-256 must match geohive's copy
  // exactly (see geohive/tests/core.test.mjs for the twin assertion).
  const sanitizerRaw = fs
    .readFileSync(path.join(root, "src/lib/html-sanitize.ts"), "utf8")
    .replace(/\r\n/g, "\n");
  assert.equal(
    createHash("sha256").update(sanitizerRaw).digest("hex"),
    "d94792a95ea57213ada01152eb763ea3b094925bba0b88544cd69d7a7118f535",
  );

  const wranglerCfg = JSON.parse(fs.readFileSync(path.join(root, "wrangler.jsonc"), "utf8"));
  assert.equal(wranglerCfg.name, "igymweb");
  assert.equal(wranglerCfg.vars?.GEOHIVE_API_BASE, "https://geohive.i-gymyouth.org");
  assert.ok(wranglerCfg.compatibility_flags?.includes("nodejs_compat"));
});

test("public/favicon.svg is optimized and well-formed", () => {
  const favPath = path.join(root, "public/favicon.svg");
  const stat = fs.statSync(favPath);
  assert.ok(stat.size < 32_768, `Expected favicon.svg < 32 KB, got ${stat.size} bytes`);
  const svg = fs.readFileSync(favPath, "utf8");
  assert.match(svg, /^<svg\b/);
});

test("built hybrid dist contains prerendered static routes, worker entrypoint, and custom 404", () => {
  assert.ok(fs.existsSync(clientDir), "dist/client/ directory must exist (run npm run build first)");
  assert.ok(fs.existsSync(builtWranglerConfig), "dist/server/wrangler.json must exist");

  const expectedPrerendered = [
    "404.html",
    "get-involved/index.html",
    "privacy/index.html",
  ];

  for (const rel of expectedPrerendered) {
    assert.ok(fs.existsSync(path.join(clientDir, rel)), `Expected prerendered page dist/client/${rel}`);
  }

  const notFoundHtml = readClient("404.html");
  assert.doesNotMatch(notFoundHtml, /Welcome to Firebase Hosting/);
  assert.match(notFoundHtml, /404 — Off the Map/);
});

test("prerendered HTML uses optimized images, descriptive alt text, accessible controls, and valid local assets", () => {
  const pagesToCheck = [
    "404.html",
    "get-involved/index.html",
    "privacy/index.html",
  ];

  const getInvolvedHtml = readClient("get-involved/index.html");
  assert.doesNotMatch(getInvolvedHtml, /path-id|Welcome to/);
  assert.match(getInvolvedHtml, /igymyouth@gmail\.com/);
  assert.match(getInvolvedHtml, /<input[^>]*id="phone"[^>]*name="phone"[^>]*type="tel"[^>]*required/);
  assert.match(getInvolvedHtml, /id="phone-error"/);
  assert.match(getInvolvedHtml, /href="\/privacy"/);

  const privacyHtml = readClient("privacy/index.html");
  assert.match(privacyHtml, /Privacy Policy/);
  assert.match(privacyHtml, /Cloudflare Web Analytics/);
  assert.match(privacyHtml, /igymyouth@gmail\.com/);
  assert.doesNotMatch(privacyHtml, /\w<a\b/, "Expected whitespace before inline links on /privacy");

  for (const rel of pagesToCheck) {
    const html = readClient(rel);
    const assetMatches = html.match(/\/_astro\/[^"'\s)>]+/g) ?? [];
    for (const ref of assetMatches) {
      const decoded = decodeURIComponent(ref).replace(/^\//, "");
      assert.ok(fs.existsSync(path.join(clientDir, decoded)), `Missing referenced asset ${ref} in dist/client/${rel}`);
    }
    const rasterMatches = assetMatches.filter((m) => /\.(png|jpe?g|webp)$/i.test(m));
    for (const imgRef of rasterMatches) {
      assert.match(imgRef, /\.webp$/i, `Expected WebP asset instead of ${imgRef} in dist/client/${rel}`);
    }
  }
});

test("heavy globe bundle is dynamically imported rather than statically linked in entry chunks", () => {
  const astroFiles = fs.readdirSync(path.join(clientDir, "_astro")).filter((f) => f.endsWith(".js"));
  const globeChunks = astroFiles.filter((file) => /^chapter-globe[.-][^/\\]+\.js$/.test(file));
  assert.ok(globeChunks.length >= 1, "Expected split chapter-globe chunk inside dist/client/_astro/");

  const contents = astroFiles.map((f) => fs.readFileSync(path.join(clientDir, "_astro", f), "utf8"));
  assert.ok(
    contents.some((c) => globeChunks.some((chunk) => c.includes(chunk))),
    "Expected an entry chunk to dynamically reference the split chapter-globe chunk",
  );
  astroFiles.forEach((file, i) => {
    if (!/^chapter-globe[.-]/.test(file)) {
      assert.doesNotMatch(contents[i], /Natural Earth/, "chapter-globe should not be statically inlined in entry chunk");
    }
  });
});

test("Cloudflare _headers, middleware CSP, and firestore.rules stay aligned with app routes and forms", () => {
  const headersRaw = fs.readFileSync(path.join(root, "public/_headers"), "utf8");
  assert.match(headersRaw, /X-Content-Type-Options:\s*nosniff/);
  assert.match(headersRaw, /X-Frame-Options:\s*SAMEORIGIN/);
  assert.match(headersRaw, /Referrer-Policy:\s*strict-origin-when-cross-origin/);
  assert.match(headersRaw, /Permissions-Policy:\s*camera=\(\), microphone=\(\), geolocation=\(\)/);
  assert.match(headersRaw, /Content-Security-Policy:.*https:\/\/geohive\.i-gymyouth\.org/);
  assert.doesNotMatch(headersRaw, /\/ca\/photos\//);
  assert.match(headersRaw, /\/_astro\/\*[\s\S]*?immutable/);

  const middlewareSrc = fs.readFileSync(path.join(root, "src/middleware.ts"), "utf8");
  // The SSR middleware CSP and the static _headers CSP must be exactly equal.
  const headersCsp = headersRaw.match(/Content-Security-Policy:\s*(.+)/)?.[1]?.trim().replace(/;$/, "");
  const middlewareCspBlock = middlewareSrc.slice(
    middlewareSrc.indexOf("const CSP_POLICY"),
    middlewareSrc.indexOf("].join", middlewareSrc.indexOf("const CSP_POLICY")),
  );
  const middlewareCsp = [...middlewareCspBlock.matchAll(/"([^"]+)"/g)].map((m) => m[1]).join("; ");
  assert.ok(headersCsp, "Expected a Content-Security-Policy line in public/_headers");
  assert.equal(
    middlewareCsp.replace(/\s+/g, " "),
    headersCsp.replace(/\s+/g, " "),
    "middleware CSP and public/_headers CSP must stay aligned",
  );
  assert.match(middlewareSrc, /frame-ancestors 'self'/);
  assert.match(middlewareSrc, /worker-src 'self' blob:/);
  assert.match(middlewareSrc, /https:\/\/static\.cloudflareinsights\.com/);
  assert.match(middlewareSrc, /https:\/\/cloudflareinsights\.com/);
  assert.match(middlewareSrc, /https:\/\/geohive\.i-gymyouth\.org/);
  // cdnjs is scoped to the Canada atlas document (/ca/* in _headers) only;
  // the main /* CSP (and therefore the middleware CSP) must not allow it.
  assert.doesNotMatch(middlewareSrc.slice(middlewareSrc.indexOf("const CSP_POLICY"), middlewareSrc.indexOf("].join", middlewareSrc.indexOf("const CSP_POLICY"))), /cdnjs/);
  assert.doesNotMatch(headersCsp, /cdnjs/);
  assert.match(headersRaw, /\/ca\/\*[\s\S]*?Content-Security-Policy:[^\n]*https:\/\/cdnjs\.cloudflare\.com/);
  // The Sri Lanka atlas (/lk/*) is built from the same template and needs the same D3 allowance.
  assert.match(headersRaw, /\/lk\/\*[\s\S]*?Content-Security-Policy:[^\n]*https:\/\/cdnjs\.cloudflare\.com/);
  const lkAtlas = fs.readFileSync(path.join(root, "public/lk/geological-sites-of-sri-lanka.html"), "utf8");
  assert.match(lkAtlas, /<script id="site-data" type="application\/json">\[/);
  assert.match(lkAtlas, /<script src="\/scripts\/lk-atlas-app\.js" defer><\/script>/);
  assert.doesNotMatch(lkAtlas, /<script>/);
  assert.doesNotMatch(lkAtlas, /photos-upload/);
  assert.ok(fs.existsSync(path.join(root, "public/scripts/lk-atlas-app.js")));
  // Austria, Australia, Germany and France atlases use the same template, CSP allowance and external-script split.
  for (const [code, slug] of [
    ["at", "geological-sites-of-austria"],
    ["au", "geological-sites-of-australia"],
    ["de", "geological-sites-of-germany"],
    ["fr", "geological-sites-of-france"],
  ]) {
    assert.match(
      headersRaw,
      new RegExp(`/${code}/\\*[\\s\\S]*?Content-Security-Policy:[^\\n]*https://cdnjs\\.cloudflare\\.com`),
    );
    const atlas = fs.readFileSync(path.join(root, `public/${code}/${slug}.html`), "utf8");
    assert.match(atlas, /<script id="site-data" type="application\/json">\[/);
    assert.ok(atlas.includes(`<script src="/scripts/${code}-atlas-app.js" defer></script>`));
    assert.doesNotMatch(atlas, /<script>/);
    assert.doesNotMatch(atlas, /photos-upload/);
    assert.ok(fs.existsSync(path.join(root, `public/scripts/${code}-atlas-app.js`)));
  }
  assert.match(headersRaw, /Strict-Transport-Security:\s*max-age=31536000/);
  assert.match(middlewareSrc, /Strict-Transport-Security/);

  const firebaseCfg = JSON.parse(fs.readFileSync(path.join(root, "firebase.json"), "utf8"));
  assert.equal(firebaseCfg.firestore?.rules, "firestore.rules");
  assert.equal(firebaseCfg.hosting, undefined, "Firebase hosting block should be retired after CF cutover");

  const rules = fs.readFileSync(path.join(root, "firestore.rules"), "utf8");
  assert.match(rules, /match \/Chapters\/\{chapterId\}[\s\S]*allow read:\s*if false;[\s\S]*allow write:\s*if false;/);
  assert.match(rules, /match \/Applications\/\{applicationId\}[\s\S]*allow read, update, delete:\s*if false;/);
  assert.match(rules, /'phone'/);
  assert.match(rules, /request\.resource\.data\.phone\s+is\s+string/);

  const getInvolvedSource = fs.readFileSync(path.join(root, "src/pages/get-involved.astro"), "utf8");
  const selectMatch = getInvolvedSource.match(/<select[^>]*id="interest"[^>]*>([\s\S]*?)<\/select>/);
  assert.ok(selectMatch, "Expected #interest <select> in src/pages/get-involved.astro");
  const optionValues = [...selectMatch[1].matchAll(/<option(?:\s+value="([^"]*)")?>([^<]+)<\/option>/g)]
    .filter((m) => m[1] !== "")
    .map((m) => m[1] ?? m[2].trim());
  assert.ok(optionValues.length > 0, "Expected non-empty interest options");
  for (const opt of optionValues) {
    assert.ok(rules.includes(`'${opt}'`), `Expected firestore.rules Applications interest allowlist to contain '${opt}'`);
  }
});

test("service-account Firestore REST decoder and JWT assertion helper work cleanly", async () => {
  const {
    createServiceAccountJwt,
    decodeFirestoreDocument,
    parseServiceAccount,
  } = await import(pathToFileURL(path.join(root, "src/lib/firestore-rest.js")).href);

  const decoded = decodeFirestoreDocument({
    name: "projects/igymweb/databases/(default)/documents/Chapters/india",
    fields: {
      name: { stringValue: "India" },
      flag: { stringValue: "🇮🇳" },
      lat: { doubleValue: 20.5937 },
      lng: { integerValue: "78" },
      memberList: {
        arrayValue: {
          values: [
            { stringValue: "Ada" },
            { mapValue: { fields: { name: { stringValue: "Grace" }, bio: { stringValue: "Geologist" } } } },
          ],
        },
      },
    },
  });

  assert.equal(decoded.id, "india");
  assert.deepEqual(decoded.data, {
    name: "India",
    flag: "🇮🇳",
    lat: 20.5937,
    lng: 78,
    memberList: ["Ada", { name: "Grace", bio: "Geologist" }],
  });

  const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const pem = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
  const sa = parseServiceAccount(JSON.stringify({
    project_id: "igymweb",
    client_email: "test@igymweb.iam.gserviceaccount.com",
    private_key: pem,
  }));
  const jwt = createServiceAccountJwt(sa, 1_700_000_000);
  const parts = jwt.split(".");
  assert.equal(parts.length, 3);

  const claims = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
  assert.equal(claims.iss, "test@igymweb.iam.gserviceaccount.com");
  assert.equal(claims.scope, "https://www.googleapis.com/auth/datastore");
  assert.equal(claims.exp - claims.iat, 3600);

  const verifier = createVerify("RSA-SHA256");
  verifier.update(`${parts[0]}.${parts[1]}`);
  verifier.end();
  assert.equal(verifier.verify(publicKey, Buffer.from(parts[2], "base64url")), true);
});

test("get-involved contact number and application validation stay aligned with firestore.rules", async () => {
  const {
    INTEREST_OPTIONS,
    validateApplication,
    validatePhone,
  } = await import(pathToFileURL(path.join(root, "src/lib/application-validation.js")).href);

  const rules = fs.readFileSync(path.join(root, "firestore.rules"), "utf8");
  const phoneRuleMatches = [...rules.matchAll(/request\.resource\.data\.phone\.matches\('([^']+)'\)/g)]
    .map((m) => new RegExp(m[1].replace(/\\\\/g, "\\"), "v"));
  assert.equal(phoneRuleMatches.length, 2, "Expected two phone regex checks in firestore.rules");

  const validPhones = [
    "+1 555 234 5678",
    "+1 (555) 234-5678",
    "(555) 234-5678",
    "+91-98765-43210",
    "+44 (0) 20 7946 0958",
    "9876543210",
    "1234567",
  ];
  for (const phone of validPhones) {
    assert.equal(validatePhone(phone), null, `Expected valid phone '${phone}'`);
    assert.ok(phone.length >= 7 && phone.length <= 25);
    for (const rx of phoneRuleMatches) {
      assert.match(phone, rx, `Expected firestore.rules phone regex ${rx} to accept '${phone}'`);
    }
  }

  const invalidPhones = [
    "",
    "   ",
    "123456",
    "1234567890123456",
    "abc-123-4567",
    "+123-456-789-",
    "---1234567",
    "(555 123-4567",
    "123++45678",
    "+1 555 234 5678 9012 3456",
  ];
  for (const phone of invalidPhones) {
    assert.notEqual(validatePhone(phone), null, `Expected invalid phone '${phone}'`);
  }
  // The firestore.rules regexes themselves (not just the JS mirror) reject
  // clearly malformed numbers. (Unbalanced-paren numbers are rejected by the
  // JS validator above but accepted by the rules regexes — the client is
  // intentionally stricter there, the safe direction.)
  for (const phone of ["123456", "abc-123-4567", "---1234567", "123++45678"]) {
    assert.ok(
      !phoneRuleMatches.every((rx) => rx.test(phone)),
      `Expected firestore.rules phone regexes to reject '${phone}'`,
    );
  }

  const baseApp = {
    name: "Ada Lovelace",
    email: "ada@example.org",
    phone: "+44 20 7946 0958",
    location: "London, UK",
    interest: INTEREST_OPTIONS[0],
    message: "Excited to support regional outreach.",
  };
  assert.deepEqual(validateApplication(baseApp), []);

  const missingPhoneErrors = validateApplication({ ...baseApp, phone: "" });
  assert.deepEqual(missingPhoneErrors.map((e) => e.field), ["phone"]);

  const badPhoneErrors = validateApplication({ ...baseApp, phone: "not-a-number" });
  assert.deepEqual(badPhoneErrors.map((e) => e.field), ["phone"]);

  const multiErrors = validateApplication({
    name: "A",
    email: "bad-email",
    phone: "123",
    location: "X",
    interest: "Unknown option",
    message: "m".repeat(1001),
  });
  assert.deepEqual(
    multiErrors.map((e) => e.field),
    ["name", "email", "phone", "location", "interest", "message"],
  );
});

test("built worker bundle excludes GeoJSON payloads and stays within size budget", () => {
  const serverDir = path.join(distDir, "server");
  assert.ok(fs.existsSync(serverDir), "dist/server/ must exist (run npm run build first)");
  let serverBytes = 0;
  const offenders = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else {
        const content = fs.readFileSync(full);
        serverBytes += content.length;
        if (/countries.*\.geojson$/i.test(entry.name) || content.includes('"FeatureCollection"')) {
          offenders.push(full);
        }
      }
    }
  };
  walk(serverDir);
  assert.deepEqual(offenders, [], `Worker bundle must not contain GeoJSON data: ${offenders.join(", ")}`);
  assert.ok(serverBytes < 2_000_000, `Worker bundle grew too large: ${serverBytes} bytes (budget 2,000,000)`);

  // Client budget: the Natural Earth GeoJSON stays a static client asset
  // (< 1.8 MB) and never enters the Worker bundle above; total client JS
  // (dist/client/_astro/*.js) stays under 3 MB (measured ~2.22 MB).
  const clientAssets = [];
  const walkClient = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walkClient(full);
      else clientAssets.push(full);
    }
  };
  walkClient(clientDir);
  const geojsonAssets = clientAssets.filter((f) => /countries.*\.geojson$/i.test(path.basename(f)));
  assert.ok(geojsonAssets.length >= 1, "Expected a countries.geojson client asset in dist/client/");
  for (const asset of geojsonAssets) {
    const size = fs.statSync(asset).size;
    assert.ok(size < 1_800_000, `countries.geojson client asset too large: ${asset} is ${size} bytes (budget 1,800,000)`);
  }
  // Chapter admin-1 basemap assets (hardcoded bespoke-atlas params) ship as
  // same-origin static JSON fetched by the common GeoMap engine.
  for (const code of ["ca", "lk", "at", "au", "de", "fr"]) {
    const basemapAsset = path.join(clientDir, "geomaps", `${code}-basemap.json`);
    assert.ok(fs.existsSync(basemapAsset), `Expected chapter basemap asset in dist/client/: ${basemapAsset}`);
    const parsed = JSON.parse(fs.readFileSync(basemapAsset, "utf8"));
    assert.ok(Array.isArray(parsed.provinces?.features) && parsed.provinces.features.length > 0, `Basemap ${code} must carry admin-1 province features`);
    assert.ok(parsed.provinces.features.every((f) => typeof f?.properties?.code === "string"), `Basemap ${code} province features must carry properties.code`);
  }
  const clientJsBytes = clientAssets
    .filter((f) => path.dirname(f) === path.join(clientDir, "_astro") && f.endsWith(".js"))
    .reduce((sum, f) => sum + fs.statSync(f).size, 0);
  assert.ok(clientJsBytes < 3_000_000, `dist/client JS grew too large: ${clientJsBytes} bytes (budget 3,000,000)`);
});

test("Workerd hybrid SSR renders GeoHive-backed chapters, members, events, outreach, and edge redirects", async () => {
  let geoHiveDown = false;
  const mockServer = http.createServer((req, res) => {
    if (geoHiveDown) {
      res.statusCode = 500;
      res.end("{}");
      return;
    }
    const reqUrl = new URL(req.url || "/", "http://127.0.0.1");
    res.setHeader("content-type", "application/json");
    if (reqUrl.pathname === "/api/public/config") {
      res.end(
        JSON.stringify({
          featureFlags: { eventsApiShimEnabled: true, applicationsInboxEnabled: true, publicBannerText: "Mock banner announcement" },
          redirects: { "/uk": "/gb", "/usa": "/us", "/korea": "/kr" },
        }),
      );
      return;
    }
    if (reqUrl.pathname === "/api/public/geo-map") {
      res.end(
        JSON.stringify({
          chapters: [
            { code: "ca", name: "Canada", title: "Geological Sites of Canada", summary: "", centerLat: 56.13, centerLng: -106.35, zoom: 3, attribution: "", featureCount: 1, updatedAt: "2026-12-12T00:00:00.000Z" },
            { code: "in", name: "India", title: "India Geo Sites", summary: "", centerLat: 21.1458, centerLng: 79.0882, zoom: 6, attribution: "", featureCount: 1, updatedAt: "2026-12-12T00:00:00.000Z" },
          ],
          geojson: {
            type: "FeatureCollection",
            features: [
              {
                type: "Feature",
                geometry: { type: "Point", coordinates: [-116.4889, 51.3958] },
                properties: { name: "Burgess Shale", category: "Fossil site", region: "British Columbia", description: "Cambrian fossils.", chapterCode: "ca", chapterName: "Canada" },
              },
              {
                type: "Feature",
                geometry: { type: "Point", coordinates: [79.0882, 21.1458] },
                properties: { name: "Nagpur Site", category: "Fossil site", region: "Maharashtra", description: "Test locality", chapterCode: "in", chapterName: "India" },
              },
            ],
          },
        }),
      );
      return;
    }
    if (reqUrl.pathname === "/api/public/chapters") {
      res.end(
        JSON.stringify({
          chapters: [
            {
              code: "ca",
              name: "Canada",
              flag: "🇨🇦",
              lat: 56.13,
              lng: -106.34,
              custom_html:
                '<div class="custom-header"><h2>Geological Sites of Canada</h2></div><script src="https://cdnjs.cloudflare.com/ajax/libs/d3/7.9.0/d3.min.js"></script>',
              geo_map: {
                title: "Geological Sites of Canada",
                summary: "",
                center_lat: 56.13,
                center_lng: -106.35,
                zoom: 3,
                attribution: "",
                feature_count: 1,
                sites: [{ name: "Burgess Shale", lat: 51.3958, lng: -116.4889, category: "Fossil site", region: "British Columbia" }],
                updated_at: "2026-12-12T00:00:00.000Z",
              },
              members: 1,
              memberList: [
                { id: "mem_ca_1", slug: "ca-maya-lin", name: "Maya Lin", role: "Chapter Lead", institution: "UBC" },
              ],
            },
            {
              code: "in",
              name: "India",
              flag: "🇮🇳",
              lat: 20.59,
              lng: 78.96,
              custom_html: "",
              geo_map: {
                title: "India Geo Sites",
                summary: "Test map",
                center_lat: 21.1458,
                center_lng: 79.0882,
                zoom: 6,
                attribution: "",
                feature_count: 1,
                sites: [{ name: "Nagpur Site", lat: 21.1458, lng: 79.0882, category: "Fossil site", region: "Maharashtra" }],
                updated_at: "2026-12-12T00:00:00.000Z",
              },
              members: 1,
              memberList: [
                { id: "mem_in_1", slug: "in-aarav-sharma", name: "Aarav Sharma", role: "Youth Leader", institution: "IISER Pune", bio: "Mock youth leader bio." },
              ],
            },
            {
              code: "hx",
              name: "Hostile",
              flag: "🏳️",
              lat: 0,
              lng: 0,
              custom_html:
                '<div class="custom-header"><h2>Hostile Chapter</h2><script>alert(1)</script><img src="https://example.org/x.png" onerror="alert(2)"><a href="javascript:alert(3)">bad link</a><a href="https://example.org/ok" onclick="alert(4)">good link</a><iframe src="https://evil.example/phish"></iframe><iframe src="/ca/geological-sites-of-canada.html" title="Atlas"></iframe><svg onload="alert(5)"><circle></circle></svg><p class="keep">Visible showcase text</p><script src="https://cdnjs.cloudflare.com/ajax/libs/d3/7.9.0/d3.min.js"></script></div>',
              members: 0,
              memberList: [],
            },
          ],
          outreach: [
            {
              id: "out_1",
              slug: "jalgaon-outreach",
              chapter_code: "in",
              title: "Bringing Earth Science to Rural Communities",
              summary: "Community outreach across three villages.",
              date_label: "May 2026",
              event_url: "",
              kicker: "India · Jalgaon",
              byline_text: "Led by",
              byline_name: "Apurva Patil",
              lede: "Hands-on Earth science in Jalgaon.",
              body_md: "Paragraph one.",
              steps: [{ title: "Observe", text: "Field observation" }],
              facts: [{ label: "Region", value: "Maharashtra" }],
              acknowledgements: ["Thank you to partners."],
              afterword: "",
              closing: "Grassroots outreach.",
              images: [{ url: "/api/media/public/outreach/in/lead.webp", layout: "lead", alt: "Reading session", caption: "Session" }],
              leader_slug: "in-aarav-sharma",
              leader_name: "Aarav Sharma",
            },
          ],
          upcomingOutreach: [
            {
              id: "opl_1",
              chapter_code: "in",
              title: "Rocks Day at St. Mary's",
              starts_on: "2099-01-15",
              place: "Pune",
              leader_slug: "in-aarav-sharma",
              leader_name: "Aarav Sharma",
            },
          ],
          pastEvents: [
            {
              id: "pst_2026",
              slug: "igym-2026",
              title: "I-GYM'26",
              subtitle: "Two Learning Tracks",
              year_label: "July 2026",
              dates_label: "24–28 July 2026",
              venue: "Prayoga Institute",
              location: "Bangalore, India",
              summary: "Second annual international workshop.",
              body_md: "Foundational and advanced tracks.",
              facts: [{ label: "Format", value: "Two tracks" }],
              sections: [
                {
                  eyebrow: "Track 01",
                  title: "Foundational Geoscience",
                  text: "Hands-on geology.",
                  blocks: [
                    { type: "list", intro: "Activities included:", items: ["Mineral identification lab"] },
                    { type: "note", text: "Facilitated by mentors." },
                  ],
                },
              ],
              aims: ["Empower Youth Leaders"],
              vision: "Inspire young minds.",
            },
            {
              id: "pst_2025",
              slug: "igym-2025",
              title: "I-GYM'25",
              year_label: "July 2025",
              dates_label: "25–29 July 2025",
              location: "Bangalore, India",
              summary: "Inaugural international workshop.",
              body_md: "",
              facts: [],
              sections: [],
              aims: [],
              vision: "",
            },
          ],
        }),
      );
      return;
    }
    if (reqUrl.pathname === "/api/public/events") {
      res.end(
        JSON.stringify({
          events: [
            {
              id: "evt_1",
              slug: "igym-2026-townhall",
              title: "I-GYM 2026 Global Townhall",
              summary: "Annual cross-chapter gathering.",
              description_md: "",
              event_type: "flagship",
              chapter_code: "in",
              location_text: "Online",
              is_virtual: 1,
              starts_at: "2026-12-20T14:00:00.000Z",
              ends_at: null,
              timezone: "UTC",
              registration_required: 1,
              registration_mode: "open",
              external_url: null,
              capacity: 250,
              registered_count: 10,
              updated_at: "2026-12-07T00:00:00Z",
            },
            {
              id: "evt_open_walkin",
              slug: "open-walkin-talk",
              title: "Open Walk-In GeoTalk",
              summary: "Drop in without registration.",
              description_md: "",
              event_type: "webinar",
              chapter_code: null,
              location_text: "Online",
              is_virtual: 1,
              starts_at: "2026-12-22T14:00:00.000Z",
              ends_at: null,
              timezone: "UTC",
              registration_required: 0,
              registration_mode: "open",
              external_url: null,
              capacity: null,
              registered_count: 0,
              updated_at: "2026-12-10T00:00:00Z",
            },
            {
              id: "evt_external",
              slug: "partner-registration-summit",
              title: "Partner Registration Summit",
              summary: "Registration hosted on the partner site.",
              description_md: "",
              event_type: "workshop",
              chapter_code: null,
              location_text: "Online",
              is_virtual: 1,
              starts_at: "2026-12-24T14:00:00.000Z",
              ends_at: null,
              timezone: "UTC",
              registration_required: 1,
              registration_mode: "external",
              external_url: "https://example.org/register",
              capacity: null,
              registered_count: 0,
              updated_at: "2026-12-10T00:00:00Z",
            },
          ],
        }),
      );
      return;
    }
    if (reqUrl.pathname === "/api/public/members") {
      const slug = reqUrl.searchParams.get("slug");
      if (slug === "in-aarav-sharma") {
        res.end(
          JSON.stringify({
            member: {
              id: "mem_in_1",
              slug: "in-aarav-sharma",
              chapterCode: "in",
              chapterName: "India",
              flag: "🇮🇳",
              fullName: "Aarav Sharma",
              roleTitle: "Youth Leader",
              institution: "IISER Pune",
              photoUrl: "",
              bio: "Student earth scientist.",
              bioMd:
                "Researching monsoon sedimentology.\n\n**Bold fieldwork** with [notes](https://example.org/notes) and `core samples`.\n\n- First\n- Second",
              researchInterests: "Sedimentology",
              links: { website: "https://example.org" },
              isLead: true,
              updatedAt: "2026-12-07T00:00:00Z",
              outreach: {
                upcoming: [{ id: "opl_1", title: "Rocks Day at St. Mary's", startsOn: "2099-01-15", place: "Pune" }],
                stories: [
                  {
                    slug: "jalgaon-outreach",
                    title: "Bringing Earth Science to Rural Communities",
                    dateLabel: "May 2026",
                    summary: "Community outreach across three villages.",
                    image: "/api/media/public/outreach/in/lead.webp",
                  },
                ],
              },
            },
          }),
        );
        return;
      }
      if (slug === "in-hostile-test") {
        res.end(
          JSON.stringify({
            member: {
              id: "mem_in_hostile",
              slug: "in-hostile-test",
              chapterCode: "in",
              chapterName: "India",
              flag: "🇮🇳",
              fullName: "Hostile Test",
              roleTitle: "Youth Leader",
              institution: "IISER Pune",
              photoUrl: "javascript:alert(4)",
              bio: "Hostile bio.",
              bioMd: "Safe start.\n\n<script>alert(1)</script>\n\n<img src=x onerror=alert(2)>\n\n[click](javascript:alert(3))",
              researchInterests: "Security",
              links: { website: "javascript:alert(5)", github: "https://github.com/example" },
              isLead: false,
              updatedAt: "2026-12-07T00:00:00Z",
            },
          }),
        );
        return;
      }
      res.statusCode = 404;
      res.end(JSON.stringify({ error: "Not found" }));
      return;
    }
    if (reqUrl.pathname === "/api/public/pages") {
      const slug = reqUrl.searchParams.get("slug") || "";
      const previewHeader = req.headers["x-geohive-preview"];
      if (slug === "i-gym-committee") {
        res.end(
          JSON.stringify({
            page: {
              slug: "i-gym-committee",
              title: "I-GYM Committee",
              eyebrow: "I-GYM Committee",
              summary: "Mock committee summary.",
              body_md: "",
              hero_image_url: "",
              seo_title: "",
              seo_description: "",
              sections_json: JSON.stringify([
                {
                  id: "mock-mentor",
                  kind: "Mentor",
                  name: "Mock Mentor Person",
                  roles: ["Tester"],
                  focus: "50% 50%",
                  alt: "Mock mentor portrait",
                  photo: { src: "/api/media/public/public/global/mock-mentor.webp", width: 800, height: 1000 },
                  traverse: { x: 100, meta: "Station 1 · Mentor", html: "<p>Mock traverse bio.</p><script>alert(1)</script>" },
                  bioParagraphs: ["Mock mentor biography paragraph."],
                  lists: [{ heading: "Presently", items: ["Mock role one"] }],
                },
              ]),
              updated_at: "2026-12-12T00:00:00Z",
            },
          }),
        );
        return;
      }
      if (slug === "about" && typeof previewHeader === "string" && previewHeader.length > 0) {
        res.end(
          JSON.stringify({
            page: {
              slug: "about",
              title: "About Draft Probe",
              eyebrow: "Preview",
              summary: "Draft about summary.",
              body_md: "Draft about body.",
              hero_image_url: "",
              seo_title: "",
              seo_description: "",
              sections_json: "[]",
              updated_at: "2026-12-12T00:00:00Z",
            },
            draft: true,
          }),
        );
        return;
      }
      if (slug === "draft-page" && typeof previewHeader === "string" && previewHeader.length > 0) {
        res.end(
          JSON.stringify({
            page: {
              slug: "draft-page",
              title: "Draft Probe Page",
              eyebrow: "Preview",
              summary: "Unpublished summary.",
              body_md: "## Draft heading\nDraft secret body.",
              hero_image_url: "",
              seo_title: "",
              seo_description: "",
              sections_json: "[]",
              updated_at: "2026-12-12T00:00:00Z",
            },
            draft: true,
          }),
        );
        return;
      }
      res.statusCode = 404;
      res.end(JSON.stringify({ error: "Not found" }));
      return;
    }
    res.statusCode = 404;
    res.end("{}");
  });

  await new Promise((resolve) => mockServer.listen(0, "127.0.0.1", resolve));
  const addr = mockServer.address();
  const mockBase = `http://127.0.0.1:${addr.port}`;

  // A fresh persist directory per run keeps the edge cache (`caches.default`) from
  // serving pages rendered against a previous mock server port.
  const persistDir = path.join(root, ".astro", `wrangler-test-${Date.now()}`);

  let worker;
  try {
    worker = await unstable_startWorker({
      config: builtWranglerConfig,
      entrypoint: path.join(distDir, "server", "entry.mjs"),
      envFiles: [],
      bindings: {
        GEOHIVE_API_BASE: { type: "plain_text", value: mockBase },
        PREVIEW_SIGNING_SECRET: { type: "plain_text", value: TEST_PREVIEW_SECRET },
      },
      dev: { logLevel: "error", persist: persistDir },
    });
    await worker.ready;

    // 1. Dynamic redirect from GeoHive igymweb.redirects
    const ukRes = await worker.fetch("http://igymweb.local/uk", { redirect: "manual" });
    assert.equal(ukRes.status, 301);
    assert.equal(ukRes.headers.get("location"), "/gb");
    assert.equal(ukRes.headers.get("x-content-type-options"), "nosniff");
    assert.equal(ukRes.headers.get("x-frame-options"), "SAMEORIGIN");

    // 2. SSR /ca renders GeoHive custom_html + s-maxage + CSP
    const caRes = await worker.fetch("http://igymweb.local/ca");
    assert.equal(caRes.status, 200);
    assert.match(caRes.headers.get("cache-control") || "", /s-maxage=300/);
    assert.match(caRes.headers.get("content-security-policy") || "", /https:\/\/geohive\.i-gymyouth\.org/);
    assert.equal(caRes.headers.get("x-content-type-options"), "nosniff");
    assert.equal(caRes.headers.get("x-frame-options"), "SAMEORIGIN");
    assert.equal(caRes.headers.get("referrer-policy"), "strict-origin-when-cross-origin");
    const caHtml = await caRes.text();
    assert.match(caHtml, /Geological Sites of Canada/);
    assert.match(caHtml, /Maya Lin/);
    // Canada has a case-by-case allowlist entry for its pinned D3 script.
    assert.match(caHtml, /cdnjs\.cloudflare\.com\/ajax\/libs\/d3\/7\.9\.0\/d3\.min\.js/);
    // Canada exception: even with geo_map data present, /ca keeps its bespoke
    // atlas (custom_html) and does NOT render the common GeoMap section.
    assert.doesNotMatch(caHtml, /id="geo-map"/);

    // 2c. Second fetch is an edge-cache HIT, and an arbitrary query string
    // cannot bust the cache (pathname-only cache keys).
    const caHitRes = await worker.fetch("http://igymweb.local/ca");
    assert.equal(caHitRes.status, 200);
    assert.equal(caHitRes.headers.get("x-edge-cache"), "HIT");
    assert.match(await caHitRes.text(), /Geological Sites of Canada/);

    const caBustRes = await worker.fetch("http://igymweb.local/ca?x=cache-buster-123");
    assert.equal(caBustRes.status, 200);
    assert.equal(caBustRes.headers.get("x-edge-cache"), "HIT");

    // 2b. Hostile GeoHive custom_html is sanitized at the render sink: benign
    // markup survives, script/event-handler/javascript:/off-origin iframe
    // payloads never reach the page.
    const hxRes = await worker.fetch("http://igymweb.local/hx");
    assert.equal(hxRes.status, 200);
    const hxHtml = await hxRes.text();
    assert.match(hxHtml, /Hostile Chapter/);
    assert.match(hxHtml, /Visible showcase text/);
    assert.match(hxHtml, /href="https:\/\/example\.org\/ok"/);
    assert.match(hxHtml, /src="\/ca\/geological-sites-of-canada\.html"/);
    assert.doesNotMatch(hxHtml, /alert\(\d\)|onerror|onclick|javascript:alert|evil\.example|<svg onload/i);
    // The Canada-allowlisted D3 script is still stripped for other chapters.
    assert.doesNotMatch(hxHtml, /cdnjs\.cloudflare\.com/);

    // 3. SSR /in renders member profile link, upcoming event, and outreach link
    const inRes = await worker.fetch("http://igymweb.local/in");
    assert.equal(inRes.status, 200);
    const inHtml = await inRes.text();
    assert.match(inHtml, /\/members\/in-aarav-sharma/);
    assert.match(inHtml, /I-GYM 2026 Global Townhall/);
    assert.match(inHtml, /Bringing Earth Science to Rural Communities/);
    // Common GeoMap renders for chapters other than Canada (SSR fallback list).
    assert.match(inHtml, /id="geo-map"/);
    assert.match(inHtml, /Nagpur Site/);

    // 4. Unknown country returns 404
    const zzRes = await worker.fetch("http://igymweb.local/zz");
    assert.equal(zzRes.status, 404);

    // 5. SSR /events, /events/outreach, /events/past, /events/past/igym-2026, /members/in-aarav-sharma
    const eventsRes = await worker.fetch("http://igymweb.local/events");
    assert.equal(eventsRes.status, 200);
    const eventsHtml = await eventsRes.text();
    assert.match(eventsHtml, /I-GYM 2026 Global Townhall/);
    assert.match(eventsHtml, /Open Walk-In GeoTalk/);
    assert.match(eventsHtml, /No registration required/);
    // External registration mode links straight out to the partner site.
    assert.match(eventsHtml, /Partner Registration Summit/);
    assert.match(eventsHtml, /href="https:\/\/example\.org\/register"/);

    const outreachRes = await worker.fetch("http://igymweb.local/events/outreach");
    assert.equal(outreachRes.status, 200);
    const outreachHtml = await outreachRes.text();
    assert.match(outreachHtml, /Apurva Patil/);
    assert.match(outreachHtml, new RegExp(`${mockBase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}/api/media/public/outreach/in/lead\\.webp`));
    // Site-kept stories (src/data/outreach-local.ts) render alongside GeoHive's, first by sort order.
    assert.match(outreachHtml, /EARTH EDIT/);
    // Planner outreach: approved upcoming items and leader credit link to the member page.
    assert.match(outreachHtml, /Coming up/);
    assert.match(outreachHtml, /15 January 2099/);
    assert.match(outreachHtml, /Rocks Day at St\. Mary(&#39;|')s/);
    assert.match(outreachHtml, /href="\/members\/in-aarav-sharma"[^>]*><strong[^>]*>Apurva Patil<\/strong>/);
    assert.ok(outreachHtml.indexOf("EARTH EDIT") < outreachHtml.indexOf("Apurva Patil"));

    const pastRes = await worker.fetch("http://igymweb.local/events/past");
    assert.equal(pastRes.status, 200);
    const pastHtml = await pastRes.text();
    assert.match(pastHtml, /\/events\/past\/igym-2026/);
    assert.match(pastHtml, /\/events\/past\/igym-2025/);

    const past26Res = await worker.fetch("http://igymweb.local/events/past/igym-2026");
    assert.equal(past26Res.status, 200);
    const past26Html = await past26Res.text();
    assert.match(past26Html, /Foundational Geoscience/);
    assert.match(past26Html, /Mineral identification lab/);
    assert.match(past26Html, /Facilitated by mentors/);

    const memberRes = await worker.fetch("http://igymweb.local/members/in-aarav-sharma");
    assert.equal(memberRes.status, 200);
    const memberHtml = await memberRes.text();
    assert.match(memberHtml, /Researching monsoon sedimentology/);
    // Full safe markdown: inline emphasis/code/links and lists render as HTML.
    assert.match(memberHtml, /<strong>Bold fieldwork<\/strong>/);
    assert.match(memberHtml, /<code>core samples<\/code>/);
    assert.match(memberHtml, /<a href="https:\/\/example\.org\/notes"[^>]*>notes<\/a>/);
    assert.match(memberHtml, /<li>First<\/li>\s*<li>Second<\/li>/);
    // Youth-leader outreach section (merged via PR #33).
    assert.match(memberHtml, /Outreach led/);
    assert.match(memberHtml, /15 January 2099/);
    assert.match(memberHtml, /href="\/events\/outreach#jalgaon-outreach"/);

    // 6. Hostile member payloads render inert: markdown is escaped, the
    // javascript: photo URL drops to the initials avatar, and javascript:
    // profile links are filtered by the URL resolver.
    const hostileMemberRes = await worker.fetch("http://igymweb.local/members/in-hostile-test");
    assert.equal(hostileMemberRes.status, 200);
    const hostileMemberHtml = await hostileMemberRes.text();
    assert.match(hostileMemberHtml, /Safe start/);
    assert.doesNotMatch(hostileMemberHtml, /<script>alert|<img[^>]+onerror|href="javascript:|src="javascript:/i);
    assert.match(hostileMemberHtml, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
    assert.match(hostileMemberHtml, /&lt;img src=x onerror=alert\(2\)&gt;/);
    assert.match(hostileMemberHtml, /href="https:\/\/github\.com\/example"/);

    // 7. Unknown member and past-event slugs are real 404s.
    const unknownMemberRes = await worker.fetch("http://igymweb.local/members/does-not-exist");
    assert.equal(unknownMemberRes.status, 404);
    const unknownPastRes = await worker.fetch("http://igymweb.local/events/past/does-not-exist");
    assert.equal(unknownPastRes.status, 404);

    // 8. Legacy /mentors redirect and canonical-case country handling:
    // uppercase two-letter country paths 301 to lowercase (search preserved).
    const mentorsRes = await worker.fetch("http://igymweb.local/mentors", { redirect: "manual" });
    assert.equal(mentorsRes.status, 301);
    assert.equal(mentorsRes.headers.get("location"), "/i-gym-committee");
    const upperCaRes = await worker.fetch("http://igymweb.local/CA", { redirect: "manual" });
    assert.equal(upperCaRes.status, 301);
    assert.equal(upperCaRes.headers.get("location"), "/ca");
    assert.match(upperCaRes.headers.get("strict-transport-security") || "", /max-age=31536000/);
    const upperCaSearchRes = await worker.fetch("http://igymweb.local/CA?x=1", { redirect: "manual" });
    assert.equal(upperCaSearchRes.status, 301);
    assert.equal(upperCaSearchRes.headers.get("location"), "/ca?x=1");

    // 8b. sitemap.xml lists static routes plus GeoHive chapter/member slugs.
    const sitemapRes = await worker.fetch("http://igymweb.local/sitemap.xml");
    assert.equal(sitemapRes.status, 200);
    const sitemapBody = await sitemapRes.text();
    assert.match(sitemapBody, /<loc>https:\/\/i-gymyouth\.org\/ca<\/loc>/);
    assert.match(sitemapBody, /<loc>https:\/\/i-gymyouth\.org\/geo-map<\/loc>/);
    // Standalone chapter atlas page is listed only for chapters with a
    // hardcoded config AND a published geo map (mock: ca yes, in no config).
    assert.match(sitemapBody, /<loc>https:\/\/i-gymyouth\.org\/ca\/geological-sites<\/loc>/);
    assert.doesNotMatch(sitemapBody, /<loc>https:\/\/i-gymyouth\.org\/in\/geological-sites<\/loc>/);
    assert.match(sitemapBody, /<loc>https:\/\/i-gymyouth\.org\/members\/in-aarav-sharma<\/loc>/);
    assert.match(sitemapBody, /<loc>https:\/\/i-gymyouth\.org\/events\/past\/igym-2026<\/loc>/);

    // 8a. SSR home + about render live data (moved from prerendered-file
    // assertions when both pages converted to SSR).
    const homeRes = await worker.fetch("http://igymweb.local/");
    assert.equal(homeRes.status, 200);
    assert.match(homeRes.headers.get("cache-control") || "", /s-maxage=300/);
    const homeHtml = await homeRes.text();
    assert.doesNotMatch(homeHtml, /Welcome to Firebase Hosting/);
    assert.match(homeHtml, /https:\/\/geohive\.i-gymyouth\.org/);
    assert.match(homeHtml, /<link rel="canonical" href="[^"]+"/);
    assert.match(homeHtml, /property="og:title"/);
    assert.match(homeHtml, /property="og:description"/);
    assert.match(homeHtml, /property="og:url"/);
    assert.match(homeHtml, /property="og:type" content="website"/);
    assert.match(homeHtml, /name="twitter:card"/);
    assert.match(homeHtml, /<button type="button" class="nav-toggle" aria-expanded="false" aria-controls="primary-nav"/);
    assert.match(homeHtml, /href="\/privacy"/);
    assert.match(homeHtml, /Mock banner announcement/);
    // CSP: no 'unsafe-inline' for scripts; every remaining inline executable
    // script hash must be pinned in the header policy.
    const homeCsp = homeRes.headers.get("content-security-policy") || "";
    assert.doesNotMatch(homeCsp, /script-src[^;]*'unsafe-inline'/);
    const inlineBodies = [
      ...homeHtml.matchAll(/<script(?![^>]*\bsrc=)(?![^>]*application\/json)[^>]*>([\s\S]*?)<\/script>/g),
    ].map((m) => m[1]);
    for (const body of inlineBodies) {
      const hash = createHash("sha256").update(body).digest("base64");
      assert.ok(homeCsp.includes(`'sha256-${hash}'`), `unpinned inline script hash sha256-${hash}`);
    }
    assert.match(homeHtml, /https:\/\/links\.i-gymyouth\.org/);
    assert.doesNotMatch(homeHtml, /maplibre-gl\.css/);
    assert.doesNotMatch(homeHtml, /alt="IGYM gallery photo"/);
    // Mock fixture totals 2 members: the <10 counter branch must render the
    // exact count "2" (no suffix), never a misleading "0+".
    assert.match(homeHtml, /data-count="2"[^>]*>2<\/strong>/);
    // Global GeoMap section: Canada sites are included via the merged feed
    // even though /ca itself keeps the bespoke atlas.
    assert.match(homeHtml, /id="global-geo-map"/);
    assert.match(homeHtml, /Burgess Shale/);
    assert.match(homeHtml, /Nagpur Site/);
    assert.match(homeHtml, /href="\/geo-map"/);
    // Discovery is via the navbar Geo Map link (and footer), not an embed link.
    assert.match(homeHtml, /href="\/geo-map"[^>]*>\s*Geo Map\s*<\/a>/);
    assert.doesNotMatch(homeHtml, /Open the standalone Global Geo Map/);

    // Standalone /geo-map page: same global engine, chapter preselect via query.
    const geoMapPageRes = await worker.fetch("http://igymweb.local/geo-map");
    assert.equal(geoMapPageRes.status, 200);
    const geoMapPageHtml = await geoMapPageRes.text();
    assert.match(geoMapPageHtml, /id="global-geo-map"/);
    assert.match(geoMapPageHtml, /Burgess Shale/);
    assert.doesNotMatch(geoMapPageHtml, /Open the standalone Global Geo Map/);
    // Standalone page provides its own H1 header; the component heading block
    // (eyebrow/title) is suppressed there so nothing duplicates/cuts through.
    assert.doesNotMatch(geoMapPageHtml, /All chapter geo maps/);
    // ?chapter= preselect is client-side (pathname-only edge cache), so the
    // SSR response is param-independent; assert the page serves identically.
    const geoMapChapterRes = await worker.fetch("http://igymweb.local/geo-map?chapter=in");
    assert.equal(geoMapChapterRes.status, 200);
    assert.match(await geoMapChapterRes.text(), /Nagpur Site/);

    // Standalone per-chapter atlas page: mock Canada has a published geo_map
    // plus a hardcoded config, so /ca/geological-sites renders the common
    // engine in standalone mode WITH the bespoke chrome restored (hero,
    // highlights, footer, tuned-projection HUD label, URL-encoded client
    // config pointing at the admin-1 basemap asset).
    const caAtlasRes = await worker.fetch("http://igymweb.local/ca/geological-sites");
    assert.equal(caAtlasRes.status, 200);
    assert.match(caAtlasRes.headers.get("cache-control") || "", /s-maxage=300/);
    const caAtlasHtml = await caAtlasRes.text();
    assert.match(caAtlasHtml, /id="geo-map"/);
    assert.match(caAtlasHtml, /id="hero"/);
    assert.match(caAtlasHtml, /Geological Sites of Canada/);
    assert.match(caAtlasHtml, /id="stat-provs"/);
    assert.match(caAtlasHtml, /id="stat-oldest"/);
    assert.match(caAtlasHtml, /Lambert conformal conic/);
    assert.match(caAtlasHtml, /data-geomap-config="[^"]*%2Fgeomaps%2Fca-basemap\.json[^"]*"/);
    assert.match(caAtlasHtml, /geoConicConformal/);
    assert.match(caAtlasHtml, /id="highlights"/);
    assert.match(caAtlasHtml, /Torngat Mountains/);
    assert.match(caAtlasHtml, /data-goto="torngat-mountains"/);
    assert.match(caAtlasHtml, /id="to-top"/);
    assert.match(caAtlasHtml, /Burgess Shale/);
    // Chapters without a hardcoded config get no standalone atlas page (and
    // no client config on their chapter-page embed), even with a geo map.
    const inAtlasRes = await worker.fetch("http://igymweb.local/in/geological-sites");
    assert.equal(inAtlasRes.status, 404);
    // Configured chapter without a published geo map (mock has no lk row):
    // a real 404, never a phantom atlas.
    const lkAtlasRes = await worker.fetch("http://igymweb.local/lk/geological-sites");
    assert.equal(lkAtlasRes.status, 404);
    assert.doesNotMatch(inHtml, /data-geomap-config="[^"]+[a-z]/);
    // Home entry scripts must dynamically reference the split globe chunk.
    const homeEntryScripts = [...new Set(homeHtml.match(/\/_astro\/[^"'\s)>]+\.js/g) ?? [])];
    assert.ok(homeEntryScripts.length >= 1, "Expected module script entry on SSR home");
    const homeContents = homeEntryScripts.map((src) =>
      fs.readFileSync(path.join(clientDir, src.replace(/^\//, "")), "utf8"),
    );
    const homeGlobeChunks = fs
      .readdirSync(path.join(clientDir, "_astro"))
      .filter((file) => /^chapter-globe[.-][^/\\]+\.js$/.test(file));
    assert.ok(
      homeContents.some((c) => homeGlobeChunks.some((chunk) => c.includes(chunk))),
      "Expected home entry script to dynamically reference split chapter-globe chunk",
    );

    const aboutRes = await worker.fetch("http://igymweb.local/about/");
    assert.equal(aboutRes.status, 200);
    assert.match(aboutRes.headers.get("cache-control") || "", /s-maxage=300/);
    const aboutHtml = await aboutRes.text();
    assert.doesNotMatch(aboutHtml, /timeline-year/);
    assert.match(aboutHtml, /About IGYM|Grounded in Science/);
    assert.match(aboutHtml, /<strong>2<\/strong> members/);

    const aboutPreviewToken = mintPreviewToken("about");
    const aboutPreviewRes = await worker.fetch(
      `http://igymweb.local/about/?preview=${encodeURIComponent(aboutPreviewToken)}`,
    );
    assert.equal(aboutPreviewRes.status, 200);
    assert.match(aboutPreviewRes.headers.get("cache-control") || "", /private, no-store/);
    assert.match(await aboutPreviewRes.text(), /About Draft Probe/);

    const committeeRes = await worker.fetch("http://igymweb.local/i-gym-committee/");
    assert.equal(committeeRes.status, 200);
    assert.match(committeeRes.headers.get("cache-control") || "", /s-maxage=300/);
    const committeeHtml = await committeeRes.text();
    assert.match(committeeHtml, /Mock Mentor Person/);
    assert.match(committeeHtml, /Mock mentor biography paragraph/);
    assert.match(committeeHtml, /Mock traverse bio/);
    assert.doesNotMatch(committeeHtml, /alert\(1\)/);

    // 8aa. SSR /youth-leaders renders live GeoHive chapters (dialog roster,
    // country outline tiles) with s-maxage caching.
    const youthRes = await worker.fetch("http://igymweb.local/youth-leaders/");
    assert.equal(youthRes.status, 200);
    assert.match(youthRes.headers.get("cache-control") || "", /s-maxage=300/);
    const youthHtml = await youthRes.text();
    assert.match(youthHtml, /<dialog class="chapter-dialog"/);
    assert.match(youthHtml, /Maya Lin/);
    assert.match(youthHtml, /tile-map tile-context/);
    assert.match(youthHtml, /class="ctx-land" d="M[0-9]/);
    // Member bios are not shown on the Youth Leaders roster (they stay on
    // each leader's own /members/<slug> page).
    assert.doesNotMatch(youthHtml, /Mock youth leader bio/);
    assert.doesNotMatch(youthHtml, /class="member-bio"/);

    // 8c. Signed draft preview: a valid token for the slug renders the
    // draft privately (no edge-cache HIT, noindex); invalid or slug-mismatched
    // tokens are ignored and the draft stays hidden (404).
    const previewToken = mintPreviewToken("draft-page");
    const previewRes = await worker.fetch(
      `http://igymweb.local/p/draft-page?preview=${encodeURIComponent(previewToken)}`,
    );
    assert.equal(previewRes.status, 200);
    assert.match(previewRes.headers.get("cache-control") || "", /private, no-store/);
    assert.equal(previewRes.headers.get("x-robots-tag"), "noindex");
    assert.notEqual(previewRes.headers.get("x-edge-cache"), "HIT");
    const previewHtml = await previewRes.text();
    assert.match(previewHtml, /Draft Probe Page/);
    assert.match(previewHtml, /Draft secret body/);

    const badPreviewRes = await worker.fetch("http://igymweb.local/p/draft-page?preview=garbage-token");
    assert.equal(badPreviewRes.status, 404);

    const wrongSlugToken = mintPreviewToken("about");
    const wrongSlugRes = await worker.fetch(
      `http://igymweb.local/p/draft-page?preview=${encodeURIComponent(wrongSlugToken)}`,
    );
    assert.equal(wrongSlugRes.status, 404);

    // 9. GeoHive outage: memCache failures are not sticky, member lookups 404,
    // and already-cached pages keep serving from the edge cache.
    geoHiveDown = true;
    try {
      const downMemberRes = await worker.fetch("http://igymweb.local/members/in-brand-new-member");
      assert.equal(downMemberRes.status, 503);
      assert.equal(downMemberRes.headers.get("retry-after"), "60");
      const downEventsRes = await worker.fetch("http://igymweb.local/events?while=down");
      assert.equal(downEventsRes.status, 200);
      assert.equal(downEventsRes.headers.get("x-edge-cache"), "HIT");
      assert.match(await downEventsRes.text(), /I-GYM 2026 Global Townhall/);
    } finally {
      geoHiveDown = false;
    }
  } finally {
    if (worker) await worker.dispose();
    await new Promise((resolve) => mockServer.close(resolve));
    fs.rmSync(persistDir, { recursive: true, force: true });
  }
});
