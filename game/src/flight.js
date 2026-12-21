// Flight model: energy, bank-to-turn, stall, storm wind, turbulence,
// hail damage, fuel burn and landing judgement. Arcade-honest: throttle
// and turn discipline are rewarded, the eyewall punishes sloppiness.

import { clamp, angleWrap, hashNoise } from "./random.js";
import { PLANE, WORLD } from "./config.js";

export class Flight {
  constructor(sortie) {
    this.reset(sortie);
  }

  reset(sortie) {
    this.x = WORLD.base.x;
    this.z = WORLD.base.z - 0.6;
    this.alt = 240; // feet, rolling on the runway
    this.heading = 0; // degrees, 0 = north
    this.pitch = 0; // degrees, positive = nose up
    this.roll = 0; // degrees of bank
    this.speed = 0; // knots
    this.throttle = 0; // 0..1
    this.vspeed = 0; // feet per minute
    this.fuel = sortie.fuel;
    this.hull = PLANE.hull;
    this.probes = sortie.probes;
    this.airborne = false;
    this.landed = false;
    this.crashed = false;
    this.crashReason = "";
    this.stalled = false;
    this.shake = 0;
    this.time = 0;
  }

  // axes: {roll, pitch, throttle} each -1..1. weather from StormWorld.
  step(dt, axes, weather, world) {
    if (this.crashed || this.landed) return;
    this.time += dt;

    // Throttle lever moves, engines spool.
    this.throttle = clamp(this.throttle + axes.throttle * dt * 0.55, 0, 1);
    const fuelBurn = this.throttle * dt * 0.16;
    this.fuel = Math.max(0, this.fuel - fuelBurn);
    const thrust = this.fuel > 0 ? this.throttle : 0;

    // Controls answer at every speed, but weakly when slow.
    const authority = clamp(this.speed / 140, 0.25, 1);
    const targetRoll = axes.roll * 58;
    this.roll += (targetRoll - this.roll) * Math.min(1, dt * 3.2 * authority + dt * 0.6);
    const targetPitch = axes.pitch * 17;
    this.pitch += (targetPitch - this.pitch) * Math.min(1, dt * 2.4 * authority + dt * 0.5);

    // Turbulence: deterministic gusts from position + time, scaled by zone.
    const gust = weather.turbulence;
    if (gust > 0.02 && this.airborne) {
      const n1 = hashNoise(Math.floor(this.time * 3) + this.x) - 0.5;
      const n2 = hashNoise(Math.floor(this.time * 4) + this.z * 3) - 0.5;
      this.roll += n1 * gust * dt * 130;
      this.pitch += n2 * gust * dt * 42;
      this.shake = clamp(gust, 0, 1);
    } else {
      this.shake *= Math.max(0, 1 - dt * 4);
    }
    this.roll = clamp(this.roll, -75, 75);
    this.pitch = clamp(this.pitch, -26, 24);

    // Speed: thrust vs drag vs gravity along the flight path.
    const targetSpeed = 55 + thrust * (PLANE.maxSpeed - 55);
    this.speed += (targetSpeed - this.speed) * dt * 0.22;
    this.speed -= Math.sin(this.pitch * Math.PI / 180) * dt * 46;
    this.speed -= Math.abs(this.roll) * dt * 0.055; // induced drag in turns
    this.speed = clamp(this.speed, 0, 360);

    this.stalled = this.airborne && this.speed < PLANE.stallSpeed;
    if (this.stalled) this.pitch -= dt * 26; // nose drops, as it should

    // Turn from bank; heading wraps cleanly.
    if (this.airborne) {
      const turn = Math.tan(this.roll * Math.PI / 180) * PLANE.turnRate *
        clamp(160 / Math.max(70, this.speed), 0.55, 1.5);
      this.heading = angleWrap(this.heading + turn * dt);
    }

    // Vertical: pitch and speed make climb; stall and ground effect bite.
    const climb = Math.sin(this.pitch * Math.PI / 180) * this.speed * 52 *
      (this.stalled ? 0.25 : 1);
    this.vspeed = climb - (this.stalled ? 1400 : 0);
    if (this.airborne || this.speed > 96) {
      // Map time is compressed (see movement below), so altitude is too:
      // a 2,500 fpm climb reaches probe altitude in a playable minute.
      this.alt += this.vspeed * dt / 60 * 5;
      this.airborne = this.alt > world.groundAt(this.x, this.z) + 30;
    }
    this.alt = Math.min(this.alt, WORLD.ceiling);

    // Move over the map, shoved by storm wind (knots -> nm per second).
    const rad = this.heading * Math.PI / 180;
    const nmPerSec = this.speed / 3600 * 14; // time-compressed map
    this.x += Math.sin(rad) * nmPerSec * dt + weather.windX / 3600 * 14 * dt * 0.55;
    this.z += Math.cos(rad) * nmPerSec * dt + weather.windZ / 3600 * 14 * dt * 0.55;

    // Hail chews the airframe; the eyewall is not free.
    if (weather.hail > 0.05 && this.airborne) {
      this.hull -= weather.hail * dt * 2.1;
    }
    if (this.hull <= 0) this.crash("The airframe gave up inside the storm.");

    this.checkGround(world);
  }

  checkGround(world) {
    const ground = world.groundAt(this.x, this.z);
    if (this.alt > ground + 12) return;
    if (!this.airborne && this.speed < 96) {
      this.alt = Math.max(this.alt, ground + 8); // still rolling out
      return;
    }
    const sink = -this.vspeed;
    const onStrip = world.onRunway(this.x, this.z);
    const headingOk = Math.abs(((this.heading + 180) % 360) - 180) < 28 ||
      Math.abs(this.heading - 180) < 28;
    if (onStrip && headingOk && sink < 950 && Math.abs(this.roll) < 16 && this.speed < 175) {
      this.landed = true;
      this.alt = ground + 8;
      this.landingQuality = sink < 320 ? "greased it" : sink < 620 ? "firm" : "arrived, technically";
      if (sink > 620) this.hull -= 9;
    } else if (ground <= 4) {
      this.crash("Ditched in open sea. The probes transmit; you swim.");
    } else if (!onStrip) {
      this.crash("Put her down on a hillside that was not a runway.");
    } else {
      this.crash(sink >= 950 ? "Came down like a dropped piano."
        : "Touched down sideways. The gear objected, then folded.");
    }
  }

  crash(reason) {
    if (this.crashed) return;
    this.crashed = true;
    this.crashReason = reason;
    this.hull = Math.min(this.hull, 12);
  }

  get airborneAndMoving() {
    return this.airborne && !this.crashed && !this.landed;
  }
}
