import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

export interface MapMarkerPoint {
  id: string;
  lat: number;
  lng: number;
  title: string;
  subtitle?: string;
  kind: 'donor' | 'ngo' | 'volunteer' | 'selected';
}

export interface MapRouteLine {
  id: string;
  from: [number, number];
  to: [number, number];
  label?: string;
}

interface FoodBridgeMapProps {
  markers: MapMarkerPoint[];
  routes?: MapRouteLine[];
  center?: [number, number];
  zoom?: number;
  heightClass?: string;
  interactivePick?: boolean;
  onPickLocation?: (lat: number, lng: number) => void;
}

function createPinIcon(kind: MapMarkerPoint['kind']) {
  const colors: Record<MapMarkerPoint['kind'], { bg: string; ring: string; label: string }> = {
    donor: { bg: '#15803D', ring: '#BBF7D0', label: 'D' },
    ngo: { bg: '#EA580C', ring: '#FED7AA', label: 'N' },
    volunteer: { bg: '#0F172A', ring: '#CBD5E1', label: 'V' },
    selected: { bg: '#166534', ring: '#FDBA74', label: 'P' },
  };
  const cfg = colors[kind];
  return L.divIcon({
    className: 'foodbridge-map-pin',
    html: `<div style="width:28px;height:28px;border-radius:9999px;background:${cfg.bg};border:3px solid ${cfg.ring};color:#fff;font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 6px rgba(0,0,0,0.28);">${cfg.label}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
  });
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function FoodBridgeMap({
  markers,
  routes = [],
  center = [37.7749, -122.411],
  zoom = 13,
  heightClass = 'h-80',
  interactivePick = false,
  onPickLocation,
}: FoodBridgeMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center,
      zoom,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const handleClick = (e: L.LeafletMouseEvent) => {
      if (interactivePick && onPickLocation) {
        onPickLocation(
          Math.round(e.latlng.lat * 10000) / 10000,
          Math.round(e.latlng.lng * 10000) / 10000
        );
      }
    };

    map.on('click', handleClick);
    return () => {
      map.off('click', handleClick);
    };
  }, [interactivePick, onPickLocation]);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    for (const route of routes) {
      L.polyline([route.from, route.to], {
        color: '#EA580C',
        weight: 3,
        dashArray: '6 6',
        opacity: 0.85,
      }).addTo(group);
    }

    const bounds: [number, number][] = [];
    for (const pt of markers) {
      if (!Number.isFinite(pt.lat) || !Number.isFinite(pt.lng)) continue;
      bounds.push([pt.lat, pt.lng]);
      const marker = L.marker([pt.lat, pt.lng], { icon: createPinIcon(pt.kind) });
      const popupHtml = `<div style="font-family:sans-serif;min-width:150px;"><strong style="color:#111C16;font-size:13px;">${escapeHtml(
        pt.title
      )}</strong>${
        pt.subtitle
          ? `<div style="color:#475569;font-size:11px;margin-top:3px;">${escapeHtml(pt.subtitle)}</div>`
          : ''
      }</div>`;
      marker.bindPopup(popupHtml);
      marker.addTo(group);
    }

    if (bounds.length > 1 && !interactivePick) {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14 });
    } else if (bounds.length === 1) {
      map.setView(bounds[0], zoom);
    }
  }, [markers, routes, interactivePick, zoom]);

  return (
    <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
      <div ref={containerRef} className={`w-full ${heightClass}`} />
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2 bg-white border-t border-slate-200 text-xs text-slate-600">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-700 inline-block" />
            Donor Pickup
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-orange-600 inline-block" />
            NGO Receiver
          </span>
          {routes.length > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 border-t-2 border-dashed border-orange-600 inline-block" />
              Active Route
            </span>
          )}
        </div>
        {interactivePick && (
          <span className="text-emerald-800 font-medium">
            Click anywhere on map to set pickup coordinates
          </span>
        )}
      </div>
    </div>
  );
}
