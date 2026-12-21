// Rendering: a chase-camera pseudo-3D view over open sea. Sky, spiral
// cloud bands, the towering eyewall, islands, the home runway, glowing
// probe-drop rings and the research plane itself, all drawn with canvas
// shapes — no images, no network, one consistent dawn-storm palette.

import { clamp, hashNoise } from "./random.js";
import { WORLD } from "./config.js";

const FOCAL = 620; // projection focal length in pixels at 1280 wide

export function makeProjector(flight, W, H) {
  const rad = flight.heading * Math.PI / 180;
  const sin = Math.sin(rad), cos = Math.cos(rad);
  const horizon = H * 0.44 + flight.pitch * 7;
  return function project(x, z, alt) {
    const dx = x - flight.x, dz = z - flight.z;
    const forward = dx * sin + dz * cos;
    const right = dx * cos - dz * sin;
    if (forward < 0.6) return null;
    const scale = FOCAL / forward;
    return {
      x: W / 2 + right * scale,
      y: horizon + (flight.alt - alt) * 0.0042 * scale,
      scale,
      forward,
    };
  };
}

function skyGradient(ctx, W, H, weather, flight) {
  const horizonFrac = (H * 0.44 + flight.pitch * 7) / H;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  const dark = clamp(weather.rain * 0.85 + weather.wallBand * 0.4, 0, 1);
  const eyeGlow = weather.inEye;
  const top = mix([38, 92, 140], [16, 26, 40], dark);
  const mid = mix([126, 178, 205], [52, 68, 86], dark);
  const low = mix([252, 196, 128], [96, 104, 112], dark);
  g.addColorStop(0, rgb(top));
  g.addColorStop(Math.max(0.1, horizonFrac - 0.16), rgb(mix(mid, [150, 205, 235], eyeGlow * 0.6)));
  g.addColorStop(horizonFrac, rgb(mix(low, [255, 226, 170], eyeGlow * 0.7)));
  g.addColorStop(Math.min(0.98, horizonFrac + 0.012), rgb(mix([24, 96, 120], [18, 44, 62], dark)));
  g.addColorStop(1, rgb(mix([10, 58, 84], [8, 28, 44], dark)));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // Dawn sun, brighter and higher inside the eye — the stadium of calm.
  const sunX = W * 0.72, sunY = H * (0.34 - eyeGlow * 0.12);
  const sun = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 260);
  const a = 0.25 + eyeGlow * 0.65 - dark * 0.18;
  sun.addColorStop(0, `rgba(255,236,190,${clamp(a, 0.05, 0.95)})`);
  sun.addColorStop(1, "rgba(255,236,190,0)");
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, W, H);
  if (flight.alt > 9000) { // thin high cirrus sheen
    ctx.fillStyle = "rgba(255,255,255,0.05)";
    ctx.fillRect(0, 0, W, H * 0.3);
  }
}

function mix(a, b, t) {
  return a.map((v, i) => Math.round(v + (b[i] - v) * clamp(t, 0, 1)));
}
function rgb(c) { return `rgb(${c[0]},${c[1]},${c[2]})`; }

function drawSeaGrid(ctx, W, H, flight, project, time) {
  ctx.lineWidth = 1;
  // Perspective swell lines marching under the plane.
  for (let i = 0; i < 26; i++) {
    const ahead = 2 + i * i * 0.55;
    const rad = flight.heading * Math.PI / 180;
    const cx = flight.x + Math.sin(rad) * ahead;
    const cz = flight.z + Math.cos(rad) * ahead;
    const left = project(cx - Math.cos(rad) * 90, cz + Math.sin(rad) * 90, 0);
    const right = project(cx + Math.cos(rad) * 90, cz - Math.sin(rad) * 90, 0);
    if (!left || !right) continue;
    ctx.strokeStyle = `rgba(190,235,255,${clamp(0.22 - i * 0.007, 0.03, 0.22)})`;
    ctx.beginPath(); ctx.moveTo(left.x, left.y); ctx.lineTo(right.x, right.y); ctx.stroke();
  }
  // Whitecaps: deterministic sparkle that grows with storm wind.
  ctx.fillStyle = "rgba(235,250,255,0.5)";
  for (let i = 0; i < 90; i++) {
    const n = hashNoise(i * 17 + Math.floor(time * 2));
    const ahead = 3 + hashNoise(i * 31) * 70;
    const side = (hashNoise(i * 47) - 0.5) * 130;
    const rad = flight.heading * Math.PI / 180;
    const p = project(
      flight.x + Math.sin(rad) * ahead + Math.cos(rad) * side,
      flight.z + Math.cos(rad) * ahead - Math.sin(rad) * side, 0);
    if (!p || p.y > H) continue;
    const w = clamp(p.scale * 0.06, 1, 9) * (0.5 + n);
    ctx.fillRect(p.x, p.y, w, Math.max(1, w * 0.18));
  }
}

function drawIslandsAndRunway(ctx, world, project) {
  for (const isl of world.islands) {
    const p = project(isl.x, isl.z, 0);
    if (!p || p.forward > 220) continue;
    const w = isl.r * p.scale * 0.9;
    const h = w * 0.16 + 6;
    ctx.fillStyle = isl.home ? "#2e6b4f" : "#27594a";
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, w, h, 0, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = "rgba(240,220,170,0.85)"; // beach rim
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 2, w * 1.04, h * 0.42, 0, 0, Math.PI);
    ctx.fill();
  }
  // Kestrel Field runway: dark strip, threshold bars, edge lights.
  const b = WORLD.base;
  const corners = [
    project(b.x - 0.95, b.z - 1.6, 230), project(b.x + 0.95, b.z - 1.6, 230),
    project(b.x + 0.95, b.z + WORLD.runwayLength + 0.6, 230),
    project(b.x - 0.95, b.z + WORLD.runwayLength + 0.6, 230),
  ];
  if (corners.every(Boolean)) {
    ctx.fillStyle = "#232a30";
    ctx.beginPath();
    corners.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(255,209,102,0.9)"; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.85)";
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    const midA = project(b.x, b.z - 1, 230), midB = project(b.x, b.z + 3, 230);
    if (midA && midB) { ctx.moveTo(midA.x, midA.y); ctx.lineTo(midB.x, midB.y); ctx.stroke(); }
    ctx.setLineDash([]);
    ctx.fillStyle = "#ffe9a8";
    for (let i = 0; i <= 8; i++) {
      const z = b.z - 1.2 + (WORLD.runwayLength + 1.2) * i / 8;
      for (const sx of [-0.62, 0.62]) {
        const p = project(b.x + sx, z, 240);
        if (p) { ctx.beginPath(); ctx.arc(p.x, p.y, clamp(p.scale * 0.012, 1, 4), 0, 7); ctx.fill(); }
      }
    }
  }
}

function drawDropRing(ctx, world, project, target, time, done) {
  if (!target) return;
  const c = world.centre();
  ctx.lineWidth = 5;
  ctx.shadowColor = "rgba(255,209,102,0.9)";
  ctx.shadowBlur = 12;
  ctx.strokeStyle = done ? "rgba(110,255,170,0.5)"
    : `rgba(255,209,102,${0.65 + 0.35 * Math.sin(time * 4)})`;
  ctx.beginPath();
  let started = false;
  for (let i = 0; i <= 72; i++) {
    const a = i / 72 * Math.PI * 2;
    // The ring floats at the middle of its altitude band: fly the
    // radius at that height and drop — readable from the cockpit.
    const p = project(c.x + Math.cos(a) * target.radius,
      c.z + Math.sin(a) * target.radius, (target.minAlt + target.maxAlt) / 2);
    if (!p) { started = false; continue; }
    if (!started) { ctx.moveTo(p.x, p.y); started = true; } else ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
  ctx.shadowBlur = 0;
}

function drawClouds(ctx, W, H, flight, world, project, weather) {
  const c = world.centre();
  const items = [];
  for (const cloud of world.clouds) {
    const wx = cloud.fair ? cloud.x : c.x + cloud.x;
    const wz = cloud.fair ? cloud.z : c.z + cloud.z;
    const p = project(wx, wz, cloud.alt);
    if (!p || p.forward > 190) continue;
    const r = cloud.size * p.scale * 0.16;
    if (r < 3 || p.x < -r * 2 || p.x > W + r * 2 || p.y < -r * 2 || p.y > H + r) continue;
    items.push({ p, r, cloud });
  }
  items.sort((a, b) => b.p.forward - a.p.forward);
  for (const { p, r, cloud } of items) {
    const shade = cloud.shade;
    const base = cloud.wall ? [38, 48, 64] : mix([70, 88, 108], [245, 248, 250], shade);
    const alpha = cloud.wall ? 0.88 : 0.38 + shade * 0.3;
    // Three overlapping lobes make a built cloud, not a circle.
    for (const [ox, oy, s] of [[-0.55, 0.12, 0.72], [0, -0.18, 1], [0.58, 0.14, 0.78]]) {
      const g = ctx.createRadialGradient(
        p.x + ox * r, p.y + oy * r - r * 0.25, r * 0.1,
        p.x + ox * r, p.y + oy * r, r * s);
      g.addColorStop(0, `rgba(${base[0] + 46},${base[1] + 46},${base[2] + 46},${alpha})`);
      g.addColorStop(0.75, `rgba(${base[0]},${base[1]},${base[2]},${alpha * 0.85})`);
      g.addColorStop(1, `rgba(${base[0]},${base[1]},${base[2]},0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(p.x + ox * r, p.y + oy * r, r * s * 1.55, r * s * 0.62, 0, 0, 7);
      ctx.fill();
    }
    if (cloud.wall && weather.rain > 0.3) { // rain curtain under the wall
      ctx.fillStyle = "rgba(150,190,220,0.045)";
      ctx.fillRect(p.x - r * 0.8, p.y + r * 0.3, r * 1.6, r * 1.5);
    }
  }
}

function drawFallingProbes(ctx, project, probes) {
  for (const probe of probes) {
    const p = project(probe.x, probe.z, probe.alt);
    if (!p) continue;
    const s = clamp(p.scale * 0.05, 3, 16);
    ctx.fillStyle = "#ffd166";
    ctx.fillRect(p.x - s * 0.16, p.y, s * 0.32, s);
    ctx.strokeStyle = "rgba(255,255,255,0.9)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(p.x, p.y, s * 0.75, Math.PI, 0); ctx.stroke();
    if (probe.alt < 400) { // splash ring on the sea
      ctx.strokeStyle = "rgba(190,240,255,0.8)";
      ctx.beginPath(); ctx.ellipse(p.x, p.y + s, s * 1.6, s * 0.4, 0, 0, 7); ctx.stroke();
    }
  }
}

function drawRain(ctx, W, H, weather, flight, time) {
  const drops = Math.floor(weather.rain * 260);
  if (!drops) return;
  ctx.strokeStyle = "rgba(200,230,255,0.42)";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  const slant = clamp(weather.windKt / 160, 0, 1) * 26 + flight.roll * 0.4;
  for (let i = 0; i < drops; i++) {
    const x = hashNoise(i * 13.7) * W;
    const y = ((hashNoise(i * 7.1) + time * (0.9 + hashNoise(i) * 0.7)) % 1) * H;
    ctx.moveTo(x, y);
    ctx.lineTo(x + slant, y + 22 + flight.speed * 0.05);
  }
  ctx.stroke();
}

// The Petrel from behind: twin props, high wing, probe pods, lit beacon.
export function drawAircraft(ctx, W, H, flight, time, cockpit) {
  if (cockpit) return drawCockpitFrame(ctx, W, H, flight, time);
  const cx = W / 2, cy = H * 0.68;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(flight.roll * Math.PI / 180 * 0.82);
  const bob = Math.sin(time * 7) * flight.shake * 5;
  ctx.translate(0, bob);
  const s = 1.15;
  ctx.scale(s, s);
  // Wing with orange tips and probe pods underneath.
  ctx.fillStyle = "#dfe7ee";
  ctx.beginPath();
  ctx.moveTo(-215, 6); ctx.lineTo(-52, -16); ctx.lineTo(52, -16); ctx.lineTo(215, 6);
  ctx.lineTo(196, 20); ctx.lineTo(-196, 20); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#f2762e";
  ctx.fillRect(-215, 4, 34, 13); ctx.fillRect(181, 4, 34, 13);
  ctx.fillStyle = "#ffd166";
  for (const px of [-128, -92, 92, 128]) {
    ctx.beginPath(); ctx.ellipse(px, 26, 7, 13, 0, 0, 7); ctx.fill();
  }
  // Engine nacelles and spinning prop discs.
  for (const ex of [-78, 78]) {
    ctx.fillStyle = "#39434e";
    ctx.beginPath(); ctx.ellipse(ex, 2, 17, 24, 0, 0, 7); ctx.fill();
    ctx.fillStyle = "rgba(220,235,245,0.20)";
    ctx.beginPath(); ctx.ellipse(ex, -2, 13, 52, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = "rgba(240,248,255,0.55)"; ctx.lineWidth = 2;
    const a = time * 46 + ex;
    ctx.beginPath();
    ctx.moveTo(ex + Math.cos(a) * 10, -2 + Math.sin(a) * 48);
    ctx.lineTo(ex - Math.cos(a) * 10, -2 - Math.sin(a) * 48);
    ctx.stroke();
  }
  // Fuselage, tail fin with storm swirl, tailplane.
  const body = ctx.createLinearGradient(0, -52, 0, 46);
  body.addColorStop(0, "#ffffff"); body.addColorStop(0.55, "#c9d6e2");
  body.addColorStop(1, "#7e93a6");
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.ellipse(0, -4, 34, 52, 0, 0, 7); ctx.fill();
  ctx.fillStyle = "#f2762e";
  ctx.fillRect(-34, 18, 68, 9);
  ctx.fillStyle = "#16324a";
  ctx.beginPath();
  ctx.moveTo(-6, -34); ctx.lineTo(0, -96); ctx.lineTo(9, -96); ctx.lineTo(12, -30);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(2, -66, 11, 0.4, 5.4); ctx.stroke();
  ctx.beginPath(); ctx.arc(2, -66, 5, 2.2, 7.6); ctx.stroke();
  ctx.fillStyle = "#dfe7ee";
  ctx.beginPath();
  ctx.moveTo(-66, -26); ctx.lineTo(66, -26); ctx.lineTo(52, -14); ctx.lineTo(-52, -14);
  ctx.closePath(); ctx.fill();
  // Windows, beacon, nav lights.
  ctx.fillStyle = "#9fd8f2";
  for (const wx of [-18, -6, 6, 18]) ctx.fillRect(wx - 3, -34, 6, 8);
  if (Math.sin(time * 6) > 0.55) {
    ctx.fillStyle = "#ff4d4d";
    ctx.beginPath(); ctx.arc(0, -98, 5, 0, 7); ctx.fill();
  }
  ctx.fillStyle = "#ff5a5a"; ctx.beginPath(); ctx.arc(-213, 10, 4, 0, 7); ctx.fill();
  ctx.fillStyle = "#4dff88"; ctx.beginPath(); ctx.arc(213, 10, 4, 0, 7); ctx.fill();
  ctx.restore();
}

function drawCockpitFrame(ctx, W, H, flight, time) {
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.rotate(flight.roll * Math.PI / 180 * 0.35);
  ctx.translate(-W / 2, -H / 2);
  ctx.fillStyle = "#101c26";
  ctx.beginPath(); // glareshield and pillars
  ctx.moveTo(0, H); ctx.lineTo(0, H * 0.78); ctx.quadraticCurveTo(W / 2, H * 0.66, W, H * 0.78);
  ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  ctx.fillRect(0, 0, 46, H); ctx.fillRect(W - 46, 0, 46, H);
  ctx.fillRect(0, 0, W, 34);
  ctx.fillStyle = "#ffd166";
  ctx.font = "700 17px system-ui";
  ctx.textAlign = "center";
  ctx.fillText("PETREL · STORM RESEARCH", W / 2, 23);
  ctx.restore();
}

export function drawScene(ctx, W, H, state) {
  const { flight, world, weather, time, target, probes, cockpit } = state;
  ctx.save();
  // Camera shake inside the storm; the world rolls gently against bank.
  const sh = flight.shake * 7;
  ctx.translate(W / 2 + (hashNoise(Math.floor(time * 24)) - 0.5) * sh,
    H / 2 + (hashNoise(Math.floor(time * 24) + 9) - 0.5) * sh);
  ctx.rotate(-flight.roll * Math.PI / 180 * 0.38);
  ctx.translate(-W / 2, -H / 2);
  ctx.scale(1.06, 1.06); ctx.translate(-W * 0.03, -H * 0.03);
  skyGradient(ctx, W, H, weather, flight);
  const project = makeProjector(flight, W, H);
  drawSeaGrid(ctx, W, H, flight, project, time);
  drawIslandsAndRunway(ctx, world, project);
  drawClouds(ctx, W, H, flight, world, project, weather);
  drawDropRing(ctx, world, project, target, time, false);
  drawFallingProbes(ctx, project, probes);
  if (world.lightning > 0) {
    ctx.fillStyle = `rgba(225,240,255,${world.lightning * 2.4})`;
    ctx.fillRect(-80, -80, W + 160, H + 160);
  }
  ctx.restore();
  drawRain(ctx, W, H, weather, flight, time);
  drawAircraft(ctx, W, H, flight, time, cockpit);
}
