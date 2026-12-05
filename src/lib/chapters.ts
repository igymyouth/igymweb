import { collection, getDocs } from "firebase/firestore";
import { db } from "./firebase.js";

export interface ChapterMember {
  name: string;
  bio?: string;
}

export interface Chapter {
  id: string;
  name: string;
  flag: string;
  code: string | null;
  lat: number | null;
  lng: number | null;
  members: ChapterMember[];
}

const REGIONAL_INDICATOR_START = 0x1f1e6;
const REGIONAL_INDICATOR_END = 0x1f1ff;

/** Convert a two-character regional indicator flag emoji to a lowercase ISO 3166-1 alpha-2 code. */
export function flagToIsoCode(flag?: string): string | null {
  if (!flag) return null;
  const indicators = Array.from(flag.trim())
    .map((ch) => ch.codePointAt(0) ?? 0)
    .filter((cp) => cp >= REGIONAL_INDICATOR_START && cp <= REGIONAL_INDICATOR_END);

  if (indicators.length !== 2) return null;

  return indicators
    .map((cp) => String.fromCharCode(cp - REGIONAL_INDICATOR_START + 97))
    .join("");
}

/** Format decimal latitude/longitude into a compact field-tag coordinate string. */
export function formatCoordinates(lat: number, lng: number): string {
  const latDir = lat >= 0 ? "N" : "S";
  const lngDir = lng >= 0 ? "E" : "W";
  return `${Math.abs(lat).toFixed(2)}° ${latDir}, ${Math.abs(lng).toFixed(2)}° ${lngDir}`;
}

function normalizeMember(entry: unknown): ChapterMember | null {
  if (typeof entry === "string" && entry.trim()) {
    return { name: entry.trim() };
  }
  if (entry && typeof entry === "object" && "name" in entry && typeof entry.name === "string") {
    const bio = "bio" in entry && typeof entry.bio === "string" ? entry.bio : undefined;
    return { name: entry.name, bio };
  }
  return null;
}

const CANADA_FALLBACK: Chapter = {
  id: "canada",
  name: "Canada",
  flag: "🇨🇦",
  code: "ca",
  lat: 56.1304,
  lng: -106.3468,
  members: [],
};

/** Fetch all I-GYM chapters from Firestore with normalized ISO codes and member lists. */
export async function getChapters(): Promise<Chapter[]> {
  const snapshot = await getDocs(collection(db, "Chapters"));

  const chapters: Chapter[] = snapshot.docs.map((doc) => {
    const data = doc.data();
    const flag = typeof data.flag === "string" ? data.flag : "";
    const explicitCode =
      typeof data.code === "string" && /^[a-z]{2}$/i.test(data.code.trim())
        ? data.code.trim().toLowerCase()
        : null;
    const rawMembers = Array.isArray(data.memberList) ? data.memberList : [];

    return {
      id: doc.id,
      name: typeof data.name === "string" ? data.name : doc.id,
      flag,
      code: explicitCode ?? flagToIsoCode(flag),
      lat: typeof data.lat === "number" ? data.lat : null,
      lng: typeof data.lng === "number" ? data.lng : null,
      members: rawMembers
        .map(normalizeMember)
        .filter((m): m is ChapterMember => m !== null),
    };
  });

  if (!chapters.some((c) => c.code === "ca")) {
    chapters.push(CANADA_FALLBACK);
  }

  return chapters.sort((a, b) => a.name.localeCompare(b.name));
}
