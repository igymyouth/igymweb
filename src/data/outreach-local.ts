// Outreach stories kept in the site itself. They show on /events/outreach
// until GeoHive has a story with the same slug; then the GeoHive one is used.
// Photos are hosted in GeoHive B2 and listed in src/data/outreach-media.json
// (keyed by the former src/media/events/<folder>/<file> path).
import type { GeoHiveOutreachImage, GeoHiveOutreachItem } from "../lib/geohive";
import outreachMedia from "./outreach-media.json";

type LocalImage = Omit<GeoHiveOutreachImage, "url"> & { file: string };
type LocalStory = Omit<GeoHiveOutreachItem, "images"> & { images: LocalImage[] };

const stories: LocalStory[] = [
  {
    "id": "apurva-patil-jalgaon",
    "slug": "apurva-patil-jalgaon",
    "chapter_code": "in",
    "title": "Bringing Earth Science to Rural Communities",
    "summary": "Taking Earth Science beyond classrooms, I-GYM Youth Leader Apurva Patil conceptualised and organised an educational outreach initiative through Vachan Katta, a community learning program of the Maay Mati Foundation in Jalgaon district, Maharashtra.",
    "date_label": "",
    "event_url": "",
    "kicker": "India · Jalgaon district, Maharashtra",
    "byline_text": "An I-GYM outreach initiative by Youth Leader",
    "byline_name": "Apurva Patil",
    "lede": "Taking Earth Science beyond classrooms, I-GYM Youth Leader Apurva Patil conceptualised and organised an educational outreach initiative through Vachan Katta, a community learning program of the Maay Mati Foundation in Jalgaon district, Maharashtra.",
    "body_md": "Implemented across three villages — Awar, Dhamangaon and Turkheda — the initiative introduces children to Earth Science through storytelling, interactive discussions, observation and hands-on activities.\n\nMoving beyond conventional textbook-based learning, children explored geological and environmental concepts by creating models, including volcanoes and renewable energy systems, using their understanding of the topics discussed. An innovative globe made from an earthen pot also served as a creative teaching resource.\n\nThrough this initiative, Apurva demonstrates how community-based learning spaces and locally available resources can make Earth Science more accessible, engaging and inclusive, particularly for children in rural communities.",
    "facts": [
      {
        "label": "Youth Leader",
        "value": "Apurva Patil"
      },
      {
        "label": "Partner",
        "value": "Vachan Katta, Maay Mati Foundation"
      },
      {
        "label": "Villages",
        "value": "Awar, Dhamangaon and Turkheda"
      },
      {
        "label": "Region",
        "value": "Jalgaon district, Maharashtra, India"
      }
    ],
    "closing": "An inspiring example of how I-GYM Youth Leaders are translating their passion for Earth Science into meaningful educational outreach at the grassroots level.",
    "images": [
      {
        "file": "outreach-1/reading-session.jpeg",
        "layout": "lead",
        "alt": "Children seated on a mat in a Vachan Katta community library while facilitators share a picture book.",
        "caption": "A storytelling session in a Vachan Katta community library."
      },
      {
        "file": "outreach-1/globe-discussion.jpeg",
        "layout": "tall",
        "alt": "A facilitator speaks to children seated in a circle around a hand-painted globe.",
        "caption": "Exploring the Earth with the earthen-pot globe."
      },
      {
        "file": "outreach-1/discussion-circle.jpeg",
        "layout": "tall",
        "alt": "Children and facilitators seated in a circle on a mat, in discussion.",
        "caption": "Interactive discussions in small groups."
      },
      {
        "file": "outreach-1/volcano-model.jpeg",
        "layout": "tall",
        "alt": "A clay volcano model with red lava streams painted down its sides.",
        "caption": "A volcano model made by the children."
      },
      {
        "file": "outreach-1/earthen-pot-globe.jpeg",
        "layout": "wide",
        "alt": "An earthen pot painted as a globe, showing the continents and oceans.",
        "caption": "A globe made from an earthen pot, used as a teaching resource."
      },
      {
        "file": "outreach-1/renewable-energy-model.jpeg",
        "layout": "wide",
        "alt": "A cardboard and soil model of a landscape with a wind turbine and a small house.",
        "caption": "A renewable energy model with a wind turbine."
      }
    ]
  },
  {
    "id": "chitradurga-workshop-2026",
    "slug": "chitradurga-workshop-2026",
    "chapter_code": "in",
    "title": "Earth and Environmental Science Workshop, Chitradurga",
    "summary": "The International Geoscience Education Organisation (IGEO), in collaboration with GRAMA Chitradurga, successfully organised a three-day Earth and Environmental Science Workshop from 26 to 28 May 2026. Designed around experiential learning methodologies, the workshop aimed to nurture scientific curiosity and develop a deeper understanding of Geosciences through observation, questioning, experimentation and field-based learning.",
    "date_label": "26–28 May 2026",
    "event_url": "",
    "kicker": "India · Chitradurga, Karnataka · 26–28 May 2026",
    "byline_text": "Organised by IGEO in collaboration with",
    "byline_name": "GRAMA Chitradurga",
    "lede": "The International Geoscience Education Organisation (IGEO), in collaboration with GRAMA Chitradurga, successfully organised a three-day Earth and Environmental Science Workshop from 26 to 28 May 2026. Designed around experiential learning methodologies, the workshop aimed to nurture scientific curiosity and develop a deeper understanding of Geosciences through observation, questioning, experimentation and field-based learning.",
    "body_md": "The workshop was hosted by Dr. R. Shankar, Advisor, IGEO; Coordinator, International Earth Science Olympiad (IESO); Mentor, I-GYM. As the Coordinator of the International Geoscience Youth Movement (I-GYM), a flagship initiative of IGEO, Aswatha Biju actively participated in the program and oversaw the organisation and coordination of the program.\n\nA total of 23 students and teachers from Chitradurga participated in this intensive learning experience. The workshop followed a distinctive sequential approach that integrated field observations with hands-on experimentation. Participants were initially taken to geological field sites, where they were encouraged to observe their surroundings, identify geological features and formulate questions based on their observations. These field explorations were followed by experimental demonstrations and practical activities that enabled them to investigate and derive explanations for the questions raised. The participants subsequently revisited the same field sites, allowing them to connect their experimental findings with real-world geological observations and develop a more comprehensive understanding of the concepts.\n\nAs part of the concluding activities, participants were divided into five groups and encouraged to present their understanding of the Rock Cycle through five creative learning approaches: Story, Poster, Model, Puzzle and Prose. This activity provided an opportunity to translate scientific concepts into diverse forms of expression, reinforcing their understanding through creativity, collaboration and active participation.\n\nThe workshop offered a holistic experiential learning environment, moving beyond conventional classroom-based instruction and encouraging participants to learn through direct engagement with their surroundings.",
    "facts": [
      {
        "label": "Dates",
        "value": "26–28 May 2026"
      },
      {
        "label": "Organisers",
        "value": "IGEO, in collaboration with GRAMA Chitradurga"
      },
      {
        "label": "Hosted by",
        "value": "Dr. R. Shankar"
      },
      {
        "label": "I-GYM Coordinator",
        "value": "Aswatha Biju"
      },
      {
        "label": "Participants",
        "value": "23 students and teachers from Chitradurga"
      }
    ],
    "steps": [
      {
        "title": "Observe",
        "text": "Field visits to geological sites to observe, identify features and raise questions."
      },
      {
        "title": "Investigate",
        "text": "Experimental demonstrations and practical activities to explain what was observed."
      },
      {
        "title": "Revisit",
        "text": "A return to the same sites to connect experimental findings with the field."
      }
    ],
    "acknowledgements": [
      "We extend our sincere gratitude to Mr. D. M. Sridhar, President of GRAMA, and the entire GRAMA team for their excellent hospitality, seamless arrangements, and invaluable logistical and administrative support throughout the workshop.",
      "We also express our heartfelt gratitude to Mr. Nir Orion, Past Chair of IGEO, for his continued guidance, encouragement and professional support.",
      "Special appreciation is extended to Prayoga Institute of Education Research, Bengaluru, and Dr. Linto Alappat of Christ College, Kerala, along with all the geologists and professionals who generously supported the program by providing geological samples and sharing their expertise."
    ],
    "afterword": "The successful completion of this workshop was made possible through the collective efforts and contributions of everyone involved. It was a valuable learning experience that reinforced the importance of experiential, inquiry-based approaches in making Earth and Environmental Science more engaging, accessible and meaningful to young learners.",
    "images": [
      {
        "file": "outreach-2/chitradurga-16.jpeg",
        "layout": "lead",
        "alt": "Workshop participants with notebooks gathered at a rocky field site among boulders and trees.",
        "caption": "Participants at a geological field site."
      },
      {
        "file": "outreach-2/chitradurga-00.jpeg",
        "layout": "wide",
        "alt": "Participants with clipboards listen to a facilitator beside large granite boulders.",
        "caption": "Observing geological features in the field."
      },
      {
        "file": "outreach-2/chitradurga-10.jpeg",
        "layout": "wide",
        "alt": "Two participants examine a rock surface closely with a hand lens.",
        "caption": "Taking a closer look with a hand lens."
      },
      {
        "file": "outreach-2/chitradurga-11.jpeg",
        "layout": "wide",
        "alt": "Participants crowd around a table to watch an experiment with a beaker of water.",
        "caption": "An experimental demonstration."
      },
      {
        "file": "outreach-2/chitradurga-15.jpeg",
        "layout": "wide",
        "alt": "A mentor guides a group of students working with rock samples at a table.",
        "caption": "Working with rock samples."
      },
      {
        "file": "outreach-2/chitradurga-08.jpeg",
        "layout": "wide",
        "alt": "Students gathered around a tray of samples at a table during a practical activity.",
        "caption": "Hands-on practical activities."
      },
      {
        "file": "outreach-2/chitradurga-07.jpeg",
        "layout": "wide",
        "alt": "Participants record observations on worksheets at a rock face.",
        "caption": "Recording observations at the field site."
      },
      {
        "file": "outreach-2/chitradurga-06.jpeg",
        "layout": "wide",
        "alt": "A participant speaks from a lectern while others listen at a table.",
        "caption": "Groups presenting their work."
      },
      {
        "file": "outreach-2/chitradurga-19.jpeg",
        "layout": "wide",
        "alt": "Participants stand holding certificates alongside the organisers.",
        "caption": "Participants with their certificates."
      },
      {
        "file": "outreach-2/chitradurga-01.jpeg",
        "layout": "more",
        "alt": "A facilitator leans over a table to help a group of participants.",
        "caption": ""
      },
      {
        "file": "outreach-2/chitradurga-02.jpeg",
        "layout": "more",
        "alt": "A mentor and a facilitator talk with participants seated at tables.",
        "caption": ""
      },
      {
        "file": "outreach-2/chitradurga-03.jpeg",
        "layout": "more",
        "alt": "A mentor and a teacher stand beside participants working at a table.",
        "caption": ""
      },
      {
        "file": "outreach-2/chitradurga-04.jpeg",
        "layout": "more",
        "alt": "A facilitator works with a group of boys on a worksheet activity.",
        "caption": ""
      },
      {
        "file": "outreach-2/chitradurga-05.jpeg",
        "layout": "more",
        "alt": "Participants working at tables in the workshop hall.",
        "caption": ""
      },
      {
        "file": "outreach-2/chitradurga-09.jpeg",
        "layout": "more",
        "alt": "Participants and a teacher working together on worksheets.",
        "caption": ""
      },
      {
        "file": "outreach-2/chitradurga-12.jpeg",
        "layout": "more",
        "alt": "A group of participants working on worksheets at a round table.",
        "caption": ""
      },
      {
        "file": "outreach-2/chitradurga-13.jpeg",
        "layout": "more",
        "alt": "The workshop hall with groups of participants seated at tables.",
        "caption": ""
      },
      {
        "file": "outreach-2/chitradurga-14.jpeg",
        "layout": "more",
        "alt": "Participants discuss their work around a table.",
        "caption": ""
      },
      {
        "file": "outreach-2/chitradurga-17.jpeg",
        "layout": "more",
        "alt": "Students working in groups at tables in the workshop hall.",
        "caption": ""
      },
      {
        "file": "outreach-2/chitradurga-18.jpeg",
        "layout": "more",
        "alt": "A presentation on screen while participants work at their tables.",
        "caption": ""
      },
      {
        "file": "outreach-2/chitradurga-20.jpeg",
        "layout": "more",
        "alt": "Participants listen to a speaker at a lectern in the workshop hall.",
        "caption": ""
      },
      {
        "file": "outreach-2/chitradurga-21.jpeg",
        "layout": "more",
        "alt": "Group photo of participants, teachers and organisers in the workshop hall.",
        "caption": ""
      },
      {
        "file": "outreach-2/chitradurga-22.jpeg",
        "layout": "more",
        "alt": "Participants seated along tables arranged in the workshop hall.",
        "caption": ""
      },
      {
        "file": "outreach-2/chitradurga-23.jpeg",
        "layout": "more",
        "alt": "A facilitator demonstrates an experiment to participants and teachers.",
        "caption": ""
      }
    ]
  }
];

function photoMeta(file: string): { src: string; width: number; height: number } {
  const meta = (outreachMedia as Record<string, { src: string; width: number; height: number }>)[file];
  if (!meta) throw new Error(`Outreach photo not found in outreach-media.json: ${file}`);
  return meta;
}

export const localOutreach: GeoHiveOutreachItem[] = stories.map((s) => ({
  ...s,
  images: s.images.map(({ file, ...img }) => {
    const meta = photoMeta(file);
    return { ...img, url: meta.src, width: meta.width, height: meta.height };
  }),
}));
