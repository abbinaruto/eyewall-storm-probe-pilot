// EYEWALL — Storm Probe Pilot. Game state, objectives, scoring and loop.
// Take off from Kestrel Field, penetrate the hurricane, drop instrument
// probes on the glowing rings at the right altitude, then land home with
// the data. Fuel, hull and the clock all argue against one more pass.

import { SORTIES, gradeFor } from "./config.js";
import { StormWorld } from "./world.js";
import { Flight } from "./flight.js";
import { Input } from "./input.js";
import { CockpitAudio } from "./audio.js";
import { drawScene } from "./render.js";
import {
  drawCompass, drawInstruments, drawRadar, drawObjective,
  drawWarnings, drawScoreStrip, drawCentreCard,
} from "./hud.js";
import { clamp, mulberry32 } from "./random.js";

const canvas = document.getElementById("sky");
const ctx = canvas.getContext("2d");
const W = canvas.width, H = canvas.height;
const params = new URLSearchParams(location.search);
const seed = Number(params.get("seed") || 7);
const shot = params.get("shot");

const game = {
  sortieIndex: 0,
  state: "brief", // brief | flying | paused | debrief | help
  time: 0,
  clock: 0,
  score: 0,
  dropIndex: 0,
  dropsDone: [],
  fallingProbes: [],
  message: "",
  messageUntil: 0,
  cockpit: false,
  finished: false,
};

let sortie, world, flight;
const audio = new CockpitAudio();
const rand = mulberry32(seed * 31 + 5);

function startSortie(index) {
  game.sortieIndex = clamp(index, 0, SORTIES.length - 1);
  sortie = SORTIES[game.sortieIndex];
  world = new StormWorld(sortie, seed + game.sortieIndex * 101);
  flight = new Flight(sortie);
  game.state = "flying";
  game.clock = sortie.timeLimit;
  game.score = 0;
  game.dropIndex = 0;
  game.dropsDone = [];
  game.fallingProbes = [];
  game.finished = false;
  say(`${sortie.storm} — ${sortie.brief}`, 6);
  document.getElementById("boot").style.display = "none";
}

function say(text, seconds = 4) {
  game.message = text;
  game.messageUntil = game.time + seconds;
}

function currentTarget() {
  return sortie.drops[game.dropIndex] || null;
}

function objectiveText(weather) {
  const target = currentTarget();
  if (!flight.airborne && flight.speed < 96 && game.dropIndex === 0) {
    return { title: "TAKE OFF — W FOR THROTTLE, ↓ TO CLIMB",
      detail: "Roll north off Kestrel Field, climb through 2,500 ft, head for the storm." };
  }
  if (target) {
    const dist = Math.abs(weather.r - target.radius);
    const altOk = flight.alt >= target.minAlt && flight.alt <= target.maxAlt;
    return {
      title: `${target.label.toUpperCase()} — SPACE TO DROP`,
      detail: `Ring ${dist.toFixed(1)} nm ${weather.r > target.radius ? "ahead" : "behind you"}` +
        ` · altitude ${target.minAlt.toLocaleString()}–${target.maxAlt.toLocaleString()} ft` +
        (altOk ? " · ALTITUDE GOOD" : flight.alt < target.minAlt ? " · CLIMB" : " · DESCEND") +
        ` · worth ${target.points} data`,
    };
  }
  return { title: "ALL PROBES AWAY — BRING HER HOME",
    detail: "Land north or south on the Kestrel Field strip, gentle sink, wings level." };
}

function dropProbe() {
  if (game.state !== "flying" || !flight.airborneAndMoving) return;
  if (flight.probes <= 0) { say("Probe racks empty. The storm keeps its secrets.", 4); return; }
  flight.probes -= 1;
  game.fallingProbes.push({
    x: flight.x, z: flight.z, alt: flight.alt,
    vx: Math.sin(flight.heading * Math.PI / 180) * flight.speed / 3600 * 14,
    vz: Math.cos(flight.heading * Math.PI / 180) * flight.speed / 3600 * 14,
    scored: false,
  });
  audio.probeDropped();
  say("Probe away — parachute deployed, telemetry live.", 3);
}

function scoreProbe(probe) {
  const target = currentTarget();
  if (!target) { say("Spare probe splashed. No ring was waiting.", 3); return; }
  const r = world.distanceToCentre(probe.x, probe.z);
  const ringError = Math.abs(r - target.radius);
  const altOk = probe.dropAlt >= target.minAlt && probe.dropAlt <= target.maxAlt;
  const accuracy = clamp(1 - ringError / 7, 0, 1);
  const points = Math.round(target.points * accuracy * (altOk ? 1 : 0.45));
  if (points >= target.points * 0.28) {
    game.score += points;
    game.dropsDone.push({ label: target.label, points, ringError });
    game.dropIndex += 1;
    audio.probeScored();
    say(`${target.label} transmitting: +${points} data` +
      (ringError < 1.2 ? " — dead centre of the ring!" : "."), 5);
  } else {
    say(`Probe missed the ${target.label} ring by ${ringError.toFixed(1)} nm. ` +
      `${flight.probes} probes left.`, 5);
  }
}

function warnings(weather) {
  const list = [];
  if (flight.stalled) list.push({ text: "STALL — NOSE DOWN, ADD POWER", level: "red", flash: true });
  if (weather.hail > 0.45) list.push({ text: "HAIL — HULL TAKING DAMAGE", level: "red" });
  else if (weather.turbulence > 0.62) list.push({ text: "SEVERE TURBULENCE", level: "amber" });
  if (flight.fuel < 18 && flight.airborne) list.push({ text: "LOW FUEL — HEAD HOME", level: "red", flash: true });
  if (flight.hull < 38) list.push({ text: "HULL CRITICAL", level: "red" });
  if (flight.airborne && flight.alt < 700 && !world.onRunway(flight.x, flight.z)) {
    list.push({ text: "LOW ALTITUDE", level: "amber" });
  }
  return list;
}

function finishSortie() {
  if (game.finished) return;
  game.finished = true;
  game.state = "debrief";
  const maxData = sortie.drops.reduce((sum, d) => sum + d.points, 0);
  const landedBonus = flight.landed ? 400 : 0;
  const hullBonus = flight.landed ? Math.round(flight.hull * 2) : 0;
  const fuelBonus = flight.landed ? Math.round(flight.fuel) : 0;
  game.finalScore = game.score + landedBonus + hullBonus + fuelBonus;
  game.maxScore = maxData + 400 + 200 + 100;
  game.grade = gradeFor(game.finalScore / game.maxScore);
}

function update(dt) {
  game.time += dt;
  if (game.state !== "flying") return;
  game.clock -= dt;
  const weather = world.weatherAt(flight.x, flight.z, flight.alt);
  flight.step(dt, input.axes(), weather, world);
  if (world.update(dt, rand) && weather.rain > 0.2) audio.thunder();
  audio.update(flight, weather);

  for (const probe of game.fallingProbes) {
    if (probe.dropAlt === undefined) probe.dropAlt = probe.alt;
    probe.alt -= dt * 1500;
    probe.x += probe.vx * dt * 0.35;
    probe.z += probe.vz * dt * 0.35;
    if (probe.alt <= 0 && !probe.scored) {
      probe.scored = true;
      probe.alt = 0;
      scoreProbe(probe);
    }
  }
  game.fallingProbes = game.fallingProbes.filter((p) => !p.scored || game.time % 1 < 0.98);

  if (flight.crashed || flight.landed) finishSortie();
  if (game.clock <= 0 && !flight.landed) {
    flight.crash("Out of daylight and out of options. The storm wins on points.");
    finishSortie();
  }
}

function draw() {
  const weather = world.weatherAt(flight.x, flight.z, flight.alt);
  drawScene(ctx, W, H, {
    flight, world, weather, time: game.time,
    target: currentTarget(), probes: game.fallingProbes, cockpit: game.cockpit,
  });
  drawCompass(ctx, W, flight);
  drawScoreStrip(ctx, W, game.score, Math.max(0, game.clock), sortie);
  drawObjective(ctx, W, objectiveText(weather));
  drawInstruments(ctx, W, H, flight, weather);
  drawRadar(ctx, W, H, flight, world, currentTarget());
  drawWarnings(ctx, W, warnings(weather), game.time);

  if (game.message && game.time < game.messageUntil && game.state === "flying") {
    ctx.fillStyle = "rgba(6,20,32,0.85)";
    ctx.beginPath(); ctx.roundRect(W / 2 - 430, H - 218, 860, 40, 10); ctx.fill();
    ctx.fillStyle = "#f2f9ff";
    ctx.font = "600 16px system-ui";
    ctx.textAlign = "center";
    ctx.fillText(game.message, W / 2, H - 192);
  }

  if (game.state === "paused") {
    drawCentreCard(ctx, W, H, "PAUSED", [
      { text: "The storm waits for no one. Except now.", size: 18 },
      { text: "P resume · R restart sortie · C camera", colour: "#8fd0ee" },
      { text: "W/S throttle · A/D bank · ↑/↓ pitch (↓ climbs)", colour: "#8fd0ee" },
      { text: "SPACE drop probe on the gold ring, inside the altitude band", colour: "#8fd0ee" },
    ]);
  }
  if (game.state === "help") {
    drawCentreCard(ctx, W, H, "HOW TO FLY THE STORM", [
      { text: "1 · Take off north, climb, and steer for the gold ring on radar.", size: 17 },
      { text: "2 · Drop each probe (SPACE) on its ring, inside its altitude band.", size: 17 },
      { text: "3 · The eyewall has the best data and the worst hail. Trade hull for points.", size: 17 },
      { text: "4 · Watch fuel. Land back at Kestrel Field to bank the bonus.", size: 17 },
      { text: "Mouse held down also steers. H closes this card.", colour: "#8fd0ee" },
    ]);
  }
  if (game.state === "debrief") drawDebrief();
}

function drawDebrief() {
  const lines = [];
  if (flight.landed) {
    lines.push({ text: `Touchdown: you ${flight.landingQuality}. Data banked.`, size: 18 });
  } else {
    lines.push({ text: flight.crashReason, size: 18, colour: "#ffb35c" });
  }
  for (const drop of game.dropsDone) {
    lines.push({ text: `${drop.label}: +${drop.points} data`, size: 16, gap: 26 });
  }
  const missed = sortie.drops.length - game.dropsDone.length;
  if (missed > 0) lines.push({ text: `${missed} probe ring(s) never sampled`, size: 16, colour: "#8fd0ee", gap: 26 });
  lines.push({ text: `TOTAL ${game.finalScore} / ${game.maxScore} DATA`, size: 24, weight: 800, gap: 36 });
  lines.push({ text: game.grade.note, size: 16, colour: "#8fd0ee" });
  lines.push({ text: game.sortieIndex < 2
    ? `Press ${game.sortieIndex + 2} for the next storm · R to refly this one`
    : "Press R to refly Vesk · 1 for Lina again", colour: "#ffd166", weight: 700 });
  drawCentreCard(ctx, W, H, `SORTIE GRADE ${game.grade.grade}`, lines,
    game.grade.grade === "S" || game.grade.grade === "A" ? "#6ee7a0" : "#ffd166");
}

const input = new Input((action) => {
  audio.start();
  if (action === "probe") dropProbe();
  if (action === "camera") game.cockpit = !game.cockpit;
  if (action === "pause" && (game.state === "flying" || game.state === "paused")) {
    game.state = game.state === "flying" ? "paused" : "flying";
  }
  if (action === "help") game.state = game.state === "help" ? "flying" : "help";
  if (action === "restart") startSortie(game.sortieIndex);
  if (action === "sortie1") startSortie(0);
  if (action === "sortie2") startSortie(1);
  if (action === "sortie3") startSortie(2);
  if (action === "confirm" && game.state === "debrief") {
    startSortie(Math.min(2, game.sortieIndex + 1));
  }
});
input.attachMouse(canvas);
document.getElementById("launch").addEventListener("click", () => {
  audio.start();
  startSortie(0);
});

// Screenshot poses: deterministic, composed scenes of the real game code.
function poseForShot(name) {
  startSortie(name === "band" ? 1 : 0);
  const c = world.centre();
  const place = (x, z, alt, heading, speed, throttle) => {
    Object.assign(flight, { x, z, alt, heading, speed, throttle,
      airborne: true, pitch: 3, roll: name === "band" ? -24 : 10 });
  };
  if (name === "eyewall") { // cover: wall ahead, gold ring, instruments lit
    place(c.x - 3, c.z - sortie.eyeRadius - 8.5, 5200, 8, 228, 0.82);
    game.score = 300; game.dropIndex = 1; flight.probes = 5;
    say("Eyewall ahead — hold her steady, drop on the gold ring.", 99);
  } else if (name === "band") { // inside the rainband: hail, lightning, bank
    place(c.x - sortie.eyeRadius - 9, c.z - 14, 6400, 38, 244, 0.9);
    game.score = 300; game.dropIndex = 1; flight.probes = 4; flight.hull = 82;
    world.lightning = 0.1;
    say("Hail on the windscreen — the eyewall probe is worth it.", 99);
  } else if (name === "eye") { // calm eye, sun, probe falling to the ring
    place(c.x - 1.5, c.z - 3.5, 4600, 12, 196, 0.62);
    game.score = 900; game.dropIndex = 2; flight.probes = 3;
    game.fallingProbes = [{ x: c.x + 2.6, z: c.z + 0.5, alt: 2900, vx: 0, vz: 0, scored: false }];
    say("Inside the eye: blue sky, stadium walls, probe away.", 99);
  } else if (name === "landing") { // home strip ahead, data banked, low fuel
    place(2.6, -13, 1450, 349, 132, 0.34);
    game.score = 1400; game.dropIndex = sortie.drops.length;
    flight.probes = 1; flight.fuel = 19; flight.hull = 76; flight.pitch = -4; flight.roll = -6;
    say("Kestrel Field ahead — bring the data home.", 99);
  }
  game.clock = 264;
  game.state = "flying";
}

if (shot) {
  poseForShot(shot);
  game.time = 12.4;
  draw();
} else {
  startSortie(0);
  game.state = "brief";
  document.getElementById("boot").style.display = "block";
  // Brief backdrop: the storm on the horizon behind the launch card.
  const c = world.centre();
  Object.assign(flight, { x: c.x - 3, z: c.z - 30, alt: 5200, heading: 4,
    speed: 220, throttle: 0.8, airborne: true, pitch: 2, roll: 8 });
  let last = performance.now();
  const frame = (now) => {
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    if (game.state !== "brief") update(dt);
    else game.time += dt;
    draw();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
