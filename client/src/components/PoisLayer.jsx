import { useMemo, useState } from "react";
import { Marker, useMap, useMapEvents } from "react-leaflet";
import { MdSchool } from "react-icons/md";
import { createPoiPinIcon, createLabeledPoiIcon } from "../lib/mapIcons.jsx";
import {
  CATEGORY_TIER,
  POI_LABEL_ZOOM,
  POI_COLOR,
  poiTierForZoom,
  POI_TIER_3_ZOOM,
  MAP_MAX_ZOOM,
  getHalfwayLabelZoom,
} from "../lib/poiTiers.js";

// Blue was retired map-wide (it was the "general POI/shopping/services" hue
// — shop/fuel/gym, the categories that used it, were all removed), so
// schools/colleges render in purple instead.
const SCHOOL_ICON_BG = POI_COLOR.purple;

// Schools are exempt from the tier system (see visiblePois below — their
// icon is always visible, at any zoom), so a flat icon-to-label gap like
// every other category uses doesn't apply cleanly to them: it would either
// clutter the map with labels as soon as the user zooms in at all, or
// withhold labels until the very last zoom step. Instead their label
// reveals halfway between their category's designated icon-reveal zoom
// (tier 3, same as restaurants) and the map's max zoom — proportional to
// how far zoomed in the user already is. College, which this same layer
// also renders, is NOT exempt from the tier system and keeps the flat
// POI_LABEL_ZOOM gap every other category uses.
const SCHOOL_LABEL_ZOOM = getHalfwayLabelZoom(POI_TIER_3_ZOOM, MAP_MAX_ZOOM);
const labelZoomFor = (category) => (category === "school" ? SCHOOL_LABEL_ZOOM : POI_LABEL_ZOOM);

// Sister institutions on one campus ("Narayani Higher Secondary School",
// "Narayani Polytechnic Institute", "Narayani Mabi Ground"...) pile their
// pins on top of each other. Schools/colleges whose names share the same
// main word and sit within CAMPUS_RADIUS_M of each other are grouped: below
// SCHOOL_SPLIT_ZOOM a group shows as ONE pin ("Narayani · 3 schools") at
// the group's centre; from SCHOOL_SPLIT_ZOOM every school shows on its own.
// Tapping a group pin zooms straight in to that split level.
const SCHOOL_SPLIT_ZOOM = 17;
const CAMPUS_RADIUS_M = 500;

// Words that don't identify a school — skipped when picking a name's main
// word ("Shree Bhimsen Aadarsha Academy" -> "bhimsen").
const GENERIC_WORDS = new Set([
  "shree", "shri", "sri", "the", "new", "government", "govt", "public", "national", "rastriya",
  "prathamik", "primary", "basic", "secondary", "higher", "school", "schools", "english", "boarding",
  "academy", "college", "campus", "institute", "vidyalaya", "bidhyalaya", "vidhyalaya", "ma", "vi",
  "mavi", "nimna", "madhyamik", "model", "community", "medical", "technical", "science", "sciences",
  "and", "nursing", "management",
]);

function mainWord(name) {
  for (const w of name.toLowerCase().match(/[a-z]+/g) ?? []) {
    if (w.length > 2 && !GENERIC_WORDS.has(w)) return w;
  }
  return null;
}

function metersBetween(a, b) {
  const dLat = (a.lat - b.lat) * 111_320;
  const dLng = (a.lng - b.lng) * 111_320 * Math.cos((a.lat * Math.PI) / 180);
  return Math.hypot(dLat, dLng);
}

// Leading words every name in the group shares ("Narayani"), else the main
// word capitalised.
function groupTitle(members, word) {
  const split = members.map((m) => m.name.trim().split(/\s+/));
  const common = [];
  for (let i = 0; i < split[0].length; i++) {
    const w = split[0][i];
    if (split.every((ws) => ws[i] && ws[i].toLowerCase() === w.toLowerCase())) common.push(w);
    else break;
  }
  const title = common.join(" ").replace(/[\s/,.-]+$/, "");
  return title && title.toLowerCase().includes(word) ? title : word.charAt(0).toUpperCase() + word.slice(1);
}

export function groupSchools(pois, radiusM = CAMPUS_RADIUS_M) {
  const groups = [];
  for (const poi of [...pois].sort((a, b) => a.name.localeCompare(b.name))) {
    const word = mainWord(poi.name);
    const group = word && groups.find((g) => g.word === word && g.members.some((m) => metersBetween(m, poi) < radiusM));
    if (group) group.members.push(poi);
    else groups.push({ word, members: [poi] });
  }
  return groups.map((g) => {
    if (g.members.length === 1) return { single: g.members[0] };
    const lat = g.members.reduce((t, m) => t + m.lat, 0) / g.members.length;
    const lng = g.members.reduce((t, m) => t + m.lng, 0) / g.members.length;
    return {
      id: `group-${g.members[0].id}`,
      lat,
      lng,
      members: g.members,
      label: `${groupTitle(g.members, g.word)} · ${g.members.length} schools`,
      category: g.members.some((m) => m.category === "school") ? "school" : "college",
    };
  });
}

export default function PoisLayer({ pois }) {
  const map = useMap();
  const [zoom, setZoom] = useState(map.getZoom());

  useMapEvents({
    zoomend() {
      setZoom(map.getZoom());
    },
  });

  const activeTier = poiTierForZoom(zoom);

  // Schools are always visible regardless of zoom — deliberately exempt from
  // the tier system every other POI category (including college) still
  // follows, so they never disappear no matter how far the user zooms out.
  // College still reveals at tier 2, same as every other POI category — no
  // clustering at any density, matching the general-POI layer this shares
  // its tier system with.
  const visiblePois = useMemo(
    () =>
      pois.filter((p) => p.category === "school" || (activeTier > 0 && (CATEGORY_TIER[p.category] ?? 3) <= activeTier)),
    [pois, activeTier]
  );

  // Group sister institutions until zoomed in to street level.
  const markers = useMemo(() => {
    if (zoom >= SCHOOL_SPLIT_ZOOM) return visiblePois.map((p) => ({ ...p, isGroup: false }));
    return groupSchools(visiblePois).map((g) => (g.single ? { ...g.single, isGroup: false } : { ...g, isGroup: true }));
  }, [visiblePois, zoom]);

  const icons = useMemo(
    () =>
      Object.fromEntries(
        markers.map((m) => {
          const label = m.isGroup ? m.label : m.name;
          const icon =
            zoom >= labelZoomFor(m.category)
              ? createLabeledPoiIcon(MdSchool, label, { bg: SCHOOL_ICON_BG })
              : createPoiPinIcon(MdSchool, { bg: SCHOOL_ICON_BG });
          return [m.id, icon];
        })
      ),
    [markers, zoom]
  );

  return (
    <>
      {markers.map((m) => (
        <Marker
          key={m.id}
          position={[m.lat, m.lng]}
          icon={icons[m.id]}
          title={m.isGroup ? m.members.map((x) => x.name).join(" · ") : m.name}
          eventHandlers={m.isGroup ? { click: () => map.flyTo([m.lat, m.lng], SCHOOL_SPLIT_ZOOM) } : undefined}
        />
      ))}
    </>
  );
}
