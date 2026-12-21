// Procedural cockpit audio: twin-engine hum tied to throttle, rain and
// wind noise tied to the storm, thunder after lightning, probe beeps.
// Everything is synthesised — no audio files, no network.

export class CockpitAudio {
  constructor() {
    this.ctx = null;
    this.started = false;
  }

  start() {
    if (this.started) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const ctx = this.ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(ctx.destination);

    // Engine: two detuned saws through a low-pass, pitch follows throttle.
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0.0;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass"; filter.frequency.value = 420;
    this.oscA = ctx.createOscillator(); this.oscA.type = "sawtooth";
    this.oscB = ctx.createOscillator(); this.oscB.type = "sawtooth";
    this.oscA.frequency.value = 62; this.oscB.frequency.value = 63.5;
    this.oscA.connect(filter); this.oscB.connect(filter);
    filter.connect(this.engineGain); this.engineGain.connect(this.master);
    this.oscA.start(); this.oscB.start();

    // Rain/wind: looped filtered noise, level follows the weather.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04;
      data[i] = last * 3.2;
    }
    this.noise = ctx.createBufferSource();
    this.noise.buffer = buffer; this.noise.loop = true;
    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = "bandpass"; noiseFilter.frequency.value = 900;
    this.noiseGain = ctx.createGain(); this.noiseGain.gain.value = 0;
    this.noise.connect(noiseFilter); noiseFilter.connect(this.noiseGain);
    this.noiseGain.connect(this.master);
    this.noise.start();
    this.started = true;
  }

  update(flight, weather) {
    if (!this.started) return;
    const t = this.ctx.currentTime;
    const rpm = 52 + flight.throttle * 68;
    this.oscA.frequency.setTargetAtTime(rpm, t, 0.12);
    this.oscB.frequency.setTargetAtTime(rpm * 1.021, t, 0.12);
    this.engineGain.gain.setTargetAtTime(0.03 + flight.throttle * 0.11, t, 0.15);
    this.noiseGain.gain.setTargetAtTime(
      weather.rain * 0.16 + weather.turbulence * 0.1, t, 0.25);
  }

  beep(freq = 880, seconds = 0.14, gain = 0.12) {
    if (!this.started) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine"; osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
    osc.connect(g); g.connect(this.master);
    osc.start(); osc.stop(ctx.currentTime + seconds + 0.02);
  }

  probeDropped() { this.beep(660, 0.12); setTimeout(() => this.beep(990, 0.16), 130); }
  probeScored() { [784, 988, 1319].forEach((f, i) =>
    setTimeout(() => this.beep(f, 0.18), i * 110)); }
  warning() { this.beep(440, 0.1, 0.07); }

  thunder() {
    if (!this.started) return;
    const ctx = this.ctx;
    const len = ctx.sampleRate * 1.4;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.015 * white) / 1.015;
      data[i] = last * 5 * (1 - i / len);
    }
    const src = ctx.createBufferSource(); src.buffer = buffer;
    const g = ctx.createGain(); g.gain.value = 0.5;
    src.connect(g); g.connect(this.master);
    src.start();
  }
}
