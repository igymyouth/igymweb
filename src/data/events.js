// Shared event data for the Events pages.

// Past events — newest first. Shown on /events/past.
// Add `href` to link an entry to its own write-up page.
export const past = [
  { date: "July 2026", title: "I-GYM'26", location: "Bangalore, India", href: "/events/past/igym-2026" },
  { date: "July 2025", title: "I-GYM'25", location: "Bangalore, India", href: "/events/past/igym-2025" },
];

// Outreach initiatives — newest first. Shown on /events/outreach.
// Each entry is a short story. Photos live in src/media/events/<folder>/ and
// are referenced by file name; `layout` is "lead" (large, top), "tall"
// (portrait) or "wide" (landscape).
export const outreach = [
  {
    id: "apurva-patil-jalgaon",
    title: "Bringing Earth Science to Rural Communities",
    leader: "Apurva Patil",
    country: "India",
    location: "Jalgaon district, Maharashtra",
    partner: "Vachan Katta, Maay Mati Foundation",
    villages: "Awar, Dhamangaon and Turkheda",
    lede: "Taking Earth Science beyond classrooms, I-GYM Youth Leader Apurva Patil conceptualised and organised an educational outreach initiative through Vachan Katta, a community learning program of the Maay Mati Foundation in Jalgaon district, Maharashtra.",
    paragraphs: [
      "Implemented across three villages — Awar, Dhamangaon and Turkheda — the initiative introduces children to Earth Science through storytelling, interactive discussions, observation and hands-on activities.",
      "Moving beyond conventional textbook-based learning, children explored geological and environmental concepts by creating models, including volcanoes and renewable energy systems, using their understanding of the topics discussed. An innovative globe made from an earthen pot also served as a creative teaching resource.",
      "Through this initiative, Apurva demonstrates how community-based learning spaces and locally available resources can make Earth Science more accessible, engaging and inclusive, particularly for children in rural communities.",
    ],
    closing: "An inspiring example of how I-GYM Youth Leaders are translating their passion for Earth Science into meaningful educational outreach at the grassroots level.",
    folder: "outreach-1",
    images: [
      { file: "reading-session.jpeg", layout: "lead", alt: "Children seated on a mat in a Vachan Katta community library while facilitators share a picture book.", caption: "A storytelling session in a Vachan Katta community library." },
      { file: "globe-discussion.jpeg", layout: "tall", alt: "A facilitator speaks to children seated in a circle around a hand-painted globe.", caption: "Exploring the Earth with the earthen-pot globe." },
      { file: "discussion-circle.jpeg", layout: "tall", alt: "Children and facilitators seated in a circle on a mat, in discussion.", caption: "Interactive discussions in small groups." },
      { file: "volcano-model.jpeg", layout: "tall", alt: "A clay volcano model with red lava streams painted down its sides.", caption: "A volcano model made by the children." },
      { file: "earthen-pot-globe.jpeg", layout: "wide", alt: "An earthen pot painted as a globe, showing the continents and oceans.", caption: "A globe made from an earthen pot, used as a teaching resource." },
      { file: "renewable-energy-model.jpeg", layout: "wide", alt: "A cardboard and soil model of a landscape with a wind turbine and a small house.", caption: "A renewable energy model with a wind turbine." },
    ],
  },
];
