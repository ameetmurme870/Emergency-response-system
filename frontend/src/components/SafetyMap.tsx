import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { POILocation } from '../types';

interface SafetyMapProps {
  lat: number;
  lon: number;
  hospital?: POILocation;
  police?: POILocation;
  heightClass?: string;
}

export const SafetyMap: React.FC<SafetyMapProps> = ({
  lat,
  lon,
  hospital,
  police,
  heightClass = 'h-72 sm:h-80',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current).setView([lat, lon], 14);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);
    const layer = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerRef.current = layer;

    const timer = window.setTimeout(() => map.invalidateSize(), 120);

    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    const bounds: [number, number][] = [[lat, lon]];

    // Victim live marker
    L.circleMarker([lat, lon], {
      radius: 10,
      color: '#ffffff',
      weight: 3,
      fillColor: '#dc2626',
      fillOpacity: 1,
    })
      .bindPopup(`<b>User Live Location</b><br/>${lat.toFixed(5)}, ${lon.toFixed(5)}`)
      .addTo(layer);

    if (hospital?.lat && hospital?.lon) {
      bounds.push([hospital.lat, hospital.lon]);
      L.circleMarker([hospital.lat, hospital.lon], {
        radius: 8,
        color: '#ffffff',
        weight: 2,
        fillColor: '#059669',
        fillOpacity: 1,
      })
        .bindPopup(`<b>Hospital:</b> ${hospital.name || 'Nearest Hospital'} (${hospital.distance_km ?? '?'} km)`)
        .addTo(layer);

      L.polyline(
        [
          [lat, lon],
          [hospital.lat, hospital.lon],
        ],
        { color: '#dc2626', weight: 3, dashArray: '6, 6' }
      ).addTo(layer);
    }

    if (police?.lat && police?.lon) {
      bounds.push([police.lat, police.lon]);
      L.circleMarker([police.lat, police.lon], {
        radius: 8,
        color: '#ffffff',
        weight: 2,
        fillColor: '#2563eb',
        fillOpacity: 1,
      })
        .bindPopup(`<b>Police:</b> ${police.name || 'Nearest Police'} (${police.distance_km ?? '?'} km)`)
        .addTo(layer);
    }

    if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [32, 32] });
    } else {
      map.setView([lat, lon], 15);
    }
  }, [lat, lon, hospital, police]);

  const googleKey = import.meta.env.VITE_GOOGLE_MAPS_KEY;

  return (
    <div className="space-y-2">
      <div
        ref={containerRef}
        className={`w-full ${heightClass} rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800`}
      />
      {googleKey && (
        <a
          href={`https://www.google.com/maps/search/?api=1&query=${lat},${lon}`}
          target="_blank"
          rel="noreferrer"
          className="inline-block text-xs font-semibold text-red-600 underline"
        >
          Open in Google Maps
        </a>
      )}
    </div>
  );
};
