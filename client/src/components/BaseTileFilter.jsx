// SVG filter for the CARTO Dark Matter base tiles (applied via
// `.chitwan-base-tile { filter: url(#chitwan-base-tile-filter) }`).
//
// Water (#2c353c) is the only bright fill on Dark Matter, so with the map's
// brightness boost the Narayani and Rapti dominated the whole view. This
// filter dims water while leaving roads and land exactly as before:
//
//  1. feColorMatrix — water and roads are both bluish-grey, but water has
//     relatively more green: s = -2.833R + 3.833G - B is ~18 for water, 0 for
//     roads (#414758) and 0 for any neutral grey. Subtracting WATER_DIM * s
//     from every channel darkens water only.
//  2. feComponentTransfer — the same brightness(1.5) contrast(1.1) the base
//     layer had before, as one linear curve: v' = 1.65v - 0.05.

const FILTER_ID = "chitwan-base-tile-filter";

// How strongly water is dimmed. 0 = unchanged, 1.4 = faint dark blue.
const WATER_DIM = 1.4;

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
          <feFuncR type="linear" slope="1.65" intercept="-0.05" />
          <feFuncG type="linear" slope="1.65" intercept="-0.05" />
          <feFuncB type="linear" slope="1.65" intercept="-0.05" />
        </feComponentTransfer>
      </filter>
    </svg>
  );
}
