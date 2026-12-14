// Rebuilds the `places` table (search typeahead + map place names) from:
//   - OpenStreetMap, via the committed snapshot db/osmPlacesChitwan.json
//   - GeoNames, via the committed db/geonamesChitwan.json
//   - the hand-maintained fix-up list, db/placeFixups.js
// merged by db/placesMerge.js. Only touches the `places` table.
//
//   npm run seed:places -w server                 # offline, uses snapshots
//   npm run seed:places -w server -- --refresh-osm # re-fetch OSM from Overpass first
import { writeFileSync } from "node:fs";
import { pool, withTransaction } from "../src/db.js";
import { fetchPlaces } from "./placesData.js";
import { mergePlaces } from "./placesMerge.js";

async function refreshOsmSnapshot() {
  console.log("Fetching places from Overpass for the Chitwan district bbox...");
  const places = await fetchPlaces();
  const rows = places
    .map((p) => ({ name: p.name, placeType: p.placeType, lat: p.lat, lng: p.lng }))
    .sort((a, b) => a.name.localeCompare(b.name));
  writeFileSync(new URL("./osmPlacesChitwan.json", import.meta.url), JSON.stringify(rows).replace(/},{/g, "},\n{") + "\n");
  console.log(`Saved ${rows.length} OSM places to db/osmPlacesChitwan.json.`);
}

async function main() {
  if (process.argv.includes("--refresh-osm")) await refreshOsmSnapshot();

  const places = mergePlaces();
  console.log(`Merged ${places.length} places (OSM + GeoNames + fix-ups).`);

  // One transaction, so the table is never left half-empty if anything
  // fails — and one multi-row INSERT (via unnest) instead of a round trip
  // per row: ~900 separate inserts against the remote production database
  // were slow enough for the connection to be dropped mid-way.
  await withTransaction(async (client) => {
    await client.query("DELETE FROM places");
    await client.query(
      `INSERT INTO places (name, place_type, lat, lng)
       SELECT * FROM unnest($1::text[], $2::text[], $3::float8[], $4::float8[])`,
      [places.map((p) => p.name), places.map((p) => p.placeType), places.map((p) => p.lat), places.map((p) => p.lng)]
    );
  });

  console.log(`Seeded ${places.length} places.`);
  await pool.end();
}

main().catch((err) => {
  console.error("Places seeding failed:", err.message);
  process.exit(1);
});
