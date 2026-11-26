// hud.js — Caldera Skies instruments.
// One instrument style throughout: dark glass, amber and white numerals.
// Altitude (feet), airspeed (knots), heading (compass strip), throttle,
// fuel, damage, an attitude indicator, mission objective, and warnings.

export function knots(speedMs) {
  return Math.round(speedMs * 1.944);
}
export function feet(altM) {
  return Math.round(altM * 3.28084);
}

function glass(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(12,18,26,0.72)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function label(ctx, text, x, y, size, color, align) {
  ctx.fillStyle = color || '#ffb347';
  ctx.font = `bold ${size}px sans-serif`;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
}

export function drawHUD(ctx, plane, mission, w, h, time) {
  const s = Math.min(w, h) / 720;
  const alt = feet(plane.y);
  const spd = knots(plane.speed);
  const hdg = ((plane.heading * 180) / Math.PI % 360 + 360) % 360;

  // --- top-left: altimeter + vertical speed ---
  glass(ctx, 14, 14, 150 * s + 40, 64);
  label(ctx, 'ALT', 26, 34, 11 * s);
  label(ctx, `${alt} FT`, 26, 58, 20 * s, '#ffffff');
  const vs = plane.verticalSpeed * 196.85; // ft/min
  const vsArrow = vs > 60 ? '▲' : vs < -60 ? '▼' : '—';
  label(ctx, `${vsArrow} ${Math.abs(Math.round(vs))} FPM`, 26, 74, 11 * s, '#cfe8f5');

  // --- top-centre: compass strip ---
  const cw = 300 * s;
  const cx = w / 2 - cw / 2;
  glass(ctx, cx, 14, cw, 56);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(cx, 14, cw, 56, 8);
  ctx.clip();
  const points = [
    [0, 'N'], [45, 'NE'], [90, 'E'], [135, 'SE'],
    [180, 'S'], [225, 'SW'], [270, 'W'], [315, 'NW'],
  ];
  for (const [deg, name] of points) {
    let d = ((deg - hdg + 540) % 360) - 180;
    const x = w / 2 + d * (cw / 180);
    if (x < cx - 20 || x > cx + cw + 20) continue;
    label(ctx, name, x, 48, 13 * s, Math.abs(d) < 8 ? '#ffb347' : '#e8e8e8', 'center');
    label(ctx, String(deg).padStart(3, '0'), x, 64, 9 * s, '#9fb4c4', 'center');
  }
  ctx.restore();
  // centre lubber line + heading readout, inside the glass
  ctx.fillStyle = '#ffb347';
  ctx.fillRect(w / 2 - 1, 14, 2, 10);
  label(ctx, `${String(Math.round(hdg)).padStart(3, '0')}°`, w / 2, 32, 12 * s, '#ffb347', 'center');

  // --- top-right: airspeed + throttle ---
  glass(ctx, w - 190 * s - 14, 14, 190 * s, 64);
  label(ctx, 'AIRSPEED', w - 190 * s + 12, 34, 11 * s);
  label(ctx, `${spd} KT`, w - 190 * s + 12, 58, 20 * s, '#ffffff');
  const tw = 60 * s;
  const tx = w - tw - 26;
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.fillRect(tx, 24, tw, 10);
  ctx.fillStyle = plane.throttle > 0.85 ? '#ff9a3c' : '#ffb347';
  ctx.fillRect(tx, 24, tw * plane.throttle, 10);
  label(ctx, `THR ${Math.round(plane.throttle * 100)}%`, tx, 74, 11 * s, '#cfe8f5');

  // --- bottom-left: fuel + damage ---
  glass(ctx, 14, h - 78, 190 * s, 64);
  label(ctx, 'FUEL', 26, h - 56, 11 * s);
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.fillRect(26, h - 48, 150 * s, 10);
  ctx.fillStyle = plane.fuel < 20 ? '#ff5a3c' : '#7fd07f';
  ctx.fillRect(26, h - 48, 150 * s * (plane.fuel / 100), 10);
  label(ctx, `${Math.round(plane.fuel)}%`, 26 + 150 * s + 8, h - 38, 11 * s, '#ffffff');
  label(ctx, 'DAMAGE', 26, h - 22, 11 * s);
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.fillRect(96, h - 30, 80 * s, 8);
  ctx.fillStyle = plane.damage > 60 ? '#ff5a3c' : '#ffb347';
  ctx.fillRect(96, h - 30, 80 * s * (plane.damage / 100), 8);

  // --- bottom-right: mission objective + score ---
  const m = mission;
  glass(ctx, w - 300 * s - 14, h - 78, 300 * s, 64);
  label(ctx, m.objective, w - 300 * s + 12, h - 56, 12 * s, '#ffffff');
  label(ctx, m.detail, w - 300 * s + 12, h - 38, 11 * s, '#cfe8f5');
  label(ctx, `SCORE ${m.score}`, w - 300 * s + 12, h - 22, 12 * s, '#ffb347');

  // --- centre: attitude indicator ---
  const ax = w / 2;
  const ay = h * 0.42;
  const ar = 34 * s;
  ctx.save();
  ctx.beginPath();
  ctx.arc(ax, ay, ar, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = '#7fb6e4';
  ctx.fillRect(ax - ar, ay - ar, ar * 2, ar * 2);
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(-plane.bank);
  ctx.translate(0, plane.pitch * 90);
  ctx.fillStyle = '#8a6a44';
  ctx.fillRect(-ar, 0, ar * 2, ar);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-ar, -1, ar * 2, 2);
  ctx.restore();
  ctx.strokeStyle = '#ffb347';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ax - ar * 0.55, ay);
  ctx.lineTo(ax - ar * 0.18, ay);
  ctx.moveTo(ax + ar * 0.18, ay);
  ctx.lineTo(ax + ar * 0.55, ay);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(ax, ay, ar, 0, Math.PI * 2);
  ctx.stroke();

  // --- warnings ---
  if (plane.stall && Math.sin(time * 10) > -0.2) {
    label(ctx, '⚠ STALL', w / 2, h * 0.30, 26 * s, '#ff5a3c', 'center');
  }
  if (plane.fuel < 20 && !plane.stall) {
    label(ctx, 'LOW FUEL', w / 2, h * 0.30, 20 * s, '#ff9a3c', 'center');
  }
  if (plane.flaps) {
    label(ctx, 'FLAPS', w / 2, h * 0.30 + 26 * s, 13 * s, '#7fd07f', 'center');
  }

  // --- off-screen target arrow: points at the next ring/checkpoint ---
  if (m.arrowAngle !== null && m.arrowAngle !== undefined) {
    const ax2 = w / 2 + Math.cos(m.arrowAngle) * 150 * s;
    const ay2 = h * 0.42 + Math.sin(m.arrowAngle) * 110 * s;
    ctx.save();
    ctx.translate(ax2, ay2);
    ctx.rotate(m.arrowAngle);
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-8, -9);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-8, 9);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    label(ctx, m.arrowDist, ax2, ay2 + 26, 12 * s, '#ffb347', 'center');
  }
}
