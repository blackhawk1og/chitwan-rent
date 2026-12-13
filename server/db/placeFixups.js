// Hand-maintained corrections to the map's place names — the "fix-up list".
// Applied on top of OpenStreetMap + GeoNames every time places are seeded
// (npm run seed:places -w server). Edit this file, then re-run that command.
//
// rename: wrong spelling -> right spelling (matched exactly, any source).
// remove: names to drop entirely (matched exactly, any source).
// add:    places missing from both sources. place_type decides the label
//         size: "city" | "town" | "village" (bigger white labels) or
//         "suburb" | "locality" (small grey capitals) | "neighbourhood"
//         | "hamlet" (small grey capitals, hamlets only from zoom 13).
//         Tip: in `npm run dev`, Alt+click the map to copy a ready-made
//         { name, place_type, lat, lng } line for that spot.
export const PLACE_FIXUPS = {
  rename: {
    Khairhani: "Khairahani",
  },
  remove: [],
  add: [
    // { name: "Example", place_type: "locality", lat: 27.6, lng: 84.4 },
  ],
};
