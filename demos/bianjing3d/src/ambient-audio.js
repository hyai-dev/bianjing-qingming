/**
 * Procedural Song-dynasty soundscape (《清明上河图》汴京声景) — zero-dependency Web Audio API.
 * Spatial axis: x > 15 countryside (quiet/airy + birds), x ≈ 0 Rainbow Bridge (water + lively),
 * x < 0 city gate & Sun Yang Tavern (warm distant murmur + bronze bell + pentatonic guqin).
 */
const PENTATONIC = [146.83, 164.81, 185.0, 220.0, 246.94, 293.66, 329.63, 369.99, 440.0, 493.88, 587.33]; // D 宫商角徵羽
const BELL_PARTIALS = [[1, 1, 3.6], [2.0, 0.45, 2.4], [2.76, 0.28, 1.7], [4.07, 0.14, 1.1]];
const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const normTime = (tod) => typeof tod === "string"
  ? ({ dawn: 0.2, morning: 0.3, day: 0.5, noon: 0.5, dusk: 0.78, night: 0.95 }[tod] ?? 0.5)
  : !Number.isFinite(tod) ? 0.5 : tod > 1 ? (((tod % 24) + 24) % 24) / 24 : clamp(tod);

function makeNoise(ctx, brown, seconds = 4) {
  const len = Math.floor(ctx.sampleRate * seconds), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, last = 0, peak = 1e-4;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    if (brown) { last = (last + 0.028 * w) / 1.028; d[i] = last; }
    else { b0 = 0.997 * b0 + w * 0.029; b1 = 0.985 * b1 + w * 0.032; b2 = 0.95 * b2 + w * 0.048; d[i] = b0 + b1 + b2 + w * 0.09; }
    if (Math.abs(d[i]) > peak) peak = Math.abs(d[i]);
  }
  const scale = 0.85 / peak, fade = Math.min(2048, len >> 3);
  for (let i = 0; i < len; i++) d[i] *= scale;
  for (let i = 0; i < fade; i++) { const k = i / fade; d[len - fade + i] = d[len - fade + i] * (1 - k) + d[i] * k; }
  return buf;
}

export class AmbientAudio {
  constructor(opts = {}) {
    this.volume = opts.volume ?? 0.72;
    this.ctx = null; this.muted = false; this.disposed = false;
    this.camX = 40; this.tod = 0.5;
    this._nodes = []; this._timers = []; this._lastUpdate = -Infinity; this._unlock = null; this._noteIdx = 5;
  }
  get isMuted() { return this.muted; }
  get isRunning() { return !!this.ctx && this.ctx.state === "running"; }

  async start() {
    if (this.disposed) return false;
    const AC = typeof window !== "undefined" && (window.AudioContext || window.webkitAudioContext);
    if (!AC) return false;
    if (!this.ctx) { try { this.ctx = new AC(); this._buildGraph(); } catch { return false; } }
    if (this.ctx.state !== "running") {
      this._setUnlock(true);
      try { await this.ctx.resume(); } catch { /* autoplay policy */ }
    }
    if (this.disposed || !this.ctx) return false;
    if (this.ctx.state !== "running") {
      this._setUnlock(true);
      return false;
    }
    this._setUnlock(false);
    this._applySpatial(true);
    this._setMaster(this.muted ? 0 : this.volume, 0.9);
    this._startSchedulers();
    return true;
  }

  _setUnlock(on) {
    if (typeof window === "undefined") return;
    if (on && !this._unlock) {
      this._unlock = () => {
        if (this.disposed || !this.ctx) { this._setUnlock(false); return; }
        if (this.ctx.state === "running") { this._setUnlock(false); return; }
        this.start();
      };
      window.addEventListener("pointerdown", this._unlock, { passive: true });
      window.addEventListener("touchend", this._unlock, { passive: true });
      window.addEventListener("click", this._unlock, { passive: true });
      window.addEventListener("keydown", this._unlock, { passive: true });
    } else if (!on && this._unlock) {
      window.removeEventListener("pointerdown", this._unlock);
      window.removeEventListener("touchend", this._unlock);
      window.removeEventListener("click", this._unlock);
      window.removeEventListener("keydown", this._unlock);
      this._unlock = null;
    }
  }

  _loopNoise(buf, freq, q, lfoHz, lfoDepth, gainVal) {
    const c = this.ctx, src = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain();
    const lfo = c.createOscillator(), lg = c.createGain();
    src.buffer = buf; src.loop = true;
    bp.type = "bandpass"; bp.frequency.value = freq; bp.Q.value = q; g.gain.value = gainVal;
    lfo.frequency.value = lfoHz; lg.gain.value = lfoDepth;
    lfo.connect(lg).connect(bp.frequency); src.connect(bp).connect(g).connect(this.master);
    src.start(); lfo.start(); this._nodes.push(src, lfo, bp, g, lg);
    return { bp, g };
  }

  _buildGraph() {
    const c = this.ctx, comp = c.createDynamicsCompressor();
    this.master = c.createGain(); this.master.gain.value = 0.0001;
    comp.threshold.value = -16; comp.ratio.value = 3;
    this.master.connect(comp).connect(c.destination);
    // Ink-wash ambient echo bus (feeds birds, guqin plucks, and distant bronze bells)
    this.echoIn = c.createGain();
    const dly = c.createDelay(1), damp = c.createBiquadFilter(), fb = c.createGain(), wet = c.createGain();
    dly.delayTime.value = 0.34; damp.type = "lowpass"; damp.frequency.value = 1750; fb.gain.value = 0.36; wet.gain.value = 0.42;
    this.echoIn.connect(dly).connect(damp).connect(wet).connect(this.master); damp.connect(fb).connect(dly);
    this._nodes.push(this.master, comp, this.echoIn, dly, damp, fb, wet);
    const brown = makeNoise(c, true, 4.5), pink = makeNoise(c, false, 4.0);
    this.splashNoise = pink;
    this.water = this._loopNoise(brown, 420, 0.85, 0.11, 140, 0.12);   // Bian River water
    this.wind = this._loopNoise(pink, 560, 1.8, 0.08, 220, 0.05);      // Spring wind
    this.murmurA = this._loopNoise(pink, 360, 2.5, 0.37, 70, 0.001);   // Distant bustle low formant
    this.murmurB = this._loopNoise(pink, 860, 3.0, 0.59, 130, 0.001);  // Distant bustle upper formant
  }

  _zones() {
    const country = smooth(5, 25, this.camX), city = smooth(8, -18, this.camX);
    const bridge = Math.exp(-((this.camX - 2) ** 2) / 360), tavern = Math.exp(-((this.camX + 48) ** 2) / 420);
    const lively = clamp(city * 0.72 + bridge * 0.52 + tavern * 0.4);
    const night = smooth(0.68, 0.96, this.tod), day = 1 - night * 0.72;
    return { country, city, bridge, tavern, lively, night, day };
  }

  update(camX = this.camX, timeOfDay = this.tod) {
    this.camX = Number.isFinite(camX) ? camX : this.camX;
    this.tod = normTime(timeOfDay);
    if (!this.isRunning) return;
    const now = performance.now();
    if (now - this._lastUpdate < 90) return;
    this._lastUpdate = now;
    this._applySpatial(false);
  }

  _applySpatial(immediate) {
    if (!this.ctx || !this.water) return;
    const t = this.ctx.currentTime, tau = immediate ? 0.05 : 0.4;
    const { country, bridge, lively, night, day } = this._zones();
    this.water.g.gain.setTargetAtTime((0.11 + bridge * 0.16 + country * 0.04) * (1 - night * 0.15), t, tau);
    this.water.bp.frequency.setTargetAtTime(340 + bridge * 190 + day * 70, t, tau);
    this.wind.g.gain.setTargetAtTime((0.018 + country * 0.075) * (0.85 + night * 0.25), t, tau);
    this.wind.bp.frequency.setTargetAtTime(420 + country * 260 - night * 110, t, tau);
    const murG = lively * 0.085 * day;
    this.murmurA.g.gain.setTargetAtTime(murG, t, tau);
    this.murmurB.g.gain.setTargetAtTime(murG * 0.65, t, tau);
  }

  _startSchedulers() {
    if (this._timers.length) return;
    const sched = (fn, ms) => {
      const id = setTimeout(() => {
        this._timers = this._timers.filter((x) => x !== id);
        if (!this.disposed) { if (this.isRunning && !this.muted) fn(); sched(fn, ms); }
      }, ms());
      this._timers.push(id);
    };
    sched(() => this._playBird(), () => 2200 + Math.random() * 3400);
    sched(() => this._playGuqin(), () => (this.camX < 5 ? 2400 : 4600) + Math.random() * 3200);
    sched(() => this._playBell(), () => 6500 + Math.random() * 6500);
  }

  _routePan(node, panVal, send = 0.55) {
    const c = this.ctx, out = c.createStereoPanner ? c.createStereoPanner() : c.createGain(), wet = c.createGain();
    if ("pan" in out) out.pan.value = clamp(panVal, -0.85, 0.85);
    wet.gain.value = send;
    node.connect(out); out.connect(this.master); out.connect(wet).connect(this.echoIn);
  }

  _playBird() {
    const { country, night } = this._zones();
    if (country < 0.15 || night > 0.75 || Math.random() > country * 0.85) return;
    const c = this.ctx, t0 = c.currentTime + 0.04, pan = (Math.random() - 0.5) * 1.4;
    const base = 2700 + Math.random() * 1400, n = 2 + (Math.random() < 0.5 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const st = t0 + i * (0.11 + Math.random() * 0.07), dur = 0.07 + Math.random() * 0.06;
      const o = c.createOscillator(), g = c.createGain();
      o.frequency.setValueAtTime(base * (0.95 + Math.random() * 0.15), st);
      o.frequency.exponentialRampToValueAtTime(base * (Math.random() < 0.6 ? 1.32 : 0.76), st + dur);
      g.gain.setValueAtTime(0.0001, st);
      g.gain.linearRampToValueAtTime(0.032 * country * (1 - night), st + dur * 0.25);
      g.gain.exponentialRampToValueAtTime(0.0001, st + dur);
      o.connect(g); this._routePan(g, pan, 0.5); o.start(st); o.stop(st + dur + 0.02);
    }
  }

  _playGuqin() {
    const { city, bridge, night } = this._zones();
    if (Math.random() > 0.38 + city * 0.35 + bridge * 0.2 + night * 0.15) return;
    const c = this.ctx, t0 = c.currentTime + 0.03, step = [-2, -1, 1, 2][Math.floor(Math.random() * 4)];
    this._noteIdx = clamp(this._noteIdx + step, city > 0.4 ? 2 : 0, city > 0.4 ? PENTATONIC.length - 1 : 7);
    const freq = PENTATONIC[this._noteIdx], dur = 2.6 + Math.random() * 1.4, amp = 0.055 + city * 0.035 + bridge * 0.02;
    const lp = c.createBiquadFilter(), env = c.createGain();
    lp.type = "lowpass"; lp.Q.value = 1.4;
    lp.frequency.setValueAtTime(Math.min(freq * 5.2, 4200), t0);
    lp.frequency.exponentialRampToValueAtTime(Math.max(freq * 1.35, 220), t0 + dur * 0.65);
    env.gain.setValueAtTime(0.0001, t0); env.gain.linearRampToValueAtTime(amp, t0 + 0.014);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    lp.connect(env); this._routePan(env, (Math.random() - 0.5) * 0.9, 0.68);
    const slide = Math.random() < 0.32 ? 0.975 : 1.0; // subtle 古琴滑音
    [[1, "triangle", 1], [2, "sine", 0.32], [3, "sine", 0.1]].forEach(([mul, type, w]) => {
      const o = c.createOscillator(), og = c.createGain();
      o.type = type; og.gain.value = w; o.frequency.setValueAtTime(freq * mul * slide, t0);
      if (slide !== 1) o.frequency.exponentialRampToValueAtTime(freq * mul, t0 + 0.14);
      o.connect(og).connect(lp); o.start(t0); o.stop(t0 + dur + 0.05);
    });
  }

  _playBell() {
    const { city, bridge, tavern, night } = this._zones();
    if ((city + bridge < 0.25 && night < 0.5) || Math.random() > 0.55) return;
    const c = this.ctx, t0 = c.currentTime + 0.05, pan = (Math.random() - 0.5) * 1.1;
    const isCamel = city > 0.35 && tavern < 0.4 && Math.random() < 0.55;
    const base = isCamel ? 1760 + Math.random() * 520 : [146.83, 220.0][Math.random() < 0.6 ? 0 : 1];
    const amp = isCamel ? 0.016 : 0.032 * (0.6 + city * 0.4 + night * 0.3);
    BELL_PARTIALS.forEach(([ratio, w, dec]) => {
      const o = c.createOscillator(), g = c.createGain(), d = isCamel ? dec * 0.28 : dec;
      o.frequency.value = base * ratio;
      g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(amp * w, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
      o.connect(g); this._routePan(g, pan, 0.72); o.start(t0); o.stop(t0 + d + 0.05);
    });
  }

  // Short-lived voices share the ambient master, compressor and echo send.
  _cueTone(start, from, to, duration, gain, pan, send) {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.frequency.setValueAtTime(from, start);
    o.frequency.exponentialRampToValueAtTime(to, start + Math.min(0.13, duration));
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(gain, start + 0.009);
    g.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    o.connect(g);
    this._routePan(g, pan, send);
    o.start(start);
    o.stop(start + duration + 0.02);
  }

  playBrakeImpact(severity = 1) {
    if (!this.isRunning || this.muted || this.disposed) return false;
    const c = this.ctx, t = c.currentTime;
    const k = 0.35 + 0.65 * clamp(Number.isFinite(severity) ? severity : 1);
    // Taut rope rising in pitch, followed by two low hull resonances.
    this._cueTone(t, 310, 780, 0.24, 0.064 * k, -0.16, 0.16);
    this._cueTone(t + 0.055, 133, 63, 0.64, 0.21 * k, 0, 0.14);
    this._cueTone(t + 0.078, 198, 122, 0.31, 0.08 * k, 0.1, 0.15);
    const src = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain();
    src.buffer = this.splashNoise;
    bp.type = "bandpass";
    bp.Q.value = 0.75;
    bp.frequency.setValueAtTime(1650, t);
    bp.frequency.exponentialRampToValueAtTime(270, t + 0.94);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.65 * k, t + 0.16);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.45);
    src.connect(bp).connect(g);
    this._routePan(g, 0.18, 0.18);
    src.start(t);
    src.stop(t + 1.48);
    return true;
  }

  playSafePass() {
    if (!this.isRunning || this.muted || this.disposed) return false;
    const t = this.ctx.currentTime, fundamental = PENTATONIC[5];
    for (const [partial, gain, duration] of [[2, 0.085, 2.2], [3, 0.047, 1.55], [4, 0.025, 0.88]]) {
      const hz = fundamental * partial;
      this._cueTone(t, hz * 1.003, hz, duration, gain, 0.06, 0.65);
    }
    return true;
  }

  _setMaster(val, tau = 0.12) {
    if (this.ctx && this.master) this.master.gain.setTargetAtTime(Math.max(0, val), this.ctx.currentTime, tau);
  }
  setMuted(muted) {
    this.muted = !!muted;
    if (!this.muted && !this.disposed && (!this.ctx || this.ctx.state !== "running")) this.start();
    this._setMaster(this.muted ? 0 : this.volume, 0.09);
    return this.muted;
  }
  toggleMute() { return this.setMuted(!this.muted); }

  dispose() {
    if (this.disposed) return;
    this.disposed = true; this._setUnlock(false);
    this._timers.forEach((id) => clearTimeout(id)); this._timers = [];
    for (const n of this._nodes) {
      try { if (typeof n.stop === "function") n.stop(); } catch { /* ignore */ }
      try { n.disconnect(); } catch { /* ignore */ }
    }
    this._nodes = [];
    this.splashNoise = null;
    if (this.ctx) { const ctx = this.ctx; this.ctx = null; try { ctx.close().catch(() => {}); } catch { /* ignore */ } }
  }
}

export const createAmbientAudio = (opts) => new AmbientAudio(opts);
export default AmbientAudio;
