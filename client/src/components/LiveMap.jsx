import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { idOf } from '../lib/api.js';

const DEFAULT_CENTER = [11.33, 77.47];

const TILES = {
  street: {
    url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/">CARTO</a>',
  },
  satellite: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri — Source: Esri, Maxar, Earthstar Geographics',
  },
};

const busIcon = (label) =>
  L.divIcon({
    className: 'bus-marker-wrap',
    html: `<div class="bus-marker"><span>🚌</span>${label ? `<em>${label}</em>` : ''}</div>`,
    iconSize: [52, 52],
    iconAnchor: [26, 26],
  });

const stopIcon = (stop, i, isNext) =>
  L.divIcon({
    className: 'stop-marker-wrap',
    html: `<div class="stop-marker${stop.branch ? ' branch' : ''}${isNext ? ' next-stop' : ''}">${stop.number ?? i + 1}</div>`,
    iconSize: isNext ? [34, 34] : [26, 26],
    iconAnchor: isNext ? [17, 17] : [13, 13],
  });

const valid = (p) => p && Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lng)) && !(Number(p.lat) === 0 && Number(p.lng) === 0);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Live map: street/satellite toggle, glowing route, next-stop highlight, smooth bus. */
export default function LiveMap({ buses = [], stops = [], height = 540 }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const tileRef = useRef(null);
  const markersRef = useRef(new Map());
  const animRef = useRef(new Map());
  const stopLayerRef = useRef(null);
  const fittedRef = useRef(false);
  const [layer, setLayer] = useState('street');

  const nextStopName = buses.find((b) => b.nextStop)?.nextStop || null;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      scrollWheelZoom: true,
      zoomControl: false,
      zoomSnap: 0.5,
      wheelPxPerZoomLevel: 90,
      fadeAnimation: true,
      markerZoomAnimation: true,
    }).setView(DEFAULT_CENTER, 12);
    L.control.zoom({ position: 'bottomright' }).addTo(map);
    L.control.scale({ position: 'bottomleft', imperial: false }).addTo(map);
    tileRef.current = L.tileLayer(TILES.street.url, { attribution: TILES.street.attribution, maxZoom: 19 }).addTo(map);
    mapRef.current = map;
    setTimeout(() => map.invalidateSize(), 150);
    return () => { map.remove(); mapRef.current = null; markersRef.current.clear(); fittedRef.current = false; };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !tileRef.current) return;
    tileRef.current.setUrl(TILES[layer].url);
    tileRef.current.options.attribution = TILES[layer].attribution;
    map.attributionControl.setPrefix(false);
  }, [layer]);

  // Buses: smooth glide between GPS updates
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const seen = new Set();
    buses.filter(valid).forEach((bus) => {
      const key = String(idOf(bus) || bus.number);
      seen.add(key);
      const pos = [Number(bus.lat), Number(bus.lng)];
      const popup = `<div class="map-popup"><b>🚌 ${esc(bus.number || 'Bus')}</b>${bus.plate ? ` · ${esc(bus.plate)}` : ''}` +
        `<br/>Status: ${esc(bus.status || '—')}` +
        (bus.nextStop ? `<br/>Next stop: <b>${esc(bus.nextStop)}</b>${bus.nextStopTa ? ` · ${esc(bus.nextStopTa)}` : ''}` : '') +
        (bus.etaMinutes != null ? `<br/>ETA: ~${bus.etaMinutes} min` : '') +
        (bus.speed != null ? `<br/>Speed: ${bus.speed} km/h` : '') + '</div>';
      const existing = markersRef.current.get(key);
      if (existing) {
        existing.setPopupContent(popup);
        glide(existing, pos, animRef, key);
      } else {
        const marker = L.marker(pos, { icon: busIcon(bus.number), zIndexOffset: 1000 }).addTo(map).bindPopup(popup);
        markersRef.current.set(key, marker);
      }
    });
    markersRef.current.forEach((marker, key) => {
      if (!seen.has(key)) { marker.remove(); markersRef.current.delete(key); }
    });
    fitOnce(map, buses, stops, fittedRef);
  }, [buses, stops]);

  // Stops + glowing route
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (stopLayerRef.current) { stopLayerRef.current.remove(); stopLayerRef.current = null; }
    const pts = stops.filter(valid);
    if (!pts.length) return;
    const group = L.layerGroup();
    const byNumber = new Map(pts.map((st) => [st.number, st]));
    const mainPts = pts.filter((st) => !st.branch);
    if (mainPts.length > 1) {
      const line = mainPts.map((st) => [Number(st.lat), Number(st.lng)]);
      L.polyline(line, { color: '#7c5cff', weight: 13, opacity: 0.28, lineCap: 'round', lineJoin: 'round' }).addTo(group); // glow
      L.polyline(line, { color: '#ffffff', weight: 8, opacity: 0.9, lineCap: 'round', lineJoin: 'round' }).addTo(group); // casing
      L.polyline(line, { color: '#2563eb', weight: 5, opacity: 1, lineCap: 'round', lineJoin: 'round' }).addTo(group);
      // Animated flowing dashes over the route (CSS .route-flow)
      L.polyline(line, {
        color: '#7dd3fc', weight: 3, opacity: 0.95, lineCap: 'round', lineJoin: 'round',
        dashArray: '1 14', className: 'route-flow', interactive: false,
      }).addTo(group);
    }
    pts.filter((st) => st.branch && st.branchFrom != null).forEach((st) => {
      const from = byNumber.get(st.branchFrom);
      if (from) {
        const seg = [[Number(from.lat), Number(from.lng)], [Number(st.lat), Number(st.lng)]];
        L.polyline(seg, { color: '#ffffff', weight: 7, opacity: 0.85, dashArray: '2 10', lineCap: 'round' }).addTo(group);
        L.polyline(seg, { color: '#38bdf8', weight: 4, opacity: 1, dashArray: '2 10', lineCap: 'round' }).addTo(group);
      }
    });
    pts.forEach((stop, i) => {
      const isNext = nextStopName && stop.name === nextStopName;
      const popup = `<div class="map-popup"><b>${stop.number ?? i + 1}. ${esc(stop.name || `Stop ${i + 1}`)}</b>` +
        (stop.nameTa ? `<br/><span class="map-popup-ta">${esc(stop.nameTa)}</span>` : '') +
        (isNext ? '<br/><b class="map-popup-next">▶ Next stop / அடுத்த நிறுத்தம்</b>' : '') +
        (stop.note ? `<br/><small>${esc(stop.note)}</small>` : '') +
        (stop.time ? `<br/>🕐 ${esc(stop.time)}` : '') +
        (stop.branch ? '<br/><small>Branch route / கிளை வழித்தடம்</small>' : '') +
        (stop.approx ? '<br/><small>Approximate location</small>' : '') + '</div>';
      const marker = L.marker([Number(stop.lat), Number(stop.lng)], {
        icon: stopIcon(stop, i, isNext),
        zIndexOffset: isNext ? 900 : 100,
      }).bindPopup(popup);
      // Readable name labels: permanent for next/first/last, hover for others
      const label = `${esc(stop.name || '')}${stop.nameTa ? ` · ${esc(stop.nameTa)}` : ''}`;
      if (label.trim()) {
        marker.bindTooltip(isNext ? `▶ ${label}` : label, {
          permanent: Boolean(isNext || i === 0 || i === pts.length - 1),
          direction: 'top',
          offset: [0, isNext ? -18 : -14],
          className: `stop-label${isNext ? ' stop-label-next' : ''}`,
          opacity: 1,
        });
      }
      marker.addTo(group);
    });
    group.addTo(map);
    stopLayerRef.current = group;
    fitOnce(map, buses, stops, fittedRef);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stops, nextStopName]);

  const fitRoute = () => {
    const map = mapRef.current;
    const pts = [...buses, ...stops].filter(valid).map((p) => [Number(p.lat), Number(p.lng)]);
    if (map && pts.length > 1) map.flyToBounds(L.latLngBounds(pts).pad(0.12), { duration: 0.9 });
  };
  const goToBus = () => {
    const map = mapRef.current;
    const bus = buses.find(valid);
    if (map && bus) map.flyTo([Number(bus.lat), Number(bus.lng)], Math.max(map.getZoom(), 14), { duration: 0.9 });
  };

  const hasPoints = buses.some(valid) || stops.some(valid);
  return (
    <div className="map-shell" style={{ height }}>
      <div ref={containerRef} className="map-canvas" />
      <div className="map-controls">
        <div className="map-toggle" role="group" aria-label="Map style">
          <button type="button" className={layer === 'street' ? 'active' : ''} onClick={() => setLayer('street')}>🗺️ Street</button>
          <button type="button" className={layer === 'satellite' ? 'active' : ''} onClick={() => setLayer('satellite')}>🛰️ Satellite</button>
        </div>
        <button type="button" className="map-action" onClick={goToBus} disabled={!buses.some(valid)}>🚌 Live bus</button>
        <button type="button" className="map-action" onClick={fitRoute} disabled={!hasPoints}>⛶ Full route</button>
      </div>
      {nextStopName && (
        <div className="map-next-chip">▶ Next stop: <b>{nextStopName}</b></div>
      )}
      {stops.length > 0 && (
        <div className="map-legend">
          <span><i className="legend-line main" /> Main Route / முக்கிய வழித்தடம்</span>
          <span><i className="legend-line branch" /> Branch / கிளை</span>
          <span><i className="legend-dot next" /> Next stop</span>
          <span>🚌 Live bus</span>
        </div>
      )}
      {!hasPoints && (
        <div className="map-empty">📍 Waiting for live bus locations… (start a trip or the GPS simulator)</div>
      )}
    </div>
  );
}

function glide(marker, target, animRef, key) {
  const from = marker.getLatLng();
  if (Math.abs(from.lat - target[0]) < 1e-7 && Math.abs(from.lng - target[1]) < 1e-7) return;
  cancelAnimationFrame(animRef.current.get(key));
  const start = performance.now();
  const dur = 1200;
  const step = (now) => {
    const t = Math.min(1, (now - start) / dur);
    const e = 1 - Math.pow(1 - t, 3);
    marker.setLatLng([from.lat + (target[0] - from.lat) * e, from.lng + (target[1] - from.lng) * e]);
    if (t < 1) animRef.current.set(key, requestAnimationFrame(step));
  };
  animRef.current.set(key, requestAnimationFrame(step));
}

function fitOnce(map, buses, stops, fittedRef) {
  if (fittedRef.current) return;
  const pts = [...buses, ...stops].filter(valid).map((p) => [Number(p.lat), Number(p.lng)]);
  if (!pts.length) return;
  fittedRef.current = true;
  if (pts.length === 1) map.setView(pts[0], 14);
  else map.fitBounds(L.latLngBounds(pts).pad(0.12));
}
