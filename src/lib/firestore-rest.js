import { createSign } from "node:crypto";
import fs from "node:fs";

const FIRESTORE_SCOPE = "https://www.googleapis.com/auth/datastore";
const DEFAULT_TOKEN_URI = "https://oauth2.googleapis.com/token";

/**
 * Decode a single Firestore REST typed value into a plain JavaScript value.
 * @param {Record<string, any> | undefined} value
 * @returns {any}
 */
export function decodeFirestoreValue(value) {
  if (!value || typeof value !== "object") return undefined;
  if ("nullValue" in value) return null;
  if ("booleanValue" in value) return Boolean(value.booleanValue);
  if ("integerValue" in value) return Number(value.integerValue);
  if ("doubleValue" in value) return Number(value.doubleValue);
  if ("stringValue" in value) return String(value.stringValue);
  if ("timestampValue" in value) return String(value.timestampValue);
  if ("arrayValue" in value) {
    const items = Array.isArray(value.arrayValue?.values) ? value.arrayValue.values : [];
    return items.map((item) => decodeFirestoreValue(item));
  }
  if ("mapValue" in value) {
    return decodeFirestoreFields(value.mapValue?.fields);
  }
  return undefined;
}

/**
 * Decode a Firestore REST fields map into a plain key-value object.
 * @param {Record<string, any> | undefined} fields
 * @returns {Record<string, any>}
 */
export function decodeFirestoreFields(fields) {
  /** @type {Record<string, any>} */
  const out = {};
  if (!fields || typeof fields !== "object") return out;
  for (const [key, val] of Object.entries(fields)) {
    out[key] = decodeFirestoreValue(val);
  }
  return out;
}

/**
 * Convert a Firestore REST document resource into { id, data }.
 * @param {{ name?: string, fields?: Record<string, any> }} doc
 * @returns {{ id: string, data: Record<string, any> }}
 */
export function decodeFirestoreDocument(doc) {
  const fullName = typeof doc.name === "string" ? doc.name : "";
  const id = fullName.split("/").pop() || fullName;
  return {
    id,
    data: decodeFirestoreFields(doc.fields),
  };
}

/**
 * Resolve a GCP Service Account JSON payload from a raw JSON string or file path.
 * @param {string} input
 * @returns {{ project_id: string, client_email: string, private_key: string, token_uri?: string }}
 */
export function parseServiceAccount(input) {
  const trimmed = input.trim();
  const raw = trimmed.startsWith("{") ? trimmed : fs.readFileSync(trimmed, "utf8");
  const parsed = JSON.parse(raw);
  if (!parsed?.project_id || !parsed?.client_email || !parsed?.private_key) {
    throw new Error("Invalid service account JSON: expected project_id, client_email, and private_key");
  }
  return parsed;
}

/**
 * Build and sign an RS256 OAuth2 JWT assertion for Google APIs.
 * @param {{ client_email: string, private_key: string, token_uri?: string }} sa
 * @param {number} [nowSeconds]
 * @returns {string}
 */
export function createServiceAccountJwt(sa, nowSeconds = Math.floor(Date.now() / 1000)) {
  const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
  const claimSet = Buffer.from(
    JSON.stringify({
      iss: sa.client_email,
      scope: FIRESTORE_SCOPE,
      aud: sa.token_uri || DEFAULT_TOKEN_URI,
      iat: nowSeconds,
      exp: nowSeconds + 3600,
    }),
  ).toString("base64url");

  const unsigned = `${header}.${claimSet}`;
  const signer = createSign("RSA-SHA256");
  signer.update(unsigned);
  signer.end();
  const signature = signer.sign(sa.private_key).toString("base64url");
  return `${unsigned}.${signature}`;
}

/**
 * Exchange a Service Account JSON credential for a short-lived Google OAuth2 access token.
 * @param {{ client_email: string, private_key: string, token_uri?: string }} sa
 * @returns {Promise<string>}
 */
async function getServiceAccountAccessToken(sa) {
  const tokenUri = sa.token_uri || DEFAULT_TOKEN_URI;
  const assertion = createServiceAccountJwt(sa);

  const response = await fetch(tokenUri, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Service account OAuth token exchange failed (${response.status}): ${body}`);
  }

  const data = /** @type {{ access_token?: string }} */ (await response.json());
  if (!data.access_token) {
    throw new Error("Service account OAuth response omitted access_token");
  }
  return data.access_token;
}

/**
 * Fetch all documents in a top-level Firestore collection using Service Account credentials.
 * @param {string} serviceAccountInput
 * @param {string} collectionName
 * @returns {Promise<Array<{ id: string, data: Record<string, any> }>>}
 */
export async function fetchCollectionWithServiceAccount(serviceAccountInput, collectionName) {
  const sa = parseServiceAccount(serviceAccountInput);
  const accessToken = await getServiceAccountAccessToken(sa);
  /** @type {Array<{ id: string, data: Record<string, any> }>} */
  const docs = [];
  let pageToken = "";

  do {
    const url = new URL(
      `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(sa.project_id)}/databases/(default)/documents/${encodeURIComponent(collectionName)}`,
    );
    url.searchParams.set("pageSize", "300");
    if (pageToken) url.searchParams.set("pageToken", pageToken);

    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Firestore REST query for "${collectionName}" failed (${response.status}): ${body}`);
    }

    const payload = /** @type {{ documents?: Array<{ name?: string, fields?: Record<string, any> }>, nextPageToken?: string }} */ (
      await response.json()
    );
    for (const doc of payload.documents ?? []) {
      docs.push(decodeFirestoreDocument(doc));
    }
    pageToken = payload.nextPageToken ?? "";
  } while (pageToken);

  return docs;
}
