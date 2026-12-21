// The storm world: a hurricane over open sea, Kestrel Field on its island
// to the south, spiral rainbands, an eyewall, and a calm eye. Weather at
// any point is a pure function of distance from the storm centre, which
// drives turbulence, hail, rain and the wind that shoves the plane.

import { mulberry32, clamp, smoothstep } from "./random.js";
import { WORLD } from "./config.js";

export class StormWorld {
  constructor(sortie, seed) {
    this.sortie = sortie;
    this.seed = seed;
    // Storm centre sits north of base; it drifts slowly west as you fly.
    this.cx = 6;
    this.cz = 62;
    this.drift = 0;
    this.clouds = this.buildClouds(seed);
    this.islands = this.buildIslands(seed);
    this.lightning = 0; // seconds of flash remaining
    this.nextBolt = 2.5;
  }

  buildClouds(seed) {
    const rand = mulberry32(seed * 7919 + 13);
    const clouds = [];
    const s = this.sortie;
    // Spiral rainband puffs: radius grows with angle, two arms.
    for (let i = 0; i < 340; i++) {
      const arm = i % 2;
      const t = rand();
      const angle = arm * Math.PI + t * Math.PI * 4.6 + rand() * 0.5;
      const radius = s.eyeRadius + 2 + t * (s.bandRadius - s.eyeRadius);
      clouds.push({
        x: Math.cos(angle) * radius + (rand() - 0.5) * 5,
        z: Math.sin(angle) * radius + (rand() - 0.5) * 5,
        alt: 3500 + rand() * 6500 + (1 - t) * 2500,
        size: 5 + rand() * 9,
        shade: 0.35 + rand() * 0.5,
        wall: false,
      });
    }
    // Eyewall: a towering ring of dark cumulonimbus around the eye.
    for (let i = 0; i < 130; i++) {
      const angle = (i / 130) * Math.PI * 2 + rand() * 0.08;
      const radius = s.eyeRadius + (rand() - 0.5) * 2.4;
      clouds.push({
        x: Math.cos(angle) * radius,
        z: Math.sin(angle) * radius,
        alt: 2500 + rand() * 9500,
        size: 6.5 + rand() * 7,
        shade: 0.12 + rand() * 0.3,
        wall: true,
      });
    }
    // Fair-weather cumulus near base so the south sky is not empty.
    for (let i = 0; i < 60; i++) {
      clouds.push({
        x: (rand() - 0.5) * 150,
        z: -55 + rand() * 55,
        alt: 4000 + rand() * 3500,
        size: 4 + rand() * 7,
        shade: 0.8 + rand() * 0.2,
        wall: false,
        fair: true,
      });
    }
    return clouds;
  }

  buildIslands(seed) {
    const rand = mulberry32(seed * 104729 + 7);
    const islands = [{ x: WORLD.base.x, z: WORLD.base.z, r: 7, home: true }];
    for (let i = 0; i < 9; i++) {
      islands.push({
        x: (rand() - 0.5) * 170,
        z: -40 + rand() * 150,
        r: 2.5 + rand() * 5,
        home: false,
      });
    }
    return islands;
  }

  centre() {
    return { x: this.cx - this.drift, z: this.cz };
  }

  distanceToCentre(x, z) {
    const c = this.centre();
    return Math.hypot(x - c.x, z - c.z);
  }

  // Weather sample: 0..1 intensities plus the tangential wind vector.
  weatherAt(x, z, alt) {
    const s = this.sortie;
    const c = this.centre();
    const dx = x - c.x, dz = z - c.z;
    const r = Math.max(0.001, Math.hypot(dx, dz));
    const inEye = smoothstep(s.eyeRadius + 1.5, s.eyeRadius - 1.5, r);
    const wallBand = Math.exp(-Math.pow((r - (s.eyeRadius + 1.2)) / 2.6, 2));
    const bands = clamp(1 - r / (s.bandRadius * 1.25), 0, 1) * (1 - inEye);
    const spiral = 0.55 + 0.45 * Math.sin(Math.atan2(dz, dx) * 2 - r * 0.32);
    const rain = clamp(bands * spiral + wallBand, 0, 1) * (1 - inEye * 0.92);
    const turbulence = clamp(
      (wallBand * 1.0 + bands * spiral * 0.55) * s.turbulence * (alt < 11000 ? 1 : 0.4),
      0, 1);
    const hail = clamp(wallBand * s.hail * (alt > 4500 && alt < 10500 ? 1 : 0.25), 0, 1) *
      (1 - inEye * 0.95);
    // Cyclonic wind: strongest at the eyewall, calm in the eye.
    const windKt = s.windKt * clamp(wallBand + bands * 0.45, 0, 1) * (1 - inEye * 0.92);
    const tx = -dz / r, tz = dx / r; // counter-clockwise tangent
    return {
      r, inEye, wallBand, rain, turbulence, hail, windKt,
      windX: tx * windKt, windZ: tz * windKt,
      zone: inEye > 0.6 ? "EYE" : wallBand > 0.45 ? "EYEWALL"
        : rain > 0.25 ? "RAINBAND" : "CLEAR AIR",
    };
  }

  update(dt, rand) {
    this.drift += dt * 0.012; // the storm creeps west, ~0.7 nm a minute
    this.lightning = Math.max(0, this.lightning - dt);
    this.nextBolt -= dt;
    if (this.nextBolt <= 0) {
      this.lightning = 0.14 + rand() * 0.1;
      this.nextBolt = 1.6 + rand() * 5;
      return true; // a bolt just fired: caller plays thunder
    }
    return false;
  }

  // Ground height: islands rise out of the sea, everything else is water.
  groundAt(x, z) {
    let g = 0;
    for (const isl of this.islands) {
      const d = Math.hypot(x - isl.x, z - isl.z);
      if (d < isl.r) g = Math.max(g, (1 - d / isl.r) * (isl.home ? 220 : 420));
    }
    return g;
  }

  onRunway(x, z) {
    // Runway runs north from base; generous width, honest length.
    return Math.abs(x - WORLD.base.x) < 0.85 &&
      z > WORLD.base.z - 1.6 && z < WORLD.base.z + WORLD.runwayLength + 1.4;
  }
}
