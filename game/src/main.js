// main.js — Caldera Skies: game loop, input, states and screenshots.
// States: start -> fly -> (pause) -> crash | done. Keyboard flies the plane,
// the mouse works the menus. Shot presets (?shot=...) freeze the world so
// screenshots are reproducible: same seed, same frame, every time.

import { createFlight, stepFlight, scrapeCheck, resetFlight } from './flight.js';
import {
  createCamera, updateCamera, drawSky, drawSea, drawIsland,
  terrainHeight, project, WORLD,
} from './terrain.js';
import { drawAircraft } from './aircraft.js';
import { drawHUD, feet, knots } from './hud.js';
import {
  createMission, stepMission, scoreLanding, updateArrow, drawMissionWorld,
} from './missions.js';
import {
  startAudio, setEngine, ringChime, checkpointChime,
  warnBeep, crashThud, landingFanfare,
} from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const SEED = Number(params.get('seed') || 1);

let W = 1280;
let H = 720;

function resize() {
  W = canvas.clientWidth || window.innerWidth;
  H = canvas.clientHeight || window.innerHeight;
  canvas.width = W;
  canvas.height = H;
}
window.addEventListener('resize', resize);
resize();

// --- game state ---
const flight = createFlight();
const mission = createMission();
const cam = createCamera();
let state = 'start'; // start | fly | pause | crash | done
let cockpit = false;
let time = 0;
let lastTs = 0;
let stallBeepAt = 0;
let shotReady = false;

const input = {
  pitch: 0, roll: 0,
  throttleUp: false, throttleDown: false,
  flapsEdge: false,
};

const keys = {};
window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
  if (e.repeat) return;
  keys[e.key.toLowerCase()] = true;
  startAudio();
  if (e.key === ' ' && state === 'fly') input.flapsEdge = true;
  if (e.key.toLowerCase() === 'r' && (state === 'crash' || state === 'done' || state === 'fly')) restart();
  if (e.key.toLowerCase() === 'p' && state === 'fly') state = 'pause';
  else if (e.key.toLowerCase() === 'p' && state === 'pause') state = 'fly';
  if (e.key.toLowerCase() === 'c' && state === 'fly') cockpit = !cockpit;
  if (e.key === 'Enter' && state === 'start') startSortie();
});
window.addEventListener('keyup', (e) => {
  keys[e.key.toLowerCase()] = false;
});
canvas.addEventListener('click', (e) => {
  startAudio();
  if (state === 'start') {
    const r = canvas.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    // start button
    if (x > W / 2 - 130 && x < W / 2 + 130 && y > H * 0.62 && y < H * 0.62 + 52) startSortie();
  } else if (state === 'crash' || state === 'done') {
    restart();
  }
});

function readKeys() {
  const up = keys['arrowup'] || keys['w'];
  const down = keys['arrowdown'] || keys['s'];
  const left = keys['arrowleft'] || keys['a'];
  const right = keys['arrowright'] || keys['d'];
  input.pitch = (up ? 1 : 0) - (down ? 1 : 0);
  input.roll = (right ? 1 : 0) - (left ? 1 : 0);
  input.throttleUp = !!keys['shift'];
  input.throttleDown = !!keys['control'];
}

function startSortie() {
  resetFlight(flight, { x: 0, y: 300, z: 2600, heading: 0 });
  Object.assign(mission, createMission());
  state = 'fly';
  statusEl.textContent = 'Flying. Leg 1: ring run.';
}

function restart() {
  startSortie();
}

function handleEvents(events) {
  for (const ev of events) {
    if (ev.type === 'ring') {
      ringChime();
      statusEl.textContent = `Ring ${ev.index + 1} cleared! +${ev.gain} (combo x${ev.combo})`;
    } else if (ev.type === 'checkpoint') {
      checkpointChime();
      statusEl.textContent = `${ev.name} checkpoint! +150`;
    } else if (ev.type === 'stall') {
      warnBeep();
    } else if (ev.type === 'fuel-empty') {
      statusEl.textContent = 'Out of fuel — gliding!';
    } else if (ev.type === 'scrape') {
      warnBeep();
      statusEl.textContent = `Terrain scrape! Damage ${Math.round(flight.damage)}%`;
    } else if (ev.type === 'hard-landing') {
      statusEl.textContent = 'Hard landing! Damage taken.';
    } else if (ev.type === 'landed') {
      const bonus = scoreLanding(mission, flight);
      landingFanfare();
      state = 'done';
      statusEl.textContent = `Landed! Bonus +${bonus}. Score ${mission.score}.`;
    } else if (ev.type === 'crash') {
      crashThud();
      state = 'crash';
      statusEl.textContent = `Crashed: ${ev.reason}. Press R to fly again.`;
    }
  }
}

function step(dt) {
  if (state !== 'fly') return;
  readKeys();
  if (input.flapsEdge) {
    flight.flaps = !flight.flaps;
    input.flapsEdge = false;
  }
  const events = stepFlight(flight, input, dt, terrainHeight, WORLD.runway);
  const scrape = scrapeCheck(flight, terrainHeight, dt, WORLD.runway);
  if (scrape) events.push(scrape);
  events.push(...stepMission(mission, flight, dt));
  if (flight.crashed) {
    handleEvents(events);
    return;
  }
  if (flight.stall && time - stallBeepAt > 0.9) {
    stallBeepAt = time;
    warnBeep();
  }
  updateArrow(mission, flight, cam, W, H);
  setEngine(flight.throttle, true);
  handleEvents(events);
  if (flight.landed && state === 'fly') {
    // landing is handled by the 'landed' event above
  }
}

function render() {
  ctx.clearRect(0, 0, W, H);
  updateCamera(cam, flight, 1 / 60, W, H);
  const horizonY = drawSky(ctx, cam, W, H, SHOT ? 0 : time);
  drawSea(ctx, cam, W, H, horizonY, SHOT ? 0 : time);
  drawIsland(ctx, cam);
  drawMissionWorld(ctx, cam, mission, SHOT ? 0 : time);
  if (state !== 'start') {
    drawAircraft(ctx, cam, flight, W, H, SHOT ? 0 : time, cockpit);
  }
  if (state === 'fly' || state === 'pause' || state === 'crash' || state === 'done') {
    drawHUD(ctx, flight, mission, W, H, SHOT ? 0 : time);
  }
  if (state === 'start') drawStart();
  if (state === 'pause') drawOverlay('PAUSED', 'Press P to keep flying');
  if (state === 'crash') drawOverlay(`CRASHED — ${flight.crashReason}`, 'Press R or click to fly again');
  if (state === 'done') drawResults();
}

function drawStart() {
  const s = Math.min(W, H) / 720;
  ctx.fillStyle = 'rgba(10,16,24,0.45)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${64 * s}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('CALDERA SKIES', W / 2, H * 0.30);
  ctx.fillStyle = '#ffb347';
  ctx.font = `${22 * s}px sans-serif`;
  ctx.fillText('One island. Three legs. One bush plane. Land it.', W / 2, H * 0.30 + 36 * s);
  // how to play
  ctx.fillStyle = 'rgba(12,18,26,0.78)';
  const bw = 560 * s;
  ctx.beginPath();
  ctx.roundRect(W / 2 - bw / 2, H * 0.40, bw, 150 * s, 10);
  ctx.fill();
  ctx.fillStyle = '#e8e8e8';
  ctx.font = `${15 * s}px sans-serif`;
  const lines = [
    '↑ / ↓ or W / S — pitch up and down',
    '← / → or A / D — bank and turn',
    'SHIFT / CTRL — throttle up / down    SPACE — flaps',
    'Leg 1: fly the 5 rings  •  Leg 2: tour the island  •  Leg 3: land on the strip',
    'Watch your fuel. Mind the volcano. Land slow.',
  ];
  lines.forEach((ln, i) => ctx.fillText(ln, W / 2, H * 0.40 + 30 * s + i * 24 * s));
  // start button
  ctx.fillStyle = '#e8542f';
  ctx.beginPath();
  ctx.roundRect(W / 2 - 130, H * 0.62, 260, 52, 10);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${20 * s}px sans-serif`;
  ctx.fillText('TAKE OFF  ▶', W / 2, H * 0.62 + 34);
  ctx.fillStyle = '#cfe8f5';
  ctx.font = `${13 * s}px sans-serif`;
  ctx.fillText('or press Enter — C toggles cockpit view, P pauses', W / 2, H * 0.62 + 78);
}

function drawOverlay(title, sub) {
  const s = Math.min(W, H) / 720;
  ctx.fillStyle = 'rgba(10,16,24,0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${44 * s}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(title, W / 2, H * 0.46);
  ctx.fillStyle = '#ffb347';
  ctx.font = `${19 * s}px sans-serif`;
  ctx.fillText(sub, W / 2, H * 0.46 + 36 * s);
}

function drawResults() {
  const s = Math.min(W, H) / 720;
  ctx.fillStyle = 'rgba(10,16,24,0.6)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${44 * s}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('SORTIE COMPLETE', W / 2, H * 0.36);
  ctx.fillStyle = '#ffb347';
  ctx.font = `bold ${30 * s}px sans-serif`;
  ctx.fillText(`SCORE  ${mission.score}`, W / 2, H * 0.36 + 48 * s);
  ctx.fillStyle = '#e8e8e8';
  ctx.font = `${18 * s}px sans-serif`;
  const rows = [
    `Rings cleared: ${mission.ringsHit} of 5`,
    `Checkpoints: ${mission.checkpointsHit} of 3`,
    `Landing bonus: +${mission.landingBonus}`,
    `Fuel left: ${Math.round(flight.fuel)}%   Damage: ${Math.round(flight.damage)}%`,
  ];
  rows.forEach((r, i) => ctx.fillText(r, W / 2, H * 0.36 + 92 * s + i * 28 * s));
  ctx.fillStyle = '#ffb347';
  ctx.font = `${16 * s}px sans-serif`;
  ctx.fillText('Press R or click to fly another sortie', W / 2, H * 0.36 + 92 * s + 4 * 28 * s + 14);
}

function frame(ts) {
  const dt = Math.min(0.05, lastTs ? (ts - lastTs) / 1000 : 1 / 60);
  lastTs = ts;
  if (!SHOT) time += dt;
  step(dt);
  render();
  if (SHOT && !shotReady) {
    shotReady = true;
    window.__shotReady = true;
  }
  requestAnimationFrame(frame);
}

// --- deterministic shot presets ---
function applyShot() {
  if (!SHOT) return;
  if (SHOT === 'start') {
    state = 'start';
    resetFlight(flight, { x: 0, y: 10, z: 1285, heading: Math.PI / 2, speed: 0, throttle: 0 });
  } else if (SHOT === 'fly') {
    // cover: chase view over the coast, ring 1 ahead-left, volcano on the horizon
    resetFlight(flight, { x: 400, y: 380, z: 2300, heading: -0.15, speed: 62, throttle: 0.7 });
    Object.assign(mission, createMission());
    state = 'fly';
  } else if (SHOT === 'rings') {
    // mid ring-run, low over the sea near the town, ring 3 ahead
    resetFlight(flight, { x: -480, y: 800, z: 400, heading: 0.1, speed: 66, throttle: 0.72 });
    Object.assign(mission, createMission());
    mission.ringIndex = 2;
    mission.ringsHit = 2;
    mission.score = 210;
    mission.combo = 2;
    mission.detail = 'Fly through ring 3 of 5';
    state = 'fly';
  } else if (SHOT === 'landing') {
    // final approach: flaps out, low over the sea, runway ahead
    resetFlight(flight, { x: 600, y: 90, z: 1285, heading: -Math.PI / 2, speed: 40, throttle: 0.35, flaps: true });
    Object.assign(mission, createMission());
    mission.leg = 3;
    mission.objective = 'LEG 3 — LANDING';
    mission.detail = 'Runway 600 m — land slow, flaps help';
    state = 'fly';
  }
  // settle the camera on the preset before the first frame
  for (let i = 0; i < 40; i++) updateCamera(cam, flight, 1 / 30, W, H);
  window.__shotReady = false;
}
applyShot();

// --- debug hook for headless play-testing (never used by the game itself) ---
window.__game = {
  get state() { return state; },
  flight, mission, input,
  startSortie, restart,
  setKeys(k) { Object.assign(keys, k); },
  step(dt) { step(dt); render(); },
};

requestAnimationFrame(frame);
