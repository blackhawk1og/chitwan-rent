// SVG filter for the CARTO Dark Matter base tiles (applied via
// `.chitwan-base-tile { filter: url(#chitwan-base-tile-filter) }`).
//
// Lifts CARTO Dark Matter's near-black map to a very dark grey-navy, with
// rivers a touch darker than the land so they stay in the background
// instead of dominating the view:
//
//  1. feColorMatrix — water and roads are both bluish-grey, but water has
//     relatively more green: s = -2.833R + 3.833G - B is ~18 for water, 0 for
//     roads (#414758) and 0 for any neutral grey. Subtracting WATER_DIM * s
//     from every channel darkens water only.
//  2. feComponentTransfer — brightens every channel (x1.55) and lifts the
//     blacks slightly toward navy: land #0e0e0e -> about #0d0e12, roads
//     #414758 -> about #5c6482, water -> about #030f20.

const FILTER_ID = "chitwan-base-tile-filter";

// How strongly water is dimmed. 0 = unchanged, 2 = slightly darker than land.
const WATER_DIM = 2;

// Per-channel brightness curve v' = SLOPE * v + LIFT. Raise LIFT for a
// lighter map, lower it for a darker one.
const SLOPE = 1.55;
const LIFT = { r: -0.033, g: -0.031, b: -0.016 };

const a = 2.833 * WATER_DIM;
const b = 3.833 * WATER_DIM;
const WATER_DIM_MATRIX = [
  [1 + a, -b, WATER_DIM, 0, 0],
  [a, 1 - b, WATER_DIM, 0, 0],
  [a, -b, 1 + WATER_DIM, 0, 0],
  [0, 0, 0, 1, 0],
]
  .map((row) => row.join(" "))
  .join(" ");

export default function BaseTileFilter() {
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true" focusable="false">
      <filter id={FILTER_ID} colorInterpolationFilters="sRGB">
        <feColorMatrix type="matrix" values={WATER_DIM_MATRIX} />
        <feComponentTransfer>
          <feFuncR type="linear" slope={SLOPE} intercept={LIFT.r} />
          <feFuncG type="linear" slope={SLOPE} intercept={LIFT.g} />
          <feFuncB type="linear" slope={SLOPE} intercept={LIFT.b} />
        </feComponentTransfer>
      </filter>
    </svg>
  );
}
