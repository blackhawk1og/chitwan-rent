import { useEffect, useMemo, useState } from "react";
import { Search, SlidersHorizontal, MapPin, Loader2 } from "lucide-react";
import { CHITWAN_NOMINATIM_VIEWBOX } from "../lib/mapConfig.js";
import { buildSearchIndex, searchPlaces } from "../lib/placeSearch.js";

async function searchNominatim(q) {
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("format", "json");
  url.searchParams.set("q", `${q}, Chitwan, Nepal`);
  url.searchParams.set("viewbox", CHITWAN_NOMINATIM_VIEWBOX);
  url.searchParams.set("bounded", "1");
  url.searchParams.set("limit", "5");

  const res = await fetch(url.toString());
  if (!res.ok) return [];
  const data = await res.json();
  return data.map((d) => ({
    label: d.display_name,
    lat: parseFloat(d.lat),
    lng: parseFloat(d.lon),
    source: "nominatim",
  }));
}

export default function SearchBar({
  value,
  onChange,
  areas = [],
  places = [],
  onSelectLocation,
  onFilterClick,
  filterCount = 0,
  pulseFilter = false,
}) {
  const [focused, setFocused] = useState(false);
  const [nominatimResults, setNominatimResults] = useState([]);
  const [loadingNominatim, setLoadingNominatim] = useState(false);

  // Every known place name — shown places, search-only localities from
  // GeoNames (e.g. Kailashnagar) and flat listing areas — matched with
  // spelling-tolerant search (see lib/placeSearch.js). Built once per data
  // change, searched per keystroke.
  const searchIndex = useMemo(() => buildSearchIndex(areas, places), [areas, places]);
  const localMatches = useMemo(() => searchPlaces(value, searchIndex, 8), [value, searchIndex]);

  useEffect(() => {
    const q = value.trim();
    if (localMatches.length > 0 || q.length < 3) {
      setNominatimResults([]);
      return;
    }
    setLoadingNominatim(true);
    const timer = setTimeout(async () => {
      try {
        const results = await searchNominatim(q);
        setNominatimResults(results);
      } catch {
        setNominatimResults([]);
      } finally {
        setLoadingNominatim(false);
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [value, localMatches.length]);

  const suggestions = localMatches.length > 0 ? localMatches : nominatimResults;
  const showDropdown = focused && value.trim().length > 0 && (suggestions.length > 0 || loadingNominatim);

  const handleSelect = (suggestion) => {
    onChange?.(suggestion.label);
    onSelectLocation?.(suggestion);
    setFocused(false);
  };

  return (
    <div className="flex w-full items-start gap-2">
      <div className="relative min-w-0 flex-1">
        <div className="flex items-center gap-2 rounded-full border border-white/10 bg-surface/90 px-4 py-2.5 shadow-2xl backdrop-blur-md">
          <Search size={16} className="shrink-0 text-text-muted" />
          <input
            type="text"
            value={value}
            onChange={(e) => onChange?.(e.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder="Search neighbourhood or area…"
            className="w-full bg-transparent text-sm text-text-primary placeholder:text-text-muted focus:outline-none"
          />
        </div>

        {showDropdown && (
          // Explicit z-index (not just being position:absolute) is required
          // here: the nav pill row below uses backdrop-blur, which — like
          // `filter` — creates its own stacking context even without a
          // position/z-index of its own. That promotes the pills into the
          // same auto-z-index paint bucket as this dropdown, where later DOM
          // order (the pills render after the search bar) would otherwise
          // win and paint them on top. A z-index with an explicit value
          // moves the dropdown to the next bucket up, clear of that fight.
          <div className="absolute left-0 top-full z-50 mt-2 w-full overflow-hidden rounded-2xl border border-white/10 bg-surface shadow-2xl">
            {loadingNominatim && suggestions.length === 0 ? (
              <div className="flex items-center gap-2 px-4 py-3 text-sm text-text-muted">
                <Loader2 size={14} className="animate-spin" />
                Searching…
              </div>
            ) : (
              suggestions.map((s, i) => (
                <button
                  key={`${s.source}-${i}`}
                  type="button"
                  onMouseDown={() => handleSelect(s)}
                  className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm text-text-primary transition hover:bg-white/5"
                >
                  <MapPin size={14} className="shrink-0 text-text-muted" />
                  <span className="min-w-0 truncate">
                    {s.label}
                    {s.sublabel && <span className="ml-1.5 text-xs text-text-muted">{s.sublabel}</span>}
                  </span>
                </button>
              ))
            )}
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={onFilterClick}
        aria-label="Filters"
        className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/10 bg-surface/90 text-text-primary shadow-2xl backdrop-blur-md transition hover:bg-white/10 ${
          pulseFilter ? "animate-attention-pulse" : ""
        }`}
      >
        <SlidersHorizontal size={16} />
        {filterCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-accent-purple text-[11px] font-bold text-white">
            {filterCount}
          </span>
        )}
      </button>
    </div>
  );
}
