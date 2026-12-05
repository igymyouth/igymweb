import { collection, getDocs } from "firebase/firestore";
import { db } from "./firebase.js";
import { fetchCollectionWithServiceAccount } from "./firestore-rest.js";
import { memberDetails } from "../data/member-details.js";

export interface ChapterMember {
  name: string;
  role?: string;
  institution?: string;
  bio?: string;
  photo?: string;
}

export type MemberExtra = Omit<ChapterMember, "name">;

export interface ChapterCustomLink {
  label: string;
  href: string;
  primary?: boolean;
  download?: string;
  external?: boolean;
}

export interface ChapterCustomContent {
  eyebrow: string;
  title: string;
  description?: string;
  embedUrl?: string;
  embedTitle?: string;
  links?: ChapterCustomLink[];
}

export interface Chapter {
  id: string;
  name: string;
  flag: string;
  code: string | null;
  lat: number | null;
  lng: number | null;
  members: ChapterMember[];
  custom?: ChapterCustomContent;
}

const REGIONAL_INDICATOR_START = 0x1f1e6;
const REGIONAL_INDICATOR_END = 0x1f1ff;

/** Country-specific custom sections keyed by lowercase ISO 3166-1 alpha-2 code. */
const CHAPTER_CUSTOM_CONTENT: Record<string, ChapterCustomContent> = {
  ca: {
    eyebrow: "Chapter showcase",
    title: "Geological Sites of Canada",
    description:
      "An interactive atlas built by the I-GYM Canadian Chapter featuring 73 fossil sites, rock and mineral localities, landforms, and museums across all 13 provinces and territories.",
    embedUrl: "/ca/geological-sites-of-canada.html",
    embedTitle: "Geological Sites of Canada — I-GYM Canadian Chapter",
    links: [
      {
        label: "Open full-screen",
        href: "/ca/geological-sites-of-canada.html",
        primary: true,
        external: true,
      },
      {
        label: "Download CSV",
        href: "/ca/geological-sites-of-canada.csv",
        download: "geological-sites-of-canada.csv",
      },
      {
        label: "Photo credits",
        href: "/ca/photo-credits.txt",
        external: true,
      },
    ],
  },
};

const CANADA_FALLBACK: Chapter = {
  id: "canada",
  name: "Canada",
  flag: "🇨🇦",
  code: "ca",
  lat: 56.1304,
  lng: -106.3468,
  members: [],
};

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

/** CDN SVG flag image URL for a lowercase ISO 3166-1 alpha-2 country code. */
export function flagSrc(code: string): string {
  return `https://cdn.jsdelivr.net/gh/lipis/flag-icons@7.2.3/flags/4x3/${code}.svg`;
}

/** First and last initials of a member's name for avatar placeholders. */
export function initials(name: string): string {
  return String(name)
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .filter((_, i, a) => i === 0 || i === a.length - 1)
    .join("")
    .toUpperCase();
}

/** Merge optional member profile extras from src/data/member-details.js onto chapter members. */
export function enrichChapterMembers(chapterName: string, members: ChapterMember[]): ChapterMember[] {
  const chapterExtras = memberDetails[chapterName] ?? {};
  return members.map((m) => ({ ...m, ...(chapterExtras[m.name] ?? {}) }));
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

function toChapter(id: string, data: Record<string, unknown>): Chapter {
  const flag = typeof data.flag === "string" ? data.flag : "";
  const explicitCode =
    typeof data.code === "string" && /^[a-z]{2}$/i.test(data.code.trim())
      ? data.code.trim().toLowerCase()
      : null;
  const code = explicitCode ?? flagToIsoCode(flag);
  const rawMembers = Array.isArray(data.memberList) ? data.memberList : [];

  return {
    id,
    name: typeof data.name === "string" ? data.name : id,
    flag,
    code,
    lat: typeof data.lat === "number" ? data.lat : null,
    lng: typeof data.lng === "number" ? data.lng : null,
    members: rawMembers
      .map(normalizeMember)
      .filter((m): m is ChapterMember => m !== null),
    custom: code ? CHAPTER_CUSTOM_CONTENT[code] : undefined,
  };
}

/**
 * Fetch all I-GYM chapters from Firestore with normalized ISO codes, member lists, and custom chapter sections.
 * Uses Service Account credentials in CI when FIREBASE_SERVICE_ACCOUNT or GOOGLE_APPLICATION_CREDENTIALS is set.
 */
export async function getChapters(): Promise<Chapter[]> {
  const saInput =
    process.env.FIREBASE_SERVICE_ACCOUNT?.trim() ||
    process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim();

  const rawDocs = saInput
    ? await fetchCollectionWithServiceAccount(saInput, "Chapters")
    : (await getDocs(collection(db, "Chapters"))).docs.map((doc) => ({
        id: doc.id,
        data: doc.data() as Record<string, unknown>,
      }));

  const chapters: Chapter[] = rawDocs.map((doc) => toChapter(doc.id, doc.data));

  if (!chapters.some((c) => c.code === "ca")) {
    chapters.push({
      ...CANADA_FALLBACK,
      custom: CHAPTER_CUSTOM_CONTENT.ca,
    });
  }

  return chapters.sort((a, b) => a.name.localeCompare(b.name));
}
