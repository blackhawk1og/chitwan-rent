// One-off cleanup of the existing `places` rows with the same rules
// fetchPlaces() now applies on import (see placesData.js): strips accent
// marks / capitalises names, and deletes entries that aren't real locality
// names (addresses typed into the name field, municipality titles,
// institutions, camps). Only touches the `places` table. Doesn't need the
// Overpass API, so it works even when that public server is overloaded.
// Run with: npm run clean:places -w server
import { pool } from "../src/db.js";
import { cleanPlaceName, isRealPlaceName } from "./placesData.js";

async function main() {
  const { rows } = await pool.query("SELECT id, name FROM places");
  let deleted = 0;
  let renamed = 0;

  for (const row of rows) {
    const cleaned = cleanPlaceName(row.name);
    if (!isRealPlaceName(cleaned)) {
      await pool.query("DELETE FROM places WHERE id = $1", [row.id]);
      console.log(`Deleted: ${row.name}`);
      deleted++;
    } else if (cleaned !== row.name) {
      await pool.query("UPDATE places SET name = $1 WHERE id = $2", [cleaned, row.id]);
      console.log(`Renamed: ${row.name} -> ${cleaned}`);
      renamed++;
    }
  }

  console.log(`Done: ${deleted} deleted, ${renamed} renamed, ${rows.length - deleted} places left.`);
  await pool.end();
}

main().catch((err) => {
  console.error("Places cleanup failed:", err.message);
  process.exit(1);
});
