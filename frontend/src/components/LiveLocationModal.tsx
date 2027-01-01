import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Copy,
  Check,
  ExternalLink,
  Flame,
  Hospital,
  Loader2,
  MapPin,
  MessageCircle,
  Navigation,
  RefreshCw,
  Send,
  Shield,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSafety } from '../context/SafetyContext';
import { POILocation } from '../types';
import { SafetyMap } from './SafetyMap';

interface LiveLocationModalProps {
  open: boolean;
  onClose: () => void;
}

interface NearbyPlaces {
  hospital?: POILocation;
  police?: POILocation;
  fire?: POILocation;
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 100) / 100;
}

function toWaNumber(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export const LiveLocationModal: React.FC<LiveLocationModalProps> = ({ open, onClose }) => {
  const { user } = useAuth();
  const { coords, gpsStatus, contacts } = useSafety();

  const [activeCoords, setActiveCoords] = useState(coords);
  const [liveLocked, setLiveLocked] = useState(gpsStatus === 'locked');
  const [address, setAddress] = useState('');
  const [places, setPlaces] = useState<NearbyPlaces>({});
  const [loadingPlaces, setLoadingPlaces] = useState(false);
  const [refreshingGps, setRefreshingGps] = useState(false);
  const [copied, setCopied] = useState(false);
  const [geoError, setGeoError] = useState('');

  useEffect(() => {
    if (open) {
      setActiveCoords(coords);
      setLiveLocked(gpsStatus === 'locked');
    }
  }, [open, coords, gpsStatus]);

  const fetchNearbyAndAddress = useCallback(async (lat: number, lon: number) => {
    setLoadingPlaces(true);
    try {
      // 1. Reverse geocode address (Nominatim)
      fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.display_name) setAddress(data.display_name);
        })
        .catch(() => {});

      // 2. Query nearest Hospital, Police Station & Fire Station via Overpass API
      const query = `[out:json][timeout:12];(
        node["amenity"~"hospital|clinic"](around:10000,${lat},${lon});
        way["amenity"~"hospital|clinic"](around:10000,${lat},${lon});
        node["amenity"="police"](around:10000,${lat},${lon});
        way["amenity"="police"](around:10000,${lat},${lon});
        node["amenity"="fire_station"](around:10000,${lat},${lon});
        way["amenity"="fire_station"](around:10000,${lat},${lon});
      );out center 40;`;

      const res = await fetch('https://overpass-api.de/api/interpreter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `data=${encodeURIComponent(query)}`,
      });
      if (!res.ok) return;
      const json = await res.json();
      const elements: Array<{
        lat?: number;
        lon?: number;
        center?: { lat: number; lon: number };
        tags?: Record<string, string>;
      }> = json.elements || [];

      const pickNearest = (amenities: string[], fallbackName: string): POILocation | undefined => {
        let best: POILocation | undefined;
        let bestDist = Infinity;
        for (const el of elements) {
          const amenity = el.tags?.amenity || '';
          if (!amenities.includes(amenity)) continue;
          const elLat = el.lat ?? el.center?.lat;
          const elLon = el.lon ?? el.center?.lon;
          if (elLat == null || elLon == null) continue;
          const dist = haversineKm(lat, lon, elLat, elLon);
          if (dist < bestDist) {
            bestDist = dist;
            best = {
              name: el.tags?.name || fallbackName,
              lat: elLat,
              lon: elLon,
              distance_km: dist,
              phone: el.tags?.phone || el.tags?.['contact:phone'] || '',
            };
          }
        }
        return best;
      };

      setPlaces({
        hospital: pickNearest(['hospital', 'clinic'], 'Nearest Hospital'),
        police: pickNearest(['police'], 'Nearest Police Station'),
        fire: pickNearest(['fire_station'], 'Nearest Fire Station'),
      });
    } catch {
      // Keep graceful fallback links visible
    } finally {
      setLoadingPlaces(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    fetchNearbyAndAddress(activeCoords.lat, activeCoords.lon);
  }, [open, activeCoords.lat, activeCoords.lon, fetchNearbyAndAddress]);

  const handleRefreshGps = () => {
    setGeoError('');
    if (!('geolocation' in navigator)) {
      setGeoError('GPS is not supported in this browser.');
      return;
    }
    setRefreshingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const next = { lat: pos.coords.latitude, lon: pos.coords.longitude };
        setActiveCoords(next);
        setLiveLocked(true);
        setRefreshingGps(false);
      },
      (err) => {
        setGeoError(err.message || 'Location permission denied. Enable GPS to get real coordinates.');
        setRefreshingGps(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  if (!open) return null;

  const mapsLink = `https://www.google.com/maps?q=${activeCoords.lat.toFixed(6)},${activeCoords.lon.toFixed(6)}`;
  const shareText = `🚨 EMERGENCY LOCATION (${user?.name || 'SurakshaSathi User'})\nLive GPS: ${activeCoords.lat.toFixed(6)}, ${activeCoords.lon.toFixed(6)}${
    address ? `\nAddress: ${address}` : ''
  }\nMap: ${mapsLink}${
    places.hospital ? `\nNearest Hospital: ${places.hospital.name} (${places.hospital.distance_km} km)` : ''
  }${places.police ? `\nNearest Police: ${places.police.name} (${places.police.distance_km} km)` : ''}`;

  const handleCopy = () => {
    navigator.clipboard?.writeText(shareText).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="live-location-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-4 sm:p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 id="live-location-title" className="text-lg sm:text-xl font-black flex items-center gap-2">
              <span className="w-9 h-9 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                <MapPin className="w-5 h-5" />
              </span>
              Live GPS &amp; Nearby Emergency Help
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Coordinates:{' '}
              <strong className="text-slate-800 dark:text-slate-200 font-mono">
                {activeCoords.lat.toFixed(6)}, {activeCoords.lon.toFixed(6)}
              </strong>{' '}
              <span
                className={`ml-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                  liveLocked
                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                }`}
              >
                {liveLocked ? 'Live GPS Locked' : 'Default / Approx'}
              </span>
            </p>
            {address && (
              <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2">{address}</p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close location map"
            className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Action Toolbar */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleRefreshGps}
            disabled={refreshingGps}
            className="px-3.5 py-2 rounded-xl btn-primary text-xs flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshingGps ? 'animate-spin' : ''}`} />
            {refreshingGps ? 'Locating…' : 'Use Real Live GPS'}
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold flex items-center gap-1.5 transition"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied!' : 'Copy Live Map Link'}
          </button>
          <a
            href={mapsLink}
            target="_blank"
            rel="noreferrer"
            className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold flex items-center gap-1.5 transition"
          >
            <ExternalLink className="w-3.5 h-3.5" /> Open in Google Maps
          </a>
        </div>

        {geoError && (
          <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200 font-semibold">
            {geoError}
          </div>
        )}

        {/* Interactive Leaflet Map */}
        <SafetyMap
          lat={activeCoords.lat}
          lon={activeCoords.lon}
          hospital={places.hospital}
          police={places.police}
          heightClass="h-64 sm:h-72"
        />

        {/* Nearest Emergency Services */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-500">
              Nearest Emergency Services
            </h3>
            {loadingPlaces && (
              <span className="text-[11px] font-semibold text-sky-600 flex items-center gap-1">
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> Scanning OpenStreetMap…
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {/* Hospital */}
            <div className="p-3 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/60 space-y-1.5">
              <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300 text-xs font-extrabold">
                <Hospital className="w-4 h-4" /> Hospital
              </div>
              {places.hospital ? (
                <>
                  <p className="text-xs font-bold line-clamp-1">{places.hospital.name}</p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    {places.hospital.distance_km} km away
                  </p>
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&origin=${activeCoords.lat},${activeCoords.lon}&destination=${places.hospital.lat},${places.hospital.lon}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 hover:underline"
                  >
                    <Navigation className="w-3 h-3" /> Directions
                  </a>
                </>
              ) : (
                <a
                  href={`https://www.google.com/maps/search/hospital/@${activeCoords.lat},${activeCoords.lon},14z`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 hover:underline inline-flex items-center gap-1"
                >
                  Search Hospitals <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>

            {/* Police */}
            <div className="p-3 rounded-2xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-800/60 space-y-1.5">
              <div className="flex items-center gap-1.5 text-blue-700 dark:text-blue-300 text-xs font-extrabold">
                <Shield className="w-4 h-4" /> Police Station
              </div>
              {places.police ? (
                <>
                  <p className="text-xs font-bold line-clamp-1">{places.police.name}</p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    {places.police.distance_km} km away
                  </p>
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&origin=${activeCoords.lat},${activeCoords.lon}&destination=${places.police.lat},${places.police.lon}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-700 dark:text-blue-300 hover:underline"
                  >
                    <Navigation className="w-3 h-3" /> Directions
                  </a>
                </>
              ) : (
                <a
                  href={`https://www.google.com/maps/search/police+station/@${activeCoords.lat},${activeCoords.lon},14z`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[11px] font-bold text-blue-700 dark:text-blue-300 hover:underline inline-flex items-center gap-1"
                >
                  Search Police <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>

            {/* Fire Station */}
            <div className="p-3 rounded-2xl bg-orange-50/70 dark:bg-orange-950/30 border border-orange-200/80 dark:border-orange-800/60 space-y-1.5">
              <div className="flex items-center gap-1.5 text-orange-700 dark:text-orange-300 text-xs font-extrabold">
                <Flame className="w-4 h-4" /> Fire Station
              </div>
              {places.fire ? (
                <>
                  <p className="text-xs font-bold line-clamp-1">{places.fire.name}</p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    {places.fire.distance_km} km away
                  </p>
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&origin=${activeCoords.lat},${activeCoords.lon}&destination=${places.fire.lat},${places.fire.lon}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-orange-700 dark:text-orange-300 hover:underline"
                  >
                    <Navigation className="w-3 h-3" /> Directions
                  </a>
                </>
              ) : (
                <a
                  href={`https://www.google.com/maps/search/fire+station/@${activeCoords.lat},${activeCoords.lon},14z`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[11px] font-bold text-orange-700 dark:text-orange-300 hover:underline inline-flex items-center gap-1"
                >
                  Search Fire Stations <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </div>
        </section>

        {/* Share Location with Saved Parents / Emergency Contacts */}
        <section className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-rose-600" />
              Send Live Location to Saved Contacts
            </h3>
            <Link
              to="/contacts"
              onClick={onClose}
              className="text-[11px] font-bold text-rose-600 hover:underline"
            >
              Manage Contacts
            </Link>
          </div>

          {contacts.length === 0 ? (
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-dashed border-slate-300 dark:border-slate-700 text-xs flex flex-wrap items-center justify-between gap-2">
              <span className="text-slate-600 dark:text-slate-300">
                No emergency contacts saved yet. Add parents or trusted friends to share your live location in one tap.
              </span>
              <Link
                to="/contacts"
                onClick={onClose}
                className="px-3 py-1.5 rounded-xl btn-primary text-xs"
              >
                Add Contact
              </Link>
            </div>
          ) : (
            <div className="space-y-2">
              {contacts.map((c) => {
                const smsHref = `sms:${c.phone}?body=${encodeURIComponent(shareText)}`;
                const waHref = `https://wa.me/${toWaNumber(c.phone)}?text=${encodeURIComponent(shareText)}`;
                return (
                  <div
                    key={c.id}
                    className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-extrabold truncate">
                        {c.name}{' '}
                        <span className="text-[11px] font-semibold text-slate-500">
                          ({c.relationship})
                        </span>
                      </p>
                      <p className="text-[11px] font-mono text-slate-500">{c.phone}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <a
                        href={smsHref}
                        className="px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1 transition"
                      >
                        <Send className="w-3 h-3" /> SMS
                      </a>
                      <a
                        href={waHref}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1 transition"
                      >
                        <MessageCircle className="w-3 h-3" /> WhatsApp
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
