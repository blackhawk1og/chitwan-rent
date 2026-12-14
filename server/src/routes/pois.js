import { Router } from "express";
import { query } from "../db.js";
import { isInChitwan } from "../lib/chitwanBoundary.js";

const router = Router();

// GET /api/pois?category=school,college — Chitwan District only
router.get("/", async (req, res) => {
  const { category } = req.query;
  try {
    const result = category
      ? await query("SELECT * FROM pois WHERE category = ANY($1) ORDER BY id", [category.split(",")])
      : await query("SELECT * FROM pois ORDER BY id");
    // Only landmarks inside Chitwan District — the stored data also covers
    // neighbouring Nawalparasi/Tanahun, which the map shouldn't show.
    res.json(result.rows.filter((p) => isInChitwan(Number(p.lat), Number(p.lng))));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch pois" });
  }
});

export default router;
