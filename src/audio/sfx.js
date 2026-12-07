/**
 * Procedural Web Audio API Sound Engine (Zero-Dependency)
 * Synthesizes tactile aluminum foil tearing, stiff cardstock flipping,
 * and escalating rarity fanfares (R, SR, SSR, UR) with a master limiter.
 */

const MIN_GAIN = 0.0001;

function clampGain(v) {
  return Math.max(MIN_GAIN, Number.isFinite(v) ? v : MIN_GAIN);
}

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.compressor = null;
    this.enabled = true;
    this.whiteNoiseBuf = null;
    this.pinkNoiseBuf = null;
    this.crinkleNoiseBuf = null;
    this.pendingTimers = new Set();
  }

  _ensureContext() {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.setValueAtTime(-14, this.ctx.currentTime);
        this.compressor.knee.setValueAtTime(12, this.ctx.currentTime);
        this.compressor.ratio.setValueAtTime(6, this.ctx.currentTime);
        this.compressor.attack.setValueAtTime(0.003, this.ctx.currentTime);
        this.compressor.release.setValueAtTime(0.15, this.ctx.currentTime);

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.setValueAtTime(this.enabled ? 0.8 : MIN_GAIN, this.ctx.currentTime);

        this.compressor.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);

        this._buildNoiseBuffers();
      } catch (_e) {
        this.ctx = null;
        return null;
      }
    }
    return this.ctx;
  }

  _buildNoiseBuffers() {
    const ctx = this.ctx;
    if (!ctx) return;
    const sr = ctx.sampleRate || 44100;

    // 1. White Noise (1.0s)
    const whiteLen = Math.floor(sr * 1.0);
    const whiteBuf = ctx.createBuffer(1, whiteLen, sr);
    const whiteData = whiteBuf.getChannelData(0);
    for (let i = 0; i < whiteLen; i++) {
      whiteData[i] = Math.random() * 2 - 1;
    }
    this.whiteNoiseBuf = whiteBuf;

    // 2. Pink Noise (1.0s, Paul Kellet filter)
    const pinkLen = Math.floor(sr * 1.0);
    const pinkBuf = ctx.createBuffer(1, pinkLen, sr);
    const pinkData = pinkBuf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < pinkLen; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.96900 * b2 + w * 0.1538520;
      b3 = 0.86650 * b3 + w * 0.3104856;
      b4 = 0.55000 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.0168980;
      pinkData[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
      b6 = w * 0.115926;
    }
    this.pinkNoiseBuf = pinkBuf;

    // 3. Crinkle Foil Noise (0.6s, sparse metallic impulse bursts + soft floor)
    const crinkleLen = Math.floor(sr * 0.6);
    const crinkleBuf = ctx.createBuffer(1, crinkleLen, sr);
    const crinkleData = crinkleBuf.getChannelData(0);
    let env = 0;
    for (let i = 0; i < crinkleLen; i++) {
      if (Math.random() < 0.018) {
        env = 0.6 + Math.random() * 0.4;
      } else {
        env *= 0.972;
      }
      const n = Math.random() * 2 - 1;
      crinkleData[i] = n * (0.12 + 0.88 * env);
    }
    this.crinkleNoiseBuf = crinkleBuf;
  }

  unlock() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  isEnabled() {
    return this.enabled;
  }

  setEnabled(flag) {
    this.enabled = Boolean(flag);
    if (!this.enabled) {
      for (const tid of this.pendingTimers) {
        clearTimeout(tid);
      }
      this.pendingTimers.clear();
    }
    if (this.ctx && this.masterGain) {
      try {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(this.enabled ? 0.8 : MIN_GAIN, now, 0.015);
      } catch (_e) {}
    }
  }

  _ready() {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return null;
    return this.ctx;
  }

  _playTone({
    type = 'sine',
    freqStart,
    freqEnd = freqStart,
    startTime,
    duration,
    gainPeak = 0.2,
    attack = 0.008,
    filterType = null,
    filterFreq = 2000,
    detune = 0,
  }) {
    const ctx = this.ctx;
    if (!ctx || !this.compressor) return;
    const t0 = startTime;
    const t1 = t0 + Math.max(0.02, duration);

    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freqStart), t0);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t1);
    }
    if (detune) {
      osc.detune.setValueAtTime(detune, t0);
    }

    const g = ctx.createGain();
    g.gain.setValueAtTime(MIN_GAIN, t0);
    g.gain.linearRampToValueAtTime(clampGain(gainPeak), t0 + Math.min(attack, duration * 0.4));
    g.gain.exponentialRampToValueAtTime(MIN_GAIN, t1);

    if (filterType) {
      const flt = ctx.createBiquadFilter();
      flt.type = filterType;
      flt.frequency.setValueAtTime(filterFreq, t0);
      osc.connect(flt);
      flt.connect(g);
    } else {
      osc.connect(g);
    }

    g.connect(this.compressor);
    osc.start(t0);
    osc.stop(t1 + 0.02);
  }

  _playNoise({
    buffer,
    startTime,
    duration,
    filterType = 'bandpass',
    freqStart = 2000,
    freqMid = null,
    freqEnd = freqStart,
    q = 1.5,
    gainPeak = 0.25,
    attack = 0.006,
    playbackRate = 1,
    offset = 0,
  }) {
    const ctx = this.ctx;
    if (!ctx || !this.compressor || !buffer) return;
    const t0 = startTime;
    const dur = Math.max(0.02, duration);
    const t1 = t0 + dur;

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    src.playbackRate.setValueAtTime(Math.max(0.25, playbackRate), t0);

    const flt = ctx.createBiquadFilter();
    flt.type = filterType;
    flt.Q.setValueAtTime(q, t0);
    flt.frequency.setValueAtTime(Math.max(40, freqStart), t0);
    if (freqMid !== null) {
      flt.frequency.exponentialRampToValueAtTime(Math.max(40, freqMid), t0 + dur * 0.45);
      flt.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t1);
    } else if (freqEnd !== freqStart) {
      flt.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t1);
    }

    const g = ctx.createGain();
    g.gain.setValueAtTime(MIN_GAIN, t0);
    g.gain.linearRampToValueAtTime(clampGain(gainPeak), t0 + Math.min(attack, dur * 0.35));
    g.gain.exponentialRampToValueAtTime(MIN_GAIN, t1);

    src.connect(flt);
    flt.connect(g);
    g.connect(this.compressor);

    const safeOffset = Math.max(0, offset % Math.max(0.05, buffer.duration - 0.05));
    src.start(t0, safeOffset);
    src.stop(t1 + 0.02);
  }

  playFoilDragTick(pct = 0) {
    const ctx = this._ready();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const p = Math.max(0, Math.min(1, pct));
      const freq = 2600 + p * 3200;
      this._playNoise({
        buffer: this.crinkleNoiseBuf,
        startTime: now,
        duration: 0.036,
        filterType: 'bandpass',
        freqStart: freq,
        freqEnd: freq * 1.15,
        q: 3.5,
        gainPeak: 0.14 + p * 0.08,
        attack: 0.004,
        offset: Math.random() * 0.4,
      });
      this._playTone({
        type: 'triangle',
        freqStart: 1400 + p * 900,
        freqEnd: 900 + p * 500,
        startTime: now,
        duration: 0.022,
        gainPeak: 0.035,
        attack: 0.002,
      });
    } catch (_e) {}
  }

  playPackCharge(rarity = 'N', durationMs = 200) {
    const ctx = this._ready();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const dur = Math.max(0.08, durationMs / 1000);

      if (rarity === 'N' || rarity === 'R') {
        this._playNoise({
          buffer: this.crinkleNoiseBuf,
          startTime: now,
          duration: Math.min(0.08, dur),
          filterType: 'bandpass',
          freqStart: 3000,
          freqEnd: 3600,
          q: 2.0,
          gainPeak: 0.045,
          attack: 0.015,
          offset: Math.random() * 0.3,
        });
        return;
      }

      if (rarity === 'SR') {
        this._playTone({
          type: 'triangle',
          freqStart: 330,
          freqEnd: 587.33,
          startTime: now,
          duration: dur,
          gainPeak: 0.055,
          attack: dur * 0.65,
        });
        return;
      }

      if (rarity === 'SSR') {
        this._playTone({
          type: 'triangle',
          freqStart: 293.66,
          freqEnd: 587.33,
          startTime: now,
          duration: dur,
          gainPeak: 0.06,
          attack: dur * 0.65,
        });
        this._playTone({
          type: 'sine',
          freqStart: 440,
          freqEnd: 880,
          startTime: now,
          duration: dur,
          gainPeak: 0.05,
          attack: dur * 0.65,
        });
        return;
      }

      if (rarity === 'UR') {
        this._playTone({
          type: 'triangle',
          freqStart: 293.66,
          freqEnd: 783.99,
          startTime: now,
          duration: dur,
          gainPeak: 0.065,
          attack: dur * 0.7,
          detune: 6,
        });
        this._playTone({
          type: 'sine',
          freqStart: 440,
          freqEnd: 1046.5,
          startTime: now,
          duration: dur,
          gainPeak: 0.055,
          attack: dur * 0.7,
        });
        this._playTone({
          type: 'sine',
          freqStart: 68,
          freqEnd: 105,
          startTime: now,
          duration: dur,
          gainPeak: 0.07,
          attack: dur * 0.6,
        });
      }
    } catch (_e) {}
  }

  playFoilTear(rarity = 'N', { isBatch = false } = {}) {
    const ctx = this._ready();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const dur = isBatch ? 0.26 : 0.21;

      // 1. Metallic foil rip layer with serrated 4-peak envelope
      const src = ctx.createBufferSource();
      src.buffer = this.crinkleNoiseBuf;
      src.loop = true;

      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(1800, now);

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.setValueAtTime(2.2, now);
      bp.frequency.setValueAtTime(2200, now);
      bp.frequency.exponentialRampToValueAtTime(6400, now + dur * 0.55);
      bp.frequency.exponentialRampToValueAtTime(3600, now + dur);

      const g = ctx.createGain();
      g.gain.setValueAtTime(MIN_GAIN, now);
      g.gain.linearRampToValueAtTime(0.38, now + dur * 0.14);
      g.gain.linearRampToValueAtTime(0.16, now + dur * 0.30);
      g.gain.linearRampToValueAtTime(0.42, now + dur * 0.48);
      g.gain.linearRampToValueAtTime(0.18, now + dur * 0.64);
      g.gain.linearRampToValueAtTime(0.35, now + dur * 0.80);
      g.gain.exponentialRampToValueAtTime(MIN_GAIN, now + dur);

      src.connect(hp);
      hp.connect(bp);
      bp.connect(g);
      g.connect(this.compressor);
      src.start(now, Math.random() * 0.25);
      src.stop(now + dur + 0.03);

      // 2. Pouch air-pop & crisp cap snap
      this._playTone({
        type: 'sine',
        freqStart: 195,
        freqEnd: 62,
        startTime: now + 0.01,
        duration: 0.065,
        gainPeak: 0.28,
        attack: 0.004,
      });

      this._playNoise({
        buffer: this.whiteNoiseBuf,
        startTime: now + 0.015,
        duration: 0.038,
        filterType: 'bandpass',
        freqStart: 4400,
        freqEnd: 5600,
        q: 1.8,
        gainPeak: 0.22,
        attack: 0.002,
        offset: Math.random() * 0.5,
      });

      // 3. Rare sheen tail on SR/SSR/UR
      if (rarity === 'SR' || rarity === 'SSR' || rarity === 'UR') {
        this._playNoise({
          buffer: this.crinkleNoiseBuf,
          startTime: now + dur * 0.5,
          duration: 0.18,
          filterType: 'highpass',
          freqStart: 5400,
          freqEnd: 8200,
          q: 1.4,
          gainPeak: rarity === 'UR' ? 0.16 : 0.11,
          attack: 0.02,
          offset: Math.random() * 0.3,
        });
      }
    } catch (_e) {}
  }

  playCardFlip({ pitchOffset = 0, gain = 1 } = {}) {
    const ctx = this._ready();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const jitter = 1 + (Math.random() * 0.1 - 0.05) + pitchOffset;
      const gScale = Math.max(0.2, Math.min(1.3, gain));

      // 1. Stiff magazine-cardstock paper whoosh
      this._playNoise({
        buffer: this.pinkNoiseBuf,
        startTime: now,
        duration: 0.088,
        filterType: 'bandpass',
        freqStart: 950 * jitter,
        freqMid: 2500 * jitter,
        freqEnd: 1150 * jitter,
        q: 1.35,
        gainPeak: 0.32 * gScale,
        attack: 0.012,
        offset: Math.random() * 0.6,
      });

      // 2. Cardstock corner snap
      this._playNoise({
        buffer: this.whiteNoiseBuf,
        startTime: now + 0.016,
        duration: 0.028,
        filterType: 'bandpass',
        freqStart: 3300 * jitter,
        freqEnd: 2700 * jitter,
        q: 2.0,
        gainPeak: 0.18 * gScale,
        attack: 0.002,
        offset: Math.random() * 0.6,
      });

      // 3. Subtle woody desk land thump
      this._playTone({
        type: 'sine',
        freqStart: 145 * jitter,
        freqEnd: 72,
        startTime: now + 0.018,
        duration: 0.034,
        gainPeak: 0.12 * gScale,
        attack: 0.003,
      });
    } catch (_e) {}
  }

  playRaritySting(rarity = 'N') {
    if (rarity === 'N') return;
    const ctx = this._ready();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;

      if (rarity === 'R') {
        const notes = [659.25, 987.77]; // E5 -> B5
        notes.forEach((freq, i) => {
          const t = now + i * 0.065;
          this._playTone({
            type: 'triangle',
            freqStart: freq,
            startTime: t,
            duration: 0.18,
            gainPeak: 0.16,
            attack: 0.008,
          });
          this._playTone({
            type: 'sine',
            freqStart: freq * 2,
            startTime: t,
            duration: 0.14,
            gainPeak: 0.06,
            attack: 0.006,
          });
        });
        return;
      }

      if (rarity === 'SR') {
        // Crimson 4-note energetic synth-brass arpeggio: C5 -> E5 -> G5 -> C6
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((freq, i) => {
          const t = now + i * 0.052;
          const isPeak = i === notes.length - 1;
          const dur = isPeak ? 0.36 : 0.14;
          this._playTone({
            type: 'sawtooth',
            freqStart: freq,
            startTime: t,
            duration: dur,
            gainPeak: isPeak ? 0.16 : 0.11,
            attack: 0.008,
            filterType: 'lowpass',
            filterFreq: isPeak ? 3400 : 2400,
          });
          this._playTone({
            type: 'triangle',
            freqStart: freq,
            startTime: t,
            duration: dur * 1.1,
            gainPeak: isPeak ? 0.18 : 0.12,
            attack: 0.006,
            detune: 4,
          });
        });
        // Tight punchy low kick on peak
        this._playTone({
          type: 'sine',
          freqStart: 150,
          freqEnd: 55,
          startTime: now + 3 * 0.052,
          duration: 0.14,
          gainPeak: 0.28,
          attack: 0.004,
        });
        return;
      }

      if (rarity === 'SSR') {
        // Golden D-major-9th collector fanfare
        this._playTone({
          type: 'sine',
          freqStart: 115,
          freqEnd: 44,
          startTime: now,
          duration: 0.24,
          gainPeak: 0.2,
          attack: 0.005,
        });

        const arp = [293.66, 440.0, 587.33, 739.99, 880.0, 1174.66, 1318.51]; // D4, A4, D5, F#5, A5, D6, E6
        arp.forEach((freq, i) => {
          const t = now + i * 0.048;
          const isTail = i >= arp.length - 2;
          const dur = isTail ? 0.85 : 0.28;
          this._playTone({
            type: 'triangle',
            freqStart: freq,
            startTime: t,
            duration: dur,
            gainPeak: isTail ? 0.17 : 0.12,
            attack: 0.007,
            detune: i % 2 === 0 ? -5 : 5,
          });
          this._playTone({
            type: 'sine',
            freqStart: freq * 2,
            startTime: t,
            duration: dur * 0.85,
            gainPeak: isTail ? 0.09 : 0.05,
            attack: 0.005,
          });
        });

        this._playNoise({
          buffer: this.crinkleNoiseBuf,
          startTime: now + 0.12,
          duration: 0.45,
          filterType: 'highpass',
          freqStart: 5600,
          freqEnd: 8400,
          q: 1.2,
          gainPeak: 0.09,
          attack: 0.04,
          offset: Math.random() * 0.2,
        });
        return;
      }

      if (rarity === 'UR') {
        // Grand prismatic legendary fanfare
        this._playTone({
          type: 'sine',
          freqStart: 135,
          freqEnd: 36,
          startTime: now,
          duration: 0.32,
          gainPeak: 0.22,
          attack: 0.005,
        });

        const run = [523.25, 659.25, 783.99, 987.77, 1174.66, 1479.98, 1567.98, 2093.0]; // C5 E5 G5 B5 D6 F#6 G6 C7
        run.forEach((freq, i) => {
          const t = now + i * 0.038;
          const isPeak = i === run.length - 1;
          const dur = isPeak ? 1.15 : 0.24;
          this._playTone({
            type: 'triangle',
            freqStart: freq,
            startTime: t,
            duration: dur,
            gainPeak: isPeak ? 0.18 : 0.11,
            attack: 0.006,
            detune: -6,
          });
          this._playTone({
            type: 'sine',
            freqStart: freq,
            startTime: t,
            duration: dur * 1.05,
            gainPeak: isPeak ? 0.16 : 0.09,
            attack: 0.006,
            detune: 6,
          });
        });

        // Resonant Maj9 chord bloom
        const chordTime = now + run.length * 0.038;
        [523.25, 659.25, 783.99, 987.77, 1174.66].forEach((freq, idx) => {
          this._playTone({
            type: 'sawtooth',
            freqStart: freq,
            startTime: chordTime,
            duration: 1.1,
            gainPeak: 0.06,
            attack: 0.04,
            filterType: 'lowpass',
            filterFreq: 2600,
            detune: (idx - 2) * 5,
          });
        });

        this._playNoise({
          buffer: this.crinkleNoiseBuf,
          startTime: now + 0.15,
          duration: 0.85,
          filterType: 'highpass',
          freqStart: 6200,
          freqEnd: 9600,
          q: 1.1,
          gainPeak: 0.12,
          attack: 0.05,
          offset: Math.random() * 0.2,
        });
      }
    } catch (_e) {}
  }

  playBatchDeal(count = 10, bestRarity = 'N') {
    const ctx = this._ready();
    if (!ctx) return;
    const n = Math.min(Math.max(1, count), 10);
    for (let i = 0; i < n; i++) {
      const tid = setTimeout(() => {
        this.pendingTimers.delete(tid);
        this.playCardFlip({ pitchOffset: i * 0.018, gain: 0.78 });
      }, i * 42);
      this.pendingTimers.add(tid);
    }

    if (bestRarity && bestRarity !== 'N') {
      const stingTid = setTimeout(() => {
        this.pendingTimers.delete(stingTid);
        this.playRaritySting(bestRarity);
      }, 280);
      this.pendingTimers.add(stingTid);
    }
  }

  playPackSwap() {
    const ctx = this._ready();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      this._playNoise({
        buffer: this.pinkNoiseBuf,
        startTime: now,
        duration: 0.065,
        filterType: 'bandpass',
        freqStart: 1200,
        freqEnd: 1850,
        q: 1.5,
        gainPeak: 0.16,
        attack: 0.008,
        offset: Math.random() * 0.5,
      });
    } catch (_e) {}
  }

  playChestClaim({ isCrit = false, isMulti = false } = {}) {
    const ctx = this._ready();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      // Brass latch click
      this._playTone({
        type: 'triangle',
        freqStart: 880,
        freqEnd: 1320,
        startTime: now,
        duration: 0.06,
        gainPeak: 0.16,
        attack: 0.003,
      });
      if (isCrit) {
        this.playRaritySting('SSR');
        return;
      }
      const notes = isMulti ? [587.33, 739.99, 880, 1174.66] : [587.33, 880];
      notes.forEach((freq, i) => {
        this._playTone({
          type: 'triangle',
          freqStart: freq,
          startTime: now + 0.04 + i * 0.055,
          duration: 0.24,
          gainPeak: 0.14,
          attack: 0.006,
        });
      });
    } catch (_e) {}
  }

  playTrophyUnlock() {
    const ctx = this._ready();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      [880, 1318.51].forEach((freq, i) => {
        this._playTone({
          type: 'sine',
          freqStart: freq,
          startTime: now + i * 0.075,
          duration: 0.32,
          gainPeak: 0.16,
          attack: 0.005,
        });
      });
    } catch (_e) {}
  }

  playFavToggle(isFav) {
    const ctx = this._ready();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      this._playTone({
        type: 'triangle',
        freqStart: isFav ? 660 : 520,
        freqEnd: isFav ? 990 : 380,
        startTime: now,
        duration: 0.075,
        gainPeak: 0.12,
        attack: 0.004,
      });
    } catch (_e) {}
  }

  playShowcaseSlam(rarity = 'SSR') {
    const ctx = this._ready();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const isUr = rarity === 'UR';

      // Heavy editorial stamp thud
      this._playTone({
        type: 'sine',
        freqStart: isUr ? 148 : 124,
        freqEnd: isUr ? 38 : 44,
        startTime: now,
        duration: isUr ? 0.34 : 0.26,
        gainPeak: isUr ? 0.24 : 0.2,
        attack: 0.004,
      });

      // Metallic foil shimmer burst
      this._playNoise({
        buffer: this.crinkleNoiseBuf,
        startTime: now + 0.01,
        duration: isUr ? 0.42 : 0.28,
        filterType: 'highpass',
        freqStart: 5200,
        freqEnd: 9200,
        q: 1.2,
        gainPeak: isUr ? 0.14 : 0.1,
        attack: 0.015,
        offset: Math.random() * 0.2,
      });

      // Radiant harmonic chime
      const chord = isUr
        ? [523.25, 783.99, 987.77, 1174.66, 1567.98]
        : [587.33, 880.0, 1174.66, 1479.98];
      chord.forEach((freq, idx) => {
        this._playTone({
          type: idx % 2 === 0 ? 'triangle' : 'sine',
          freqStart: freq,
          startTime: now + idx * 0.018,
          duration: isUr ? 0.88 : 0.62,
          gainPeak: isUr ? 0.11 : 0.09,
          attack: 0.008,
          detune: isUr ? (idx - 2) * 5 : 0,
        });
      });
    } catch (_e) {}
  }
}

export const sfx = new SoundEngine();
