// terrain.js — Caldera Skies world: one island archipelago, its sky and sea.
// A flat, warm, readable style. Everything is drawn from world coordinates
// through a small perspective camera; terrainHeight() is the same function
// the flight model uses for collisions, so what you see is what you hit.

export const WORLD = {
  island: { x: 0, z: -300, r: 1700 },
  volcano: { x: -350, z: -700, r: 600, h: 650 },
  town: { x: 450, z: 1000 },
  lighthouse: { x: -1500, z: 700 },
  runway: { x0: -380, x1: 380, z0: 1250, z1: 1320, height: 8 },
};

// --- deterministic seeded random (mulberry32) ---
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function smooth(t) {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return t * t * (3 - 2 * t);
}
function bump(x, z, cx, cz, r, h) {
  const d = Math.hypot(x - cx, z - cz);
  const t = 1 - d / r;
  return t <= 0 ? 0 : h * smooth(t);
}

// Height of the ground in metres at world (x, z). Sea level is 0.
export function terrainHeight(x, z) {
  let h = 0;
  h += bump(x, z, WORLD.island.x, WORLD.island.z, WORLD.island.r, 130);
  h += bump(x, z, WORLD.volcano.x, WORLD.volcano.z, WORLD.volcano.r, WORLD.volcano.h);
  h += bump(x, z, 800, -900, 700, 90);
  h += bump(x, z, -1500, 700, 420, 60);
  h += bump(x, z, 900, 300, 500, 55);
  // the airstrip is flat: blend the ground down to runway height near it
  const rx = Math.max(WORLD.runway.x0, Math.min(WORLD.runway.x1, x));
  const rz = Math.max(WORLD.runway.z0, Math.min(WORLD.runway.z1, z));
  const dEdge = Math.hypot(x - rx, z - rz);
  const flat = 1 - smooth(dEdge / 220);
  h = h * (1 - flat) + WORLD.runway.height * flat;
  return h;
}

// --- camera ---
// Chase camera: sits behind and above the plane, looks along its heading,
// lagged so it never fights the pilot.
export function createCamera() {
  return { x: 0, y: 0, z: 0, fx: 0, fy: 0, fz: -1, pitch: 0, focal: 600 };
}

export function updateCamera(cam, plane, dt, w, h) {
  const hx = Math.sin(plane.heading);
  const hz = -Math.cos(plane.heading);
  // desired spot: 30 m behind, 9 m above the plane
  const tx = plane.x - hx * 30;
  const ty = plane.y + 9;
  const tz = plane.z - hz * 30;
  const k = Math.min(1, 3.2 * dt);
  cam.x += (tx - cam.x) * k;
  cam.y += (ty - cam.y) * k;
  cam.z += (tz - cam.z) * k;
  // look at a point ahead of the plane
  const lx = plane.x + hx * 60;
  const ly = plane.y + plane.pitch * 40;
  const lz = plane.z + hz * 60;
  let fx = lx - cam.x;
  let fy = ly - cam.y;
  let fz = lz - cam.z;
  const len = Math.hypot(fx, fy, fz) || 1;
  cam.fx = fx / len;
  cam.fy = fy / len;
  cam.fz = fz / len;
  cam.pitch = Math.asin(Math.max(-1, Math.min(1, cam.fy)));
  cam.focal = (h / 2) / Math.tan((62 * Math.PI) / 360);
  cam.cx = w / 2;
  cam.cy = h / 2;
}

// Project a world point to screen space. Returns null when behind the camera.
export function project(cam, x, y, z) {
  const dx = x - cam.x;
  const dy = y - cam.y;
  const dz = z - cam.z;
  // camera basis: forward f, right r = f x up, up u = r x f
  const fx = cam.fx, fy = cam.fy, fz = cam.fz;
  // right = normalize(cross(f, worldUp)) = (fz, 0, -fx) when f is level-ish;
  // use the general form to stay correct when pitched.
  let rx = -fz, ry = 0, rz = fx;
  const rl = Math.hypot(rx, ry, rz) || 1;
  rx /= rl; ry /= rl; rz /= rl;
  // up = cross(r, f)
  const ux = ry * fz - rz * fy;
  const uy = rz * fx - rx * fz;
  const uz = rx * fy - ry * fx;
  const zc = dx * fx + dy * fy + dz * fz;
  if (zc < 6) return null;
  const xc = dx * rx + dy * ry + dz * rz;
  const yc = dx * ux + dy * uy + dz * uz;
  const s = cam.focal / zc;
  return { x: cam.cx + xc * s, y: cam.cy - yc * s, z: zc, s };
}

// Clip a polygon (array of world points) against the near plane, then project.
// Returns an array of screen points (possibly empty).
export function projectPolygon(cam, pts) {
  const NEAR = 6;
  // to camera space
  const fx = cam.fx, fy = cam.fy, fz = cam.fz;
  let rx = -fz, rz = fx;
  const rl = Math.hypot(rx, rz) || 1;
  rx /= rl; rz /= rl;
  const ux = 0 * fz - rz * fy;
  const uy = rz * fx - rx * fz;
  const uz = rx * fy - 0 * fx;
  const cs = pts.map(([x, y, z]) => {
    const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
    return {
      x: dx * rx + dz * rz,
      y: dx * ux + dy * uy + dz * uz,
      z: dx * fx + dy * fy + dz * fz,
    };
  });
  // Sutherland clip against z >= NEAR
  let poly = cs;
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const aIn = a.z >= NEAR;
    const bIn = b.z >= NEAR;
    if (aIn) out.push(a);
    if (aIn !== bIn) {
      const t = (NEAR - a.z) / (b.z - a.z);
      out.push({
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
        z: NEAR,
      });
    }
  }
  if (out.length < 3) return [];
  return out.map((p) => ({
    x: cam.cx + (p.x * cam.focal) / p.z,
    y: cam.cy - (p.y * cam.focal) / p.z,
    z: p.z,
  }));
}

function polyPath(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
}

// Convex hull of screen points (Andrew's monotone chain). A cone's
// silhouette is the hull of its peak and base ring: from the side it is the
// fan to the peak, from above it is the base disc. Filling the ring order
// instead only joins the peak to two neighbouring base points.
function convexHull(pts) {
  const p = [...pts].sort((a, b) => (a.x - b.x) || (a.y - b.y));
  const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lower = [];
  for (const pt of p) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], pt) <= 0) lower.pop();
    lower.push(pt);
  }
  const upper = [];
  for (let i = p.length - 1; i >= 0; i--) {
    const pt = p[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], pt) <= 0) upper.pop();
    upper.push(pt);
  }
  lower.pop();
  upper.pop();
  return lower.concat(upper);
}

// Seeded decoration: whitecaps, clouds, palms, houses.
const rng = mulberry32(20261126);
const WHITECAPS = [];
for (let i = 0; i < 90; i++) {
  WHITECAPS.push({
    x: (rng() - 0.5) * 9000,
    z: (rng() - 0.5) * 9000,
    r: 12 + rng() * 26,
    a: 0.25 + rng() * 0.4,
  });
}
const CLOUDS = [];
for (let i = 0; i < 16; i++) {
  CLOUDS.push({
    x: (rng() - 0.5) * 8000,
    y: 700 + rng() * 500,
    z: (rng() - 0.5) * 8000,
    r: 90 + rng() * 160,
    a: 0.75 + rng() * 0.25,
  });
}
const PALMS = [];
for (let i = 0; i < 60; i++) {
  const a = rng() * Math.PI * 2;
  const d = 900 + rng() * 700;
  PALMS.push({ x: Math.cos(a) * d, z: -300 + Math.sin(a) * d * 0.8, s: 0.7 + rng() * 0.7 });
}
const HOUSES = [];
for (let i = 0; i < 26; i++) {
  HOUSES.push({
    x: WORLD.town.x + (rng() - 0.5) * 320,
    z: WORLD.town.z + (rng() - 0.5) * 240,
    w: 14 + rng() * 12,
    h: 10 + rng() * 10,
    c: ['#e8b04b', '#d96f4e', '#7fae7a', '#e6e0d0'][i % 4],
  });
}

// --- sky, sea, island ---
export function drawSky(ctx, cam, w, h, time) {
  const horizonY = cam.cy + Math.tan(cam.pitch) * cam.focal;
  const g = ctx.createLinearGradient(0, 0, 0, Math.max(1, horizonY));
  g.addColorStop(0, '#2f6fb8');
  g.addColorStop(0.65, '#7fb6e4');
  g.addColorStop(1, '#cfe8f5');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, Math.max(0, horizonY) + 1);
  // sun: fixed in the sky, screen-space, upper right
  const sx = w * 0.78;
  const sy = Math.max(40, horizonY - h * 0.42);
  const sg = ctx.createRadialGradient(sx, sy, 4, sx, sy, 90);
  sg.addColorStop(0, 'rgba(255,244,190,0.95)');
  sg.addColorStop(0.25, 'rgba(255,214,110,0.75)');
  sg.addColorStop(1, 'rgba(255,214,110,0)');
  ctx.fillStyle = sg;
  ctx.fillRect(sx - 95, sy - 95, 190, 190);
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(sx, sy, 26, 0, Math.PI * 2);
  ctx.fill();
  // clouds: projected billboards, drifting slowly with time
  for (const c of CLOUDS) {
    const drift = time * 6;
    const p = project(cam, c.x + drift, c.y, c.z);
    if (!p || p.z > 9000) continue;
    const r = Math.max(4, c.r * p.s);
    ctx.fillStyle = `rgba(255,255,255,${c.a})`;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r, r * 0.38, 0, 0, Math.PI * 2);
    ctx.ellipse(p.x - r * 0.5, p.y + r * 0.08, r * 0.6, r * 0.3, 0, 0, Math.PI * 2);
    ctx.ellipse(p.x + r * 0.5, p.y + r * 0.06, r * 0.55, r * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  return horizonY;
}

export function drawSea(ctx, cam, w, h, horizonY, time) {
  if (horizonY >= h) return;
  const g = ctx.createLinearGradient(0, horizonY, 0, h);
  g.addColorStop(0, '#3f8fc4');
  g.addColorStop(0.5, '#2a6ea3');
  g.addColorStop(1, '#1d4f80');
  ctx.fillStyle = g;
  ctx.fillRect(0, horizonY, w, h - horizonY);
  // whitecaps on the swell
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 2;
  for (const cap of WHITECAPS) {
    const bob = Math.sin(time * 0.8 + cap.x * 0.01) * 3;
    const p = project(cam, cap.x, bob, cap.z);
    if (!p || p.z > 7000) continue;
    const r = Math.max(2, cap.r * p.s);
    ctx.globalAlpha = cap.a;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, Math.PI, 0);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function coastlinePoints() {
  const pts = [];
  const n = 26;
  const rr = mulberry32(77);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const wobble = 1 + (rr() - 0.5) * 0.22;
    const r = WORLD.island.r * wobble;
    pts.push([WORLD.island.x + Math.cos(a) * r, 2, WORLD.island.z + Math.sin(a) * r]);
  }
  return pts;
}

export function drawIsland(ctx, cam) {
  // beach ring, then green interior (slightly smaller, same shape)
  const coast = coastlinePoints();
  const beach = projectPolygon(cam, coast);
  if (beach.length >= 3) {
    ctx.fillStyle = '#e8d9a0';
    polyPath(ctx, beach);
    ctx.fill();
  }
  const inner = coast.map(([x, y, z]) => [
    WORLD.island.x + (x - WORLD.island.x) * 0.94,
    y + 4,
    WORLD.island.z + (z - WORLD.island.z) * 0.94,
  ]);
  const green = projectPolygon(cam, inner);
  if (green.length >= 3) {
    ctx.fillStyle = '#6fae5f';
    polyPath(ctx, green);
    ctx.fill();
  }

  // volcano: cone from base ring to peak, snow cap on top. The silhouette
  // is the convex hull of the peak and the base ring (see convexHull).
  const v = WORLD.volcano;
  const base = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    base.push([v.x + Math.cos(a) * v.r * 0.9, terrainHeight(v.x + Math.cos(a) * v.r * 0.9, v.z + Math.sin(a) * v.r * 0.9), v.z + Math.sin(a) * v.r * 0.9]);
  }
  const cone = projectPolygon(cam, [[v.x, v.h + 40, v.z], ...base]);
  const coneHull = convexHull(cone);
  if (coneHull.length >= 3) {
    ctx.fillStyle = '#8a7a6a';
    polyPath(ctx, coneHull);
    ctx.fill();
  }
  // snow cap: small cone near the peak
  const capPts = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    capPts.push([v.x + Math.cos(a) * v.r * 0.28, v.h - 60, v.z + Math.sin(a) * v.r * 0.28]);
  }
  const cap = projectPolygon(cam, [[v.x, v.h + 40, v.z], ...capPts]);
  const capHull = convexHull(cap);
  if (capHull.length >= 3) {
    ctx.fillStyle = '#f4f6f8';
    polyPath(ctx, capHull);
    ctx.fill();
  }
  // smoke: soft puffs above the peak
  const smoke = project(cam, v.x + 20, v.h + 120, v.z);
  if (smoke) {
    ctx.fillStyle = 'rgba(230,230,230,0.75)';
    for (let i = 0; i < 3; i++) {
      const r = Math.max(3, (18 + i * 10) * smoke.s);
      ctx.beginPath();
      ctx.arc(smoke.x + i * r * 0.9, smoke.y - i * r * 0.7, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // town houses
  for (const hs of HOUSES) {
    const gy = terrainHeight(hs.x, hs.z);
    const p = project(cam, hs.x, gy, hs.z);
    if (!p || p.z > 6000) continue;
    const w = Math.max(2, hs.w * p.s);
    const hh = Math.max(2, hs.h * p.s);
    ctx.fillStyle = hs.c;
    ctx.fillRect(p.x - w / 2, p.y - hh, w, hh);
    ctx.fillStyle = '#b0503c';
    ctx.beginPath();
    ctx.moveTo(p.x - w / 2 - 1, p.y - hh);
    ctx.lineTo(p.x, p.y - hh - w * 0.35);
    ctx.lineTo(p.x + w / 2 + 1, p.y - hh);
    ctx.closePath();
    ctx.fill();
  }

  // lighthouse on the headland
  const lh = WORLD.lighthouse;
  const lg = terrainHeight(lh.x, lh.z);
  const tower = projectPolygon(cam, [
    [lh.x - 8, lg, lh.z - 8], [lh.x + 8, lg, lh.z - 8],
    [lh.x + 6, lg + 55, lh.z - 6], [lh.x - 6, lg + 55, lh.z - 6],
  ]);
  if (tower.length >= 3) {
    ctx.fillStyle = '#f2ede2';
    polyPath(ctx, tower);
    ctx.fill();
    ctx.fillStyle = '#c0392b';
    const mid = projectPolygon(cam, [
      [lh.x - 8, lg + 16, lh.z - 8], [lh.x + 8, lg + 16, lh.z - 8],
      [lh.x + 7, lg + 30, lh.z - 7], [lh.x - 7, lg + 30, lh.z - 7],
    ]);
    if (mid.length >= 3) {
      polyPath(ctx, mid);
      ctx.fill();
    }
  }
  const lamp = project(cam, lh.x, lg + 62, lh.z);
  if (lamp) {
    ctx.fillStyle = 'rgba(255,240,150,0.85)';
    ctx.beginPath();
    ctx.arc(lamp.x, lamp.y, Math.max(3, 8 * lamp.s), 0, Math.PI * 2);
    ctx.fill();
  }

  // palm groves
  for (const palm of PALMS) {
    const gy = terrainHeight(palm.x, palm.z);
    const p = project(cam, palm.x, gy, palm.z);
    if (!p || p.z > 6000) continue;
    const s = Math.max(1.5, 14 * palm.s * p.s);
    ctx.strokeStyle = '#3d7a34';
    ctx.lineWidth = Math.max(1, s * 0.16);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x, p.y - s * 1.1);
    ctx.stroke();
    ctx.fillStyle = '#4c9a44';
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(p.x + Math.cos(a) * s * 0.45, p.y - s * 1.1 + Math.sin(a) * s * 0.2, s * 0.5, s * 0.16, a, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawRunway(ctx, cam);
}

function drawRunway(ctx, cam) {
  const r = WORLD.runway;
  const strip = projectPolygon(cam, [
    [r.x0, r.height, r.z0], [r.x1, r.height, r.z0],
    [r.x1, r.height, r.z1], [r.x0, r.height, r.z1],
  ]);
  if (strip.length >= 3) {
    ctx.fillStyle = '#4a4a52';
    polyPath(ctx, strip);
    ctx.fill();
    // centre dashes (along the strip's centreline)
    ctx.fillStyle = '#f5d76e';
    const n = 9;
    const zm = (r.z0 + r.z1) / 2;
    for (let i = 0; i < n; i++) {
      const x0 = r.x0 + ((i + 0.15) / n) * (r.x1 - r.x0);
      const x1 = r.x0 + ((i + 0.85) / n) * (r.x1 - r.x0);
      const dash = projectPolygon(cam, [
        [x0, r.height + 0.5, zm - 4], [x1, r.height + 0.5, zm - 4],
        [x1, r.height + 0.5, zm + 4], [x0, r.height + 0.5, zm + 4],
      ]);
      if (dash.length >= 3) {
        polyPath(ctx, dash);
        ctx.fill();
      }
    }
    // threshold bars at both ends
    ctx.fillStyle = '#ffffff';
    for (const cx of [r.x0 + 26, r.x1 - 26]) {
      const bar = projectPolygon(cam, [
        [cx - 14, r.height + 0.5, r.z0 + 6], [cx + 14, r.height + 0.5, r.z0 + 6],
        [cx + 14, r.height + 0.5, r.z1 - 6], [cx - 14, r.height + 0.5, r.z1 - 6],
      ]);
      if (bar.length >= 3) {
        polyPath(ctx, bar);
        ctx.fill();
      }
    }
  }
  // windsock near the strip
  const ws = project(cam, r.x1 + 60, terrainHeight(r.x1 + 60, r.z1 + 40), r.z1 + 40);
  if (ws) {
    ctx.strokeStyle = '#666';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ws.x, ws.y);
    ctx.lineTo(ws.x, ws.y - 26);
    ctx.stroke();
    ctx.fillStyle = '#ff7f2a';
    ctx.beginPath();
    ctx.moveTo(ws.x, ws.y - 26);
    ctx.lineTo(ws.x + 22, ws.y - 20);
    ctx.lineTo(ws.x, ws.y - 14);
    ctx.closePath();
    ctx.fill();
  }
}
