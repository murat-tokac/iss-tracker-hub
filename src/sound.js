const MASTER_GAIN = 0.16;
const PENTATONIC = [440, 493.88, 554.37, 659.25, 739.99, 880];
const PAD_VOICES = [
  [55, "sine", -4, 0.36], [82.41, "triangle", 5, 0.18],
  [110, "sine", -6, 0.24], [164.81, "triangle", 7, 0.12],
];

function makeNoise(ctx, sec, ch = 1, decay = 0) {
  const len = Math.floor(ctx.sampleRate * sec);
  const buf = ctx.createBuffer(ch, len, ctx.sampleRate);
  for (let c = 0; c < ch; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (decay ? (1 - i / len) ** decay : 1);
  }
  return buf;
}

function ramp(param, to, now, dur, exp = false) {
  param.cancelScheduledValues(now);
  param.setValueAtTime(exp ? Math.max(0.0001, param.value) : param.value, now);
  if (exp) param.exponentialRampToValueAtTime(to, now + dur);
  else param.linearRampToValueAtTime(to, now + dur);
}

export function createSound() {
  let ctx = null, master = null, padFilter = null, humFilter = null;
  let reverb = null, noiseBuf = null, fadeTimer = 0, fadeResolve = null;
  let isOn = false, night = 0, lastPair = "", opToken = 0;

  const padFreq = (n) => 460 - n * 260;
  const humFreq = (n) => 230 - n * 95;
  const ready = () => isOn && ctx !== null && ctx.state === "running";
  const gainNode = (v) => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const filterNode = (type, freq, q) => {
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; return f;
  };
  const envGain = (t, peak, atk, dur) => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    return g;
  };

  function onVisibility() {
    if (!ctx || !isOn) return;
    if (document.hidden) ctx.suspend().catch(() => {});
    else if (ctx.state !== "running") ctx.resume().catch(() => {});
  }

  function initGraph() {
    const AudioCtx = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AudioCtx) return false;
    ctx = new AudioCtx();
    // Master bus into dynamics compressor
    master = gainNode(0);
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.ratio.value = 4;
    master.connect(comp).connect(ctx.destination);
    // Generated decaying-noise reverb for bells
    reverb = ctx.createConvolver();
    reverb.buffer = makeNoise(ctx, 2.2, 2, 2.8);
    reverb.connect(gainNode(0.45)).connect(master);
    // Warm open-fifth pad with slow breathing LFO
    padFilter = filterNode("lowpass", padFreq(night), 0.7);
    padFilter.connect(master);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.06;
    lfo.connect(gainNode(55)).connect(padFilter.frequency);
    lfo.start();
    for (const [freq, type, detune, gain] of PAD_VOICES) {
      const osc = ctx.createOscillator();
      osc.type = type; osc.frequency.value = freq; osc.detune.value = detune;
      osc.connect(gainNode(gain)).connect(padFilter);
      osc.start();
    }
    // Soft filtered noise like cabin ventilation hum
    noiseBuf = makeNoise(ctx, 3, 1);
    const hum = ctx.createBufferSource();
    hum.buffer = noiseBuf; hum.loop = true;
    humFilter = filterNode("bandpass", humFreq(night), 0.9);
    hum.connect(humFilter).connect(gainNode(0.06)).connect(master);
    hum.start();
    if (typeof document !== "undefined") document.addEventListener("visibilitychange", onVisibility);
    return true;
  }

  return {
    get on() { return isOn; },
    async setOn(next) {
      const want = Boolean(next);
      if (want && isOn && ctx && ctx.state === "running") return;
      const token = ++opToken;
      clearTimeout(fadeTimer);
      if (fadeResolve) { fadeResolve(); fadeResolve = null; }
      if (want) {
        if (!ctx && !initGraph()) return;
        isOn = true;
        // Resume inside setOn for iOS Safari
        if (ctx.state !== "running") await ctx.resume().catch(() => {});
        if (token !== opToken || !isOn) return;
        const now = ctx.currentTime;
        ramp(padFilter.frequency, padFreq(night), now, 0.02, true);
        ramp(humFilter.frequency, humFreq(night), now, 0.02, true);
        ramp(master.gain, MASTER_GAIN, now, 2.5);
        return;
      }
      isOn = false;
      if (!ctx) return;
      ramp(master.gain, 0, ctx.currentTime, 0.4);
      await new Promise((r) => { fadeResolve = r; fadeTimer = setTimeout(r, 420); });
      if (token === opToken) fadeResolve = null;
      if (token === opToken && !isOn && ctx.state === "running") await ctx.suspend().catch(() => {});
    },
    setNight(fraction) {
      const v = Number(fraction);
      night = Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0;
      if (!ready()) return;
      const now = ctx.currentTime;
      ramp(padFilter.frequency, padFreq(night), now, 2, true);
      ramp(humFilter.frequency, humFreq(night), now, 2, true);
    },
    tap() {
      if (!ready()) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.frequency.setValueAtTime(860, now);
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.035);
      osc.connect(envGain(now, 0.16, 0.004, 0.045)).connect(master);
      osc.start(now); osc.stop(now + 0.05);
    },
    arrive() {
      if (!ready()) return;
      let a, b, pair;
      do {
        a = (Math.random() * PENTATONIC.length) | 0;
        b = (Math.random() * PENTATONIC.length) | 0;
        pair = a + "," + b;
      } while (a === b || pair === lastPair);
      lastPair = pair;
      [a, b].forEach((idx, i) => {
        const t = ctx.currentTime + i * 0.28, out = gainNode(1);
        out.connect(master); out.connect(reverb);
        for (const [m, peak, dur] of [[1, 0.18, 1.5], [2, 0.035, 0.85]]) {
          const osc = ctx.createOscillator();
          osc.frequency.value = PENTATONIC[idx] * m;
          osc.connect(envGain(t, peak, 0.015, dur)).connect(out);
          osc.start(t); osc.stop(t + dur + 0.05);
        }
      });
    },
    whoosh() {
      if (!ready()) return;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf; src.loop = true;
      const f = filterNode("bandpass", 180, 1.4);
      f.frequency.setValueAtTime(180, now);
      f.frequency.exponentialRampToValueAtTime(920 - night * 260, now + 0.45);
      f.frequency.exponentialRampToValueAtTime(160, now + 1.2);
      src.connect(f).connect(envGain(now, 0.18, 0.45, 1.2)).connect(master);
      src.start(now); src.stop(now + 1.25);
    },
  };
}
