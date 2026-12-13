import { useState } from "react";
import { useMapEvents } from "react-leaflet";

// Development-only helper for server/db/placeFixups.js: Alt+click anywhere on
// the map to copy a ready-to-paste `add` line for that spot. Rendered only
// when import.meta.env.DEV, so it never ships in the production build.
export default function DevCoordPicker() {
  const [copied, setCopied] = useState(null);

  useMapEvents({
    click(e) {
      if (!e.originalEvent.altKey) return;
      const line = `{ name: "", place_type: "locality", lat: ${e.latlng.lat.toFixed(5)}, lng: ${e.latlng.lng.toFixed(5)} },`;
      navigator.clipboard?.writeText(line).catch(() => {});
      console.log("[place fix-up]", line);
      setCopied(line);
      setTimeout(() => setCopied(null), 2500);
    },
  });

  if (!copied) return null;
  return (
    <div className="pointer-events-none fixed bottom-16 left-1/2 z-[3000] -translate-x-1/2 rounded-xl border border-white/10 bg-surface px-3 py-2 font-mono text-xs text-text-primary shadow-lg">
      Copied: {copied}
    </div>
  );
}
