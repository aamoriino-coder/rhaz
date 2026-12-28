// Room sounds. Rain uses a locally bundled public domain field recording.
const KEY = 'folio.ambience';
const defaults = () => ({ version: 2, muted: false, volume: 0.3, fire: 'auto', rain: 'auto', birds: 'auto' });
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

export class Ambience {
  constructor() {
    this.settings = defaults();
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (saved) {
        Object.assign(this.settings, saved);
        if (saved.version !== 2) {
          this.settings.version = 2;
          if (!this.settings.muted) { this.settings.muted = true; this.settings.standardMuted = true; }
          this.save();
        }
      }
    } catch {}
    this.room = null;
    this.ctx = null;
    this.tracks = new Map();
    this.timer = null;
    this.pauseTimer = null;
    const unlock = () => { if (this.wanted()) this.start(); };
    document.addEventListener('pointerdown', unlock, true);
    document.addEventListener('keydown', unlock, true);
    document.addEventListener('visibilitychange', () => this.sync());
  }

  save() {
    try { localStorage.setItem(KEY, JSON.stringify(this.settings)); } catch {}
  }
  setRoom(room) { if (room !== this.room) { this.room = room; this.sync(); if (this.wanted()) this.start(); } }
  set(key, value) {
    if (!['muted', 'volume', 'fire', 'rain', 'birds'].includes(key)) return;
    this.settings[key] = key === 'volume' ? clamp(Number(value), 0, 1) : value;
    this.save();
    this.sync();
    if (this.wanted()) this.start();
  }
  standard() {
    if (!this.settings.muted) {
      this.settings.standardMuted = true;
      this.set('muted', true);
    }
  }
  leaveStandard() {
    if (this.settings.standardMuted) {
      this.settings.standardMuted = false;
      this.set('muted', false);
    }
  }
  enabled(name) {
    const mode = this.settings[name];
    return mode === 'on' || (mode === 'auto' && this.room === ({ fire: 'fire', rain: 'rain', birds: 'sun' })[name]);
  }
  wanted() {
    return !document.hidden && !this.settings.muted && this.settings.volume > 0 &&
      ['fire', 'rain', 'birds'].some((name) => this.enabled(name));
  }
  start() {
    if (!this.wanted()) return;
    try {
      if (!this.ctx) {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) return;
        this.ctx = new Audio();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0;
        this.master.connect(this.ctx.destination);
        const length = this.ctx.sampleRate * 4;
        this.noise = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
        const data = this.noise.getChannelData(0);
        for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
      }
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      this.sync();
    } catch { /* Audio is optional when the device has no output. */ }
  }
  gain(param, value, seconds = 0.25) {
    const now = this.ctx.currentTime;
    param.cancelScheduledValues(now);
    param.setTargetAtTime(value, now, seconds);
  }
  sync() {
    if (!this.ctx) return; // Browsers unlock audio after a user gesture.
    clearTimeout(this.pauseTimer);
    const active = this.wanted();
    if (active && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    this.gain(this.master.gain, active ? this.settings.volume * 0.55 : 0);
    for (const name of ['fire', 'rain', 'birds']) {
      const on = active && this.enabled(name);
      if (on && !this.tracks.has(name)) this.makeTrack(name);
      const track = this.tracks.get(name);
      if (track) this.gain(track.gain.gain, on ? 1 : 0);
    }
    if (active) this.schedule();
    else {
      clearTimeout(this.timer);
      this.timer = null;
      this.pauseTimer = setTimeout(() => {
        if (!this.wanted() && this.ctx?.state === 'running') this.ctx.suspend().catch(() => {});
      }, 1200);
    }
  }
  makeTrack(name) {
    const ctx = this.ctx;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(this.master);
    const track = { gain };
    if (name === 'rain') {
      void this.loadRain(track);
    } else if (name === 'fire') {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noise;
      noise.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = name === 'fire' ? 'lowpass' : 'highpass';
      filter.frequency.value = name === 'fire' ? 260 : 850;
      const level = ctx.createGain();
      level.gain.value = name === 'fire' ? 0.13 : 0.12;
      noise.connect(filter).connect(level).connect(gain);
      noise.start(0, Math.random() * 2);
      track.noise = noise;
    }
    this.tracks.set(name, track);
  }
  async loadRain(track) {
    try {
      const response = await fetch(new URL('../assets/sound/rain.ogg', import.meta.url));
      if (!response.ok) throw Error('Rain recording unavailable');
      const buffer = await this.ctx.decodeAudioData(await response.arrayBuffer());
      // Blend the end into the beginning, then loop past the blended opening.
      const fade = Math.min(Math.floor(this.ctx.sampleRate * 2), Math.floor(buffer.length / 4));
      for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
        const data = buffer.getChannelData(ch);
        for (let i = 0; i < fade; i++) {
          const t = i / fade;
          const j = data.length - fade + i;
          data[j] = data[j] * (1 - t) + data[i] * t;
        }
      }
      const source = this.ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.loopStart = fade / buffer.sampleRate;
      source.loopEnd = buffer.duration;
      source.connect(track.gain);
      source.start();
      track.noise = source;
    } catch (error) { console.warn('Rain recording', error); }
  }
  schedule() {
    if (this.timer || !this.wanted()) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      if (!this.wanted() || this.ctx.state !== 'running') return;
      if (this.enabled('fire') && Math.random() < 0.72) this.burst('fire');
      if (this.enabled('birds') && Math.random() < 0.16) this.bird();
      this.schedule();
    }, 110 + Math.random() * 260);
  }
  burst(name) {
    const ctx = this.ctx, track = this.tracks.get(name);
    if (!track) return;
    const t = ctx.currentTime, src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), env = ctx.createGain();
    src.buffer = this.noise;
    filter.type = 'bandpass';
    filter.frequency.value = name === 'fire' ? 450 + Math.random() * 1900 : 1600 + Math.random() * 1800;
    filter.Q.value = 0.7;
    const length = name === 'fire' ? 0.018 + Math.random() * 0.065 : 0.015 + Math.random() * 0.035;
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime((name === 'fire' ? 0.16 : 0.055) * (0.3 + Math.random()), t + 0.003);
    env.gain.exponentialRampToValueAtTime(0.0001, t + length);
    src.connect(filter).connect(env).connect(track.gain);
    src.onended = () => { src.disconnect(); filter.disconnect(); env.disconnect(); };
    src.start(t, Math.random() * 3, length);
  }
  bird() {
    const ctx = this.ctx, track = this.tracks.get('birds');
    if (!track) return;
    const base = 1800 + Math.random() * 1100;
    const count = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < count; i++) {
      const t = ctx.currentTime + i * (0.13 + Math.random() * 0.045);
      const osc = ctx.createOscillator(), env = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base * (1 + i * 0.035), t);
      osc.frequency.exponentialRampToValueAtTime(base * 1.42, t + 0.055);
      osc.frequency.exponentialRampToValueAtTime(base * 0.96, t + 0.105);
      env.gain.setValueAtTime(0.0001, t);
      env.gain.exponentialRampToValueAtTime(0.035, t + 0.018);
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.115);
      osc.connect(env).connect(track.gain);
      osc.onended = () => { osc.disconnect(); env.disconnect(); };
      osc.start(t); osc.stop(t + 0.12);
    }
  }
}
