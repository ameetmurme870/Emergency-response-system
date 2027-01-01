import React, { useEffect, useRef } from 'react';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import countriesAtlas from 'world-atlas/countries-110m.json';

interface EarthGlobe3DProps {
  className?: string;
  userLat?: number;
  userLon?: number;
  isLive?: boolean;
}

type Ring = [number, number][]; // [lon, lat]

interface DecodedCountry {
  rings: Ring[];
}

// Decode exact real-world country borders & coastlines once at module load
const WORLD_COUNTRIES: DecodedCountry[] = (() => {
  const topo = countriesAtlas as unknown as Topology<{ countries: GeometryCollection }>;
  const geo = feature(topo, topo.objects.countries);
  const out: DecodedCountry[] = [];

  for (const feat of geo.features) {
    const geom = feat.geometry;
    if (!geom) continue;
    const rings: Ring[] = [];
    if (geom.type === 'Polygon') {
      for (const r of geom.coordinates) {
        rings.push(r as Ring);
      }
    } else if (geom.type === 'MultiPolygon') {
      for (const poly of geom.coordinates) {
        for (const r of poly) {
          rings.push(r as Ring);
        }
      }
    }
    if (rings.length > 0) out.push({ rings });
  }
  return out;
})();

const GLOBAL_HUBS: { lat: number; lon: number }[] = [
  { lat: 28.61, lon: 77.21 },   // New Delhi
  { lat: 51.51, lon: -0.12 },   // London
  { lat: 25.2, lon: 55.27 },    // Dubai
  { lat: 35.68, lon: 139.69 },  // Tokyo
  { lat: 1.35, lon: 103.82 },   // Singapore
  { lat: 40.71, lon: -74.01 },  // New York
  { lat: -33.86, lon: 151.21 }, // Sydney
];

const DEG = Math.PI / 180;

function project(
  lat: number,
  lon: number,
  rotY: number,
  rotX: number,
  radius: number,
  cx: number,
  cy: number
) {
  const phi = lat * DEG;
  const theta = lon * DEG + rotY;
  const cosPhi = Math.cos(phi);
  const x = cosPhi * Math.sin(theta);
  const y = Math.sin(phi);
  const z = cosPhi * Math.cos(theta);

  const cosX = Math.cos(rotX);
  const sinX = Math.sin(rotX);
  const y2 = y * cosX - z * sinX;
  const z2 = y * sinX + z * cosX;

  return {
    x: cx + x * radius,
    y: cy - y2 * radius,
    z: z2,
    visible: z2 > 0,
  };
}

/**
 * Draw a geographic ring onto a 3D orthographic sphere, clamping hidden segments
 * onto the horizon circle so filled continents never streak across the globe.
 */
function traceSphericalRing(
  ctx: CanvasRenderingContext2D,
  ring: Ring,
  rotY: number,
  rotX: number,
  radius: number,
  cx: number,
  cy: number
): boolean {
  let anyVisible = false;
  let started = false;

  for (let i = 0; i < ring.length; i++) {
    const [lon, lat] = ring[i];
    const p = project(lat, lon, rotY, rotX, radius, cx, cy);
    if (p.z > 0) {
      anyVisible = true;
      if (!started) {
        ctx.moveTo(p.x, p.y);
        started = true;
      } else {
        ctx.lineTo(p.x, p.y);
      }
    } else {
      // Project point onto horizon rim for clean continent clipping
      const dx = p.x - cx;
      const dy = p.y - cy;
      const d = Math.hypot(dx, dy) || 1;
      const hx = cx + (dx / d) * radius;
      const hy = cy + (dy / d) * radius;
      if (!started) {
        ctx.moveTo(hx, hy);
        started = true;
      } else {
        ctx.lineTo(hx, hy);
      }
    }
  }
  return anyVisible;
}

export const EarthGlobe3D: React.FC<EarthGlobe3DProps> = ({
  className = '',
  userLat = 17.9104,
  userLon = 77.5199,
  isLive = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const targetRef = useRef({ lat: userLat, lon: userLon, isLive });

  const stateRef = useRef({
    rotY: -userLon * DEG,
    rotX: Math.max(-0.75, Math.min(0.75, userLat * DEG)),
    dragging: false,
    lastX: 0,
    lastY: 0,
    autoSpin: false, // Stay centered on user's exact location unless they drag or hover-spin
    velY: 0.0018,
    resumeTimer: 0 as number,
  });

  // Smoothly focus globe when live GPS updates
  useEffect(() => {
    targetRef.current = { lat: userLat, lon: userLon, isLive };
    if (!stateRef.current.dragging) {
      stateRef.current.rotY = -userLon * DEG;
      stateRef.current.rotX = Math.max(-0.75, Math.min(0.75, userLat * DEG));
    }
  }, [userLat, userLon, isLive]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const stars = Array.from({ length: 56 }, (_, i) => ({
      x: ((i * 73.13) % 100) / 100,
      y: ((i * 41.77) % 100) / 100,
      r: i % 4 === 0 ? 1.5 : 0.85,
      phase: i * 0.65,
    }));

    let raf = 0;
    let time = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(rect.width * dpr));
      canvas.height = Math.max(1, Math.round(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const draw = () => {
      time += 0.022;
      const s = stateRef.current;
      const t = targetRef.current;

      if (!s.dragging && s.autoSpin) {
        s.rotY += s.velY;
      }

      const rect = canvas.getBoundingClientRect();
      const w = rect.width;
      const h = rect.height;
      const cx = w / 2;
      const cy = h / 2;
      const radius = Math.min(w, h) * 0.43;

      ctx.clearRect(0, 0, w, h);

      // Subtle starfield
      for (const st of stars) {
        const alpha = 0.22 + 0.55 * (0.5 + 0.5 * Math.sin(time * 1.8 + st.phase));
        ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(st.x * w, st.y * h, st.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Outer atmospheric glow halo
      const atmo = ctx.createRadialGradient(cx, cy, radius * 0.84, cx, cy, radius * 1.24);
      atmo.addColorStop(0, 'rgba(56, 189, 248, 0.36)');
      atmo.addColorStop(0.55, 'rgba(14, 165, 233, 0.14)');
      atmo.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = atmo;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 1.24, 0, Math.PI * 2);
      ctx.fill();

      // Earth ocean sphere gradient
      const ocean = ctx.createRadialGradient(
        cx - radius * 0.34,
        cy - radius * 0.34,
        radius * 0.1,
        cx,
        cy,
        radius
      );
      ocean.addColorStop(0, '#0ea5e9');
      ocean.addColorStop(0.35, '#0369a1');
      ocean.addColorStop(0.75, '#0c234a');
      ocean.addColorStop(1, '#04091a');

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fillStyle = ocean;
      ctx.fill();
      ctx.clip();

      // Fine lat/lon graticule
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.14)';
      ctx.lineWidth = 0.65;
      for (let lat = -60; lat <= 60; lat += 30) {
        ctx.beginPath();
        let started = false;
        for (let lon = -180; lon <= 180; lon += 5) {
          const p = project(lat, lon, s.rotY, s.rotX, radius, cx, cy);
          if (p.z > 0) {
            if (!started) {
              ctx.moveTo(p.x, p.y);
              started = true;
            } else ctx.lineTo(p.x, p.y);
          } else {
            started = false;
          }
        }
        ctx.stroke();
      }
      for (let lon = -180; lon < 180; lon += 30) {
        ctx.beginPath();
        let started = false;
        for (let lat = -85; lat <= 85; lat += 5) {
          const p = project(lat, lon, s.rotY, s.rotX, radius, cx, cy);
          if (p.z > 0) {
            if (!started) {
              ctx.moveTo(p.x, p.y);
              started = true;
            } else ctx.lineTo(p.x, p.y);
          } else {
            started = false;
          }
        }
        ctx.stroke();
      }

      // Real exact Earth countries & coastlines from world-atlas
      ctx.fillStyle = '#22c55e';
      ctx.strokeStyle = 'rgba(209, 250, 229, 0.55)';
      ctx.lineWidth = 0.55;

      for (const country of WORLD_COUNTRIES) {
        ctx.beginPath();
        let visible = false;
        for (const ring of country.rings) {
          if (traceSphericalRing(ctx, ring, s.rotY, s.rotX, radius, cx, cy)) {
            visible = true;
          }
        }
        if (visible) {
          ctx.fill();
          ctx.stroke();
        }
      }

      // Slight terrain shading overlay for 3D depth
      const shade = ctx.createRadialGradient(
        cx - radius * 0.35,
        cy - radius * 0.3,
        radius * 0.15,
        cx + radius * 0.15,
        cy + radius * 0.15,
        radius * 1.15
      );
      shade.addColorStop(0, 'rgba(255, 255, 255, 0.12)');
      shade.addColorStop(0.55, 'rgba(15, 23, 42, 0)');
      shade.addColorStop(1, 'rgba(2, 6, 23, 0.58)');
      ctx.fillStyle = shade;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();

      // Animated emergency arcs radiating from user's exact location
      const userP = project(t.lat, t.lon, s.rotY, s.rotX, radius, cx, cy);
      for (const hub of GLOBAL_HUBS) {
        const hubP = project(hub.lat, hub.lon, s.rotY, s.rotX, radius, cx, cy);
        if (userP.z < -0.1 && hubP.z < -0.1) continue;

        ctx.beginPath();
        let started = false;
        const steps = 20;
        for (let k = 0; k <= steps; k++) {
          const frac = k / steps;
          const lat = t.lat + (hub.lat - t.lat) * frac;
          const lon = t.lon + (hub.lon - t.lon) * frac;
          const lift = 1 + Math.sin(frac * Math.PI) * 0.12;
          const p = project(lat, lon, s.rotY, s.rotX, radius * lift, cx, cy);
          if (p.z > 0) {
            if (!started) {
              ctx.moveTo(p.x, p.y);
              started = true;
            } else ctx.lineTo(p.x, p.y);
          } else {
            started = false;
          }
        }
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.65)';
        ctx.lineWidth = 1.1;
        ctx.setLineDash([4, 4]);
        ctx.lineDashOffset = -time * 16;
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Inner rim light
      const rim = ctx.createRadialGradient(cx, cy, radius * 0.86, cx, cy, radius);
      rim.addColorStop(0, 'rgba(186,230,253,0)');
      rim.addColorStop(1, 'rgba(186,230,253,0.42)');
      ctx.fillStyle = rim;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();

      // Secondary hub dots
      for (const hub of GLOBAL_HUBS) {
        const p = project(hub.lat, hub.lon, s.rotY, s.rotX, radius, cx, cy);
        if (!p.visible) continue;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.3, 0, Math.PI * 2);
        ctx.fillStyle = '#fde047';
        ctx.fill();
      }

      // Exact User Location Pin with radar pulse
      if (userP.visible) {
        const pulse = (time * 0.85) % 1;
        ctx.beginPath();
        ctx.arc(userP.x, userP.y, 4 + pulse * 20, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(244, 63, 94, ${(1 - pulse) * 0.95})`;
        ctx.lineWidth = 2.2;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(userP.x, userP.y, 5.2, 0, Math.PI * 2);
        ctx.fillStyle = '#e11d48';
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Crisp pill label with exact coordinates
        const label = t.isLive
          ? `YOU • ${t.lat.toFixed(2)}°, ${t.lon.toFixed(2)}°`
          : `BIDAR • ${t.lat.toFixed(2)}°, ${t.lon.toFixed(2)}°`;
        ctx.font = '700 10px Inter, system-ui, sans-serif';
        const tw = ctx.measureText(label).width;
        const lx = Math.min(Math.max(userP.x + 10, 6), w - tw - 16);
        const ly = Math.max(userP.y - 10, 14);
        ctx.fillStyle = 'rgba(2, 6, 23, 0.82)';
        ctx.beginPath();
        ctx.roundRect(lx, ly - 10, tw + 10, 16, 6);
        ctx.fill();
        ctx.strokeStyle = 'rgba(244, 63, 94, 0.8)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.fillText(label, lx + 5, ly + 1);
      }

      raf = window.requestAnimationFrame(draw);
    };

    raf = window.requestAnimationFrame(draw);

    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      if (stateRef.current.resumeTimer) window.clearTimeout(stateRef.current.resumeTimer);
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = stateRef.current;
    s.dragging = true;
    s.autoSpin = false;
    s.lastX = e.clientX;
    s.lastY = e.clientY;
    if (s.resumeTimer) window.clearTimeout(s.resumeTimer);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = stateRef.current;
    if (!s.dragging) return;
    const dx = e.clientX - s.lastX;
    const dy = e.clientY - s.lastY;
    s.rotY += dx * 0.008;
    s.rotX = Math.max(-0.85, Math.min(0.85, s.rotX + dy * 0.006));
    s.lastX = e.clientX;
    s.lastY = e.clientY;
  };

  const handlePointerUp = () => {
    const s = stateRef.current;
    s.dragging = false;
    // Gently drift back? Keep where user dragged so they can inspect any country.
  };

  return (
    <div className={`relative select-none ${className}`}>
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        aria-label="Interactive 3D Earth showing real coastlines and exact GPS location"
        className="w-full h-full cursor-grab active:cursor-grabbing touch-none"
      />
      <div className="pointer-events-none absolute bottom-1.5 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-slate-950/70 border border-white/15 text-[10px] font-semibold text-sky-100 backdrop-blur-sm whitespace-nowrap">
        {isLive ? 'Live GPS Locked' : 'Default: Bidar, India'} &bull; Drag to rotate
      </div>
    </div>
  );
};
