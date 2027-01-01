import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Flame,
  Hospital,
  Loader2,
  MapPin,
  Navigation,
  RefreshCw,
  Send,
  Shield,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSafety } from '../context/SafetyContext';
import { apiRequest } from '../lib/api';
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

  // Direct backend send state (no new tabs / no WhatsApp prompt)
  const [sendingId, setSendingId] = useState<number | 'all' | null>(null);
  const [sentIds, setSentIds] = useState<number[]>([]);
  const [sendStatus, setSendStatus] = useState<{ msg: string; isError?: boolean } | null>(null);

  useEffect(() => {
    if (open) {
      setActiveCoords(coords);
      setLiveLocked(gpsStatus === 'locked');
      setSendStatus(null);
      setSentIds([]);
    }
  }, [open, coords, gpsStatus]);

  const fetchNearbyAndAddress = useCallback(async (lat: number, lon: number) => {
    setLoadingPlaces(true);
    try {
      fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.display_name) setAddress(data.display_name);
        })
        .catch(() => {});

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
      // keep fallback links visible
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
        setActiveCoords({ lat: pos.coords.latitude, lon: pos.coords.longitude });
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

  const handleSendDirect = async (contactId?: number) => {
    setSendStatus(null);
    setSendingId(contactId ?? 'all');
    try {
      const res = await apiRequest<{
        sent_count: number;
        delivered_ids: number[];
        failed_ids: number[];
        twilio_configured: boolean;
        is_sandbox: boolean;
        contacts: Array<{ id: number; name: string; phone: string }>;
        results: Array<{ contact_id: number; channel: string; status: string; provider_sid?: string }>;
      }>('/api/contacts/share-location', {
        method: 'POST',
        body: JSON.stringify({
          latitude: activeCoords.lat,
          longitude: activeCoords.lon,
          address,
          nearest_hospital: places.hospital
            ? `${places.hospital.name} (${places.hospital.distance_km} km)`
            : '',
          nearest_police: places.police
            ? `${places.police.name} (${places.police.distance_km} km)`
            : '',
          contact_ids: contactId ? [contactId] : undefined,
        }),
      });
      if (res.delivered_ids && res.delivered_ids.length > 0) {
        setSentIds((prev) => Array.from(new Set([...prev, ...res.delivered_ids])));
        const deliveredNames = res.contacts
          .filter((c) => res.delivered_ids.includes(c.id))
          .map((c) => c.name)
          .join(', ');
        setSendStatus({
          msg: `Location delivered to ${deliveredNames}!`,
        });
      } else if (!res.twilio_configured) {
        setSendStatus({
          msg: 'Not delivered yet: Twilio SMS/WhatsApp keys are not configured on the server. Tap "SMS App" on a contact or add TWILIO keys in Render/backend .env.',
          isError: true,
        });
      } else if (res.failed_ids && res.failed_ids.length > 0) {
        const errDetail = res.results.find((r) => r.status === 'failed')?.provider_sid || 'Twilio rejected the request';
        setSendStatus({
          msg: `Delivery failed (${errDetail}). Check Twilio credentials/number verification.`,
          isError: true,
        });
      } else {
        setSendStatus({
          msg: 'Backend logged the request in Sandbox/Demo mode — no real message was sent.',
          isError: true,
        });
      }
    } catch (err) {
      setSendStatus({
        msg: err instanceof Error ? err.message : 'Could not send location. Check backend connection.',
        isError: true,
      });
    } finally {
      setSendingId(null);
    }
  };

  if (!open) return null;

  const mapsLink = `https://www.google.com/maps?q=${activeCoords.lat.toFixed(6)},${activeCoords.lon.toFixed(6)}`;
  const copyText = `EMERGENCY LOCATION (${user?.name || 'SurakshaSathi User'})\nGPS: ${activeCoords.lat.toFixed(6)}, ${activeCoords.lon.toFixed(6)}${
    address ? `\nAddress: ${address}` : ''
  }\nMap: ${mapsLink}`;

  const handleCopy = () => {
    navigator.clipboard?.writeText(copyText).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-2.5 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="live-location-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-5xl rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-4 sm:p-5 space-y-3"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Compact Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
              <MapPin className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 id="live-location-title" className="text-base sm:text-lg font-black leading-tight">
                  Live GPS &amp; Share Location
                </h2>
                <span className="text-[11px] font-mono font-bold text-slate-700 dark:text-slate-200">
                  {activeCoords.lat.toFixed(5)}, {activeCoords.lon.toFixed(5)}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase ${
                    liveLocked
                      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                  }`}
                >
                  {liveLocked ? 'Live' : 'Approx'}
                </span>
              </div>
              {address && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-2xl">
                  {address}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleRefreshGps}
              disabled={refreshingGps}
              className="px-2.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold flex items-center gap-1 transition"
              title="Refresh real live GPS coordinates"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshingGps ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">{refreshingGps ? 'Locating…' : 'Live GPS'}</span>
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[11px] font-bold flex items-center gap-1 transition"
              title="Copy map link"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{copied ? 'Copied' : 'Copy'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close location map"
              className="p-1.5 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {geoError && (
          <div className="px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-[11px] text-amber-800 dark:text-amber-200 font-semibold">
            {geoError}
          </div>
        )}

        {/* Zero-scroll 2-column layout on desktop */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
          {/* Left: Interactive Map */}
          <div className="lg:col-span-7 flex flex-col">
            <SafetyMap
              lat={activeCoords.lat}
              lon={activeCoords.lon}
              hospital={places.hospital}
              police={places.police}
              heightClass="h-44 sm:h-52 lg:h-[300px]"
            />
          </div>

          {/* Right: Nearby Emergency Services + Direct Send to Saved Contacts */}
          <div className="lg:col-span-5 flex flex-col justify-between gap-3">
            {/* Compact Nearby Services */}
            <section className="space-y-1.5">
              <div className="flex items-center justify-between">
                <h3 className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                  Nearest Emergency Services
                </h3>
                {loadingPlaces && <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-600" />}
              </div>

              <div className="space-y-1.5">
                {/* Hospital */}
                <div className="px-3 py-2 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/60 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <Hospital className="w-4 h-4 text-emerald-600 shrink-0" />
                    <div className="min-w-0">
                      <p className="font-bold truncate">
                        {places.hospital ? places.hospital.name : 'Hospital'}
                      </p>
                      {places.hospital && (
                        <p className="text-[10px] text-slate-500">{places.hospital.distance_km} km away</p>
                      )}
                    </div>
                  </div>
                  <a
                    href={
                      places.hospital
                        ? `https://www.google.com/maps/dir/?api=1&origin=${activeCoords.lat},${activeCoords.lon}&destination=${places.hospital.lat},${places.hospital.lon}`
                        : `https://www.google.com/maps/search/hospital/@${activeCoords.lat},${activeCoords.lon},14z`
                    }
                    target="_blank"
                    rel="noreferrer"
                    className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 shrink-0 inline-flex items-center gap-1 hover:underline"
                  >
                    {places.hospital ? <Navigation className="w-3 h-3" /> : <ExternalLink className="w-3 h-3" />}
                    {places.hospital ? 'Go' : 'Find'}
                  </a>
                </div>

                {/* Police */}
                <div className="px-3 py-2 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-800/60 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <Shield className="w-4 h-4 text-blue-600 shrink-0" />
                    <div className="min-w-0">
                      <p className="font-bold truncate">
                        {places.police ? places.police.name : 'Police Station'}
                      </p>
                      {places.police && (
                        <p className="text-[10px] text-slate-500">{places.police.distance_km} km away</p>
                      )}
                    </div>
                  </div>
                  <a
                    href={
                      places.police
                        ? `https://www.google.com/maps/dir/?api=1&origin=${activeCoords.lat},${activeCoords.lon}&destination=${places.police.lat},${places.police.lon}`
                        : `https://www.google.com/maps/search/police+station/@${activeCoords.lat},${activeCoords.lon},14z`
                    }
                    target="_blank"
                    rel="noreferrer"
                    className="text-[11px] font-bold text-blue-700 dark:text-blue-300 shrink-0 inline-flex items-center gap-1 hover:underline"
                  >
                    {places.police ? <Navigation className="w-3 h-3" /> : <ExternalLink className="w-3 h-3" />}
                    {places.police ? 'Go' : 'Find'}
                  </a>
                </div>

                {/* Fire */}
                <div className="px-3 py-2 rounded-xl bg-orange-50/70 dark:bg-orange-950/30 border border-orange-200/80 dark:border-orange-800/60 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <Flame className="w-4 h-4 text-orange-600 shrink-0" />
                    <div className="min-w-0">
                      <p className="font-bold truncate">
                        {places.fire ? places.fire.name : 'Fire Station'}
                      </p>
                      {places.fire && (
                        <p className="text-[10px] text-slate-500">{places.fire.distance_km} km away</p>
                      )}
                    </div>
                  </div>
                  <a
                    href={
                      places.fire
                        ? `https://www.google.com/maps/dir/?api=1&origin=${activeCoords.lat},${activeCoords.lon}&destination=${places.fire.lat},${places.fire.lon}`
                        : `https://www.google.com/maps/search/fire+station/@${activeCoords.lat},${activeCoords.lon},14z`
                    }
                    target="_blank"
                    rel="noreferrer"
                    className="text-[11px] font-bold text-orange-700 dark:text-orange-300 shrink-0 inline-flex items-center gap-1 hover:underline"
                  >
                    {places.fire ? <Navigation className="w-3 h-3" /> : <ExternalLink className="w-3 h-3" />}
                    {places.fire ? 'Go' : 'Find'}
                  </a>
                </div>
              </div>
            </section>

            {/* Saved Contacts — One Direct Send Option (no new tab) */}
            <section className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[11px] font-black uppercase tracking-wider text-slate-500 flex items-center gap-1">
                  <Users className="w-3.5 h-3.5 text-rose-600" />
                  Saved Contacts ({contacts.length})
                </h3>
                {contacts.length > 1 ? (
                  <button
                    type="button"
                    disabled={sendingId !== null}
                    onClick={() => handleSendDirect()}
                    className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white text-[11px] font-bold flex items-center gap-1 shadow-sm disabled:opacity-60 transition"
                  >
                    {sendingId === 'all' ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Send className="w-3 h-3" />
                    )}
                    Send to All
                  </button>
                ) : (
                  <Link
                    to="/contacts"
                    onClick={onClose}
                    className="text-[11px] font-bold text-rose-600 hover:underline"
                  >
                    Manage
                  </Link>
                )}
              </div>

              {contacts.length === 0 ? (
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-dashed border-slate-300 dark:border-slate-700 text-[11px] flex items-center justify-between gap-2">
                  <span className="text-slate-600 dark:text-slate-300">No saved contacts yet.</span>
                  <Link
                    to="/contacts"
                    onClick={onClose}
                    className="px-2.5 py-1 rounded-lg btn-primary text-[11px] shrink-0"
                  >
                    Add
                  </Link>
                </div>
              ) : (
                <div className="space-y-1.5 max-h-36 overflow-y-auto pr-0.5">
                  {contacts.map((c) => {
                    const isSent = sentIds.includes(c.id);
                    const isSending = sendingId === c.id || sendingId === 'all';
                    return (
                      <div
                        key={c.id}
                        className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold truncate">
                            {c.name}{' '}
                            <span className="text-[10px] font-semibold text-slate-500">
                              ({c.relationship})
                            </span>
                          </p>
                          <p className="text-[10px] font-mono text-slate-500">{c.phone}</p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={sendingId !== null}
                            onClick={() => handleSendDirect(c.id)}
                            className={`px-3 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 transition active:scale-95 disabled:opacity-60 ${
                              isSent
                                ? 'bg-emerald-600 text-white'
                                : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                            }`}
                          >
                            {isSending ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : isSent ? (
                              <CheckCircle2 className="w-3 h-3" />
                            ) : (
                              <Send className="w-3 h-3" />
                            )}
                            {isSent ? 'Delivered' : 'Send Location'}
                          </button>
                          {sendStatus?.isError && (
                            <a
                              href={`sms:${c.phone}?body=${encodeURIComponent(copyText)}`}
                              className="px-2 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-700 text-white text-[10px] font-bold hover:bg-slate-800 transition"
                              title="Send via phone SMS app"
                            >
                              SMS App
                            </a>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {sendStatus && (
                <p
                  className={`text-[11px] font-semibold ${
                    sendStatus.isError
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  {sendStatus.msg}
                </p>
              )}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};
