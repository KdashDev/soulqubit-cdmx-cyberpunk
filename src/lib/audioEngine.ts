'use client';

import { emitHudUpdate, gameRuntime } from './gameState';

class CyberAudioEngine {
  private audioEl: HTMLAudioElement | null = null;
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private gainNode: GainNode | null = null;
  private sourceNode: MediaElementAudioSourceNode | null = null;
  private dataArray: Uint8Array<ArrayBuffer> = new Uint8Array(new ArrayBuffer(64));
  private noiseBuffer: AudioBuffer | null = null;
  private prevBass = 0;
  private initialized = false;

  private ensureElements() {
    if (typeof window === 'undefined') return;
    if (!this.audioEl) {
      const el = new Audio('/audio/amduscia-theme.mp3');
      el.loop = true;
      el.preload = 'auto';
      el.crossOrigin = 'anonymous';
      el.volume = 1;
      el.addEventListener('play', () => {
        gameRuntime.audio.isPlaying = true;
        emitHudUpdate();
      });
      el.addEventListener('pause', () => {
        gameRuntime.audio.isPlaying = false;
        emitHudUpdate();
      });
      this.audioEl = el;
    }

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }

    if (this.ctx && !this.initialized && this.audioEl) {
      this.initialized = true;
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.78;
      this.dataArray = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));
      gameRuntime.audio.bins = new Uint8Array(Math.min(64, this.analyser.frequencyBinCount));

      this.gainNode = this.ctx.createGain();
      this.gainNode.gain.value = gameRuntime.audio.muted ? 0 : gameRuntime.audio.volume;

      try {
        this.sourceNode = this.ctx.createMediaElementSource(this.audioEl);
        this.sourceNode.connect(this.analyser);
        this.analyser.connect(this.gainNode);
        this.gainNode.connect(this.ctx.destination);
      } catch {
        // Fallback if already attached in rare HMR cases
      }

      // Build reusable short noise buffer for industrial SFX
      const sampleRate = this.ctx.sampleRate;
      const length = Math.floor(sampleRate * 0.45);
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const channel = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        channel[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }
  }

  public async unlockAndPlay(): Promise<void> {
    this.ensureElements();
    try {
      if (this.ctx && this.ctx.state === 'suspended') {
        await this.ctx.resume();
      }
    } catch {
      // Ignore resume errors on restricted browsers
    }

    if (this.audioEl) {
      this.applyGain();
      try {
        await this.audioEl.play();
        gameRuntime.audio.isPlaying = true;
      } catch {
        gameRuntime.audio.isPlaying = false;
      }
      emitHudUpdate();
    }
  }

  public async togglePlay(): Promise<void> {
    this.ensureElements();
    if (!this.audioEl) return;
    if (this.audioEl.paused) {
      await this.unlockAndPlay();
    } else {
      this.audioEl.pause();
      gameRuntime.audio.isPlaying = false;
      emitHudUpdate();
    }
  }

  public stopAndReset(): void {
    if (this.audioEl) {
      this.audioEl.pause();
      try {
        this.audioEl.currentTime = 0;
      } catch {
        // Ignore seek error before metadata load
      }
    }
    gameRuntime.audio.isPlaying = false;
    emitHudUpdate();
  }

  public setMuted(muted: boolean) {
    gameRuntime.audio.muted = muted;
    this.applyGain();
    emitHudUpdate();
  }

  public toggleMute() {
    this.setMuted(!gameRuntime.audio.muted);
  }

  public setVolume(vol: number) {
    gameRuntime.audio.volume = Math.max(0, Math.min(1, vol));
    this.applyGain();
    emitHudUpdate();
  }

  private applyGain() {
    if (this.gainNode && this.ctx) {
      const target = gameRuntime.audio.muted ? 0 : gameRuntime.audio.volume;
      this.gainNode.gain.setTargetAtTime(target, this.ctx.currentTime, 0.03);
    } else if (this.audioEl) {
      this.audioEl.muted = gameRuntime.audio.muted;
      this.audioEl.volume = gameRuntime.audio.volume;
    }
  }

  public sample(dt: number, elapsed: number) {
    if (this.analyser && gameRuntime.audio.isPlaying && !gameRuntime.audio.muted) {
      this.analyser.getByteFrequencyData(this.dataArray);
      const binCount = Math.min(64, this.dataArray.length);
      for (let i = 0; i < binCount; i++) {
        gameRuntime.audio.bins[i] = this.dataArray[i];
      }

      let bassSum = 0;
      for (let i = 0; i < 8; i++) bassSum += this.dataArray[i] / 255;
      const bass = bassSum / 8;

      let midSum = 0;
      for (let i = 8; i < 28; i++) midSum += this.dataArray[i] / 255;
      const mid = midSum / 20;

      let highSum = 0;
      for (let i = 28; i < 56; i++) highSum += this.dataArray[i] / 255;
      const high = highSum / 28;

      gameRuntime.audio.bass = gameRuntime.audio.bass * 0.72 + bass * 0.28;
      gameRuntime.audio.mid = gameRuntime.audio.mid * 0.75 + mid * 0.25;
      gameRuntime.audio.high = gameRuntime.audio.high * 0.75 + high * 0.25;
      gameRuntime.audio.energy = Math.min(
        1,
        gameRuntime.audio.bass * 0.52 + gameRuntime.audio.mid * 0.33 + gameRuntime.audio.high * 0.15
      );

      const delta = bass - this.prevBass;
      this.prevBass = bass;
      if (delta > 0.12 && bass > 0.52) {
        gameRuntime.audio.beatPulse = Math.min(1, gameRuntime.audio.beatPulse + 0.85);
      } else {
        gameRuntime.audio.beatPulse = Math.max(0, gameRuntime.audio.beatPulse - dt * 3.8);
      }
    } else {
      // Gentle synthetic EBM idle pulse (~136 BPM = 2.266 beats/s) so neon city still breathes
      const bpmPhase = elapsed * 2.266 * Math.PI * 2;
      const synthBeat = Math.pow(Math.max(0, Math.sin(bpmPhase)), 6);
      gameRuntime.audio.bass = 0.22 + synthBeat * 0.36;
      gameRuntime.audio.mid = 0.18 + Math.max(0, Math.sin(bpmPhase * 0.5 + 1.2)) * 0.22;
      gameRuntime.audio.high = 0.14 + Math.max(0, Math.cos(bpmPhase * 2.0)) * 0.18;
      gameRuntime.audio.energy = gameRuntime.audio.bass * 0.6 + gameRuntime.audio.mid * 0.4;
      gameRuntime.audio.beatPulse = synthBeat * 0.65;

      for (let i = 0; i < gameRuntime.audio.bins.length; i++) {
        const wave = Math.sin(elapsed * 4.5 + i * 0.45) * 0.5 + 0.5;
        const falloff = Math.max(0.15, 1 - i / 64);
        gameRuntime.audio.bins[i] = Math.floor((30 + wave * 70 + synthBeat * 70) * falloff);
      }
    }
  }

  public playLaserSfx() {
    if (!this.ctx || gameRuntime.audio.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const vol = Math.max(0.05, gameRuntime.audio.volume * 0.26);

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc1.type = 'sawtooth';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(1680, now);
    osc1.frequency.exponentialRampToValueAtTime(160, now + 0.28);
    osc2.frequency.setValueAtTime(2420, now);
    osc2.frequency.exponentialRampToValueAtTime(260, now + 0.22);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1900, now);
    filter.frequency.exponentialRampToValueAtTime(420, now + 0.28);
    filter.Q.value = 3.2;

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.32);
    osc2.stop(now + 0.32);

    if (this.noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 2400;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(vol * 0.28, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      noise.connect(hp);
      hp.connect(ng);
      ng.connect(this.ctx.destination);
      noise.start(now);
      noise.stop(now + 0.15);
    }
  }

  public playExplosionSfx() {
    if (!this.ctx || gameRuntime.audio.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const vol = Math.max(0.06, gameRuntime.audio.volume * 0.32);

    // Industrial sub-bass drop
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(150, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.36);
    subGain.gain.setValueAtTime(vol, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    sub.connect(subGain);
    subGain.connect(this.ctx.destination);
    sub.start(now);
    sub.stop(now + 0.42);

    if (this.noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'lowpass';
      bp.frequency.setValueAtTime(1800, now);
      bp.frequency.exponentialRampToValueAtTime(220, now + 0.34);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(vol * 0.65, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      noise.connect(bp);
      bp.connect(ng);
      ng.connect(this.ctx.destination);
      noise.start(now);
      noise.stop(now + 0.38);
    }
  }

  public playLaneSfx() {
    if (!this.ctx || gameRuntime.audio.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(720, now + 0.06);
    gain.gain.setValueAtTime(gameRuntime.audio.volume * 0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playJumpSfx() {
    if (!this.ctx || gameRuntime.audio.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.16);
    gain.gain.setValueAtTime(gameRuntime.audio.volume * 0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
  }
}

export const audioEngine = new CyberAudioEngine();
