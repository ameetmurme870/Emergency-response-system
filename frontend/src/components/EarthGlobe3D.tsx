import React, { useEffect, useRef } from 'react';

type LatLon = [number, number];

// Simplified recognizable continent polygons [lat, lon]
const CONTINENTS: LatLon[][] = [
  // North America
  [[70,-162],[72,-140],[68,-120],[62,-95],[58,-78],[50,-64],[44,-66],[38,-75],[30,-81],[25,-81],[29,-85],[29,-94],[21,-97],[19,-87],[14,-84],[9,-79],[15,-92],[20,-105],[28,-112],[34,-120],[42,-124],[52,-130],[60,-145],[62,-165]],
  // Greenland
  [[82,-45],[80,-20],[70,-22],[60,-44],[68,-54],[78,-62]],
  // South America
  [[10,-75],[8,-62],[2,-50],[-8,-35],[-16,-39],[-24,-43],[-34,-53],[-46,-65],[-54,-69],[-48,-75],[-34,-72],[-18,-71],[-5,-81],[4,-77]],
  // Europe
  [[70,25],[68,40],[60,32],[55,22],[52,14],[47,8],[43,-9],[36,-6],[38,2],[43,5],[41,14],[45,14],[40,22],[41,29],[46,38],[54,48],[62,55],[70,40]],
  // Africa
  [[35,-6],[37,10],[32,20],[31,32],[22,37],[12,44],[11,51],[2,45],[-10,40],[-24,35],[-34,25],[-34,18],[-22,14],[-6,12],[4,10],[6,2],[5,-8],[12,-17],[21,-17],[30,-10]],
  // Asia + India
  [[70,40],[72,72],[72,108],[68,140],[64,170],[54,160],[44,145],[36,138],[34,126],[30,122],[22,114],[16,108],[8,104],[1,103],[12,98],[20,92],[22,88],[16,81],[8,77],[15,73],[23,68],[25,62],[26,56],[22,58],[14,44],[26,38],[35,36],[42,42],[48,48],[56,52],[64,55]],
  // Australia
  [[-12,130],[-14,136],[-12,142],[-22,150],[-32,152],[-38,146],[-36,136],[-33,124],[-28,114],[-19,122]],
  // UK / Ireland
  [[58,-5],[56,-2],[51,1],[50,-5],[54,-7]],
  // Japan
  [[43,144],[39,141],[34,136],[31,131],[33,130],[37,137],[41,140]],
  // Indonesia / Borneo
  [[5,100],[0,104],[-6,106],[-8,116],[-6,118],[2,117],[4,112],[-1,102]],
];

const HUBS: { name: string; lat: number; lon: number; primary?: boolean }[] = [
  { name: 'Bidar HQ', lat: 17.91, lon: 77.52, primary: true },
  { name: 'Delhi', lat: 28.61, lon: 77.21 },
  { name: 'London', lat: 51.51, lon: -0.12 },
  { name: 'Dubai', lat: 25.2, lon: 55.27 },
  { name: 'Tokyo', lat: 35.68, lon: 139.69 },
  { name: 'Singapore', lat: 1.35, lon: 103.82 },
  { name: 'New York', lat: 40.71, lon: -74.01 },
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
  let x = cosPhi * Math.sin(theta);
  let y = Math.sin(phi);
  let z = cosPhi * Math.cos(theta);

  // Tilt around X axis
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

export const EarthGlobe3D: React.FC<{ className?: string }> = ({ className = '' }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({
    rotY: -77.5 * DEG, // Start focused on India / Bidar
    rotX: 0.34,
    dragging: false,
    lastX: 0,
    lastY: 0,
    velY: 0.0038,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Deterministic starfield
    const stars = Array.from({ length: 48 }, (_, i) => ({
      x: ((i * 73.13) % 100) / 100,
      y: ((i * 41.77) % 100) / 100,
      r: (i % 3 === 0 ? 1.5 : 0.9),
      phase: i * 0.7,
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
      time += 0.02;
      const s = stateRef.current;
      if (!s.dragging) {
        s.rotY += s.velY;
      }

      const w = canvas.getBoundingClientRect().width;
      const h = canvas.getBoundingClientRect().height;
      const cx = w / 2;
      const cy = h / 2;
      const radius = Math.min(w, h) * 0.38;

      ctx.clearRect(0, 0, w, h);

      // Twinkling stars
      for (const st of stars) {
        const alpha = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(time * 2 + st.phase));
        ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(st.x * w, st.y * h, st.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Outer atmosphere glow
      const atmo = ctx.createRadialGradient(cx, cy, radius * 0.78, cx, cy, radius * 1.28);
      atmo.addColorStop(0, 'rgba(56, 189, 248, 0.32)');
      atmo.addColorStop(0.55, 'rgba(244, 63, 94, 0.14)');
      atmo.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = atmo;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 1.28, 0, Math.PI * 2);
      ctx.fill();

      // Earth ocean sphere shading
      const sphere = ctx.createRadialGradient(
        cx - radius * 0.32,
        cy - radius * 0.32,
        radius * 0.12,
        cx,
        cy,
        radius
      );
      sphere.addColorStop(0, '#38bdf8');
      sphere.addColorStop(0.32, '#0284c7');
      sphere.addColorStop(0.72, '#0f2957');
      sphere.addColorStop(1, '#060c21');

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fillStyle = sphere;
      ctx.fill();
      ctx.clip();

      // Latitude / Longitude graticule lines
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.18)';
      ctx.lineWidth = 0.75;
      for (let lat = -60; lat <= 60; lat += 30) {
        ctx.beginPath();
        let started = false;
        for (let lon = -180; lon <= 180; lon += 6) {
          const p = project(lat, lon, s.rotY, s.rotX, radius, cx, cy);
          if (p.z > 0) {
            if (!started) {
              ctx.moveTo(p.x, p.y);
              started = true;
            } else {
              ctx.lineTo(p.x, p.y);
            }
          } else {
            started = false;
          }
        }
        ctx.stroke();
      }
      for (let lon = -180; lon < 180; lon += 30) {
        ctx.beginPath();
        let started = false;
        for (let lat = -84; lat <= 84; lat += 6) {
          const p = project(lat, lon, s.rotY, s.rotX, radius, cx, cy);
          if (p.z > 0) {
            if (!started) {
              ctx.moveTo(p.x, p.y);
              started = true;
            } else {
              ctx.lineTo(p.x, p.y);
            }
          } else {
            started = false;
          }
        }
        ctx.stroke();
      }

      // Continents
      for (const poly of CONTINENTS) {
        let visibleCount = 0;
        const pts = poly.map(([lat, lon]) => {
          const p = project(lat, lon, s.rotY, s.rotX, radius, cx, cy);
          if (p.z > -0.1) visibleCount++;
          return p;
        });
        if (visibleCount < 2) continue;

        ctx.beginPath();
        pts.forEach((p, idx) => {
          if (idx === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        });
        ctx.closePath();
        ctx.fillStyle = 'rgba(52, 211, 153, 0.48)';
        ctx.strokeStyle = 'rgba(167, 243, 208, 0.8)';
        ctx.lineWidth = 1.05;
        ctx.fill();
        ctx.stroke();
      }

      // Great-circle emergency arcs from Bidar HQ
      const hq = HUBS[0];
      const hqP = project(hq.lat, hq.lon, s.rotY, s.rotX, radius, cx, cy);
      for (let i = 1; i < HUBS.length; i++) {
        const dst = HUBS[i];
        const dstP = project(dst.lat, dst.lon, s.rotY, s.rotX, radius, cx, cy);
        if (hqP.z < -0.15 && dstP.z < -0.15) continue;

        const steps = 22;
        ctx.beginPath();
        let started = false;
        for (let k = 0; k <= steps; k++) {
          const t = k / steps;
          const lat = hq.lat + (dst.lat - hq.lat) * t;
          const lon = hq.lon + (dst.lon - hq.lon) * t;
          const arcLift = 1 + Math.sin(t * Math.PI) * 0.14;
          const p = project(lat, lon, s.rotY, s.rotX, radius * arcLift, cx, cy);
          if (p.z > 0) {
            if (!started) {
              ctx.moveTo(p.x, p.y);
              started = true;
            } else {
              ctx.lineTo(p.x, p.y);
            }
          } else {
            started = false;
          }
        }
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.65)';
        ctx.lineWidth = 1.25;
        ctx.setLineDash([4, 4]);
        ctx.lineDashOffset = -time * 18;
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Subtle rim highlight
      const rim = ctx.createRadialGradient(cx, cy, radius * 0.84, cx, cy, radius);
      rim.addColorStop(0, 'rgba(255,255,255,0)');
      rim.addColorStop(1, 'rgba(186, 230, 253, 0.35)');
      ctx.fillStyle = rim;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();

      // Draw hub beacons on top so glow can overflow cleanly
      for (const hub of HUBS) {
        const p = project(hub.lat, hub.lon, s.rotY, s.rotX, radius, cx, cy);
        if (!p.visible) continue;

        if (hub.primary) {
          const pulse = (time * 0.9) % 1;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 4 + pulse * 18, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(244, 63, 94, ${(1 - pulse) * 0.9})`;
          ctx.lineWidth = 2;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
          ctx.fillStyle = '#fb7185';
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.5;
          ctx.stroke();

          ctx.font = '700 10px Inter, system-ui, sans-serif';
          ctx.fillStyle = '#fef2f2';
          ctx.fillText('INDIA • SOS HQ', p.x + 8, p.y + 3);
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, 2.8, 0, Math.PI * 2);
          ctx.fillStyle = '#fde68a';
          ctx.fill();
        }
      }

      raf = window.requestAnimationFrame(draw);
    };

    raf = window.requestAnimationFrame(draw);

    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = stateRef.current;
    s.dragging = true;
    s.lastX = e.clientX;
    s.lastY = e.clientY;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = stateRef.current;
    if (!s.dragging) return;
    const dx = e.clientX - s.lastX;
    const dy = e.clientY - s.lastY;
    s.rotY += dx * 0.008;
    s.rotX = Math.max(-0.8, Math.min(0.8, s.rotX + dy * 0.006));
    s.lastX = e.clientX;
    s.lastY = e.clientY;
  };

  const handlePointerUp = () => {
    stateRef.current.dragging = false;
  };

  return (
    <div className={`relative select-none ${className}`}>
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        aria-label="Interactive 3D Earth emergency response network"
        className="w-full h-full cursor-grab active:cursor-grabbing touch-none"
      />
      <div className="pointer-events-none absolute bottom-1 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-slate-950/60 border border-white/15 text-[10px] font-semibold text-sky-100/90 backdrop-blur-sm whitespace-nowrap">
        Drag to rotate &bull; Live 3D Global GPS Grid
      </div>
    </div>
  );
};
