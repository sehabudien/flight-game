// aircraft.js — Caldera Skies aircraft art.
// One original bush plane, "CALDERA AIR" high-wing, orange and white, drawn
// as vector shapes. Chase view: the plane banks with the turn and its
// propeller spins. Cockpit view: the same plane reduced to a nose and a
// dashboard frame, so the instruments stay the star.

export function drawAircraft(ctx, cam, plane, w, h, time, cockpit) {
  if (cockpit) {
    drawCockpit(ctx, w, h, plane, time);
    return;
  }
  // Rear chase view: the plane seen from behind and slightly above, banking
  // with the turn, so it always points the way it is flying.
  const cx = w / 2;
  const cy = h * 0.60;
  const scale = Math.min(w, h) / 720;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-plane.bank * 0.55);

  const s = scale * 0.9;

  // tail fin: orange, rising above the wing, white stripe
  ctx.fillStyle = '#e8542f';
  ctx.beginPath();
  ctx.moveTo(-10 * s, -14 * s);
  ctx.lineTo(-7 * s, -56 * s);
  ctx.lineTo(5 * s, -56 * s);
  ctx.lineTo(10 * s, -14 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f6f2e8';
  ctx.fillRect(-7 * s, -44 * s, 13 * s, 5 * s);

  // high wing: spans the fuselage, slight dihedral, orange tips
  ctx.fillStyle = '#f6f2e8';
  ctx.beginPath();
  ctx.moveTo(-96 * s, -16 * s);
  ctx.lineTo(-88 * s, -26 * s);
  ctx.lineTo(88 * s, -26 * s);
  ctx.lineTo(96 * s, -16 * s);
  ctx.lineTo(88 * s, -8 * s);
  ctx.lineTo(-88 * s, -8 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e8542f';
  ctx.beginPath();
  ctx.moveTo(-96 * s, -16 * s);
  ctx.lineTo(-88 * s, -26 * s);
  ctx.lineTo(-74 * s, -25 * s);
  ctx.lineTo(-80 * s, -14 * s);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(96 * s, -16 * s);
  ctx.lineTo(88 * s, -26 * s);
  ctx.lineTo(74 * s, -25 * s);
  ctx.lineTo(80 * s, -14 * s);
  ctx.closePath();
  ctx.fill();

  // fuselage: white top, orange belly, tapering to the tail
  ctx.fillStyle = '#f6f2e8';
  ctx.beginPath();
  ctx.moveTo(-30 * s, -14 * s);
  ctx.quadraticCurveTo(-34 * s, 6 * s, -24 * s, 24 * s);
  ctx.quadraticCurveTo(0, 32 * s, 24 * s, 24 * s);
  ctx.quadraticCurveTo(34 * s, 6 * s, 30 * s, -14 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e8542f';
  ctx.beginPath();
  ctx.moveTo(-32 * s, 8 * s);
  ctx.quadraticCurveTo(-30 * s, 20 * s, -24 * s, 24 * s);
  ctx.quadraticCurveTo(0, 32 * s, 24 * s, 24 * s);
  ctx.quadraticCurveTo(30 * s, 20 * s, 32 * s, 8 * s);
  ctx.quadraticCurveTo(0, 16 * s, -32 * s, 8 * s);
  ctx.closePath();
  ctx.fill();

  // tailplane: small stabiliser below the wing
  ctx.fillStyle = '#e8542f';
  ctx.beginPath();
  ctx.moveTo(-44 * s, 12 * s);
  ctx.lineTo(-40 * s, 6 * s);
  ctx.lineTo(40 * s, 6 * s);
  ctx.lineTo(44 * s, 12 * s);
  ctx.lineTo(40 * s, 16 * s);
  ctx.lineTo(-40 * s, 16 * s);
  ctx.closePath();
  ctx.fill();

  // navigation lights: red left, green right, blinking white tail strobe
  ctx.fillStyle = '#ff2e2e';
  ctx.beginPath();
  ctx.arc(-94 * s, -17 * s, 3.5 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2eff5e';
  ctx.beginPath();
  ctx.arc(94 * s, -17 * s, 3.5 * s, 0, Math.PI * 2);
  ctx.fill();
  if (Math.sin(time * 6) > 0) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 30 * s, 3.5 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawCockpit(ctx, w, h, plane, time) {
  // dashboard frame at the bottom, nose cone centre, sky through the glass
  const s = Math.min(w, h) / 720;
  ctx.fillStyle = '#20262e';
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, h - 150 * s);
  ctx.quadraticCurveTo(w * 0.5, h - 190 * s, w, h - 150 * s);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();
  // glareshield highlight
  ctx.fillStyle = '#2e3742';
  ctx.beginPath();
  ctx.moveTo(0, h - 150 * s);
  ctx.quadraticCurveTo(w * 0.5, h - 190 * s, w, h - 150 * s);
  ctx.lineTo(w, h - 132 * s);
  ctx.quadraticCurveTo(w * 0.5, h - 168 * s, 0, h - 132 * s);
  ctx.closePath();
  ctx.fill();
  // nose cone
  ctx.fillStyle = '#e8542f';
  ctx.beginPath();
  ctx.moveTo(w / 2 - 90 * s, h - 150 * s);
  ctx.lineTo(w / 2 + 90 * s, h - 150 * s);
  ctx.lineTo(w / 2 + 26 * s, h * 0.62);
  ctx.lineTo(w / 2 - 26 * s, h * 0.62);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f6f2e8';
  ctx.beginPath();
  ctx.moveTo(w / 2 - 90 * s, h - 150 * s);
  ctx.lineTo(w / 2 + 90 * s, h - 150 * s);
  ctx.lineTo(w / 2 + 60 * s, h - 128 * s);
  ctx.lineTo(w / 2 - 60 * s, h - 128 * s);
  ctx.closePath();
  ctx.fill();
  // spinning propeller seen from the cockpit
  const px = w / 2;
  const py = h * 0.62;
  ctx.fillStyle = 'rgba(60,60,60,0.22)';
  ctx.beginPath();
  ctx.ellipse(px, py, 10 * s, 120 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(time * 22);
  ctx.fillStyle = '#3a3a3a';
  ctx.fillRect(-3 * s, -120 * s, 6 * s, 240 * s);
  ctx.restore();
  ctx.fillStyle = '#d9a441';
  ctx.beginPath();
  ctx.arc(px, py, 9 * s, 0, Math.PI * 2);
  ctx.fill();
}
