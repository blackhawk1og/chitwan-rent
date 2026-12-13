// Hand-maintained corrections to the map's place names — the "fix-up list".
// Applied on top of OpenStreetMap + GeoNames every time places are seeded
// (npm run seed:places -w server). Edit this file, then re-run that command.
//
// geonamesKeep: GeoNames has ~900 Chitwan names, far too many for the map.
//         Only the names listed here are used. Give a geonameid (from
//         db/geonamesChitwan.json) when a name has several copies, to pick
//         the one in the right place. The list follows the localities the
//         owner sees on Google Maps at the district view.
// rename: wrong spelling -> right spelling (matched exactly, any source).
// remove: names to drop entirely (matched exactly, any source).
// add:    places missing from both sources. place_type decides the label
//         size: "city" | "town" | "village" (bigger white labels) or
//         "suburb" | "locality" (small grey capitals) | "neighbourhood"
//         | "hamlet" (small grey capitals, only once zoomed in to 14).
//         Tip: in `npm run dev`, Alt+click the map to copy a ready-made
//         { name, place_type, lat, lng } line for that spot.
export const PLACE_FIXUPS = {
  geonamesKeep: [
    "Harkapur",
    { name: "Narayanpur", geonameid: 7934166 },
    "Buddhanagar",
    "Jutpani",
    { name: "Jayamangala", geonameid: 7935037 },
    { name: "Pithuwa", geonameid: 7934984 },
    { name: "Chainpur", geonameid: 7934271 },
    { name: "Birendranagar", geonameid: 7934234 },
    "Khairahani",
    { name: "Jhuwani", geonameid: 1283304 },
    { name: "Kumroj", geonameid: 7934727 },
    "Kapiya",
    "Kathar",
    "Shanti Bazar",
    "Shaktikhor",
    "Gairibari",
    { name: "Simaldhap", geonameid: 7934358 },
    { name: "Tinghare", geonameid: 8003938 },
  ],
  rename: {
    Khairhani: "Khairahani",
    Sukranagar: "Shukranagar",
    Shardanagar: "Sharadanagar",
    "Shanti Bajar": "Shanti Bazar",
  },
  remove: [],
  add: [
    // { name: "Example", place_type: "locality", lat: 27.6, lng: 84.4 },
  ],
};
