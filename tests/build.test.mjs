import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, createVerify } from "node:crypto";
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

test("root split-license files exist verbatim for code (GPLv3) and content (CC BY-SA 4.0)", () => {
  assert.equal(fs.existsSync(path.join(root, "LICENSE")), false, "Legacy single LICENSE file should be replaced");
  const codeLicense = fs.readFileSync(path.join(root, "LICENSE-CODE"), "utf8");
  const contentLicense = fs.readFileSync(path.join(root, "LICENSE-CONTENT"), "utf8");
  assert.match(codeLicense, /GNU GENERAL PUBLIC LICENSE[\s\S]*Version 3, 29 June 2007/);
  assert.match(contentLicense, /^Attribution-ShareAlike 4\.0 International/);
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
    "privacy/index.html",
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
    "privacy/index.html",
    "ca/index.html",
  ];

  const indexHtml = readDist("index.html");
  assert.doesNotMatch(indexHtml, /alt="IGYM gallery photo"/);
  assert.match(indexHtml, /<button type="button" class="nav-toggle" aria-expanded="false" aria-controls="primary-nav"/);
  assert.match(indexHtml, /href="\/privacy"/);
  assert.match(indexHtml, /https:\/\/www\.gnu\.org\/licenses\/gpl-3\.0\.html/);
  assert.match(indexHtml, /https:\/\/creativecommons\.org\/licenses\/by-sa\/4\.0\//);
  assert.doesNotMatch(indexHtml, /maplibre-gl\.css/);

  const youthHtml = readDist("youth-leaders/index.html");
  assert.match(youthHtml, /<dialog class="chapter-dialog"/);

  const aboutHtml = readDist("about/index.html");
  assert.doesNotMatch(aboutHtml, /timeline-year/);

  const getInvolvedHtml = readDist("get-involved/index.html");
  assert.doesNotMatch(getInvolvedHtml, /path-id|Welcome to/);
  assert.match(getInvolvedHtml, /igymyouth@gmail\.com/);
  assert.match(getInvolvedHtml, /<input[^>]*id="phone"[^>]*name="phone"[^>]*type="tel"[^>]*required/);
  assert.match(getInvolvedHtml, /id="phone-error"/);
  assert.match(getInvolvedHtml, /href="\/privacy"/);

  const privacyHtml = readDist("privacy/index.html");
  assert.match(privacyHtml, /Privacy Policy/);
  assert.match(privacyHtml, /Cloudflare Web Analytics/);
  assert.match(privacyHtml, /igymyouth@gmail\.com/);
  assert.doesNotMatch(privacyHtml, /\w<a\b/, "Expected whitespace before inline links on /privacy");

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
  const entryScripts = [...new Set(indexHtml.match(/\/_astro\/[^"'\s)>]+\.js/g) ?? [])];
  assert.ok(entryScripts.length >= 1, "Expected module script entry on index.html");

  const contents = entryScripts.map((src) => fs.readFileSync(path.join(distDir, src.replace(/^\//, "")), "utf8"));
  const globeChunks = fs
    .readdirSync(path.join(distDir, "_astro"))
    .filter((file) => /^chapter-globe[.-][^/\\]+\.js$/.test(file));
  assert.ok(globeChunks.length >= 1, "Expected split chapter-globe chunk inside dist/_astro/");
  assert.ok(
    contents.some((c) => globeChunks.some((chunk) => c.includes(chunk))),
    "Expected index.html entry script to dynamically reference split chapter-globe chunk",
  );
  for (const content of contents) {
    assert.doesNotMatch(content, /Natural Earth/, "chapter-globe should not be statically inlined in entry chunk");
  }
});

test("firebase.json security headers and firestore.rules stay aligned with app routes and forms", () => {
  const firebaseCfg = JSON.parse(fs.readFileSync(path.join(root, "firebase.json"), "utf8"));
  assert.equal(firebaseCfg.firestore?.rules, "firestore.rules");

  const globalHeaderRule = firebaseCfg.hosting?.headers?.find((h) => h.source === "**");
  assert.ok(globalHeaderRule, "Expected global hosting headers rule in firebase.json");
  const headerMap = Object.fromEntries(globalHeaderRule.headers.map((h) => [h.key, h.value]));

  assert.equal(headerMap["X-Content-Type-Options"], "nosniff");
  assert.equal(headerMap["X-Frame-Options"], "SAMEORIGIN");
  assert.ok(headerMap["Referrer-Policy"], "Expected Referrer-Policy header");
  assert.ok(headerMap["Permissions-Policy"], "Expected Permissions-Policy header");
  assert.match(headerMap["Content-Security-Policy"] ?? "", /frame-ancestors 'self'/);
  assert.match(headerMap["Content-Security-Policy"] ?? "", /worker-src 'self' blob:/);
  assert.match(headerMap["Content-Security-Policy"] ?? "", /https:\/\/static\.cloudflareinsights\.com/);
  assert.match(headerMap["Content-Security-Policy"] ?? "", /https:\/\/cloudflareinsights\.com/);
  assert.equal(headerMap["Cache-Control"], "no-cache");

  const astroAssetRule = firebaseCfg.hosting?.headers?.find((h) => h.source === "/_astro/**");
  assert.equal(
    astroAssetRule?.headers?.find((h) => h.key === "Cache-Control")?.value,
    "public, max-age=31536000, immutable",
  );
  const caPhotosRule = firebaseCfg.hosting?.headers?.find((h) => h.source === "/ca/photos/**");
  assert.equal(caPhotosRule?.headers?.find((h) => h.key === "Cache-Control")?.value, "public, max-age=86400");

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
