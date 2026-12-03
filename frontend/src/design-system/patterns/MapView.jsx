// Carte OpenStreetMap (aucune clé nécessaire).
import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

export function MapView({ points, className = "h-72", zoom = 6, onPick }) {
  const box = useRef(null);
  const navigate = useNavigate();
  const cb = useRef(onPick);
  cb.current = onPick;
  const key = JSON.stringify(points.map((p) => [p.id, p.lat, p.lng]));
  useEffect(() => {
    const color = getComputedStyle(box.current).getPropertyValue("--hh-primary") || "#1E2A47";
    const map = L.map(box.current, { scrollWheelZoom: false }).setView([5.5, 11.5], 6);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "© OpenStreetMap", maxZoom: 18 }).addTo(map);
    const list = points.filter((p) => p.lat != null && p.lng != null);
    for (const p of list) {
      const m = L.circleMarker([p.lat, p.lng], { radius: 9, color: "#fff", weight: 2, fillColor: color.trim(), fillOpacity: 1 }).addTo(map);
      if (p.label) {
        const el = document.createElement(p.href ? "a" : "span");
        el.textContent = p.label;
        if (p.href) { el.href = p.href; el.onclick = (e) => { e.preventDefault(); navigate(p.href); }; }
        m.bindPopup(el);
      }
    }
    if (list.length === 1) map.setView([list[0].lat, list[0].lng], zoom > 6 ? zoom : 13);
    else if (list.length) map.fitBounds(list.map((p) => [p.lat, p.lng]), { padding: [30, 30], maxZoom: 13 });
    map.on("click", (e) => cb.current?.(e.latlng.lat, e.latlng.lng));
    return () => map.remove();
    // La carte est recréée seulement si les points changent.
  }, [key]);
  return <div ref={box} className={`isolate z-0 w-full overflow-hidden rounded-card border border-line ${className}`} />;
}
