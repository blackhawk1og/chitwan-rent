import pg from "pg";
import "dotenv/config";

const { Pool } = pg;

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

// The database (Neon in production) can close connections at any time, e.g.
// idle ones. pg reports that as an 'error' event on the pool, and an
// unhandled 'error' event crashes the whole Node process — log it instead;
// the pool replaces the dead connection on the next query.
pool.on("error", (err) => {
  console.error("Idle database connection error:", err.message);
});

export const query = (text, params) => pool.query(text, params);

// Nothing in this app has needed a multi-statement transaction before this
// (every other route is a single query, or independent queries where a
// partial failure is acceptable) — added specifically for the internal
// dashboard's delete-user action (routes/dashboard.js), which deletes across
// several tables that reference users.id with no ON DELETE CASCADE at the DB
// level (see that route's comment for the full list) and must not leave the
// data half-deleted if one statement fails partway through.
export async function withTransaction(fn) {
  const client = await pool.connect();
  // A connection dropped mid-transaction is reported both as a rejected
  // query AND as an 'error' event on the client; without a listener that
  // event crashes the process instead of letting the rejection propagate.
  const onClientError = (err) => console.error("Database connection error during transaction:", err.message);
  client.on("error", onClientError);
  let connectionBroken = false;
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    // If the connection itself is gone, ROLLBACK fails too — the server
    // rolls the transaction back on its own then. Don't let that second
    // error hide the original one.
    await client.query("ROLLBACK").catch(() => {
      connectionBroken = true;
    });
    throw err;
  } finally {
    client.off("error", onClientError);
    // Passing true destroys a broken connection instead of returning it to
    // the pool for reuse.
    client.release(connectionBroken);
  }
}
