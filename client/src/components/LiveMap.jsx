import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { idOf } from '../lib/api.js';

const DEFAULT_CENTER = [11.33, 77.47]; // Route 1 area (Erode–Gobi–Tiruppur)

const busIcon = (label) =>
  L.divIcon({
    className: 'bus-marker-wrap',
    html: `<div class="bus-marker"><span>🚌</span>${label ? `<em>${label}</em>` : ''}</div>`,
    iconSize: [44, 44],
    iconAnchor: [22, 22],
  });

const stopIcon = (stop, i) =>
  L.divIcon({
    className: 'stop-marker-wrap',
    html: `<div class="stop-marker${stop.branch ? ' branch' : ''}">${stop.number ?? i + 1}</div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  });

const valid = (p) => p && Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lng)) && !(Number(p.lat) === 0 && Number(p.lng) === 0);

/**
 * Live Leaflet map (OpenStreetMap tiles).
 * buses: [{id, number, lat, lng, status, etaMinutes, speed}]
 * stops: [{name, lat, lng, time}] — drawn as numbered pins + route line.
 */
export default function LiveMap({ buses = [], stops = [], height = 420 }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef(new Map());
  const stopLayerRef = useRef(null);
  const fittedRef = useRef(false);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, { scrollWheelZoom: true }).setView(DEFAULT_CENTER, 12);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);
    mapRef.current = map;
    // Leaflet needs a size recalculation once the glass card has laid out.
    setTimeout(() => map.invalidateSize(), 150);
    return () => { map.remove(); mapRef.current = null; markersRef.current.clear(); fittedRef.current = false; };
  }, []);

  // Bus markers — create / move / remove
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const seen = new Set();
    buses.filter(valid).forEach((bus) => {
      const key = String(idOf(bus) || bus.number);
      seen.add(key);
      const pos = [Number(bus.lat), Number(bus.lng)];
      const popup = `<b>${bus.number || 'Bus'}</b>${bus.plate ? ` · ${bus.plate}` : ''}<br/>` +
        `Status: ${bus.status || '—'}` +
        (bus.etaMinutes != null ? `<br/>ETA: ~${bus.etaMinutes} min` : '') +
        (bus.speed != null ? `<br/>Speed: ${bus.speed} km/h` : '');
      const existing = markersRef.current.get(key);
      if (existing) {
        existing.setLatLng(pos);
        existing.setPopupContent(popup);
      } else {
        const marker = L.marker(pos, { icon: busIcon(bus.number) }).addTo(map).bindPopup(popup);
        markersRef.current.set(key, marker);
      }
    });
    markersRef.current.forEach((marker, key) => {
      if (!seen.has(key)) { marker.remove(); markersRef.current.delete(key); }
    });
    fitOnce(map, buses, stops, fittedRef);
  }, [buses, stops]);

  // Stop pins + route polyline
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (stopLayerRef.current) { stopLayerRef.current.remove(); stopLayerRef.current = null; }
    const pts = stops.filter(valid);
    if (!pts.length) return;
    const group = L.layerGroup();
    const byNumber = new Map(pts.map((st) => [st.number, st]));
    // Main route line: non-branch stops in order (dark blue, like route map)
    const mainPts = pts.filter((st) => !st.branch);
    if (mainPts.length > 1) {
      L.polyline(mainPts.map((st) => [Number(st.lat), Number(st.lng)]), {
        color: '#1d4ed8', weight: 5, opacity: 0.9,
      }).addTo(group);
    }
    // Branch segments: junction -> branch stop(s), lighter blue dashed
    pts.filter((st) => st.branch && st.branchFrom != null).forEach((st) => {
      const from = byNumber.get(st.branchFrom);
      if (from) {
        L.polyline([[Number(from.lat), Number(from.lng)], [Number(st.lat), Number(st.lng)]], {
          color: '#7aa5e8', weight: 4, opacity: 0.9, dashArray: '6 6',
        }).addTo(group);
      }
    });
    pts.forEach((stop, i) => {
      const popup = `<b>${stop.number ?? i + 1}. ${stop.name || `Stop ${i + 1}`}</b>` +
        (stop.nameTa ? `<br/>${stop.nameTa}` : '') +
        (stop.note ? `<br/><small>${stop.note}</small>` : '') +
        (stop.time ? `<br/>🕐 ${stop.time}` : '') +
        (stop.branch ? '<br/><small>Branch route / கிளை வழித்தடம்</small>' : '') +
        (stop.approx ? '<br/><small>Approximate location</small>' : '');
      L.marker([Number(stop.lat), Number(stop.lng)], { icon: stopIcon(stop, i) })
        .bindPopup(popup)
        .addTo(group);
    });
    group.addTo(map);
    stopLayerRef.current = group;
    fitOnce(map, buses, stops, fittedRef);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stops]);

  const hasPoints = buses.some(valid) || stops.some(valid);
  return (
    <div className="map-shell" style={{ height }}>
      <div ref={containerRef} className="map-canvas" />
      {stops.length > 0 && (
        <div className="map-legend">
          <span><i className="legend-line main" /> Main Route / முக்கிய வழித்தடம்</span>
          <span><i className="legend-line branch" /> Branch / கிளை வழித்தடம்</span>
          <span>🚌 Live bus</span>
        </div>
      )}
      {!hasPoints && (
        <div className="map-empty">📍 Waiting for live bus locations… (start a trip or the GPS simulator)</div>
      )}
    </div>
  );
}

function fitOnce(map, buses, stops, fittedRef) {
  if (fittedRef.current) return;
  const pts = [...buses, ...stops].filter(valid).map((p) => [Number(p.lat), Number(p.lng)]);
  if (!pts.length) return;
  fittedRef.current = true;
  if (pts.length === 1) map.setView(pts[0], 14);
  else map.fitBounds(L.latLngBounds(pts).pad(0.15));
}
