export type SfxEvent =
  | 'move'
  | 'capture'
  | 'castle'
  | 'check'
  | 'success'
  | 'error'
  | 'gameEnd';

const MUTE_KEY = 'chess_lens_muted';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean;

  constructor() {
    this.muted = this.readStoredMute();
  }

  private readStoredMute(): boolean {
    try {
      return localStorage.getItem(MUTE_KEY) === 'true';
    } catch {
      return false;
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    try {
      localStorage.setItem(MUTE_KEY, mute ? 'true' : 'false');
    } catch {
      // Ignore storage errors in sandboxed/headless environments
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    durationSec: number,
    type: OscillatorType,
    peakGain: number,
    delaySec = 0
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + durationSec);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  private noiseThud(durationSec: number, filterFreq: number, peakGain: number, delaySec = 0): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const sampleRate = ctx.sampleRate;
    const len = Math.max(1, Math.floor(sampleRate * durationSec));
    const buffer = ctx.createBuffer(1, len, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.25));
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 1.8;

    const gain = ctx.createGain();
    const now = ctx.currentTime + delaySec;
    gain.gain.setValueAtTime(peakGain, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
  }

  public play(event: SfxEvent): void {
    if (this.muted) return;
    switch (event) {
      case 'move':
        // Warm wooden piece placement
        this.noiseThud(0.055, 420, 0.22);
        this.tone(185, 115, 0.055, 'triangle', 0.12);
        break;
      case 'capture':
        // Sharper wooden strike + transient click
        this.noiseThud(0.075, 760, 0.3);
        this.tone(260, 105, 0.08, 'triangle', 0.16);
        break;
      case 'castle':
        // Double wooden tap for King + Rook
        this.noiseThud(0.05, 420, 0.2, 0);
        this.tone(185, 120, 0.05, 'triangle', 0.1, 0);
        this.noiseThud(0.05, 480, 0.2, 0.085);
        this.tone(215, 135, 0.05, 'triangle', 0.1, 0.085);
        break;
      case 'check':
        // Crisp alert harmonic over wood thud
        this.noiseThud(0.06, 550, 0.2);
        this.tone(587.33, 440, 0.16, 'sine', 0.12, 0.01);
        break;
      case 'success':
        // Rising two-note major chime
        this.tone(523.25, 523.25, 0.12, 'triangle', 0.13, 0);
        this.tone(659.25, 659.25, 0.18, 'triangle', 0.14, 0.09);
        this.tone(783.99, 783.99, 0.24, 'sine', 0.1, 0.18);
        break;
      case 'error':
        // Soft low minor buzz
        this.tone(196, 146.83, 0.16, 'sawtooth', 0.06, 0);
        break;
      case 'gameEnd':
        // Dignified resolution chord
        this.tone(392.0, 392.0, 0.28, 'triangle', 0.1, 0);
        this.tone(493.88, 493.88, 0.28, 'triangle', 0.09, 0.08);
        this.tone(587.33, 587.33, 0.38, 'sine', 0.11, 0.16);
        break;
    }
  }
}

export const sfx = new SoundEngine();

export function playMoveSfx(san: string): void {
  if (san.includes('#')) {
    sfx.play('gameEnd');
  } else if (san.includes('+')) {
    sfx.play('check');
  } else if (san.startsWith('O-O')) {
    sfx.play('castle');
  } else if (san.includes('x')) {
    sfx.play('capture');
  } else {
    sfx.play('move');
  }
}
