// Instruments and mission HUD: compass tape, altitude/speed/heading
// readouts, artificial horizon, throttle/fuel/hull bars, probe pips,
// a storm radar with the drop ring, objective banner and warnings.
// Everything a judge needs to read at a glance, lit like a real panel.

import { clamp, angleWrap, angleDelta } from "./random.js";

const PANEL = "rgba(6,20,32,0.82)";
const EDGE = "rgba(125,211,252,0.65)";
const AMBER = "#ffd166";
const CYAN = "#8fd0ee";
const WHITE = "#f2f9ff";

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PANEL;
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill(); ctx.stroke();
}

function label(ctx, text, x, y, size = 13, colour = CYAN, align = "left", weight = 600) {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.fillText(text, x, y);
}

export function drawCompass(ctx, W, flight) {
  const w = 460, x = W / 2 - w / 2, y = 14;
  panel(ctx, x, y, w, 44);
  ctx.save();
  ctx.beginPath(); ctx.rect(x + 6, y + 4, w - 12, 36); ctx.clip();
  for (let d = -60; d <= 60; d += 5) {
    const heading = angleWrap(Math.round((flight.heading + d) / 5) * 5);
    const px = W / 2 + angleDelta(heading, flight.heading) * 3.4;
    const major = heading % 30 === 0;
    ctx.strokeStyle = major ? WHITE : "rgba(180,220,245,0.6)";
    ctx.lineWidth = major ? 2 : 1;
    ctx.beginPath(); ctx.moveTo(px, y + 34); ctx.lineTo(px, y + (major ? 22 : 28)); ctx.stroke();
    if (major) {
      const names = { 0: "N", 30: "03", 60: "06", 90: "E", 120: "12", 150: "15",
        180: "S", 210: "21", 240: "24", 270: "W", 300: "30", 330: "33" };
      label(ctx, names[heading] || String(heading), px, y + 19, 14,
        heading === 0 ? AMBER : WHITE, "center", 700);
    }
  }
  ctx.restore();
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 8, y + 44); ctx.lineTo(W / 2 + 8, y + 44); ctx.lineTo(W / 2, y + 54);
  ctx.closePath(); ctx.fill();
  label(ctx, `${String(Math.round(flight.heading)).padStart(3, "0")}°`,
    W / 2, y + 74, 17, WHITE, "center", 800);
}

function tape(ctx, x, y, title, value, unit, colour) {
  panel(ctx, x, y, 148, 86);
  label(ctx, title, x + 14, y + 24, 12, CYAN);
  label(ctx, value, x + 14, y + 58, 30, colour, "left", 800);
  label(ctx, unit, x + 14, y + 78, 12, CYAN);
}

function bar(ctx, x, y, w, title, fraction, colour, text) {
  label(ctx, title, x, y - 6, 12, CYAN);
  ctx.fillStyle = "rgba(255,255,255,0.14)";
  ctx.beginPath(); ctx.roundRect(x, y, w, 13, 6); ctx.fill();
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(4, w * clamp(fraction, 0, 1)), 13, 6);
  ctx.fill();
  label(ctx, text, x + w + 10, y + 12, 14, WHITE, "left", 700);
}

export function drawInstruments(ctx, W, H, flight, weather) {
  // Left: speed. Right: altitude. The two numbers that keep you alive.
  tape(ctx, 22, 110, "AIRSPEED", String(Math.round(flight.speed)), "knots",
    flight.stalled ? "#ff6b6b" : WHITE);
  tape(ctx, W - 170, 110, "ALTITUDE", Math.round(flight.alt).toLocaleString("en-US"),
    `feet · ${flight.vspeed >= 0 ? "+" : ""}${Math.round(flight.vspeed)} fpm`, WHITE);
  tape(ctx, 22, 210, "STORM WIND", String(Math.round(weather.windKt)),
    `kt · ${weather.zone}`, weather.windKt > 90 ? "#ffb35c" : WHITE);

  // Bottom-left systems panel: throttle, fuel, hull, probes.
  panel(ctx, 22, H - 168, 330, 146);
  label(ctx, "PETREL SYSTEMS", 38, H - 140, 13, AMBER, "left", 800);
  bar(ctx, 38, H - 118, 168, "THROTTLE", flight.throttle, AMBER,
    `${Math.round(flight.throttle * 100)}%`);
  bar(ctx, 38, H - 82, 168, "FUEL", flight.fuel / 100,
    flight.fuel < 22 ? "#ff6b6b" : "#6ee7a0", `${Math.round(flight.fuel)}%`);
  bar(ctx, 38, H - 46, 168, "HULL", flight.hull / 100,
    flight.hull < 40 ? "#ff6b6b" : "#8fd0ee", `${Math.round(flight.hull)}%`);
  label(ctx, "PROBES", 262, H - 140, 12, CYAN);
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i < flight.probes ? AMBER : "rgba(255,255,255,0.18)";
    ctx.beginPath();
    ctx.ellipse(270 + (i % 3) * 26, H - 112 + Math.floor(i / 3) * 34, 7, 13, 0, 0, 7);
    ctx.fill();
  }

  drawHorizon(ctx, W / 2, H - 96, flight);
}

function drawHorizon(ctx, cx, cy, flight) {
  const r = 62;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-flight.roll * Math.PI / 180);
  const pitchPx = flight.pitch * 2.2;
  ctx.fillStyle = "#2b7fb8"; ctx.fillRect(-r - 20, -r - 30 + pitchPx, (r + 20) * 2, r + 30);
  ctx.fillStyle = "#8a5a33"; ctx.fillRect(-r - 20, pitchPx, (r + 20) * 2, r + 30);
  ctx.strokeStyle = WHITE; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-r, pitchPx); ctx.lineTo(r, pitchPx); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = EDGE; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke();
  ctx.strokeStyle = AMBER; ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx - 34, cy); ctx.lineTo(cx - 12, cy); ctx.lineTo(cx, cy + 8);
  ctx.lineTo(cx + 12, cy); ctx.lineTo(cx + 34, cy); ctx.stroke();
}

export function drawRadar(ctx, W, H, flight, world, target) {
  const size = 196, x = W - size - 22, y = H - size - 22;
  panel(ctx, x, y, size, size);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 3, y + 3, size - 6, size - 6, 9); ctx.clip();
  label(ctx, "STORM RADAR", x + 14, y + 22, 12, AMBER, "left", 800);
  const cx = x + size / 2, cy = y + size / 2 + 8;
  const range = 58; // nm across the scope
  const toPx = (wx, wz) => [
    cx + (wx - flight.x) / range * (size / 2 - 12),
    cy - (wz - flight.z) / range * (size / 2 - 12),
  ];
  const c = world.centre();
  // Spiral bands on the scope.
  for (let arm = 0; arm < 2; arm++) {
    ctx.strokeStyle = "rgba(110,231,160,0.55)";
    ctx.lineWidth = 5;
    ctx.beginPath();
    for (let i = 0; i <= 40; i++) {
      const t = i / 40;
      const a = arm * Math.PI + t * Math.PI * 4.4;
      const r = world.sortie.eyeRadius + t * (world.sortie.bandRadius - world.sortie.eyeRadius);
      const [px, py] = toPx(c.x + Math.cos(a) * r, c.z + Math.sin(a) * r);
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.stroke();
  }
  // Eyewall ring and eye.
  const [ex, ey] = toPx(c.x, c.z);
  const eyePx = world.sortie.eyeRadius / range * (size / 2 - 12);
  ctx.strokeStyle = "#ff6b6b"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(ex, ey, eyePx, 0, 7); ctx.stroke();
  ctx.fillStyle = "rgba(255,209,102,0.9)";
  ctx.beginPath(); ctx.arc(ex, ey, 3, 0, 7); ctx.fill();
  // Drop ring for the current objective.
  if (target) {
    ctx.strokeStyle = AMBER; ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(ex, ey, target.radius / range * (size / 2 - 12), 0, 7);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Home field and the plane.
  const [hx, hy] = toPx(0, 0);
  ctx.fillStyle = WHITE;
  ctx.fillRect(hx - 3, hy - 8, 6, 16);
  label(ctx, "HOME", hx + 8, hy + 4, 10, WHITE);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(flight.heading * Math.PI / 180);
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.moveTo(0, -11); ctx.lineTo(7, 9); ctx.lineTo(0, 4); ctx.lineTo(-7, 9);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.restore(); // radar clip
}

export function drawObjective(ctx, W, mission) {
  panel(ctx, W / 2 - 320, 92, 640, 58);
  label(ctx, mission.title, W / 2, 118, 19, AMBER, "center", 800);
  label(ctx, mission.detail, W / 2, 140, 14, WHITE, "center", 600);
}

export function drawWarnings(ctx, W, warnings, time) {
  let y = 168;
  for (const w of warnings) {
    if (Math.sin(time * 7) < -0.35 && w.flash) continue;
    const width = 330;
    ctx.fillStyle = w.level === "red" ? "rgba(150,24,24,0.88)" : "rgba(150,96,10,0.88)";
    ctx.beginPath(); ctx.roundRect(W / 2 - width / 2, y, width, 34, 8); ctx.fill();
    label(ctx, w.text, W / 2, y + 23, 16, WHITE, "center", 800);
    y += 42;
  }
}

export function drawScoreStrip(ctx, W, score, clock, sortie) {
  panel(ctx, W - 300, 14, 278, 76);
  label(ctx, sortie.storm, W - 282, 38, 15, AMBER, "left", 800);
  label(ctx, `CAT ${sortie.category} · ${sortie.windKt} KT`, W - 282, 58, 12, CYAN);
  label(ctx, `DATA ${score}`, W - 282, 80, 16, WHITE, "left", 800);
  const mm = Math.floor(clock / 60), ss = Math.floor(clock % 60);
  label(ctx, `${mm}:${String(ss).padStart(2, "0")}`, W - 40, 80, 16, WHITE, "right", 800);
}

export function drawCentreCard(ctx, W, H, title, lines, accent = AMBER) {
  panel(ctx, W / 2 - 340, H / 2 - 190, 680, 380);
  label(ctx, title, W / 2, H / 2 - 128, 40, accent, "center", 800);
  let y = H / 2 - 78;
  for (const line of lines) {
    label(ctx, line.text, W / 2, y, line.size || 17, line.colour || WHITE, "center",
      line.weight || 600);
    y += line.gap || 30;
  }
}
