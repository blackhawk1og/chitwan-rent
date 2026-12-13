// Builds db/geonamesChitwan.json from a GeoNames country dump, so seeding
// never has to download it. GeoNames data is CC BY 4.0 (credit "GeoNames",
// https://www.geonames.org) — the map attribution in the client says so.
//
// 1. Download https://download.geonames.org/export/dump/NP.zip and unzip it.
// 2. node db/build-geonames-chitwan.js path/to/NP.txt
//
// Keeps only populated places (feature class P) inside the Chitwan bbox.
import { readFileSync, writeFileSync } from "node:fs";
import { CHITWAN_BBOX } from "./poisData.js";
import { cleanPlaceName, isRealPlaceName } from "./placesData.js";

const src = process.argv[2];
if (!src) {
  console.error("Usage: node db/build-geonames-chitwan.js path/to/NP.txt");
  process.exit(1);
}

const { south, west, north, east } = CHITWAN_BBOX;
const out = [];

for (const line of readFileSync(src, "utf8").split("\n")) {
  const cols = line.split("\t");
  if (cols.length < 15 || cols[6] !== "P") continue;
  const lat = Number(cols[4]);
  const lng = Number(cols[5]);
  if (!(lat >= south && lat <= north && lng >= west && lng <= east)) continue;
  const name = cleanPlaceName(cols[2] || cols[1]); // asciiname, else name
  if (!name || !isRealPlaceName(name)) continue;
  out.push({ geonameid: Number(cols[0]), name, featureCode: cols[7], lat, lng });
}

out.sort((a, b) => a.name.localeCompare(b.name) || a.geonameid - b.geonameid);
writeFileSync(new URL("./geonamesChitwan.json", import.meta.url), JSON.stringify(out, null, 0).replace(/},{/g, "},\n{") + "\n");
console.log(`Wrote ${out.length} GeoNames places to db/geonamesChitwan.json`);
