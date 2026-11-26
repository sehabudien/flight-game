// missions.js — Caldera Skies sorties.
// One sortie, three legs: (1) a ring run of five glowing rings in order,
// (2) an island tour of three generous checkpoints, (3) a landing back on
// the strip. Score rewards clean flying; damage takes it away again.

import { project } from './terrain.js';
import { feet } from './hud.js';

export const RINGS = [
  { x: 0, y: 480, z: 1800, r: 90 },
  { x: -650, y: 650, z: 900, r: 90 },
  { x: -450, y: 850, z: -200, r: 90 },
  { x: 600, y: 750, z: -800, r: 90 },
  { x: 150, y: 550, z: -1500, r: 90 },
];

export const CHECKPOINTS = [
  { name: 'Lighthouse', x: -1500, y: 320, z: 700, r: 230 },
  { name: 'Volcano rim', x: -350, y: 1050, z: -700, r: 260 },
  { name: 'Town', x: 450, y: 420, z: 1000, r: 230 },
];

export function createMission() {
  return {
    leg: 1, // 1 rings, 2 tour, 3 landing, 4 done
    ringIndex: 0,
    checkpointIndex: 0,
    score: 0,
    combo: 0,
    ringsHit: 0,
    checkpointsHit: 0,
    landingBonus: 0,
    objective: 'LEG 1 — RING RUN',
    detail: 'Fly through ring 1 of 5',
    arrowAngle: null,
    arrowDist: '',
    lastRingDist: 0,
  };
}

function dist3(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

function nextTarget(m) {
  if (m.leg === 1) return RINGS[m.ringIndex] || null;
  if (m.leg === 2) return CHECKPOINTS[m.checkpointIndex] || null;
  if (m.leg === 3) return { x: 0, y: 60, z: 1285, r: 0, name: 'Runway' };
  return null;
}

// Advance the mission from the plane's position. Returns events.
export function stepMission(m, plane, dt) {
  const events = [];
  const target = nextTarget(m);
  if (!target) return events;

  if (m.leg === 1) {
    const ring = RINGS[m.ringIndex];
    const d = dist3(plane, ring);
    m.lastRingDist = d;
    // passed when the plane comes within the ring's disc
    if (d < ring.r * 0.85) {
      m.ringsHit++;
      m.combo = Math.min(5, m.combo + 1);
      const gain = Math.round(100 * (1 + 0.1 * (m.combo - 1)));
      m.score += gain;
      events.push({ type: 'ring', index: m.ringIndex, gain, combo: m.combo });
      m.ringIndex++;
      if (m.ringIndex >= RINGS.length) {
        m.leg = 2;
        m.objective = 'LEG 2 — ISLAND TOUR';
        m.detail = 'Pass the lighthouse';
      } else {
        m.detail = `Fly through ring ${m.ringIndex + 1} of ${RINGS.length}`;
      }
    }
  } else if (m.leg === 2) {
    const cp = CHECKPOINTS[m.checkpointIndex];
    const d = dist3(plane, cp);
    m.lastRingDist = d;
    if (d < cp.r) {
      m.checkpointsHit++;
      m.score += 150;
      events.push({ type: 'checkpoint', index: m.checkpointIndex, name: cp.name });
      m.checkpointIndex++;
      if (m.checkpointIndex >= CHECKPOINTS.length) {
        m.leg = 3;
        m.objective = 'LEG 3 — LANDING';
        m.detail = 'Return to the runway and land';
      } else {
        m.detail = `Pass ${CHECKPOINTS[m.checkpointIndex].name}`;
      }
    }
  } else if (m.leg === 3) {
    const d = Math.hypot(plane.x - 0, plane.z - 1285);
    m.lastRingDist = d;
    m.detail = plane.landed
      ? 'Sortie complete'
      : `Runway ${Math.round(d)} m — land slow, flaps help`;
  }
  return events;
}

// Landing quality, judged once at touchdown (plane.landed, on the strip).
export function scoreLanding(m, plane) {
  const centre = 1 - Math.min(1, Math.abs(plane.z - 1285) / 35);
  const gentle = 1 - Math.min(1, Math.max(0, -plane.verticalSpeed) / 9);
  const bonus = Math.round(300 * (0.4 + 0.35 * centre + 0.25 * gentle));
  m.landingBonus = bonus;
  m.score += bonus;
  m.leg = 4;
  m.objective = 'SORTIE COMPLETE';
  m.detail = `Landing bonus +${bonus}`;
  return bonus;
}

// Point the HUD arrow at the next target (screen-space angle + distance).
export function updateArrow(m, plane, cam, w, h) {
  const target = nextTarget(m);
  if (!target || m.leg === 4) {
    m.arrowAngle = null;
    m.arrowDist = '';
    return;
  }
  const p = project(cam, target.x, target.y, target.z);
  const onScreen = p && p.x > 60 && p.x < w - 60 && p.y > 90 && p.y < h - 110;
  if (onScreen) {
    m.arrowAngle = null;
    m.arrowDist = '';
    return;
  }
  // angle from screen centre toward the target's projected direction
  let dx, dy;
  if (p) {
    dx = p.x - w / 2;
    dy = p.y - h * 0.42;
  } else {
    // behind the camera: point backwards, away from the heading
    dx = -Math.sin(plane.heading) * 100;
    dy = 60;
  }
  m.arrowAngle = Math.atan2(dy, dx);
  const d = Math.round(dist3(plane, target));
  m.arrowDist = `${d} m`;
}

// --- world drawing: rings and checkpoints ---
export function drawMissionWorld(ctx, cam, m, time) {
  // rings: glowing torus drawn as two ellipses (front face + depth)
  for (let i = 0; i < RINGS.length; i++) {
    const ring = RINGS[i];
    const done = m.leg > 1 || i < m.ringIndex;
    const next = m.leg === 1 && i === m.ringIndex;
    if (done) continue;
    const p = project(cam, ring.x, ring.y, ring.z);
    if (!p || p.z > 8000) continue;
    const r = Math.max(4, ring.r * p.s);
    // ring faces the plane's approach: draw as a circle squashed by view angle
    ctx.save();
    ctx.translate(p.x, p.y);
    const glow = next ? 0.65 + 0.35 * Math.sin(time * 5) : 0.35;
    ctx.strokeStyle = next
      ? `rgba(255,179,71,${glow})`
      : 'rgba(160,220,255,0.55)';
    ctx.lineWidth = Math.max(2, r * 0.12);
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * 0.92, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = next
      ? `rgba(255,179,71,${glow * 0.5})`
      : 'rgba(160,220,255,0.25)';
    ctx.lineWidth = Math.max(4, r * 0.22);
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * 0.92, 0, 0, Math.PI * 2);
    ctx.stroke();
    if (next) {
      ctx.fillStyle = '#ffb347';
      ctx.font = `bold ${Math.max(12, r * 0.3)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(String(i + 1), 0, -r - 10);
    }
    ctx.restore();
  }

  // checkpoints: soft beacons with a label
  if (m.leg === 2) {
    for (let i = 0; i < CHECKPOINTS.length; i++) {
      const cp = CHECKPOINTS[i];
      if (i < m.checkpointIndex) continue;
      const next = i === m.checkpointIndex;
      const p = project(cam, cp.x, cp.y, cp.z);
      if (!p || p.z > 8000) continue;
      const r = Math.max(5, cp.r * p.s);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.strokeStyle = next ? 'rgba(127,208,127,0.9)' : 'rgba(127,208,127,0.4)';
      ctx.setLineDash([8, 6]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      if (next) {
        ctx.fillStyle = '#7fd07f';
        ctx.font = 'bold 14px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(cp.name.toUpperCase(), 0, -r - 8);
      }
      ctx.restore();
    }
  }

  // runway approach lights when on leg 3
  if (m.leg === 3) {
    const p = project(cam, 0, 40, 1320);
    if (p) {
      ctx.fillStyle = '#ffb347';
      ctx.font = 'bold 15px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('◈ RUNWAY', p.x, p.y - 30);
    }
  }
}
