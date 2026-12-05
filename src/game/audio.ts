const AUDIO_PREFS_KEY = 'bounce_back_audio_v1';

interface AudioPrefs {
  muted: boolean;
  volume: number;
}

export interface AmbienceState {
  active: boolean;
  rainIntensity: number;
  trafficDensity: number;
  isRural: boolean;
}

/**
 * Procedural Web Audio synthesizer + layered ambient soundscape for Bosta Dour.
 * AudioContext initializes lazily on first user gesture (HTML5 Web export safe).
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private volume = 0.85;
  private lastCueMs: Record<string, number> = {};

  private noiseBuffer: AudioBuffer | null = null;
  private ambienceGain: GainNode | null = null;
  private urbanGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private urbanSrc: AudioBufferSourceNode | null = null;
  private rainSrc: AudioBufferSourceNode | null = null;
  private lastAmbienceUpdateMs = -99999;

  constructor() {
    this.loadPrefs();
  }

  private loadPrefs(): void {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      const raw = window.localStorage.getItem(AUDIO_PREFS_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<AudioPrefs>;
      if (typeof parsed.muted === 'boolean') this.muted = parsed.muted;
      if (
        typeof parsed.volume === 'number' &&
        Number.isFinite(parsed.volume) &&
        parsed.volume >= 0 &&
        parsed.volume <= 1
      ) {
        this.volume = parsed.volume;
      }
    } catch {
      // Ignore storage access errors
    }
  }

  private savePrefs(): void {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      window.localStorage.setItem(
        AUDIO_PREFS_KEY,
        JSON.stringify({ muted: this.muted, volume: this.volume })
      );
    } catch {
      // Ignore quota errors
    }
  }

  private ensureAmbienceGraph(): void {
    if (!this.ctx || this.ambienceGain || typeof this.ctx.createBuffer !== 'function') return;
    try {
      const sampleRate = this.ctx.sampleRate || 44100;
      const length = Math.floor(sampleRate * 2);
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      // Warm pink-filtered stochastic noise buffer (zero external audio files)
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.14) * 0.25));
      }
      this.noiseBuffer = buffer;

      const master = this.ctx.createGain();
      master.gain.setValueAtTime(0, this.ctx.currentTime);
      master.connect(this.ctx.destination);
      this.ambienceGain = master;

      const urbanFilter = this.ctx.createBiquadFilter();
      urbanFilter.type = 'lowpass';
      urbanFilter.frequency.setValueAtTime(340, this.ctx.currentTime);
      const uGain = this.ctx.createGain();
      uGain.gain.setValueAtTime(0, this.ctx.currentTime);
      const uSrc = this.ctx.createBufferSource();
      uSrc.buffer = this.noiseBuffer;
      uSrc.loop = true;
      uSrc.connect(urbanFilter);
      urbanFilter.connect(uGain);
      uGain.connect(master);
      uSrc.start();
      this.urbanGain = uGain;
      this.urbanSrc = uSrc;

      const rainFilter = this.ctx.createBiquadFilter();
      rainFilter.type = 'bandpass';
      rainFilter.frequency.setValueAtTime(1450, this.ctx.currentTime);
      rainFilter.Q.setValueAtTime(0.7, this.ctx.currentTime);
      const rGain = this.ctx.createGain();
      rGain.gain.setValueAtTime(0, this.ctx.currentTime);
      const rSrc = this.ctx.createBufferSource();
      rSrc.buffer = this.noiseBuffer;
      rSrc.loop = true;
      rSrc.connect(rainFilter);
      rainFilter.connect(rGain);
      rGain.connect(master);
      rSrc.start();
      this.rainGain = rGain;
      this.rainSrc = rSrc;
    } catch {
      // Ignore Web Audio setup failure in restricted environments
    }
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (this.ctx && this.ctx.state !== 'closed') {
      this.ensureAmbienceGraph();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    this.savePrefs();
    if (mute) this.silenceAmbience();
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    this.savePrefs();
    if (this.muted) this.silenceAmbience();
    return this.muted;
  }

  public getVolume(): number {
    return this.volume;
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    this.savePrefs();
    if (this.volume <= 0.001) this.silenceAmbience();
  }

  public silenceAmbience(): void {
    if (!this.ctx || !this.ambienceGain) return;
    const now = this.ctx.currentTime;
    this.ambienceGain.gain.setTargetAtTime(0, now, 0.08);
  }

  public updateAmbience(state: AmbienceState): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    this.ensureAmbienceGraph();
    if (!this.ambienceGain || !this.urbanGain || !this.rainGain) return;

    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (nowMs - this.lastAmbienceUpdateMs < 110) return;
    this.lastAmbienceUpdateMs = nowMs;

    const now = this.ctx.currentTime;
    if (!state.active || this.muted || this.volume <= 0.001) {
      this.ambienceGain.gain.setTargetAtTime(0, now, 0.1);
      return;
    }

    const densityFactor = Math.max(0.25, Math.min(1.25, state.trafficDensity));
    const urbanLevel = (state.isRural ? 0.014 : 0.034) * densityFactor;
    const rainLevel = Math.max(0, Math.min(1, state.rainIntensity)) * 0.055;

    this.ambienceGain.gain.setTargetAtTime(this.volume, now, 0.15);
    this.urbanGain.gain.setTargetAtTime(urbanLevel, now, 0.25);
    this.rainGain.gain.setTargetAtTime(rainLevel, now, 0.25);

    // Subtle background street chime / distant horn in crowded urban corridors
    if (!state.isRural && state.trafficDensity >= 1.1 && this.canTriggerCue('ambient_street', 6800)) {
      const pan = Math.random() < 0.5 ? -0.65 : 0.65;
      this.playTone(540, 525, 0.05, 'triangle', 0.022, 0, pan);
    }
  }

  public disposeAmbience(): void {
    try {
      this.urbanSrc?.stop();
      this.rainSrc?.stop();
      this.urbanSrc?.disconnect();
      this.rainSrc?.disconnect();
      this.urbanGain?.disconnect();
      this.rainGain?.disconnect();
      this.ambienceGain?.disconnect();
    } catch {
      // Ignore cleanup errors
    }
    this.urbanSrc = null;
    this.rainSrc = null;
    this.urbanGain = null;
    this.rainGain = null;
    this.ambienceGain = null;
    this.noiseBuffer = null;
  }

  private canTriggerCue(key: string, minIntervalMs = 1200): boolean {
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const prev = this.lastCueMs[key] ?? -99999;
    if (nowMs - prev < minIntervalMs) return false;
    this.lastCueMs[key] = nowMs;
    return true;
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    gainPeak: number,
    delay = 0,
    pan = 0
  ): void {
    if (this.muted || this.volume <= 0.001 || !this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);

    const scaledPeak = Math.max(0.0002, gainPeak * this.volume);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(scaledPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    if (Math.abs(pan) > 0.05 && typeof this.ctx.createStereoPanner === 'function') {
      const panner = this.ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, pan)), now);
      gain.connect(panner);
      panner.connect(this.ctx.destination);
    } else {
      gain.connect(this.ctx.destination);
    }
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playHop(high = false): void {
    const jitter = 0.94 + Math.random() * 0.12;
    if (high) {
      this.playTone(230 * jitter, 520 * jitter, 0.14, 'triangle', 0.14);
    } else {
      this.playTone(170 * jitter, 270 * jitter, 0.08, 'sine', 0.07);
    }
  }

  public playLaneSwitch(): void {
    const jitter = 0.95 + Math.random() * 0.1;
    this.playTone(320 * jitter, 420 * jitter, 0.06, 'sine', 0.06);
  }

  public playCoin(): void {
    const jitter = 0.96 + Math.random() * 0.08;
    this.playTone(740 * jitter, 1180 * jitter, 0.09, 'sine', 0.11);
    this.playTone(1180 * jitter, 1480 * jitter, 0.11, 'sine', 0.08, 0.045);
  }

  public playHistoricalCoin(): void {
    const notes = [587.33, 739.99, 880.0, 1174.66];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 1.015, 0.17, 'triangle', 0.13, idx * 0.06);
    });
  }

  public playDouble2X(): void {
    this.playTone(440, 880, 0.12, 'triangle', 0.13, 0);
    this.playTone(659.25, 1318.5, 0.16, 'sine', 0.12, 0.06);
  }

  public playMagnet(): void {
    this.playTone(280, 560, 0.14, 'sine', 0.12, 0);
    this.playTone(420, 840, 0.15, 'triangle', 0.1, 0.05);
  }

  public playPlatinumBadge(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 1.02, 0.24, 'triangle', 0.15, idx * 0.075);
    });
  }

  public playStumble(): void {
    this.playTone(180, 68, 0.2, 'sawtooth', 0.14);
    this.playTone(120, 55, 0.18, 'triangle', 0.12, 0.03);
  }

  public playCrash(): void {
    this.playTone(190, 42, 0.34, 'sawtooth', 0.22);
    this.playTone(130, 35, 0.36, 'square', 0.12, 0.04);
  }

  public playLandmark(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 1.02, 0.16, 'triangle', 0.13, idx * 0.07);
    });
  }

  public playRevive(): void {
    const notes = [392.0, 523.25, 659.25, 783.99];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 1.04, 0.14, 'sine', 0.14, idx * 0.055);
    });
  }

  public playVictory(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 1.01, 0.22, 'triangle', 0.15, idx * 0.08);
    });
  }

  public playUiClick(): void {
    const jitter = 0.96 + Math.random() * 0.08;
    this.playTone(460 * jitter, 620 * jitter, 0.045, 'triangle', 0.055);
  }

  public playStartRally(): void {
    const notes = [392.0, 523.25, 659.25];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 1.03, 0.11, 'triangle', 0.11, idx * 0.048);
    });
  }

  public playDodge(perfect = false): void {
    const jitter = 0.96 + Math.random() * 0.08;
    if (perfect) {
      this.playTone(540 * jitter, 880 * jitter, 0.1, 'triangle', 0.11, 0);
      this.playTone(880 * jitter, 1180 * jitter, 0.09, 'sine', 0.09, 0.035);
    } else {
      this.playTone(420 * jitter, 610 * jitter, 0.07, 'sine', 0.075);
    }
  }

  public playFastFall(): void {
    const jitter = 0.95 + Math.random() * 0.1;
    this.playTone(460 * jitter, 165 * jitter, 0.1, 'triangle', 0.1);
  }

  public playCombo(comboCount: number): void {
    const step = Math.min(10, Math.max(0, comboCount - 1));
    const base = 440 * Math.pow(1.06, step);
    this.playTone(base, base * 1.25, 0.095, 'triangle', 0.1);
    if (comboCount >= 5) {
      this.playTone(base * 1.5, base * 1.75, 0.11, 'sine', 0.08, 0.045);
    }
  }

  public playEventWarning(): void {
    this.playTone(620, 620, 0.075, 'triangle', 0.095, 0);
    this.playTone(820, 820, 0.09, 'triangle', 0.105, 0.095);
  }

  public playTrafficHorn(heavy = false, pan = 0): void {
    if (heavy) {
      this.playTone(215, 210, 0.14, 'sawtooth', 0.075, 0, pan);
      this.playTone(270, 266, 0.14, 'sawtooth', 0.065, 0.02, pan);
    } else {
      this.playTone(580, 565, 0.07, 'triangle', 0.07, 0, pan);
      this.playTone(580, 565, 0.07, 'triangle', 0.065, 0.09, pan);
    }
  }

  public playRickshawBell(pan = 0): void {
    if (!this.canTriggerCue('rickshaw', 1100)) return;
    this.playTone(1680, 1610, 0.065, 'sine', 0.065, 0, pan);
    this.playTone(1960, 1890, 0.075, 'triangle', 0.055, 0.075, pan);
  }

  public playCngSputter(pan = 0): void {
    if (!this.canTriggerCue('cng', 1350)) return;
    this.playTone(96, 134, 0.07, 'sawtooth', 0.055, 0, pan);
    this.playTone(112, 148, 0.08, 'sawtooth', 0.05, 0.085, pan);
  }

  public playMotoRev(pan = 0): void {
    if (!this.canTriggerCue('moto', 1350)) return;
    this.playTone(135, 315, 0.12, 'sawtooth', 0.06, 0, pan);
  }

  public playBusAirBrake(pan = 0): void {
    if (!this.canTriggerCue('bus', 1600)) return;
    this.playTone(192, 165, 0.16, 'sawtooth', 0.065, 0, pan);
    this.playTone(88, 52, 0.18, 'triangle', 0.06, 0.06, pan);
  }
}

export const soundEngine = new SoundEngine();
