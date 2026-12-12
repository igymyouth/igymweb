// Mirror of geohive/src/lib/preview.ts verification (HMAC-signed draft
// preview tokens minted by GeoHive's POST /api/cms/preview-token). Keep the
// token format and algorithm in sync with the geohive copy.

export interface PreviewClaims {
  kind: "preview";
  slug: string;
  exp: number;
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function base64UrlToBytes(str: string): Uint8Array {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (str.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function verifyPreviewToken(
  runtimeEnv: Record<string, unknown> | undefined,
  token: string,
  expectedSlug?: string,
): Promise<PreviewClaims | null> {
  const secret =
    runtimeEnv && typeof runtimeEnv.PREVIEW_SIGNING_SECRET === "string"
      ? runtimeEnv.PREVIEW_SIGNING_SECRET.trim()
      : "";
  if (secret.length < 16 || !token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;
  try {
    const key = await crypto.subtle.importKey(
      "raw",
      encoder.encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"],
    );
    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      base64UrlToBytes(sig) as BufferSource,
      encoder.encode(body),
    );
    if (!valid) return null;
    const claims = JSON.parse(decoder.decode(base64UrlToBytes(body))) as PreviewClaims;
    if (claims.kind !== "preview" || typeof claims.slug !== "string" || !claims.slug) return null;
    if (typeof claims.exp !== "number" || claims.exp < Math.floor(Date.now() / 1000)) return null;
    if (expectedSlug && claims.slug !== expectedSlug) return null;
    return claims;
  } catch {
    return null;
  }
}
