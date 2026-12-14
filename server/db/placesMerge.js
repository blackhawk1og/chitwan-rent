// Combines the place sources into the rows the `places` table holds:
//   1. OpenStreetMap (db/osmPlacesChitwan.json) — kept as-is, it wins.
//   2. GeoNames (db/geonamesChitwan.json) — fills the gaps, but only the
//      names listed in the fix-up list's geonamesKeep (all ~900 crowd the
//      map). Any name OSM already has is skipped; a keep entry with a
//      geonameid picks that exact copy, otherwise repeated copies within
//      DEDUPE_KM collapse to one (bigger-place code first).
//      Feature code PPL (populated place) -> "village"; PPLL/PPLX (smaller
//      locality) -> "locality" (small grey capitals on the map).
//   3. The fix-up list (db/placeFixups.js) — renames, removals, additions.
//   4. Search-only names: every other GeoNames locality, stored with
//      place_type "search". The map never draws these (PlaceLabelsLayer has
//      no zoom level for that type) but the search box finds them, so a
//      small place like Kailashnagar can still be searched and pinned.
import { readFileSync } from "node:fs";
import { PLACE_FIXUPS } from "./placeFixups.js";
import { cleanPlaceName, isRealPlaceName } from "./placesData.js";

const DEDUPE_KM = 8;
// A search-only name is skipped when a shown place has the same name within
// SEARCH_SAME_PLACE_KM (it's the same place), and repeated search-only
// copies within that distance collapse to one.
const SEARCH_SAME_PLACE_KM = 2;

function readJson(file) {
  return JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8"));
}

function km(a, b) {
  const dLat = (a.lat - b.lat) * 111;
  const dLng = (a.lng - b.lng) * 111 * Math.cos((a.lat * Math.PI) / 180);
  return Math.hypot(dLat, dLng);
}

const key = (name) => name.toLowerCase().replace(/[^a-z0-9]/g, "");

const FEATURE_RANK = { PPLC: 0, PPLA: 1, PPLA2: 1, PPLA3: 2, PPLA4: 2, PPL: 3, PPLX: 4, PPLL: 5 };

function geonamesType(code) {
  if (code === "PPLC" || code?.startsWith("PPLA")) return "town";
  if (code === "PPL") return "village";
  return "locality";
}

export function mergePlaces(osmRows = readJson("./osmPlacesChitwan.json"), geoRows = readJson("./geonamesChitwan.json")) {
  const { rename, remove, add, geonamesKeep = [] } = PLACE_FIXUPS;
  const keepByName = new Map(
    geonamesKeep.map((k) => (typeof k === "string" ? [key(k), null] : [key(k.name), k.geonameid ?? null]))
  );
  const renamed = (name) => rename[name] ?? name;
  const removed = new Set(remove.map(key));

  const result = osmRows.map((p) => ({ name: renamed(p.name), placeType: p.placeType, lat: p.lat, lng: p.lng }));
  const osmNames = new Set(result.map((p) => key(p.name)));

  const geo = geoRows
    .map((g) => ({ ...g, name: renamed(g.name) }))
    .filter((g) => !osmNames.has(key(g.name)) && keepByName.has(key(g.name)))
    .filter((g) => {
      const id = keepByName.get(key(g.name));
      return id == null || id === g.geonameid;
    })
    .sort((a, b) => (FEATURE_RANK[a.featureCode] ?? 9) - (FEATURE_RANK[b.featureCode] ?? 9));

  const keptGeo = [];
  for (const g of geo) {
    if (keptGeo.some((k) => key(k.name) === key(g.name) && km(k, g) < DEDUPE_KM)) continue;
    keptGeo.push(g);
  }
  for (const g of keptGeo) result.push({ name: g.name, placeType: geonamesType(g.featureCode), lat: g.lat, lng: g.lng });

  for (const a of add) result.push({ name: cleanPlaceName(a.name), placeType: a.place_type, lat: a.lat, lng: a.lng });

  const searchOnly = [];
  for (const g of geoRows) {
    const name = renamed(g.name);
    const near = (p) => key(p.name) === key(name) && km(p, g) < SEARCH_SAME_PLACE_KM;
    if (result.some(near) || searchOnly.some(near)) continue;
    searchOnly.push({ name, placeType: "search", lat: g.lat, lng: g.lng });
  }
  result.push(...searchOnly);

  return result.filter((p) => isRealPlaceName(p.name) && !removed.has(key(p.name)));
}
