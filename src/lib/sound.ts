// SoundManager: every sound is synthesised with the Web Audio API – no audio files.
// Settings (on/off, volume, pack) persist in localStorage. The AudioContext is created
// lazily and resumed on the first user gesture, as browsers require.
import { load, save } from './storage';

export type SoundEvent =
  | 'move' | 'capture' | 'castle' | 'check' | 'gameEnd' | 'win' | 'promotion'
  | 'illegal' | 'wrong' | 'correct' | 'streak' | 'lowTime';
export type SoundPack = 'wood' | 'soft' | 'retro';

export interface SoundSettings { enabled: boolean; volume: number; pack: SoundPack; haptics: boolean }
const KEY = 'sound';
const DEFAULTS: SoundSettings = { enabled: true, volume: 0.7, pack: 'wood', haptics: true };

/** Per-pack voicing: oscillator shape for the "tock", noise filter and brightness. */
const PACKS: Record<SoundPack, { tock: OscillatorType; tone: OscillatorType; filter: BiquadFilterType; cutoff: number; q: number; noise: number; decay: number }> = {
  wood: { tock: 'triangle', tone: 'sine', filter: 'bandpass', cutoff: 1800, q: 1.2, noise: 0.35, decay: 0.06 },
  soft: { tock: 'sine', tone: 'sine', filter: 'lowpass', cutoff: 900, q: 0.7, noise: 0.12, decay: 0.08 },
  retro: { tock: 'square', tone: 'square', filter: 'highpass', cutoff: 500, q: 0.9, noise: 0.08, decay: 0.05 },
};

class SoundManagerImpl {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  settings: SoundSettings = { ...DEFAULTS, ...load<Partial<SoundSettings>>(KEY, {}) };
  private subs = new Set<() => void>();
  private unlocked = false;

  /** Call once at startup: resumes audio on the first click/tap/key. */
  /** Call once at startup. iOS only starts audio inside a tap/click, and suspends it again
   *  when the app is backgrounded, so every gesture re-tries until the context is running. */
  installUnlock() {
    const unlock = () => {
      this.unlocked = true;
      const ctx = this.ensure();
      if (!ctx) return;
      if (ctx.state !== 'running') {
        ctx.resume().catch(() => {});
        // Playing a one-sample silent buffer inside the gesture is what wakes iOS audio.
        try {
          const src = ctx.createBufferSource();
          src.buffer = ctx.createBuffer(1, 1, 22050);
          src.connect(ctx.destination);
          src.start(0);
        } catch { /* ignore */ }
      }
    };
    ['touchend', 'click', 'pointerup', 'keydown'].forEach((e) => window.addEventListener(e, unlock, { passive: true, capture: true }));
  }

  private ensure() {
    if (this.ctx) return this.ctx;
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    if (!AC) return null;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.settings.volume;
    this.master.connect(this.ctx.destination);
    // 0.25 s of white noise reused for every "tock" transient
    const len = Math.floor(this.ctx.sampleRate * 0.25);
    this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return this.ctx;
  }

  update(patch: Partial<SoundSettings>) {
    this.settings = { ...this.settings, ...patch };
    save(KEY, this.settings);
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(this.settings.volume, this.ctx.currentTime, 0.02);
    this.subs.forEach((f) => f());
  }
  onChange(fn: () => void) { this.subs.add(fn); return () => { this.subs.delete(fn); }; }

  private jitter() { return 1 + (Math.random() * 0.08 - 0.04); } // ±4 % pitch

  private tone(freq: number, start: number, dur: number, gain: number, type?: OscillatorType, endFreq?: number, attack = 0.005) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type ?? PACKS[this.settings.pack].tone;
    osc.frequency.setValueAtTime(freq, start);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, start + dur);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(gain, start + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(g).connect(this.master!);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  /** Short dry wooden "tock": pitched body + 10 ms filtered noise click. */
  private tock(start: number, pitch: number, noiseLevel: number) {
    const ctx = this.ctx!;
    const p = PACKS[this.settings.pack];
    const f = pitch * this.jitter();
    this.tone(f, start, p.decay, 0.5, p.tock, f * 0.7, 0.002);
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filt = ctx.createBiquadFilter();
    filt.type = p.filter;
    filt.frequency.value = p.cutoff * this.jitter();
    filt.Q.value = p.q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(noiseLevel * p.noise, start);
    g.gain.exponentialRampToValueAtTime(0.0001, start + 0.01);
    src.connect(filt).connect(g).connect(this.master!);
    src.start(start);
    src.stop(start + 0.02);
  }

  play(ev: SoundEvent) {
    // Browsers only allow audio/vibration after a user gesture; stay silent until then.
    if (!this.unlocked) return;
    this.haptic(ev);
    if (!this.settings.enabled) return;
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    if (ctx.state === 'suspended') ctx.resume();
    const t = ctx.currentTime + 0.005;
    const j = () => this.jitter();
    switch (ev) {
      case 'move': this.tock(t, 200, 1); break;
      case 'capture': this.tock(t, 160, 1.8); this.tock(t + 0.035, 150, 1.6); break;
      case 'castle': this.tock(t, 200, 1); this.tock(t + 0.09, 190, 1); break;
      case 'check': this.tone(660 * j(), t, 0.12, 0.18); this.tone(880 * j(), t + 0.12, 0.12, 0.18); break;
      case 'gameEnd': this.tone(220 * j(), t, 1.6, 0.3, 'sine', undefined, 0.02); this.tone(110 * j(), t, 1.2, 0.12, 'sine'); break;
      case 'win':
        this.tone(220 * j(), t, 1.4, 0.25, 'sine', undefined, 0.02);
        [523, 659, 784, 1047].forEach((f, i) => this.tone(f * j(), t + 0.35 + i * 0.08, 0.18, 0.16));
        break;
      case 'promotion': this.tone(400 * j(), t, 0.15, 0.2, undefined, 1200); break;
      case 'illegal':
      case 'wrong': this.tone(110 * j(), t, 0.12, 0.12, 'square'); break;
      case 'correct': this.tone(880 * j(), t, 0.14, 0.18); this.tone(1320 * j(), t + 0.1, 0.22, 0.16); break;
      case 'streak': [784, 988, 1175, 1568, 1976].forEach((f, i) => this.tone(f * j(), t + i * 0.055, 0.16, 0.12)); break;
      case 'lowTime': this.tock(t, 900, 0.4); break;
    }
  }

  private haptic(ev: SoundEvent) {
    if (!this.settings.haptics || typeof navigator === 'undefined' || !('vibrate' in navigator)) return;
    if (ev === 'move' || ev === 'castle') navigator.vibrate(10);
    else if (ev === 'capture') navigator.vibrate(25);
  }
}

export const SoundManager = new SoundManagerImpl();

/** Pick the right sound for a chess.js move result. */
export function soundForMove(m: { san: string; flags: string; captured?: string; promotion?: string }): SoundEvent {
  if (m.san.includes('#')) return 'gameEnd';
  if (m.san.includes('+')) return 'check';
  if (m.promotion) return 'promotion';
  if (m.flags.includes('k') || m.flags.includes('q')) return 'castle';
  if (m.captured) return 'capture';
  return 'move';
}
