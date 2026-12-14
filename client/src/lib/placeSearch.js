// Local place search for the search bar: forgiving about how Nepali place
// names get spelled in English, so "Kailash nagar", "kailashnagar" and
// "Kailasnagar" all find Kailashnagar.
//
// Technique:
//  1. Fold every name (and the query) to a simple form: lowercase, accents
//     stripped, common word variants unified (chowk/chok, bazaar/bazar/
//     bajar, tole/tol), spaces and punctuation dropped, and the usual
//     transliteration swaps merged (sh->s, bh->b, ph->f, v/w->b, aa->a ...).
//  2. Match the folded query against each folded name: exact, prefix,
//     start of a word, anywhere inside, or — for queries of 4+ letters — a
//     prefix within 1 typo (2 for 8+ letters).
//  3. Rank by match quality, then by how big the place is (city first,
//     search-only localities last), then shorter names first.
//  4. Search-only places (and repeated names) get a "near <town>" hint from
//     the nearest place shown on the map, so same-named places can be told
//     apart.

const WORD_VARIANTS = [
  [/\bchowk\b/g, "chok"],
  [/\bbaza+r\b/g, "bajar"],
  [/\btole\b/g, "tol"],
];

const LETTER_FOLDS = [
  [/chh/g, "ch"],
  [/sh/g, "s"],
  [/bh/g, "b"],
  [/ph/g, "f"],
  [/dh/g, "d"],
  [/th/g, "t"],
  [/kh/g, "k"],
  [/gh/g, "g"],
  [/[vw]/g, "b"],
  [/z/g, "j"],
  [/aa+/g, "a"],
  [/ee+/g, "i"],
  [/oo+/g, "u"],
  [/(.)\1+/g, "$1"], // doubled letters: "Ratnanagarr" -> "ratnanagar"
];

function baseNormalize(s) {
  let out = String(s).normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  for (const [re, to] of WORD_VARIANTS) out = out.replace(re, to);
  return out;
}

function foldWord(w) {
  let out = w.replace(/[^a-z0-9]/g, "");
  for (const [re, to] of LETTER_FOLDS) out = out.replace(re, to);
  return out;
}

// "Kailash Nagar" -> { compact: "kailasnagar", words: ["kailas", "nagar"] }
export function foldName(name) {
  const words = baseNormalize(name)
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .map(foldWord)
    .filter(Boolean);
  return { compact: foldWord(words.join("")), words };
}

function levenshtein(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      rowMin = Math.min(rowMin, cur[j]);
    }
    if (rowMin > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}

// 0 exact · 1 prefix · 2 start of a word · 3 anywhere · 4 close spelling · null
function matchRank(q, cand) {
  const name = cand.fold.compact;
  if (!q || !name) return null;
  if (name === q) return 0;
  if (name.startsWith(q)) return 1;
  if (cand.fold.words.some((w) => w.startsWith(q))) return 2;
  if (name.includes(q)) return 3;
  if (q.length >= 4) {
    const max = q.length >= 8 ? 2 : 1;
    for (const len of [q.length, q.length - 1, q.length + 1]) {
      if (len > 0 && len <= name.length && levenshtein(q, name.slice(0, len), max) <= max) return 4;
    }
  }
  return null;
}

// How big the place is, for tie-breaking (lower = bigger).
const TYPE_RANK = {
  city: 0,
  town: 1,
  suburb: 2,
  village: 2,
  area: 3,
  locality: 3,
  neighbourhood: 3,
  hamlet: 4,
  search: 5,
};

// Place types the map labels — used for the "near <town>" hint.
const LANDMARK_TYPES = new Set(["city", "town", "suburb", "village", "locality"]);

function km(a, b) {
  const dLat = (a.lat - b.lat) * 111;
  const dLng = (a.lng - b.lng) * 111 * Math.cos((a.lat * Math.PI) / 180);
  return Math.hypot(dLat, dLng);
}

// areas: [{ area, lat, lng }] (flat listing areas); places: [{ name,
// place_type, lat, lng }]. Returns candidates with their folded names
// precomputed — build once per data change, not per keystroke.
export function buildSearchIndex(areas = [], places = []) {
  const all = [
    ...places.map((p) => ({ name: p.name, type: p.place_type, lat: Number(p.lat), lng: Number(p.lng) })),
    ...areas.map((a) => ({ name: a.area, type: "area", lat: Number(a.lat), lng: Number(a.lng) })),
  ].filter((c) => c.name && Number.isFinite(c.lat) && Number.isFinite(c.lng));

  // The same place can come from several sources: keep one per name within
  // 2 km, preferring the bigger/shown type (places before areas). Flat
  // listing areas only have an approximate centre, so an area is dropped
  // whenever a real place with its name exists within 10 km.
  const kept = [];
  for (const c of all.sort((a, b) => (TYPE_RANK[a.type] ?? 9) - (TYPE_RANK[b.type] ?? 9))) {
    const fold = foldName(c.name);
    const sameRadiusKm = c.type === "area" ? 10 : 2;
    if (kept.some((k) => k.fold.compact === fold.compact && km(k, c) < sameRadiusKm)) continue;
    kept.push({ ...c, fold });
  }
  const landmarks = kept.filter((c) => LANDMARK_TYPES.has(c.type));
  return { candidates: kept, landmarks };
}

function nearestLandmark(c, landmarks) {
  let best = null;
  let bestKm = 15; // only mention a town within 15 km
  for (const l of landmarks) {
    if (l.fold.compact === c.fold.compact) continue;
    const d = km(c, l);
    if (d < bestKm) {
      best = l;
      bestKm = d;
    }
  }
  return best;
}

export function searchPlaces(query, index, limit = 8) {
  const q = foldName(query).compact;
  if (!q) return [];

  const hits = [];
  for (const c of index.candidates) {
    const rank = matchRank(q, c);
    if (rank != null) hits.push({ c, rank });
  }
  hits.sort(
    (a, b) =>
      a.rank - b.rank ||
      (TYPE_RANK[a.c.type] ?? 9) - (TYPE_RANK[b.c.type] ?? 9) ||
      a.c.name.length - b.c.name.length ||
      a.c.name.localeCompare(b.c.name)
  );

  const top = hits.slice(0, limit).map((h) => h.c);
  const labelCount = new Map();
  for (const c of top) labelCount.set(c.fold.compact, (labelCount.get(c.fold.compact) ?? 0) + 1);

  return top.map((c) => {
    // Hint only the small places: search-only names, and repeats of a name
    // that aren't themselves a town/locality shown on the map.
    const needsHint =
      c.type === "search" || (labelCount.get(c.fold.compact) > 1 && !LANDMARK_TYPES.has(c.type));
    const near = needsHint ? nearestLandmark(c, index.landmarks) : null;
    return {
      label: c.name,
      sublabel: near ? `near ${near.name}` : null,
      lat: c.lat,
      lng: c.lng,
      source: "local",
    };
  });
}
