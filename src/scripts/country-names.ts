// Shared by the homepage globe and the Youth Leaders page: how a chapter name
// (as stored in Firestore) maps onto a Natural Earth country in countries.geojson.

// Chapter names that differ from the Natural Earth "name"/"admin" properties
export const NAME_ALIASES: Record<string, string> = {
  usa: "United States of America",
  "united states": "United States of America",
  us: "United States of America",
  uk: "United Kingdom",
  "great britain": "United Kingdom",
  korea: "South Korea",
  "republic of korea": "South Korea",
  "czech republic": "Czechia",
};

export const normName = (s: string) => s.trim().toLowerCase();

/** The Natural Earth name to look for, lower-cased. */
export const countryKey = (chapterName: string) =>
  normName(NAME_ALIASES[normName(chapterName)] ?? chapterName);
