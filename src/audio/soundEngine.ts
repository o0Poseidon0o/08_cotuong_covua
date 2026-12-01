import { PieceType } from '../core/types';

/**
 * Procedural Eastern Battlefield Web Audio Engine
 * Zero external audio downloads needed: synthesizes wooden/bronze piece clacks,
 * catapult whooshes & explosions, steel slashes, seismic stomps, war drums,
 * and an optional pentatonic Guzheng ambient melody.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private bgmEnabled = false;
  private bgmTimer: ReturnType<typeof setInterval> | null = null;
  private bgmStep = 0;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) {
        this.ctx = new AC();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMuted(m: boolean) {
    this.muted = m;
    if (m) this.stopBgmLoop();
    else if (this.bgmEnabled) this.startBgmLoop();
  }

  public setBgmEnabled(enabled: boolean) {
    this.bgmEnabled = enabled;
    if (enabled && !this.muted) {
      this.ensureContext();
      this.startBgmLoop();
    } else {
      this.stopBgmLoop();
    }
  }

  private createNoiseBuffer(ctx: AudioContext, duration: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * duration);
    const buf = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  public playSelect() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.06);
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.085);
  }

  public playUndo() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.12);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playNewGame() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.playWarDrum(ctx, ctx.currentTime, 0.22);
    this.playGuzhengNote(ctx, 293.66, ctx.currentTime + 0.06, 0.8, 0.11); // D4
    this.playGuzhengNote(ctx, 440.0, ctx.currentTime + 0.16, 0.9, 0.11); // A4
    this.playGuzhengNote(ctx, 587.33, ctx.currentTime + 0.28, 1.2, 0.12); // D5
  }

  public playMoveLaunch(pieceType: PieceType, isCapture: boolean) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (pieceType === 'cannon' && isCapture) {
      // Catapult creak + fiery whoosh
      const noise = ctx.createBufferSource();
      noise.buffer = this.createNoiseBuffer(ctx, 0.45);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(240, now);
      filter.frequency.exponentialRampToValueAtTime(1100, now + 0.22);
      filter.frequency.exponentialRampToValueAtTime(320, now + 0.45);
      filter.Q.value = 1.6;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.01, now);
      gain.gain.linearRampToValueAtTime(0.24, now + 0.12);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      noise.connect(filter).connect(gain).connect(ctx.destination);
      noise.start(now);

      // Low wood snap
      const snap = ctx.createOscillator();
      const sGain = ctx.createGain();
      snap.type = 'sawtooth';
      snap.frequency.setValueAtTime(140, now);
      snap.frequency.exponentialRampToValueAtTime(55, now + 0.12);
      sGain.gain.setValueAtTime(0.14, now);
      sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      snap.connect(sGain).connect(ctx.destination);
      snap.start(now);
      snap.stop(now + 0.14);
      return;
    }

    if (pieceType === 'horse') {
      // Swift leap whoosh
      const noise = ctx.createBufferSource();
      noise.buffer = this.createNoiseBuffer(ctx, 0.25);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(420, now);
      filter.frequency.exponentialRampToValueAtTime(1400, now + 0.2);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      noise.connect(filter).connect(gain).connect(ctx.destination);
      noise.start(now);
      return;
    }

    if (pieceType === 'chariot') {
      // Rolling chariot rumble
      const noise = ctx.createBufferSource();
      noise.buffer = this.createNoiseBuffer(ctx, 0.35);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(280, now);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(isCapture ? 0.18 : 0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      noise.connect(filter).connect(gain).connect(ctx.destination);
      noise.start(now);
      return;
    }

    // Subtle lift sound for other pieces
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(360, now + 0.08);
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playPieceLand(pieceType: PieceType) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Resonant hardwood + bronze base clack ("CỘP!")
    const baseFreq = pieceType === 'elephant' || pieceType === 'general' ? 125 : 185;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(baseFreq * 1.4, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.52, now + 0.085);
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);

    // Crisp click transient
    const noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, 0.04);
    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.value = 1400;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.18, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    noise.connect(hp).connect(nGain).connect(ctx.destination);
    noise.start(now);
  }

  public playCaptureImpact(pieceType: PieceType) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Always play weighty base impact
    this.playWarDrum(ctx, now, 0.34);

    if (pieceType === 'cannon') {
      // Fiery boulder explosion!
      const noise = ctx.createBufferSource();
      noise.buffer = this.createNoiseBuffer(ctx, 0.65);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1600, now);
      lp.frequency.exponentialRampToValueAtTime(120, now + 0.65);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.42, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
      noise.connect(lp).connect(gain).connect(ctx.destination);
      noise.start(now);
      return;
    }

    if (pieceType === 'horse' || pieceType === 'soldier') {
      // Metallic blade slash + bronze ring
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(1850, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.18);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.24);
      this.playBronzeRing(ctx, now + 0.02, 1180, 0.12);
      return;
    }

    if (pieceType === 'chariot' || pieceType === 'elephant') {
      // Heavy seismic slam + metallic crunch
      const sub = ctx.createOscillator();
      const sGain = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(98, now);
      sub.frequency.exponentialRampToValueAtTime(32, now + 0.35);
      sGain.gain.setValueAtTime(0.42, now);
      sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      sub.connect(sGain).connect(ctx.destination);
      sub.start(now);
      sub.stop(now + 0.4);
      this.playBronzeRing(ctx, now, 640, 0.14);
      return;
    }

    // Advisor / General: resonant mystical gong / lightning strike
    this.playBronzeRing(ctx, now, 520, 0.2);
    this.playBronzeRing(ctx, now + 0.03, 780, 0.14);
  }

  public playCheck() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Dramatic bronze gong + double war drum!
    this.playWarDrum(ctx, now, 0.32);
    this.playWarDrum(ctx, now + 0.16, 0.26);
    this.playBronzeRing(ctx, now + 0.04, 392, 0.22);
    this.playBronzeRing(ctx, now + 0.04, 587, 0.16);
  }

  public playRiverCross() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playGuzhengNote(ctx, 440, now, 0.5, 0.12);
    this.playGuzhengNote(ctx, 587.33, now + 0.09, 0.65, 0.14);
  }

  public playVictory() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playWarDrum(ctx, now, 0.35);
    const notes = [293.66, 329.63, 440.0, 587.33, 659.25, 880.0];
    notes.forEach((f, idx) => {
      this.playGuzhengNote(ctx, f, now + idx * 0.1, 1.4, 0.14);
    });
  }

  public playDraw() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playGuzhengNote(ctx, 440, now, 0.8, 0.12);
    this.playGuzhengNote(ctx, 392, now + 0.22, 1.0, 0.12);
  }

  private playWarDrum(ctx: AudioContext, start: number, volume: number) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(135, start);
    osc.frequency.exponentialRampToValueAtTime(44, start + 0.26);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.3);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.32);
  }

  private playBronzeRing(ctx: AudioContext, start: number, freq: number, volume: number) {
    const freqs = [freq, freq * 1.47, freq * 2.13];
    freqs.forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, start);
      gain.gain.setValueAtTime(volume / (i + 1), start);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.75 / (i * 0.5 + 1));
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.8);
    });
  }

  private playGuzhengNote(
    ctx: AudioContext,
    freq: number,
    start: number,
    duration: number,
    volume: number
  ) {
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc2.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, start);
    osc2.frequency.setValueAtTime(freq * 2, start);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(freq * 5, start);
    filter.frequency.exponentialRampToValueAtTime(freq * 1.3, start + duration);

    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0008, start + duration);

    const mix = ctx.createGain();
    mix.gain.value = 0.22;
    osc2.connect(mix);
    osc.connect(filter);
    mix.connect(filter);
    filter.connect(gain).connect(ctx.destination);

    osc.start(start);
    osc2.start(start);
    osc.stop(start + duration + 0.05);
    osc2.stop(start + duration + 0.05);
  }

  private startBgmLoop() {
    if (this.bgmTimer) return;
    // Gentle D-major pentatonic ancient Chinese ambient plucking
    const scale = [293.66, 329.63, 392.0, 440.0, 587.33, 659.25, 440.0, 392.0, 329.63, 293.66, 220.0, 329.63];
    this.bgmTimer = setInterval(() => {
      if (this.muted || !this.bgmEnabled) return;
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const freq = scale[this.bgmStep % scale.length];
      this.playGuzhengNote(ctx, freq, now, 1.9, 0.045);
      if (this.bgmStep % 4 === 0) {
        this.playGuzhengNote(ctx, freq * 0.5, now + 0.02, 2.6, 0.038);
      }
      this.bgmStep++;
    }, 1150);
  }

  private stopBgmLoop() {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }
}

export const soundEngine = new SoundEngine();
