// Extra details for Youth Leaders, shown on their member card in the chapter panel
// on /youth-leaders. Member names and chapters come from Firebase (Chapters collection);
// this file only adds details on top.
//
// Key by chapter name, then by the member's name, both spelled exactly as in Firebase.
// Every field is optional. Example:
//
// export const memberDetails = {
//   "India": {
//     "Full Name": {
//       role: "Chapter Coordinator",
//       institution: "Name of school or university",
//       bio: "One or two sentences about the member.",
//       photo: "/members/full-name.jpg",   // put the image in public/members/
//     },
//   },
// };

/** @type {Record<string, Record<string, import("../lib/chapters").MemberExtra>>} */
export const memberDetails = {};
