/* Zuma Temple Web Audio — Mystical Aztec Marimba/Flute BGM, Urgent War Drums & Marble SFX */

const ZUMA_MUSIC_KEY = 'zuma_music_on_v1';
const ZUMA_SFX_KEY = 'zuma_sfx_on_v1';

function zMidi(m) {
  return 440 * Math.pow(2, (m - 69) / 12);
}

class ZumaAudio {
  constructor() {
    this.ctx = null;
    this.musicGain = null;
    this.musicFilter = null;
    this.sfxGain = null;
    this.noiseBuf = null;

    this.musicEnabled = localStorage.getItem(ZUMA_MUSIC_KEY) !== '0';
    this.sfxEnabled = localStorage.getItem(ZUMA_SFX_KEY) !== '0';
    this.unlocked = false;

    this.mood = 'none'; // 'none' | 'chill' | 'urgent'
    this.timerId = null;
    this.nextTime = 0;
    this.step = 0;
    this.isHidden = false;

    const unlock = () => this.unlock();
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });

    document.addEventListener('visibilitychange', () => {
      this.isHidden = document.hidden;
      if (this.isHidden) {
        this.stopScheduler();
        if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {});
      } else {
        if (this.ctx && (this.musicEnabled || this.sfxEnabled)) this.ctx.resume().catch(() => {});
        if (this.musicEnabled && this.mood !== 'none') this.startScheduler();
      }
    });
  }

  ensureCtx() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();

      this.musicFilter = this.ctx.createBiquadFilter();
      this.musicFilter.type = 'lowpass';
      this.musicFilter.frequency.value = 3100;

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicEnabled ? 0.34 : 0;
      this.musicFilter.connect(this.musicGain);
      this.musicGain.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxEnabled ? 1 : 0;
      this.sfxGain.connect(this.ctx.destination);

      const len = Math.floor(this.ctx.sampleRate * 0.12);
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    return this.ctx;
  }

  unlock() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    if (ctx.state === 'suspended' && !this.isHidden) ctx.resume().catch(() => {});
    if (!this.unlocked) {
      try {
        const b = ctx.createBuffer(1, 1, 22050);
        const s = ctx.createBufferSource();
        s.buffer = b;
        s.connect(ctx.destination);
        s.start(0);
        this.unlocked = true;
      } catch (_) {}
    }
    if (this.musicEnabled && this.mood !== 'none' && !this.timerId && !this.isHidden) {
      this.startScheduler();
    }
  }

  toggleMusic() {
    this.musicEnabled = !this.musicEnabled;
    try { localStorage.setItem(ZUMA_MUSIC_KEY, this.musicEnabled ? '1' : '0'); } catch (_) {}
    const ctx = this.ensureCtx();
    if (ctx && this.musicGain) {
      const now = ctx.currentTime;
      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.setTargetAtTime(this.musicEnabled ? 0.34 : 0, now, 0.04);
    }
    if (this.musicEnabled) {
      this.unlock();
      if (this.mood !== 'none') this.startScheduler();
    } else {
      this.stopScheduler();
    }
    return this.musicEnabled;
  }

  toggleSfx() {
    this.sfxEnabled = !this.sfxEnabled;
    try { localStorage.setItem(ZUMA_SFX_KEY, this.sfxEnabled ? '1' : '0'); } catch (_) {}
    const ctx = this.ensureCtx();
    if (ctx && this.sfxGain) {
      this.sfxGain.gain.setValueAtTime(this.sfxEnabled ? 1 : 0, ctx.currentTime);
    }
    if (this.sfxEnabled) {
      this.unlock();
      this.swap();
    }
    return this.sfxEnabled;
  }

  setMood(newMood) {
    if (this.mood === newMood) return;
    this.mood = newMood;
    if (newMood === 'none') {
      this.stopScheduler();
      return;
    }
    this.step = 0;
    if (this.musicEnabled && !this.isHidden) {
      this.ensureCtx();
      this.stopScheduler();
      this.startScheduler();
    }
  }

  startScheduler() {
    if (this.timerId || !this.ctx || !this.musicEnabled || this.mood === 'none') return;
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    this.nextTime = this.ctx.currentTime + 0.05;
    this.timerId = setInterval(() => this.tick(), 35);
  }

  stopScheduler() {
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  tick() {
    if (!this.ctx || !this.musicEnabled || this.mood === 'none' || this.isHidden) return;
    while (this.nextTime < this.ctx.currentTime + 0.14) {
      if (this.mood === 'chill') {
        this.scheduleAztecChill(this.step, this.nextTime);
        this.nextTime += 60 / 106 / 2;
        this.step = (this.step + 1) % 32;
      } else {
        this.scheduleWarDrums(this.step, this.nextTime);
        this.nextTime += 60 / 156 / 4;
        this.step = (this.step + 1) % 64;
      }
    }
  }

  mNote(freq, t, dur, { type = 'sine', vol = 0.1, attack = 0.01, slideTo = null } = {}) {
    if (!this.ctx || !this.musicFilter) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(this.musicFilter);
    o.start(t);
    o.stop(t + dur + 0.03);
  }

  shaker(t, dur = 0.035, vol = 0.04, hp = 5600) {
    if (!this.ctx || !this.noiseBuf || !this.musicFilter) return;
    const s = this.ctx.createBufferSource();
    s.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = hp;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f);
    f.connect(g);
    g.connect(this.musicFilter);
    s.start(t);
    s.stop(t + dur + 0.01);
  }

  // Mystical Aztec jungle marimba + pan-flute + hand drum (D Dorian pentatonic)
  scheduleAztecChill(step, t) {
    const bar = Math.floor(step / 8);
    const b = step % 8;
    const bars = [
      { bass: 50, marimba: [62, 69, 65, 69, 72, 69, 65, 62], flute: 74 },
      { bass: 48, marimba: [60, 67, 64, 67, 72, 67, 64, 60], flute: 72 },
      { bass: 46, marimba: [58, 65, 62, 65, 69, 65, 62, 58], flute: 69 },
      { bass: 45, marimba: [57, 64, 62, 64, 69, 67, 64, 62], flute: 72 }
    ];
    const br = bars[bar];

    // Warm hand drum pulse
    if (b === 0 || b === 3 || b === 6) {
      this.mNote(118, t, 0.14, { type: 'sine', vol: b === 0 ? 0.18 : 0.11, attack: 0.006, slideTo: 62 });
    }
    if (b === 2 || b === 5 || b === 7) {
      this.shaker(t, 0.032, 0.035, 6200);
    }

    // Marimba groove
    const m = br.marimba[b];
    if (m) {
      this.mNote(zMidi(m), t, 0.22, { type: 'sine', vol: 0.11, attack: 0.005 });
      this.mNote(zMidi(m + 12), t, 0.08, { type: 'triangle', vol: 0.025, attack: 0.003 });
    }

    // Deep bass
    if (b === 0 || b === 4) {
      this.mNote(zMidi(br.bass), t, 0.58, { type: 'triangle', vol: 0.12, attack: 0.02 });
    }

    // Ethereal pan-flute breath note on bar downbeat
    if (b === 0) {
      this.mNote(zMidi(br.flute), t, 1.45, { type: 'sine', vol: 0.065, attack: 0.16 });
    }
  }

  // Intense tribal war drums when marbles near the Golden Skull
  scheduleWarDrums(step, t) {
    const sub = step % 16;
    if (sub % 4 === 0 || sub === 14) {
      this.mNote(132, t, 0.13, { type: 'sine', vol: 0.24, attack: 0.004, slideTo: 48 });
    }
    if (sub % 2 === 0) {
      this.shaker(t, 0.03, sub % 4 === 2 ? 0.095 : 0.045, 5200);
    }
    const bass = step < 32 ? 45 : 46;
    if (sub % 2 === 0) {
      this.mNote(zMidi(bass + (sub % 4 === 2 ? 12 : 0)), t, 0.12, { type: 'sawtooth', vol: 0.1, attack: 0.005 });
    }
    const tension = [69, 72, 74, 77];
    this.mNote(zMidi(tension[sub % 4] + (sub >= 8 ? 12 : 0)), t, 0.1, { type: 'triangle', vol: 0.095, attack: 0.005 });
  }

  /* ==================== SFX ==================== */

  sfx({ freq = 440, freqEnd = null, type = 'sine', dur = 0.12, vol = 0.1, delay = 0 }) {
    if (!this.sfxEnabled) return;
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, now);
    if (freqEnd !== null) o.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + dur);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.007);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    o.connect(g);
    g.connect(this.sfxGain);
    o.start(now);
    o.stop(now + dur + 0.02);
  }

  shoot() {
    this.sfx({ freq: 240, freqEnd: 620, type: 'triangle', dur: 0.085, vol: 0.11 });
  }

  clack() {
    // Stone marble clack when inserting or pulling back
    this.sfx({ freq: 720, freqEnd: 320, type: 'triangle', dur: 0.045, vol: 0.1 });
  }

  swap() {
    this.sfx({ freq: 420, freqEnd: 640, type: 'sine', dur: 0.06, vol: 0.08 });
  }

  match(chain = 1) {
    const scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5];
    const root = scale[Math.min(scale.length - 1, Math.max(0, chain - 1))];
    this.sfx({ freq: root, type: 'triangle', dur: 0.16, vol: 0.12 });
    this.sfx({ freq: root * 1.25, type: 'sine', dur: 0.2, vol: 0.095, delay: 0.04 });
    this.sfx({ freq: root * 1.5, type: 'sine', dur: 0.22, vol: 0.08, delay: 0.08 });
  }

  bomb() {
    this.sfx({ freq: 185, freqEnd: 40, type: 'sawtooth', dur: 0.3, vol: 0.16 });
    this.sfx({ freq: 440, freqEnd: 85, type: 'triangle', dur: 0.22, vol: 0.1, delay: 0.02 });
  }

  reverse() {
    this.sfx({ freq: 720, freqEnd: 240, type: 'sine', dur: 0.26, vol: 0.12 });
    this.sfx({ freq: 540, freqEnd: 180, type: 'triangle', dur: 0.24, vol: 0.08, delay: 0.05 });
  }

  slow() {
    this.sfx({ freq: 1046, freqEnd: 523, type: 'sine', dur: 0.32, vol: 0.11 });
  }

  coin() {
    this.sfx({ freq: 987.77, type: 'sine', dur: 0.11, vol: 0.11 });
    this.sfx({ freq: 1318.51, type: 'sine', dur: 0.22, vol: 0.12, delay: 0.07 });
  }

  stageClear() {
    [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, i) => {
      this.sfx({ freq: f, type: 'triangle', dur: 0.26, vol: 0.11, delay: i * 0.075 });
    });
  }

  gameOver() {
    [392, 349.23, 311.13, 261.63].forEach((f, i) => {
      this.sfx({ freq: f, type: 'sawtooth', dur: 0.24, vol: 0.09, delay: i * 0.12 });
    });
  }
}

window.ZumaAudio = ZumaAudio;
