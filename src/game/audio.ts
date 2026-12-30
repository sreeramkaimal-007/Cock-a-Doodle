// Synthesized Web Audio API sound engine for retro 8-bit / 16-bit platformer

interface ActiveMusicTrack {
  theme: string;
  gainNode: GainNode;
  intervalId: number | null;
  padOscillators: OscillatorNode[];
  padGain: GainNode | null;
  cleanupTimeout: number | null;
  stopped: boolean;
}

class AudioManager {
  private static readonly BASE_SFX_GAIN = 0.78;
  private static readonly BASE_MUSIC_GAIN = 0.36;

  private ctx: AudioContext | null = null;
  private soundEnabled = true;
  private musicEnabled = true;
  private sfxVolume = 1;
  private musicVolume = 1;
  private activeTrack: ActiveMusicTrack | null = null;
  private fadingTracks: Set<ActiveMusicTrack> = new Set();
  private currentMusicTheme: string | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicFilter: BiquadFilterNode | null = null;
  private sfxGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private unlocked = false;
  private introFanfareGain: GainNode | null = null;
  private introFanfareOscillators: AudioScheduledSourceNode[] = [];

  constructor() {
    this.attachMobileUnlockListeners();
  }

  private enableIOSPlaybackSession() {
    try {
      const nav = navigator as unknown as { audioSession?: { type: string } };
      if (nav && nav.audioSession && nav.audioSession.type !== 'playback') {
        nav.audioSession.type = 'playback';
      }
    } catch {
      // Ignore on browsers without navigator.audioSession
    }
  }

  private attachMobileUnlockListeners() {
    if (typeof window === 'undefined') return;
    const handleGesture = () => {
      this.unlock();
    };
    const events: Array<keyof WindowEventMap> = [
      'touchstart',
      'touchend',
      'pointerdown',
      'mousedown',
      'keydown',
      'click',
    ];
    events.forEach(evt => {
      window.addEventListener(evt, handleGesture, { capture: true, passive: true });
    });

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && this.ctx) {
        if (this.ctx.state !== 'running') {
          this.unlocked = false;
          this.ctx.resume().catch(() => {});
        }
      }
    });

    window.addEventListener('pageshow', () => {
      if (this.ctx && this.ctx.state !== 'running') {
        this.unlocked = false;
        this.ctx.resume().catch(() => {});
      }
    });
  }

  public unlock() {
    if (this.unlocked && this.ctx && this.ctx.state === 'running') {
      return;
    }
    this.enableIOSPlaybackSession();
    this.initContext();
    if (!this.ctx) return;

    const resumePromise =
      this.ctx.state !== 'running'
        ? this.ctx.resume().catch(() => {})
        : Promise.resolve();

    if (!this.unlocked) {
      try {
        const buffer = this.ctx.createBuffer(1, 1, 22050);
        const source = this.ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(this.ctx.destination);
        source.start(0);
      } catch {
        // Ignore silent-buffer unlock failures
      }
    }

    resumePromise.then(() => {
      if (!this.ctx) return;
      if (this.ctx.state === 'running') {
        this.unlocked = true;
        if (this.musicEnabled && this.currentMusicTheme && !this.activeTrack) {
          this.playMusic(this.currentMusicTheme, 0.75);
        }
      }
    });
  }

  private getNoiseBuffer(): AudioBuffer | null {
    if (!this.ctx) return null;
    if (!this.noiseBuffer) {
      const length = Math.floor(this.ctx.sampleRate * 0.5);
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }
    return this.noiseBuffer;
  }

  private playNoiseBurst(
    duration: number,
    filterFreq: number,
    filterType: BiquadFilterType,
    volume: number,
    target: AudioNode,
    delay = 0
  ) {
    if (!this.ctx || this.ctx.state === 'closed') return;
    const buffer = this.getNoiseBuffer();
    if (!buffer) return;
    try {
      const safeDuration = Math.max(0.01, duration);
      const now = this.ctx.currentTime + Math.max(0, delay);
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(Math.max(20, filterFreq), now);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(Math.max(0.001, volume), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + safeDuration);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(target);
      src.start(now);
      src.stop(now + safeDuration + 0.01);
    } catch {
      // Ignore transient WebAudio scheduling errors
    }
  }

  private initContext() {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      this.enableIOSPlaybackSession();
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.ctx.onstatechange = () => {
        if (this.ctx && this.ctx.state === 'running') {
          this.unlocked = true;
        } else if (this.ctx && this.ctx.state !== 'running') {
          this.unlocked = false;
        }
      };

      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.knee.value = 18;
      compressor.ratio.value = 4;
      compressor.attack.value = 0.005;
      compressor.release.value = 0.14;
      compressor.connect(this.ctx.destination);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.88;
      this.masterGain.connect(compressor);

      // Warm music bus with subtle low-pass smoothing for rich non-harsh timber
      this.musicFilter = this.ctx.createBiquadFilter();
      this.musicFilter.type = 'lowpass';
      this.musicFilter.frequency.value = 3400;
      this.musicFilter.Q.value = 0.6;
      this.musicFilter.connect(this.masterGain);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.getTargetMusicGain();
      this.musicGain.connect(this.musicFilter);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.getTargetSfxGain();
      this.sfxGain.connect(this.masterGain);
    }
    if (this.ctx.state !== 'running') {
      this.ctx.resume().catch(() => {});
    }
  }

  private clampVolume(volume: number): number {
    if (typeof volume !== 'number' || !Number.isFinite(volume)) return 1;
    return Math.max(0, Math.min(1, volume));
  }

  private getTargetSfxGain(): number {
    return this.soundEnabled ? AudioManager.BASE_SFX_GAIN * this.sfxVolume : 0;
  }

  private getTargetMusicGain(): number {
    return this.musicEnabled ? AudioManager.BASE_MUSIC_GAIN * this.musicVolume : 0;
  }

  public setSoundEnabled(enabled: boolean, shouldUnlock = true) {
    this.soundEnabled = enabled;
    if (enabled && shouldUnlock) this.unlock();
    if (this.sfxGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.sfxGain.gain.cancelScheduledValues(now);
      this.sfxGain.gain.setValueAtTime(this.sfxGain.gain.value, now);
      this.sfxGain.gain.linearRampToValueAtTime(this.getTargetSfxGain(), now + 0.04);
    } else if (this.sfxGain) {
      this.sfxGain.gain.value = this.getTargetSfxGain();
    }
  }

  public setMusicEnabled(enabled: boolean, shouldUnlock = true) {
    const wasEnabled = this.musicEnabled;
    this.musicEnabled = enabled;
    if (enabled && shouldUnlock) this.unlock();
    if (this.musicGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.setValueAtTime(this.musicGain.gain.value, now);
      this.musicGain.gain.linearRampToValueAtTime(this.getTargetMusicGain(), now + 0.12);
    } else if (this.musicGain) {
      this.musicGain.gain.value = this.getTargetMusicGain();
    }
    if (!enabled) {
      this.stopMusic(0.18, true);
    } else if (!wasEnabled && this.currentMusicTheme) {
      this.playMusic(this.currentMusicTheme, 0.8);
    } else if (this.currentMusicTheme && !this.activeTrack && this.ctx?.state === 'running') {
      this.playMusic(this.currentMusicTheme, 0.8);
    }
  }

  public setSfxVolume(volume: number) {
    this.sfxVolume = this.clampVolume(volume);
    if (this.sfxGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.sfxGain.gain.cancelScheduledValues(now);
      this.sfxGain.gain.setValueAtTime(this.sfxGain.gain.value, now);
      this.sfxGain.gain.linearRampToValueAtTime(this.getTargetSfxGain(), now + 0.04);
    } else if (this.sfxGain) {
      this.sfxGain.gain.value = this.getTargetSfxGain();
    }
  }

  public setMusicVolume(volume: number) {
    this.musicVolume = this.clampVolume(volume);
    if (this.musicGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.setValueAtTime(this.musicGain.gain.value, now);
      this.musicGain.gain.linearRampToValueAtTime(this.getTargetMusicGain(), now + 0.06);
    } else if (this.musicGain) {
      this.musicGain.gain.value = this.getTargetMusicGain();
    }
  }

  public getSfxVolume(): number {
    return this.sfxVolume;
  }

  public getMusicVolume(): number {
    return this.musicVolume;
  }

  public isSoundEnabled(): boolean {
    return this.soundEnabled;
  }

  public isMusicEnabled(): boolean {
    return this.musicEnabled;
  }

  public isContextRunning(): boolean {
    return Boolean(this.ctx && this.ctx.state === 'running');
  }

  // --- Sound Effects (Layered Organic + Retro Synthesis) ---

  public playJump(isBig = false) {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    // Soft feather wing-flutter transient
    this.playNoiseBurst(0.085, isBig ? 1400 : 1900, 'bandpass', 0.16, this.sfxGain);

    // Crisp upward avian spring tone
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    const startFreq = isBig ? 250 : 340;
    const endFreq = isBig ? 580 : 820;

    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.13);

    gain.gain.setValueAtTime(0.36, now);
    gain.gain.exponentialRampToValueAtTime(0.008, now + 0.16);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playCoin() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    // Sparkling golden pellet-coin chime (rich B5 -> E6 bell + crisp metallic shimmer)
    const tones = [
      { freq: 987.77, delay: 0, dur: 0.14, vol: 0.22, type: 'triangle' as OscillatorType },
      { freq: 1318.51, delay: 0.055, dur: 0.26, vol: 0.25, type: 'sine' as OscillatorType },
      { freq: 1975.53, delay: 0.06, dur: 0.18, vol: 0.11, type: 'triangle' as OscillatorType },
      { freq: 2637.02, delay: 0.075, dur: 0.22, vol: 0.09, type: 'sine' as OscillatorType },
    ];
    tones.forEach(t => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = t.type;
      osc.frequency.setValueAtTime(t.freq, now + t.delay);
      gain.gain.setValueAtTime(t.vol, now + t.delay);
      gain.gain.exponentialRampToValueAtTime(0.003, now + t.delay + t.dur);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now + t.delay);
      osc.stop(now + t.delay + t.dur + 0.01);
    });
  }

  public playAttack(
    isIronSword = false,
    stage: 'egg' | 'baby' | 'juvenile' | 'teen' | 'adult' = 'baby'
  ) {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    const jitter = 0.94 + Math.random() * 0.12;

    if (isIronSword) {
      // Realistic forged iron sword swing: layered air shear + cold steel ring + hilt leather shift
      this.playNoiseBurst(0.14, 1750 * jitter, 'bandpass', 0.28, this.sfxGain, 0);
      this.playNoiseBurst(0.09, 3400 * jitter, 'highpass', 0.18, this.sfxGain, 0.015);

      const steelHarmonics = [
        { f1: 1180 * jitter, f2: 860 * jitter, dur: 0.17, vol: 0.18, type: 'triangle' as OscillatorType },
        { f1: 2640 * jitter, f2: 2120 * jitter, dur: 0.13, vol: 0.11, type: 'sine' as OscillatorType },
        { f1: 4180 * jitter, f2: 3650 * jitter, dur: 0.09, vol: 0.06, type: 'sine' as OscillatorType },
      ];
      steelHarmonics.forEach(h => {
        if (!this.ctx || !this.sfxGain) return;
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();
        osc.type = h.type;
        osc.frequency.setValueAtTime(h.f1, now + 0.01);
        osc.frequency.exponentialRampToValueAtTime(h.f2, now + 0.01 + h.dur);
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(h.f1, now + 0.01);
        filter.Q.value = 3.5;
        gain.gain.setValueAtTime(0.001, now + 0.01);
        gain.gain.linearRampToValueAtTime(h.vol, now + 0.018);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.01 + h.dur);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(now + 0.01);
        osc.stop(now + 0.025 + h.dur);
      });
      return;
    }

    const isBite = stage === 'teen' || stage === 'adult';
    if (isBite) {
      // Realistic fierce Teen/Adult Chicken BITE: sharp keratin jaw-clack + quick lunge breath + avian snap
      // 1. Fast lunge wind & ruffling feathers
      this.playNoiseBurst(0.075, 1350 * jitter, 'bandpass', 0.24, this.sfxGain, 0);
      // 2. Hard keratin upper/lower beak snap transient
      const snapOsc = this.ctx.createOscillator();
      const snapFilter = this.ctx.createBiquadFilter();
      const snapGain = this.ctx.createGain();
      snapOsc.type = 'triangle';
      snapOsc.frequency.setValueAtTime((stage === 'adult' ? 540 : 620) * jitter, now + 0.025);
      snapOsc.frequency.exponentialRampToValueAtTime(115, now + 0.085);
      snapFilter.type = 'bandpass';
      snapFilter.frequency.setValueAtTime(1250, now + 0.025);
      snapFilter.Q.value = 1.8;
      snapGain.gain.setValueAtTime(0.001, now + 0.025);
      snapGain.gain.linearRampToValueAtTime(0.42, now + 0.03);
      snapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
      snapOsc.connect(snapFilter);
      snapFilter.connect(snapGain);
      snapGain.connect(this.sfxGain);
      snapOsc.start(now + 0.025);
      snapOsc.stop(now + 0.105);

      // 3. Sharp toothless-beak crunch noise
      this.playNoiseBurst(0.05, 2900 * jitter, 'bandpass', 0.3, this.sfxGain, 0.028);

      // 4. Short aggressive avian throat bark
      const bark = this.ctx.createOscillator();
      const bFormant = this.ctx.createBiquadFilter();
      const bGain = this.ctx.createGain();
      bark.type = 'sawtooth';
      const baseF = (stage === 'adult' ? 320 : 390) * jitter;
      bark.frequency.setValueAtTime(baseF, now);
      bark.frequency.exponentialRampToValueAtTime(baseF * 1.45, now + 0.035);
      bark.frequency.exponentialRampToValueAtTime(baseF * 0.72, now + 0.11);
      bFormant.type = 'bandpass';
      bFormant.frequency.setValueAtTime(1150, now);
      bFormant.Q.value = 2.6;
      bGain.gain.setValueAtTime(0.001, now);
      bGain.gain.linearRampToValueAtTime(0.24, now + 0.015);
      bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      bark.connect(bFormant);
      bFormant.connect(bGain);
      bGain.connect(this.sfxGain);
      bark.start(now);
      bark.stop(now + 0.13);
    } else {
      // Realistic Baby/Juvenile Chicken PECK: crisp wooden-like beak knock + quick light flutter
      this.playNoiseBurst(0.045, 2300 * jitter, 'bandpass', 0.18, this.sfxGain, 0);

      // Crisp keratin beak tap
      const tap = this.ctx.createOscillator();
      const tFilter = this.ctx.createBiquadFilter();
      const tGain = this.ctx.createGain();
      tap.type = 'triangle';
      const tapStart = (stage === 'juvenile' ? 980 : 1280) * jitter;
      tap.frequency.setValueAtTime(tapStart, now + 0.012);
      tap.frequency.exponentialRampToValueAtTime(240, now + 0.055);
      tFilter.type = 'bandpass';
      tFilter.frequency.setValueAtTime(1900, now + 0.012);
      tFilter.Q.value = 2.4;
      tGain.gain.setValueAtTime(0.001, now + 0.012);
      tGain.gain.linearRampToValueAtTime(0.36, now + 0.016);
      tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.062);
      tap.connect(tFilter);
      tFilter.connect(tGain);
      tGain.connect(this.sfxGain);
      tap.start(now + 0.012);
      tap.stop(now + 0.07);

      // Tiny beak click impulse
      this.playNoiseBurst(0.025, 3800 * jitter, 'highpass', 0.22, this.sfxGain, 0.014);
    }
  }

  public playHurt() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    // Impact thud noise
    this.playNoiseBurst(0.12, 650, 'lowpass', 0.28, this.sfxGain);

    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(260, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.21);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(950, now);

    gain.gain.setValueAtTime(0.42, now);
    gain.gain.exponentialRampToValueAtTime(0.008, now + 0.22);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(now);
    osc.stop(now + 0.23);
  }

  public playEnemyDefeat() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    // Satisfying stomp punch + soft puff
    this.playNoiseBurst(0.09, 1200, 'bandpass', 0.22, this.sfxGain);

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(72, now + 0.16);
    gain.gain.setValueAtTime(0.42, now);
    gain.gain.exponentialRampToValueAtTime(0.008, now + 0.17);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.18);

    // Quick bright confirmation pop
    const pop = this.ctx.createOscillator();
    const popGain = this.ctx.createGain();
    pop.type = 'sine';
    pop.frequency.setValueAtTime(520, now + 0.05);
    pop.frequency.exponentialRampToValueAtTime(860, now + 0.14);
    popGain.gain.setValueAtTime(0.18, now + 0.05);
    popGain.gain.exponentialRampToValueAtTime(0.005, now + 0.15);
    pop.connect(popGain);
    popGain.connect(this.sfxGain);
    pop.start(now + 0.05);
    pop.stop(now + 0.16);
  }

  public playEggCrack() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    // Crisp organic eggshell snap
    this.playNoiseBurst(0.075, 2400, 'highpass', 0.28, this.sfxGain);
    this.playNoiseBurst(0.055, 1600, 'bandpass', 0.2, this.sfxGain, 0.04);

    // Cute baby chick peep follow-up
    setTimeout(() => {
      if (!this.ctx || !this.sfxGain || !this.soundEnabled) return;
      const t = this.ctx.currentTime;
      const chirp = this.ctx.createOscillator();
      const chirpGain = this.ctx.createGain();
      chirp.type = 'sine';
      chirp.frequency.setValueAtTime(1450, t);
      chirp.frequency.exponentialRampToValueAtTime(1950, t + 0.07);
      chirp.frequency.exponentialRampToValueAtTime(1600, t + 0.12);
      chirpGain.gain.setValueAtTime(0.24, t);
      chirpGain.gain.exponentialRampToValueAtTime(0.008, t + 0.13);
      chirp.connect(chirpGain);
      chirpGain.connect(this.sfxGain);
      chirp.start(t);
      chirp.stop(t + 0.14);
    }, 115);
  }

  public playChest() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    // Subtle wooden latch click + sparkling treasure arpeggio
    this.playNoiseBurst(0.05, 900, 'bandpass', 0.18, this.sfxGain);
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const noteTime = this.ctx.currentTime + idx * 0.08;

      osc.type = idx === notes.length - 1 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, noteTime);

      gain.gain.setValueAtTime(0.3, noteTime);
      gain.gain.exponentialRampToValueAtTime(0.008, noteTime + 0.26);

      osc.connect(gain);
      gain.connect(this.sfxGain);

      osc.start(noteTime);
      osc.stop(noteTime + 0.28);
    });
  }

  public playCheckpoint() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const notes = [440, 554.37, 659.25]; // A4, C#5, E5
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const noteTime = this.ctx.currentTime + idx * 0.08;

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, noteTime);

      gain.gain.setValueAtTime(0.3, noteTime);
      gain.gain.exponentialRampToValueAtTime(0.01, noteTime + 0.25);

      osc.connect(gain);
      gain.connect(this.sfxGain);

      osc.start(noteTime);
      osc.stop(noteTime + 0.25);
    });
  }

  public playCountdownBeep(count: number) {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    // Pitch rises as countdown nears 1: 3 -> 660Hz, 2 -> 770Hz, 1 -> 880Hz
    const freq = count === 1 ? 880 : (count === 2 ? 770 : 660);
    osc.type = 'square';
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.18);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playFightGong() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    // Resonant battle gong & brass explosion
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(1100, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.65);

    gain.gain.setValueAtTime(0.45, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.7);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(now);
    osc.stop(now + 0.7);
  }

  public playBadgeUnlock() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const notes = [349.23, 440.00, 523.25, 698.46, 880.00, 1046.50];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const noteTime = this.ctx.currentTime + idx * 0.085;

      osc.type = idx >= 4 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, noteTime);

      gain.gain.setValueAtTime(0.35, noteTime);
      gain.gain.exponentialRampToValueAtTime(0.001, noteTime + 0.35);

      osc.connect(gain);
      gain.connect(this.sfxGain);

      osc.start(noteTime);
      osc.stop(noteTime + 0.36);
    });
  }

  public playPowerUp() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const notes = [523.25, 659.25, 783.99, 1046.50, 1318.51]; // C5, E5, G5, C6, E6
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const noteTime = this.ctx.currentTime + idx * 0.07;

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, noteTime);

      gain.gain.setValueAtTime(0.32, noteTime);
      gain.gain.exponentialRampToValueAtTime(0.001, noteTime + 0.28);

      osc.connect(gain);
      gain.connect(this.sfxGain);

      osc.start(noteTime);
      osc.stop(noteTime + 0.3);
    });
  }

  public playVolcanoWarning() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.linearRampToValueAtTime(140, now + 0.2);

    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.2);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playRockSmash() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(40, now + 0.24);

    gain.gain.setValueAtTime(0.45, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.24);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(now);
    osc.stop(now + 0.24);
  }

  public playVolcanoEruption() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(45, now + 0.4);

    gain.gain.setValueAtTime(0.45, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.45);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(now);
    osc.stop(now + 0.45);
  }

  public playBoulderRumble() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(80, now);
    osc.frequency.linearRampToValueAtTime(60, now + 0.3);

    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(now);
    osc.stop(now + 0.3);
  }

  public playLightning() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(750, now);
    osc.frequency.exponentialRampToValueAtTime(60, now + 0.35);

    gain.gain.setValueAtTime(0.6, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.4);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(now);
    osc.stop(now + 0.4);
  }

  public playEvolution() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const notes = [392.00, 440.00, 523.25, 659.25, 783.99, 1046.50]; // G4, A4, C5, E5, G5, C6
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const noteTime = this.ctx.currentTime + idx * 0.12;

      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, noteTime);

      gain.gain.setValueAtTime(0.35, noteTime);
      gain.gain.exponentialRampToValueAtTime(0.01, noteTime + 0.3);

      osc.connect(gain);
      gain.connect(this.sfxGain);

      osc.start(noteTime);
      osc.stop(noteTime + 0.35);
    });
  }

  public playLevelClear() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const notes = [523.25, 659.25, 783.99, 1046.50, 1318.51];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const noteTime = this.ctx.currentTime + idx * 0.1;

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, noteTime);

      gain.gain.setValueAtTime(0.4, noteTime);
      gain.gain.exponentialRampToValueAtTime(0.01, noteTime + 0.28);

      osc.connect(gain);
      gain.connect(this.sfxGain);

      osc.start(noteTime);
      osc.stop(noteTime + 0.3);
    });
  }

  // --- Player Sound Effects ---

  public playFootstep(
    surface: 'grass' | 'wood' | 'snow' | 'stone' | 'jungle' | 'desert' | 'coast' | 'swamp' = 'grass',
    stage: 'egg' | 'baby' | 'juvenile' | 'teen' | 'adult' = 'baby'
  ) {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    const isLight = stage === 'egg' || stage === 'baby';
    const stagePitch = isLight ? 1.36 : stage === 'juvenile' ? 1.15 : stage === 'teen' ? 1.0 : 0.86;
    const weightGain = isLight ? 0.72 : stage === 'juvenile' ? 0.88 : stage === 'teen' ? 1.0 : 1.16;
    const jitter = 0.9 + Math.random() * 0.2;

    // Layer 1: Realistic ground-impact footpad / talon resonance
    const bodyOsc = this.ctx.createOscillator();
    const bodyFilter = this.ctx.createBiquadFilter();
    const bodyGain = this.ctx.createGain();
    bodyFilter.type = 'lowpass';

    let baseFreq = 160;
    let endFreq = 58;
    let dur = 0.052;
    let vol = 0.2 * weightGain;

    if (surface === 'wood') {
      // Hollow wooden plank resonance (two-part heel/toe knock)
      bodyOsc.type = 'triangle';
      baseFreq = 295;
      endFreq = 112;
      dur = 0.058;
      vol = 0.25 * weightGain;
      bodyFilter.frequency.setValueAtTime(1150, now);
      // Secondary plank resonance chamber overtone
      const plank = this.ctx.createOscillator();
      const pGain = this.ctx.createGain();
      plank.type = 'sine';
      plank.frequency.setValueAtTime(480 * stagePitch * jitter, now + 0.004);
      plank.frequency.exponentialRampToValueAtTime(210 * stagePitch, now + 0.045);
      pGain.gain.setValueAtTime(0.11 * weightGain, now + 0.004);
      pGain.gain.exponentialRampToValueAtTime(0.001, now + 0.048);
      plank.connect(pGain);
      pGain.connect(this.sfxGain);
      plank.start(now + 0.004);
      plank.stop(now + 0.052);
    } else if (surface === 'stone') {
      // Crisp chicken claw click on mineral rock
      bodyOsc.type = 'triangle';
      baseFreq = 520;
      endFreq = 185;
      dur = 0.036;
      vol = 0.22 * weightGain;
      bodyFilter.frequency.setValueAtTime(2600, now);
      // Distinct keratin-on-stone double tap (center toe + side toe)
      this.playNoiseBurst(0.016, 4200 * jitter, 'highpass', 0.16 * weightGain, this.sfxGain, 0);
      this.playNoiseBurst(0.014, 3400 * jitter, 'bandpass', 0.12 * weightGain, this.sfxGain, 0.018);
    } else if (surface === 'snow') {
      // Deep dry alpine snowpack compression
      bodyOsc.type = 'sine';
      baseFreq = 135;
      endFreq = 52;
      dur = 0.072;
      vol = 0.15 * weightGain;
      bodyFilter.frequency.setValueAtTime(600, now);
    } else if (surface === 'desert') {
      // Soft sinking sand thud
      bodyOsc.type = 'sine';
      baseFreq = 128;
      endFreq = 48;
      dur = 0.068;
      vol = 0.17 * weightGain;
      bodyFilter.frequency.setValueAtTime(520, now);
    } else if (surface === 'coast') {
      // Damp shoreline sand / weathered dock squelch-tap
      bodyOsc.type = 'triangle';
      baseFreq = 215;
      endFreq = 78;
      dur = 0.056;
      vol = 0.2 * weightGain;
      bodyFilter.frequency.setValueAtTime(1100, now);
    } else if (surface === 'swamp') {
      // Squelchy bayou peat & mossy mud bank
      bodyOsc.type = 'sine';
      baseFreq = 132;
      endFreq = 52;
      dur = 0.072;
      vol = 0.22 * weightGain;
      bodyFilter.frequency.setValueAtTime(640, now);
    } else if (surface === 'jungle') {
      // Damp humus & mossy forest floor
      bodyOsc.type = 'sine';
      baseFreq = 175;
      endFreq = 62;
      dur = 0.062;
      vol = 0.21 * weightGain;
      bodyFilter.frequency.setValueAtTime(780, now);
    } else {
      // Springy meadow turf
      bodyOsc.type = 'sine';
      baseFreq = 155;
      endFreq = 58;
      dur = 0.055;
      vol = 0.19 * weightGain;
      bodyFilter.frequency.setValueAtTime(840, now);
    }

    bodyOsc.frequency.setValueAtTime(baseFreq * stagePitch * jitter, now);
    bodyOsc.frequency.exponentialRampToValueAtTime(Math.max(32, endFreq * stagePitch), now + dur);

    bodyGain.gain.setValueAtTime(0.001, now);
    bodyGain.gain.linearRampToValueAtTime(vol, now + 0.004);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    bodyOsc.connect(bodyFilter);
    bodyFilter.connect(bodyGain);
    bodyGain.connect(this.sfxGain);
    bodyOsc.start(now);
    bodyOsc.stop(now + dur + 0.01);

    // Layer 2: Realistic granular micro-Foley texture (grass blades, snow crystals, sand grit, wet mud, pebbles)
    const noiseDur =
      surface === 'snow' ? 0.088 :
      surface === 'desert' ? 0.082 :
      surface === 'coast' ? 0.068 :
      surface === 'swamp' ? 0.078 :
      surface === 'jungle' ? 0.064 :
      surface === 'grass' ? 0.054 :
      0.036;
    const len = Math.floor(this.ctx.sampleRate * noiseDur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const t = i / len;
      if (surface === 'snow') {
        // Multi-crystal snow crunch envelope (two compression spikes)
        const crunch = Math.sin(t * Math.PI) * (0.55 + 0.45 * Math.abs(Math.sin(t * Math.PI * 5.5)));
        data[i] = (Math.random() * 2 - 1) * crunch;
      } else if (surface === 'desert') {
        // Fine sifting sand grains sliding under claws
        const env = Math.sin(Math.pow(t, 0.7) * Math.PI);
        data[i] = (Math.random() * 2 - 1) * env * (0.75 + 0.25 * Math.sin(t * 28));
      } else if (surface === 'coast' || surface === 'swamp') {
        // Damp wet sand/mud grit + slight mist fizz
        const env = Math.pow(1 - t, surface === 'swamp' ? 1.25 : 1.5);
        data[i] = (Math.random() * 2 - 1) * env * (0.7 + 0.3 * Math.sin(t * 22));
      } else if (surface === 'jungle' || surface === 'grass') {
        // Crisp leaf/blade swish with micro-snaps
        const env = Math.sin(t * Math.PI) * Math.pow(1 - t, 0.7);
        const grain = Math.random() > 0.94 ? 1.5 : 0.85;
        data[i] = (Math.random() * 2 - 1) * env * grain;
      } else {
        const env = Math.pow(1 - t, 2.2);
        data[i] = (Math.random() * 2 - 1) * env;
      }
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = surface === 'desert' ? 'highpass' : 'bandpass';
    const fCenter =
      surface === 'snow' ? 3200 :
      surface === 'desert' ? 2800 :
      surface === 'stone' ? 2550 :
      surface === 'coast' ? 1950 :
      surface === 'wood' ? 1320 :
      surface === 'jungle' ? 1850 : 1650;
    filter.frequency.setValueAtTime(fCenter * jitter, now);
    if (surface === 'snow' || surface === 'desert') {
      filter.frequency.exponentialRampToValueAtTime(fCenter * 0.65, now + noiseDur);
    }
    filter.Q.setValueAtTime(surface === 'snow' ? 1.2 : surface === 'grass' ? 1.6 : 1.9, now);

    const nGain = this.ctx.createGain();
    const nVol =
      surface === 'snow' ? 0.26 :
      surface === 'desert' ? 0.22 :
      surface === 'coast' ? 0.19 :
      surface === 'grass' || surface === 'jungle' ? 0.17 : 0.14;
    nGain.gain.setValueAtTime(nVol * weightGain, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + noiseDur);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.sfxGain);
    noise.start(now);
  }

  public playShieldBlock() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    // Heavy iron-rimmed shield impact thud + bronze resonance
    this.playNoiseBurst(0.08, 1800, 'bandpass', 0.34, this.sfxGain, 0);
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(680, now);
    osc1.frequency.exponentialRampToValueAtTime(290, now + 0.22);

    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(1420, now);
    osc2.frequency.exponentialRampToValueAtTime(980, now + 0.28);

    gain.gain.setValueAtTime(0.48, now);
    gain.gain.exponentialRampToValueAtTime(0.008, now + 0.3);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(this.sfxGain);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.31);
    osc2.stop(now + 0.31);
  }

  private lastBloodSfxTime = 0;

  /**
   * Wet liquid splatter & droplet squelch SFX for blood impacts (enemies, falcons, alien goo).
   * Throttled lightly so overlapping rain droplets never clip or overwhelm the mix.
   */
  public playBloodSplat(scale = 1.0, kind: 'red' | 'zlorp' | 'lizard' = 'red') {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (nowMs - this.lastBloodSfxTime < 65) return;
    this.lastBloodSfxTime = nowMs;

    const now = this.ctx.currentTime;
    const vol = Math.min(0.42, 0.22 + scale * 0.14);
    const isAlien = kind === 'zlorp' || kind === 'lizard';
    const splashFreq = isAlien ? 1480 + Math.random() * 420 : 880 + Math.random() * 340;

    // 1. Wet splash noise burst
    this.playNoiseBurst(0.075, splashFreq, 'bandpass', vol * 0.72, this.sfxGain, 0);
    // 2. Trailing tiny droplet fizz
    this.playNoiseBurst(0.05, splashFreq * 1.9, 'highpass', vol * 0.32, this.sfxGain, 0.032);

    // 3. Soft fleshy squelch drop tone
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = isAlien ? 'sawtooth' : 'sine';
    const startF = isAlien ? 320 + Math.random() * 90 : 210 + Math.random() * 65;
    osc.frequency.setValueAtTime(startF, now);
    osc.frequency.exponentialRampToValueAtTime(isAlien ? 95 : 58, now + 0.095);
    gain.gain.setValueAtTime(vol * (isAlien ? 0.26 : 0.45), now);
    gain.gain.exponentialRampToValueAtTime(0.005, now + 0.105);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.115);

    // 4. Tiny secondary liquid plop bubble
    const plop = this.ctx.createOscillator();
    const plopGain = this.ctx.createGain();
    plop.type = 'sine';
    const pFreq = isAlien ? 520 + Math.random() * 140 : 390 + Math.random() * 120;
    plop.frequency.setValueAtTime(pFreq, now + 0.045);
    plop.frequency.exponentialRampToValueAtTime(pFreq * 1.55, now + 0.082);
    plopGain.gain.setValueAtTime(vol * 0.22, now + 0.045);
    plopGain.gain.exponentialRampToValueAtTime(0.004, now + 0.09);
    plop.connect(plopGain);
    plopGain.connect(this.sfxGain);
    plop.start(now + 0.045);
    plop.stop(now + 0.1);
  }

  /**
   * Subtle wet blood droplet plink when small airborne falcon blood rain drops land on surfaces.
   */
  public playBloodDrip(scale = 0.5) {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (nowMs - this.lastBloodSfxTime < 90) return;
    this.lastBloodSfxTime = nowMs;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const baseFreq = 460 + Math.random() * 220;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.48, now + 0.048);
    gain.gain.setValueAtTime(Math.min(0.14, 0.06 + scale * 0.08), now);
    gain.gain.exponentialRampToValueAtTime(0.003, now + 0.058);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  public playChickenCluck() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    const jitter = 0.92 + Math.random() * 0.16;
    // Realistic organic two-formant barnyard hen/rooster cluck ("bawk!")
    const carrier = this.ctx.createOscillator();
    const f1 = this.ctx.createBiquadFilter();
    const f2 = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    carrier.type = 'sawtooth';
    carrier.frequency.setValueAtTime(340 * jitter, now);
    carrier.frequency.exponentialRampToValueAtTime(520 * jitter, now + 0.045);
    carrier.frequency.exponentialRampToValueAtTime(250 * jitter, now + 0.13);

    // Subtle vocal-cord flutter LFO
    const vibrato = this.ctx.createOscillator();
    const vGain = this.ctx.createGain();
    vibrato.frequency.setValueAtTime(38, now);
    vGain.gain.setValueAtTime(26, now);
    vibrato.connect(vGain);
    vGain.connect(carrier.frequency);
    vibrato.start(now);
    vibrato.stop(now + 0.15);

    // Formant shaping (throat + beak cavity)
    f1.type = 'bandpass';
    f1.frequency.setValueAtTime(980 * jitter, now);
    f1.frequency.exponentialRampToValueAtTime(1450 * jitter, now + 0.05);
    f1.frequency.exponentialRampToValueAtTime(760 * jitter, now + 0.13);
    f1.Q.value = 3.4;

    f2.type = 'peaking';
    f2.frequency.setValueAtTime(2150 * jitter, now);
    f2.gain.value = 6;
    f2.Q.value = 2.8;

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.34, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    carrier.connect(f1);
    f1.connect(f2);
    f2.connect(gain);
    gain.connect(this.sfxGain);

    carrier.start(now);
    carrier.stop(now + 0.15);

    // Subtle breathy beak click
    this.playNoiseBurst(0.035, 1900 * jitter, 'bandpass', 0.1, this.sfxGain, 0.008);
  }

  // --- Silkie Sam Merchant Voice & Speech Sound Effects ---
  public playSilkieSpeech(type: 'welcome' | 'again' | 'purchase' | 'talk' = 'talk') {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const baseTime = this.ctx.currentTime;

    // Pattern definitions for each speech dialogue
    let syllables: Array<{ freq: number; dur: number; type: OscillatorType; sweep?: number; delay: number }>;

    if (type === 'welcome') {
      // Cheerful 6-note friendly merchant chicken greeting: "hello welcome to the shop!"
      syllables = [
        { freq: 520, dur: 0.08, type: 'triangle', sweep: 640, delay: 0 },
        { freq: 660, dur: 0.07, type: 'sawtooth', sweep: 780, delay: 0.09 },
        { freq: 880, dur: 0.09, type: 'triangle', sweep: 980, delay: 0.17 },
        { freq: 740, dur: 0.08, type: 'sawtooth', sweep: 860, delay: 0.27 },
        { freq: 990, dur: 0.10, type: 'sine', sweep: 1180, delay: 0.36 },
        { freq: 1320, dur: 0.14, type: 'triangle', sweep: 1050, delay: 0.47 },
      ];
    } else if (type === 'again') {
      // Warm, quick 4-note recognition chatter: "hello again"
      syllables = [
        { freq: 580, dur: 0.08, type: 'triangle', sweep: 720, delay: 0 },
        { freq: 720, dur: 0.08, type: 'sawtooth', sweep: 880, delay: 0.09 },
        { freq: 960, dur: 0.11, type: 'triangle', sweep: 1200, delay: 0.19 },
        { freq: 880, dur: 0.14, type: 'sine', sweep: 820, delay: 0.31 },
      ];
    } else if (type === 'purchase') {
      // Delightful, overjoyed merchant cluck + coin chime flourish: "thanks for your purchase!"
      syllables = [
        { freq: 784, dur: 0.08, type: 'triangle', sweep: 940, delay: 0 },
        { freq: 987, dur: 0.09, type: 'sawtooth', sweep: 1170, delay: 0.09 },
        { freq: 1175, dur: 0.10, type: 'triangle', sweep: 1400, delay: 0.19 },
        { freq: 1568, dur: 0.16, type: 'sine', sweep: 1760, delay: 0.29 },
      ];

      // Add a sparkly merchant chime on purchase!
      const chimeNotes = [1046.5, 1318.5, 1567.98, 2093.0]; // C6, E6, G6, C7
      chimeNotes.forEach((cFreq, cIdx) => {
        if (!this.ctx || !this.sfxGain) return;
        const cOsc = this.ctx.createOscillator();
        const cGain = this.ctx.createGain();
        const cTime = baseTime + 0.12 + cIdx * 0.07;
        cOsc.type = 'sine';
        cOsc.frequency.setValueAtTime(cFreq, cTime);
        cGain.gain.setValueAtTime(0.2, cTime);
        cGain.gain.exponentialRampToValueAtTime(0.001, cTime + 0.24);
        cOsc.connect(cGain);
        cGain.connect(this.sfxGain);
        cOsc.start(cTime);
        cOsc.stop(cTime + 0.25);
      });
    } else {
      // General short speech chirp / syllable chatter
      syllables = [
        { freq: 640 + Math.random() * 200, dur: 0.07, type: 'triangle', sweep: 800, delay: 0 },
        { freq: 760 + Math.random() * 200, dur: 0.09, type: 'sawtooth', sweep: 600, delay: 0.08 },
      ];
    }

    // Play each vocalized speech syllable
    syllables.forEach(({ freq, dur, type: oscType, sweep, delay }) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = baseTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = oscType;
      osc.frequency.setValueAtTime(freq, t);
      if (sweep) {
        osc.frequency.exponentialRampToValueAtTime(sweep, t + dur);
      }

      // Soft friendly envelope with gentle attack and decay
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.26, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.005, t + dur);

      osc.connect(gain);
      gain.connect(this.sfxGain);

      osc.start(t);
      osc.stop(t + dur + 0.02);
    });
  }

  // Rapid speech typewriter chirp for individual letters/words
  public playSilkieSpeechChirp(pitchModifier: number = 0) {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    const baseFreq = 650 + (pitchModifier % 5) * 60;
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(baseFreq, t);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.3, t + 0.04);

    gain.gain.setValueAtTime(0.16, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.045);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(t);
    osc.stop(t + 0.05);
  }

  public playPlayerDeath() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const notes = [440, 392, 349.23, 293.66, 220, 146.83];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const t = this.ctx.currentTime + idx * 0.08;

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.4, t);
      gain.gain.exponentialRampToValueAtTime(0.01, t + 0.18);

      osc.connect(gain);
      gain.connect(this.sfxGain);

      osc.start(t);
      osc.stop(t + 0.2);
    });
  }

  // --- Realistic Multi-Layered Enemy & Boss Sound Effects ---

  // 1. FOX (High sharp vulpine yip-bark with formant throat filter & airy snarl)
  public playFoxBark() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    const jitter = 0.93 + Math.random() * 0.14;
    // Double short yip-bark realistic cadence
    [0, 0.14].forEach((offset, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = now + offset;
      const osc = this.ctx.createOscillator();
      const formant = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = 'sawtooth';
      const base = (idx === 0 ? 520 : 610) * jitter;
      osc.frequency.setValueAtTime(base, t);
      osc.frequency.exponentialRampToValueAtTime(base * 1.75, t + 0.038);
      osc.frequency.exponentialRampToValueAtTime(base * 0.62, t + 0.115);

      formant.type = 'bandpass';
      formant.frequency.setValueAtTime(1450 * jitter, t);
      formant.frequency.exponentialRampToValueAtTime(2200 * jitter, t + 0.04);
      formant.frequency.exponentialRampToValueAtTime(980, t + 0.12);
      formant.Q.value = 3.2;

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(idx === 0 ? 0.34 : 0.28, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.125);

      osc.connect(formant);
      formant.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.135);

      // Breathy snout puff
      this.playNoiseBurst(0.065, 2200 * jitter, 'bandpass', 0.14, this.sfxGain, offset);
    });
  }

  public playFoxHurt() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const formant = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(960, now);
    osc.frequency.exponentialRampToValueAtTime(1320, now + 0.04);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.21);

    formant.type = 'bandpass';
    formant.frequency.setValueAtTime(1850, now);
    formant.frequency.exponentialRampToValueAtTime(1100, now + 0.2);
    formant.Q.value = 3.8;

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.32, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    osc.connect(formant);
    formant.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.23);
    this.playNoiseBurst(0.08, 2500, 'bandpass', 0.12, this.sfxGain, 0);
  }

  // 2. WOLF (Resonant breathy timber-wolf howl, bone-snapping jaw bite, guttural whine)
  public playWolfHowl() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    const dur = 0.72;
    const osc = this.ctx.createOscillator();
    const sub = this.ctx.createOscillator();
    const formant = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    sub.type = 'triangle';
    osc.frequency.setValueAtTime(215, now);
    osc.frequency.exponentialRampToValueAtTime(465, now + 0.24);
    osc.frequency.linearRampToValueAtTime(435, now + 0.44);
    osc.frequency.exponentialRampToValueAtTime(260, now + dur);

    sub.frequency.setValueAtTime(108, now);
    sub.frequency.exponentialRampToValueAtTime(232, now + 0.24);
    sub.frequency.exponentialRampToValueAtTime(130, now + dur);

    // Subtle organic vocal vibrato
    const vib = this.ctx.createOscillator();
    const vGain = this.ctx.createGain();
    vib.frequency.setValueAtTime(5.4, now);
    vGain.gain.setValueAtTime(7, now);
    vib.connect(vGain);
    vGain.connect(osc.frequency);
    vib.start(now);
    vib.stop(now + dur + 0.05);

    formant.type = 'bandpass';
    formant.frequency.setValueAtTime(620, now);
    formant.frequency.linearRampToValueAtTime(1080, now + 0.26);
    formant.frequency.exponentialRampToValueAtTime(580, now + dur);
    formant.Q.value = 4.2;

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.32, now + 0.14);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.46);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc.connect(formant);
    sub.connect(formant);
    formant.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(now);
    sub.start(now);
    osc.stop(now + dur + 0.03);
    sub.stop(now + dur + 0.03);

    // Breathy wind resonance in howl
    this.playNoiseBurst(0.48, 920, 'bandpass', 0.08, this.sfxGain, 0.08);
  }

  public playWolfBite() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    // Canine teeth clack + throaty snarl
    this.playNoiseBurst(0.06, 2800, 'bandpass', 0.34, this.sfxGain, 0);
    this.playNoiseBurst(0.09, 900, 'lowpass', 0.28, this.sfxGain, 0.012);

    const snarl = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    snarl.type = 'sawtooth';
    snarl.frequency.setValueAtTime(195, now);
    snarl.frequency.exponentialRampToValueAtTime(72, now + 0.12);
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(680, now);
    filter.Q.value = 2.2;
    gain.gain.setValueAtTime(0.36, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    snarl.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    snarl.start(now);
    snarl.stop(now + 0.14);
  }

  public playWolfHurt() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(720, now + 0.06);
    osc.frequency.exponentialRampToValueAtTime(185, now + 0.24);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1250, now);
    filter.frequency.exponentialRampToValueAtTime(650, now + 0.22);
    filter.Q.value = 3.0;

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.36, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.26);
    this.playNoiseBurst(0.11, 1400, 'bandpass', 0.14, this.sfxGain, 0);
  }

  // 3. BEAR (Deep chest-cavity grizzly roar with vocal-fold growl modulation & ground-shaking slam)
  public playBearRoar() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    const dur = 0.62;
    // Layered vocal-fold growl + chest sub-bass + raspy breath air
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const formant = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc1.type = 'sawtooth';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(84, now);
    osc1.frequency.linearRampToValueAtTime(118, now + 0.16);
    osc1.frequency.exponentialRampToValueAtTime(48, now + dur);

    osc2.frequency.setValueAtTime(46, now);
    osc2.frequency.linearRampToValueAtTime(62, now + 0.18);
    osc2.frequency.exponentialRampToValueAtTime(34, now + dur);

    // Guttural growl roughness LFO (26 Hz throat rattle)
    const growl = this.ctx.createOscillator();
    const gDepth = this.ctx.createGain();
    growl.frequency.setValueAtTime(26, now);
    gDepth.gain.setValueAtTime(18, now);
    growl.connect(gDepth);
    gDepth.connect(osc1.frequency);
    growl.start(now);
    growl.stop(now + dur + 0.04);

    formant.type = 'bandpass';
    formant.frequency.setValueAtTime(420, now);
    formant.frequency.linearRampToValueAtTime(690, now + 0.18);
    formant.frequency.exponentialRampToValueAtTime(280, now + dur);
    formant.Q.value = 1.9;

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.5, now + 0.07);
    gain.gain.linearRampToValueAtTime(0.42, now + 0.34);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc1.connect(formant);
    osc2.connect(formant);
    formant.connect(gain);
    gain.connect(this.sfxGain);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + dur + 0.03);
    osc2.stop(now + dur + 0.03);

    // Raspy breath blast
    this.playNoiseBurst(0.45, 720, 'bandpass', 0.28, this.sfxGain, 0.04);
  }

  public playBearSlam() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    // Heavy seismic earth impact + scattered dirt/rock debris
    this.playNoiseBurst(0.24, 420, 'lowpass', 0.44, this.sfxGain, 0);
    this.playNoiseBurst(0.16, 1350, 'bandpass', 0.24, this.sfxGain, 0.02);

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.32);

    gain.gain.setValueAtTime(0.58, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.36);
  }

  public playBearHurt() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.linearRampToValueAtTime(175, now + 0.05);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.3);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(480, now);
    filter.Q.value = 2.0;

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.44, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.31);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.32);
    this.playNoiseBurst(0.16, 650, 'bandpass', 0.22, this.sfxGain, 0);
  }

  public playSnakeHiss() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    const duration = 0.38;
    const sampleRate = this.ctx.sampleRate;
    const bufferSize = Math.floor(sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, bufferSize, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const t = i / bufferSize;
      // Realistic pressurized serpentine breath envelope with subtle forked-tongue flutter
      const env = Math.sin(Math.pow(t, 0.55) * Math.PI);
      const flutter = 0.84 + 0.16 * Math.sin(t * Math.PI * 14);
      data[i] = (Math.random() * 2 - 1) * env * flutter;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    // Dual-bandpass sibilant hiss (real viper hiss peaks around 3.6kHz + 6.8kHz)
    const f1 = this.ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.frequency.setValueAtTime(3400, now);
    f1.frequency.exponentialRampToValueAtTime(5800, now + 0.14);
    f1.frequency.exponentialRampToValueAtTime(2900, now + duration);
    f1.Q.value = 3.4;

    const f2 = this.ctx.createBiquadFilter();
    f2.type = 'highpass';
    f2.frequency.setValueAtTime(2400, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.005, now);
    gain.gain.linearRampToValueAtTime(0.34, now + 0.045);
    gain.gain.exponentialRampToValueAtTime(0.004, now + duration);

    noise.connect(f1);
    f1.connect(f2);
    f2.connect(gain);
    gain.connect(this.sfxGain);

    noise.start(now);
    noise.stop(now + duration + 0.01);

    // Subtle dry tail-rattle / scale rustle undertone
    this.playNoiseBurst(0.14, 7200, 'highpass', 0.11, this.sfxGain, 0.04);
  }

  public playSnakeHurt() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    // Sharp defensive spit-hiss + scaly recoil thud
    this.playNoiseBurst(0.18, 4800, 'bandpass', 0.28, this.sfxGain, 0);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(360, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.14);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playPoisonTick() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    // Acidic wet bubble sizzle
    this.playNoiseBurst(0.11, 2600, 'bandpass', 0.16, this.sfxGain, 0);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(145, now + 0.14);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.005, now + 0.15);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  // 4. FARMER MINI-BOSS (Realistic gruff human barnyard voice formants, shin-peck yelp & iron pitchfork whoosh)
  public playFarmerSpeech(tone: 'gruff' | 'ouch' | 'rematch' | 'defeat' = 'gruff') {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    const patterns: Record<typeof tone, number[]> = {
      gruff: [118, 134, 108, 126],
      ouch: [195, 285, 165, 132],
      rematch: [110, 128, 148, 118, 138],
      defeat: [152, 132, 112, 92],
    };
    const notes = patterns[tone];
    notes.forEach((freq, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const formant = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      const t = now + i * 0.095;
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.linearRampToValueAtTime(freq * (tone === 'ouch' ? 1.16 : 0.9), t + 0.08);

      // Human vowel chest/mouth formant filter
      formant.type = 'bandpass';
      formant.frequency.setValueAtTime(tone === 'ouch' ? 920 : 540 + (i % 2) * 140, t);
      formant.Q.value = 3.2;

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.32, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.005, t + 0.088);

      osc.connect(formant);
      formant.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.095);
    });
  }

  public playFarmerHurt() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    // Human "OW!" grunt with formant sweep + boot scuff
    const osc = this.ctx.createOscillator();
    const formant = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(170, now);
    osc.frequency.exponentialRampToValueAtTime(265, now + 0.065);
    osc.frequency.exponentialRampToValueAtTime(112, now + 0.24);
    formant.type = 'bandpass';
    formant.frequency.setValueAtTime(780, now);
    formant.frequency.exponentialRampToValueAtTime(1180, now + 0.06);
    formant.frequency.exponentialRampToValueAtTime(520, now + 0.24);
    formant.Q.value = 3.0;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.38, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc.connect(formant);
    formant.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.26);
    this.playNoiseBurst(0.09, 1100, 'bandpass', 0.16, this.sfxGain, 0);
  }

  public playFarmerLunge() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    // Heavy wooden pitchfork haft thrust + iron tine air whoosh
    this.playNoiseBurst(0.18, 1250, 'bandpass', 0.32, this.sfxGain, 0);
    this.playNoiseBurst(0.11, 3100, 'highpass', 0.16, this.sfxGain, 0.03);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(290, now);
    osc.frequency.exponentialRampToValueAtTime(92, now + 0.17);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.005, now + 0.18);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  // --- Cockatrice Apex Boss Realistic Monstrous Avian-Reptilian Sound Effects ---

  public playBossDialogueVoice() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(72 + Math.random() * 38, now);
    osc.frequency.linearRampToValueAtTime(118 + Math.random() * 28, now + 0.045);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(480 + Math.random() * 160, now);
    filter.Q.value = 2.6;

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(now);
    osc.stop(now + 0.065);
  }

  public playCockatriceScreech() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    const dur = 0.62;
    // Terrifying realistic hybrid: raptor screech + reptilian hissing roar
    const raptor = this.ctx.createOscillator();
    const monsterSub = this.ctx.createOscillator();
    const formant = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    raptor.type = 'sawtooth';
    raptor.frequency.setValueAtTime(620, now);
    raptor.frequency.exponentialRampToValueAtTime(1480, now + 0.14);
    raptor.frequency.exponentialRampToValueAtTime(520, now + dur);

    monsterSub.type = 'sawtooth';
    monsterSub.frequency.setValueAtTime(135, now);
    monsterSub.frequency.linearRampToValueAtTime(175, now + 0.18);
    monsterSub.frequency.exponentialRampToValueAtTime(62, now + dur);

    // Harsh vocal rasp modulation
    const rasp = this.ctx.createOscillator();
    const rGain = this.ctx.createGain();
    rasp.frequency.setValueAtTime(48, now);
    rGain.gain.setValueAtTime(45, now);
    rasp.connect(rGain);
    rGain.connect(raptor.frequency);
    rasp.start(now);
    rasp.stop(now + dur + 0.04);

    formant.type = 'bandpass';
    formant.frequency.setValueAtTime(1650, now);
    formant.frequency.exponentialRampToValueAtTime(2600, now + 0.15);
    formant.frequency.exponentialRampToValueAtTime(980, now + dur);
    formant.Q.value = 2.4;

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.54, now + 0.045);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    raptor.connect(formant);
    monsterSub.connect(formant);
    formant.connect(gain);
    gain.connect(this.sfxGain);

    raptor.start(now);
    monsterSub.start(now);
    raptor.stop(now + dur + 0.03);
    monsterSub.stop(now + dur + 0.03);

    // Reptilian air-hiss blast layered with screech
    this.playNoiseBurst(0.46, 3600, 'bandpass', 0.28, this.sfxGain, 0.03);
  }

  public playCockatriceDeathCaw() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    const dur = 1.45;

    // Piercing loud giant-rooster/dragon death CAW!!
    const cawMain = this.ctx.createOscillator();
    const cawHarmonic = this.ctx.createOscillator();
    const cawSub = this.ctx.createOscillator();
    const formant = this.ctx.createBiquadFilter();
    const masterGain = this.ctx.createGain();

    cawMain.type = 'sawtooth';
    cawMain.frequency.setValueAtTime(1180, now);
    cawMain.frequency.exponentialRampToValueAtTime(1780, now + 0.16);
    cawMain.frequency.exponentialRampToValueAtTime(1420, now + 0.52);
    cawMain.frequency.exponentialRampToValueAtTime(340, now + dur);

    cawHarmonic.type = 'square';
    cawHarmonic.frequency.setValueAtTime(1760, now);
    cawHarmonic.frequency.exponentialRampToValueAtTime(2420, now + 0.16);
    cawHarmonic.frequency.exponentialRampToValueAtTime(510, now + dur);

    cawSub.type = 'sawtooth';
    cawSub.frequency.setValueAtTime(240, now);
    cawSub.frequency.exponentialRampToValueAtTime(320, now + 0.18);
    cawSub.frequency.exponentialRampToValueAtTime(72, now + dur);

    // Harsh avian-crow vocal rattle LFO
    const rattle = this.ctx.createOscillator();
    const rattleGain = this.ctx.createGain();
    rattle.frequency.setValueAtTime(42, now);
    rattle.frequency.linearRampToValueAtTime(24, now + dur);
    rattleGain.gain.setValueAtTime(95, now);
    rattle.connect(rattleGain);
    rattleGain.connect(cawMain.frequency);
    rattle.start(now);
    rattle.stop(now + dur + 0.05);

    formant.type = 'bandpass';
    formant.frequency.setValueAtTime(2200, now);
    formant.frequency.exponentialRampToValueAtTime(2900, now + 0.2);
    formant.frequency.exponentialRampToValueAtTime(860, now + dur);
    formant.Q.value = 1.9;

    masterGain.gain.setValueAtTime(0.001, now);
    masterGain.gain.linearRampToValueAtTime(0.88, now + 0.055);
    masterGain.gain.setValueAtTime(0.82, now + 0.45);
    masterGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    const harmGain = this.ctx.createGain();
    harmGain.gain.value = 0.42;

    cawMain.connect(formant);
    cawHarmonic.connect(harmGain);
    harmGain.connect(formant);
    cawSub.connect(formant);
    formant.connect(masterGain);
    masterGain.connect(this.sfxGain);

    cawMain.start(now);
    cawHarmonic.start(now);
    cawSub.start(now);
    cawMain.stop(now + dur + 0.04);
    cawHarmonic.stop(now + dur + 0.04);
    cawSub.stop(now + dur + 0.04);

    // Loud echoing screech-shatter noise blast
    this.playNoiseBurst(0.85, 2800, 'bandpass', 0.42, this.sfxGain, 0.04);
    this.playNoiseBurst(0.55, 1100, 'lowpass', 0.36, this.sfxGain, 0.18);
  }

  public playBossFireWindup() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    // Deep throat inhale + crackling ember buildup
    const dur = 0.64;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const t = i / len;
      const crackle = Math.random() > 0.96 ? 1.8 : 0.7;
      data[i] = (Math.random() * 2 - 1) * Math.pow(t, 1.2) * crackle;
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(320, now);
    filter.frequency.exponentialRampToValueAtTime(1850, now + dur);
    filter.Q.value = 1.6;
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.04, now);
    nGain.gain.linearRampToValueAtTime(0.38, now + dur * 0.85);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.sfxGain);
    noise.start(now);

    const osc = this.ctx.createOscillator();
    const oGain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(95, now);
    osc.frequency.exponentialRampToValueAtTime(260, now + dur);
    oGain.gain.setValueAtTime(0.05, now);
    oGain.gain.linearRampToValueAtTime(0.28, now + dur * 0.8);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(oGain);
    oGain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  public playBossFireShoot() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    // Realistic roaring flame jet whoosh + low ignition boom
    this.playNoiseBurst(0.42, 950, 'bandpass', 0.5, this.sfxGain, 0);
    this.playNoiseBurst(0.28, 2800, 'highpass', 0.24, this.sfxGain, 0.02);

    const boom = this.ctx.createOscillator();
    const bGain = this.ctx.createGain();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(155, now);
    boom.frequency.exponentialRampToValueAtTime(38, now + 0.34);
    bGain.gain.setValueAtTime(0.52, now);
    bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    boom.connect(bGain);
    bGain.connect(this.sfxGain);
    boom.start(now);
    boom.stop(now + 0.38);
  }

  public playBossBiteCrunch() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    // Colossal reptilian beak-jaw snap + shattering crunch
    this.playNoiseBurst(0.16, 2200, 'bandpass', 0.48, this.sfxGain, 0);
    this.playNoiseBurst(0.24, 520, 'lowpass', 0.45, this.sfxGain, 0.02);

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(240, now);
    osc1.frequency.exponentialRampToValueAtTime(42, now + 0.25);

    osc2.type = 'sawtooth';
    osc2.frequency.setValueAtTime(140, now);
    osc2.frequency.exponentialRampToValueAtTime(28, now + 0.28);

    gain.gain.setValueAtTime(0.55, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(this.sfxGain);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.31);
    osc2.stop(now + 0.31);
  }

  public playFireDeflect() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    // Metallic shield flame-parry ring + fire quench hiss
    this.playNoiseBurst(0.18, 3200, 'bandpass', 0.26, this.sfxGain, 0);
    const freqs = [1046.50, 1318.51, 1567.98, 2093.00];
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const t = now + idx * 0.04;

      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);

      gain.gain.setValueAtTime(0.36, t);
      gain.gain.exponentialRampToValueAtTime(0.005, t + 0.35);

      osc.connect(gain);
      gain.connect(this.sfxGain);

      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  public playBossStunKnockdown() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    // Heavy seismic crash + rock scatter + stunned ringing chime
    this.playNoiseBurst(0.32, 480, 'lowpass', 0.46, this.sfxGain, 0);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.42);
    gain.gain.setValueAtTime(0.6, now);
    gain.gain.exponentialRampToValueAtTime(0.005, now + 0.45);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.46);

    const starNotes = [1174.66, 1318.51, 1396.91, 1567.98, 1760.00];
    starNotes.forEach((n, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const sOsc = this.ctx.createOscillator();
      const sGain = this.ctx.createGain();
      const st = now + 0.2 + idx * 0.1;

      sOsc.type = 'triangle';
      sOsc.frequency.setValueAtTime(n, st);

      sGain.gain.setValueAtTime(0.22, st);
      sGain.gain.exponentialRampToValueAtTime(0.005, st + 0.2);

      sOsc.connect(sGain);
      sGain.connect(this.sfxGain);

      sOsc.start(st);
      sOsc.stop(st + 0.22);
    });
  }

  public playBossHit(hitNumber: number) {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    // Steel strike on armored scales + pained monster recoil
    this.playNoiseBurst(0.12, 2400, 'bandpass', 0.34, this.sfxGain, 0);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    const baseFreq = hitNumber === 1 ? 260 : (hitNumber === 2 ? 340 : 440);
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(82, now + 0.2);

    gain.gain.setValueAtTime(0.52, now);
    gain.gain.exponentialRampToValueAtTime(0.005, now + 0.22);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(now);
    osc.stop(now + 0.23);
  }

  public playBossDefeat() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const chords = [
      [261.63, 329.63, 392.00],
      [349.23, 440.00, 523.25],
      [392.00, 493.88, 587.33],
      [523.25, 659.25, 783.99, 1046.50]
    ];

    chords.forEach((chord, cIdx) => {
      const cTime = this.ctx!.currentTime + cIdx * 0.24;
      chord.forEach(freq => {
        if (!this.ctx || !this.sfxGain) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, cTime);

        gain.gain.setValueAtTime(0.3, cTime);
        gain.gain.exponentialRampToValueAtTime(0.005, cTime + 0.4);

        osc.connect(gain);
        gain.connect(this.sfxGain);

        osc.start(cTime);
        osc.stop(cTime + 0.45);
      });
    });
  }

  public playVictory() {
    this.playBossDefeat();
  }

  // --- Procedural Adventure & Dynamic Biome Ambient Music (Smooth Crossfade Engine) ---

  public getAmbientThemeForBiome(biome: string, hasCompletedGame = false): string {
    switch (biome) {
      case 'coop':
        return 'ambient_plains';
      case 'trail':
      case 'juvenile':
        return 'ambient_trail';
      case 'jungle':
        return 'ambient_jungle';
      case 'storm':
      case 'snowy':
        return 'ambient_arctic';
      case 'fields':
        return hasCompletedGame ? 'ambient_sanctuary' : 'ambient_volcanic';
      case 'desert':
        return 'ambient_desert';
      case 'coast':
        return 'ambient_coast';
      case 'swamp':
        return 'ambient_swamp';
      case 'roostria':
        return 'ambient_plains';
      case 'wasteland':
        return 'ambient_wasteland';
      default:
        return 'ambient_plains';
    }
  }

  public playBiomeAmbient(biome: string, hasCompletedGame = false, fadeDuration = 1.35) {
    const ambientTheme = this.getAmbientThemeForBiome(biome, hasCompletedGame);
    this.playMusic(ambientTheme, fadeDuration);
  }

  public getCurrentMusicTheme(): string | null {
    return this.currentMusicTheme;
  }

  private getFilterCutoffForTheme(theme: string): number {
    switch (theme) {
      case 'ambient_plains':
        return 2350;
      case 'ambient_trail':
        return 2550;
      case 'ambient_jungle':
        return 2050;
      case 'ambient_arctic':
        return 3200;
      case 'ambient_volcanic':
        return 1620;
      case 'ambient_sanctuary':
        return 3350;
      case 'ambient_desert':
        return 2400;
      case 'ambient_coast':
        return 3000;
      case 'ambient_swamp':
        return 1780;
      case 'ambient_wasteland':
        return 3150;
      case 'boss':
        return 4250;
      case 'reptilian_boss':
        return 4600;
      case 'menu_epic':
        return 3800;
      case 'victory':
        return 4050;
      default:
        return 3400;
    }
  }

  private disposeTrack(track: ActiveMusicTrack) {
    track.stopped = true;
    if (track.cleanupTimeout !== null) {
      clearTimeout(track.cleanupTimeout);
      track.cleanupTimeout = null;
    }
    if (track.intervalId !== null) {
      clearInterval(track.intervalId);
      track.intervalId = null;
    }
    track.padOscillators.forEach(osc => {
      try {
        osc.stop();
      } catch {
        // Already stopped
      }
      try {
        osc.disconnect();
      } catch {
        // Already disconnected
      }
    });
    track.padOscillators = [];
    if (track.padGain) {
      try {
        track.padGain.disconnect();
      } catch {
        // Ignore disconnect error
      }
      track.padGain = null;
    }
    try {
      track.gainNode.disconnect();
    } catch {
      // Ignore disconnect error
    }
    this.fadingTracks.delete(track);
  }

  private fadeOutTrack(track: ActiveMusicTrack, fadeDuration: number) {
    if (track.stopped) return;
    track.stopped = true;
    if (!this.ctx || fadeDuration <= 0.02) {
      this.disposeTrack(track);
      return;
    }

    const now = this.ctx.currentTime;
    const clampedFade = Math.max(0.08, fadeDuration);
    const currentGain = Math.max(0.0001, track.gainNode.gain.value);
    track.gainNode.gain.cancelScheduledValues(now);
    track.gainNode.gain.setValueAtTime(currentGain, now);
    track.gainNode.gain.linearRampToValueAtTime(0.0001, now + clampedFade);

    this.fadingTracks.add(track);
    if (track.cleanupTimeout !== null) {
      clearTimeout(track.cleanupTimeout);
    }
    track.cleanupTimeout = window.setTimeout(() => {
      this.disposeTrack(track);
    }, Math.ceil((clampedFade + 0.14) * 1000));
  }

  private attachAmbientPad(track: ActiveMusicTrack, theme: string) {
    if (!this.ctx) return;

    const padConfigs: Record<string, { freqs: number[]; types: OscillatorType[]; baseGain: number; lfoHz: number; lfoDepth: number }> = {
      ambient_plains: {
        freqs: [130.81, 196.0, 329.63],
        types: ['sine', 'sine', 'triangle'],
        baseGain: 0.068,
        lfoHz: 0.18,
        lfoDepth: 0.016,
      },
      ambient_trail: {
        freqs: [98.0, 146.83, 246.94],
        types: ['sine', 'triangle', 'sine'],
        baseGain: 0.062,
        lfoHz: 0.22,
        lfoDepth: 0.015,
      },
      ambient_jungle: {
        freqs: [146.83, 220.0, 174.61],
        types: ['sine', 'sine', 'triangle'],
        baseGain: 0.066,
        lfoHz: 0.15,
        lfoDepth: 0.018,
      },
      ambient_arctic: {
        freqs: [220.0, 329.63, 523.25],
        types: ['sine', 'sine', 'sine'],
        baseGain: 0.052,
        lfoHz: 0.13,
        lfoDepth: 0.014,
      },
      ambient_volcanic: {
        freqs: [73.42, 110.0, 174.61],
        types: ['triangle', 'sine', 'sine'],
        baseGain: 0.088,
        lfoHz: 0.1,
        lfoDepth: 0.022,
      },
      ambient_sanctuary: {
        freqs: [174.61, 261.63, 440.0],
        types: ['sine', 'sine', 'triangle'],
        baseGain: 0.064,
        lfoHz: 0.16,
        lfoDepth: 0.016,
      },
      ambient_desert: {
        freqs: [146.83, 220.0, 293.66],
        types: ['triangle', 'sine', 'sine'],
        baseGain: 0.068,
        lfoHz: 0.14,
        lfoDepth: 0.02,
      },
      ambient_coast: {
        freqs: [130.81, 196.0, 293.66],
        types: ['sine', 'sine', 'triangle'],
        baseGain: 0.064,
        lfoHz: 0.21,
        lfoDepth: 0.022,
      },
      ambient_wasteland: {
        freqs: [110.0, 164.81, 246.94],
        types: ['triangle', 'sine', 'sine'],
        baseGain: 0.068,
        lfoHz: 0.14,
        lfoDepth: 0.021,
      },
    };

    const cfg = padConfigs[theme];
    if (!cfg) return;

    const now = this.ctx.currentTime;
    const padGain = this.ctx.createGain();
    padGain.gain.setValueAtTime(cfg.baseGain, now);
    padGain.connect(track.gainNode);
    track.padGain = padGain;

    // Slow breathing LFO so the ambient harmonic bed gently swells like living wind/air
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(cfg.lfoHz, now);
    lfoGain.gain.setValueAtTime(cfg.lfoDepth, now);
    lfo.connect(lfoGain);
    lfoGain.connect(padGain.gain);
    lfo.start(now);
    track.padOscillators.push(lfo);

    cfg.freqs.forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const voiceGain = this.ctx.createGain();
      osc.type = cfg.types[idx] || 'sine';
      // Subtle organic detune on upper voices for lush warm chorus shimmer
      osc.frequency.setValueAtTime(freq, now);
      if (idx > 0) {
        osc.detune.setValueAtTime(idx === 1 ? -4.5 : 5.5, now);
      }
      voiceGain.gain.setValueAtTime(idx === 0 ? 0.52 : idx === 1 ? 0.34 : 0.22, now);
      osc.connect(voiceGain);
      voiceGain.connect(padGain);
      osc.start(now);
      track.padOscillators.push(osc);
    });
  }

  public playMusic(theme: string, fadeDuration = 1.05) {
    // Gracefully upgrade any legacy 'waiting' request into the sunlit plains ambient track
    const resolvedTheme = theme === 'waiting' ? 'ambient_plains' : theme;

    if (this.activeTrack && this.activeTrack.theme === resolvedTheme && !this.activeTrack.stopped) {
      return;
    }
    this.currentMusicTheme = resolvedTheme;
    if (!this.musicEnabled) {
      if (this.activeTrack) {
        this.fadeOutTrack(this.activeTrack, 0.2);
        this.activeTrack = null;
      }
      return;
    }
    this.initContext();
    if (!this.ctx || !this.musicGain) return;

    const now = this.ctx.currentTime;
    const isAmbient = resolvedTheme.startsWith('ambient_');
    const effectiveFade = this.activeTrack ? Math.max(0.25, fadeDuration) : Math.max(0.18, fadeDuration * 0.75);

    // Smoothly crossfade out previous track instead of cutting abruptly
    if (this.activeTrack) {
      this.fadeOutTrack(this.activeTrack, effectiveFade);
      this.activeTrack = null;
    }

    // Smoothly glide the master music filter frequency to match the biome/track mood
    if (this.musicFilter) {
      const targetCutoff = this.getFilterCutoffForTheme(resolvedTheme);
      this.musicFilter.frequency.cancelScheduledValues(now);
      this.musicFilter.frequency.setValueAtTime(this.musicFilter.frequency.value, now);
      this.musicFilter.frequency.linearRampToValueAtTime(targetCutoff, now + effectiveFade);
    }

    // Dedicated per-track GainNode bus for click-free crossfade
    const trackGain = this.ctx.createGain();
    trackGain.gain.setValueAtTime(0.0001, now);
    trackGain.gain.linearRampToValueAtTime(1.0, now + effectiveFade);
    trackGain.connect(this.musicGain);

    const track: ActiveMusicTrack = {
      theme: resolvedTheme,
      gainNode: trackGain,
      intervalId: null,
      padOscillators: [],
      padGain: null,
      cleanupTimeout: null,
      stopped: false,
    };
    this.activeTrack = track;

    if (isAmbient) {
      this.attachAmbientPad(track, resolvedTheme);
    }

    let step = 0;
    const D2 = 73.42, E2 = 82.41, G2 = 98.00, A2 = 110.00, Bb2 = 116.54, B2 = 123.47;
    const C3 = 130.81, D3 = 146.83, E3 = 164.81, F3 = 174.61, G3 = 196.00, A3 = 220.00, Bb3 = 233.08, B3 = 246.94;
    const C4 = 261.63, D4 = 293.66, E4 = 329.63, F4 = 349.23, Fsharp4 = 369.99, G4 = 392.00, A4 = 440.00, Bb4 = 466.16, B4 = 493.88;
    const C5 = 523.25, D5 = 587.33, E5 = 659.25, F5 = 698.46, G5 = 783.99, A5 = 880.00;

    let melody: number[] = [];
    let harmony: number[] = [];
    let bass: number[] = [];
    let bpm = 130;

    if (resolvedTheme === 'ambient_plains') {
      // Cozy sunlit barnyard harp & marimba ambient meditation (World 1)
      melody = [
        C5, 0, G4, 0, E4, G4, A4, 0,
        G4, 0, E4, 0, D4, 0, 0, 0,
        F4, 0, A4, 0, C5, D5, C5, 0,
        A4, 0, G4, 0, E4, 0, 0, 0
      ];
      harmony = [
        E4, 0, C4, 0, G4, 0, E4, 0,
        D4, 0, B3, 0, G4, 0, 0, 0,
        C4, 0, F4, 0, A4, 0, G4, 0,
        F4, 0, E4, 0, C4, 0, 0, 0
      ];
      bass = [C3, 0, G3, 0, F3, 0, C3, 0, D3, 0, G3, 0, C3, 0, G3, 0];
      bpm = 86;
    } else if (resolvedTheme === 'ambient_trail') {
      // Breezy golden-hour pastoral trail flute & folk fifths (Worlds 2-3)
      melody = [
        G4, 0, B4, D5, E5, 0, D5, 0,
        B4, A4, G4, 0, Fsharp4, 0, 0, 0,
        E4, 0, G4, B4, D5, 0, C5, B4,
        A4, 0, G4, 0, D4, 0, 0, 0
      ];
      harmony = [
        D4, 0, G4, 0, B4, 0, A4, 0,
        G4, 0, E4, 0, D4, 0, 0, 0,
        B3, 0, E4, 0, G4, 0, A4, 0,
        Fsharp4, 0, D4, 0, B3, 0, 0, 0
      ];
      bass = [G2, 0, D3, 0, E3, 0, B3, 0, C3, 0, G3, 0, D3, 0, G2, 0];
      bpm = 92;
    } else if (resolvedTheme === 'ambient_jungle') {
      // Mystical emerald canopy kalimba & wood-marimba droplets (World 4)
      melody = [
        D4, 0, A4, F4, 0, G4, A4, 0,
        C5, 0, A4, 0, F4, E4, D4, 0,
        D4, F4, 0, A4, C5, 0, D5, A4,
        G4, 0, F4, E4, D4, 0, 0, 0
      ];
      harmony = [
        A3, 0, D4, 0, C4, 0, F4, 0,
        G4, 0, F4, 0, C4, 0, A3, 0,
        A3, 0, C4, 0, F4, 0, A4, 0,
        E4, 0, C4, 0, A3, 0, 0, 0
      ];
      bass = [D3, 0, A3, 0, C3, 0, G3, 0, F3, 0, C3, 0, G3, 0, D3, 0];
      bpm = 96;
    } else if (resolvedTheme === 'ambient_arctic') {
      // Crystalline northern aurora celesta & frost-bell ambience (World 5)
      melody = [
        E5, 0, 0, B4, C5, 0, 0, A4,
        G4, 0, A4, 0, B4, 0, 0, 0,
        C5, 0, 0, E5, D5, 0, 0, B4,
        A4, 0, G4, 0, E4, 0, 0, 0
      ];
      harmony = [
        C5, 0, 0, G4, A4, 0, 0, E4,
        D4, 0, E4, 0, G4, 0, 0, 0,
        A4, 0, 0, C5, B4, 0, 0, G4,
        E4, 0, D4, 0, C4, 0, 0, 0
      ];
      bass = [A3, 0, E3, 0, G3, 0, D3, 0, F3, 0, C3, 0, E3, 0, A3, 0];
      bpm = 80;
    } else if (resolvedTheme === 'ambient_volcanic') {
      // Deep brooding obsidian ember drone & sparse resonant bells (World 6 Cursed Lair)
      melody = [
        D4, 0, 0, 0, F4, 0, 0, E4,
        D4, 0, 0, 0, Bb3, 0, 0, 0,
        A3, 0, 0, 0, D4, 0, 0, C4,
        Bb3, 0, 0, A3, D4, 0, 0, 0
      ];
      harmony = [
        A3, 0, 0, 0, D4, 0, 0, 0,
        F3, 0, 0, 0, G3, 0, 0, 0,
        E3, 0, 0, 0, A3, 0, 0, 0,
        F3, 0, 0, E3, A3, 0, 0, 0
      ];
      bass = [D2, 0, 0, 0, A2, 0, 0, 0, Bb2, 0, 0, 0, A2, 0, 0, 0];
      bpm = 76;
    } else if (resolvedTheme === 'ambient_sanctuary') {
      // Radiant restored sanctuary harp & celestial chimes (World 6 Post-Victory)
      melody = [
        F4, 0, A4, C5, F5, 0, E5, C5,
        D5, 0, C5, A4, G4, 0, 0, 0,
        A4, 0, C5, F5, G5, 0, F5, D5,
        C5, 0, A4, G4, F4, 0, 0, 0
      ];
      harmony = [
        C4, 0, F4, 0, A4, 0, G4, 0,
        F4, 0, E4, 0, D4, 0, 0, 0,
        F4, 0, A4, 0, C5, 0, Bb4, 0,
        A4, 0, F4, E4, C4, 0, 0, 0
      ];
      bass = [F3, 0, C3, 0, D3, 0, A3, 0, Bb3, 0, F3, 0, C3, 0, F3, 0];
      bpm = 88;
    } else if (resolvedTheme === 'coop') {
      // Cozy sunlit country barnyard theme
      melody = [
        C5, 0, E4, G4, C5, G4, E4, 0,
        D4, 0, F4, A4, G4, F4, E4, D4,
        E4, G4, C5, D5, C5, A4, G4, 0,
        F4, A4, G4, E4, D4, G4, C5, 0
      ];
      harmony = [E4, 0, C4, E4, G4, E4, C4, 0, F4, 0, D4, F4, E4, D4, C4, B3];
      bass = [C3, C3, G3, G3, F3, F3, G3, G3, C3, E3, F3, D3, G3, G3, C3, G3];
      bpm = 118;
    } else if (resolvedTheme === 'trail') {
      // Bright rolling-hills adventure theme
      melody = [
        E4, G4, C5, D5, E5, D5, C5, G4,
        A4, C5, B4, A4, G4, E4, D4, 0,
        E4, G4, C5, D5, E5, G5, E5, C5,
        D5, C5, B4, A4, G4, A4, C5, 0
      ];
      harmony = [C4, E4, G4, B4, C5, B4, G4, E4, F4, A4, G4, F4, E4, C4, B3, 0];
      bass = [C3, G3, A3, F3, C3, G3, F3, G3];
      bpm = 134;
    } else if (resolvedTheme === 'juvenile') {
      // Determined rising-hero theme (World 3: The Heat Up)
      melody = [
        A4, C5, E5, D5, C5, B4, A4, E4,
        F4, A4, C5, B4, A4, G4, E4, 0,
        A4, B4, C5, E5, D5, C5, B4, G4,
        F4, G4, A4, B4, A4, 0, E4, 0
      ];
      harmony = [E4, A4, C5, B4, A4, G4, E4, C4, D4, F4, A4, G4, F4, E4, B3, 0];
      bass = [A3, E3, F3, G3, A3, F3, D3, E3];
      bpm = 140;
    } else if (resolvedTheme === 'jungle') {
      // Rhythmic tropical canopy groove (World 4)
      melody = [
        D4, F4, G4, A4, 0, A4, G4, F4,
        D4, 0, F4, D4, C4, D4, F4, A4,
        D5, C5, A4, G4, F4, G4, A4, 0,
        G4, F4, E4, D4, F4, E4, D4, 0
      ];
      harmony = [A3, D4, E4, F4, 0, F4, E4, D4, A3, 0, D4, A3, G3, A3, D4, F4];
      bass = [D3, D3, A3, D3, F3, F3, G3, A3];
      bpm = 146;
    } else if (resolvedTheme === 'snowy') {
      // Dedicated crystalline alpine winter theme (World 5: The Arctic Lands!)
      melody = [
        E5, 0, B4, C5, D5, 0, C5, B4,
        A4, 0, A4, C5, E5, 0, D5, C5,
        B4, 0, C5, D5, E5, 0, C5, A4,
        G4, A4, B4, G4, A4, 0, 0, 0
      ];
      harmony = [
        C5, 0, G4, A4, B4, 0, A4, G4,
        E4, 0, E4, A4, C5, 0, B4, A4
      ];
      bass = [A3, E3, G3, D3, F3, C3, E3, B3];
      bpm = 126;
    } else if (resolvedTheme === 'storm') {
      melody = [E4, 0, G4, 0, B4, A4, G4, E4, D4, 0, F4, 0, A4, G4, F4, D4];
      harmony = [B3, 0, E4, 0, G4, F4, E4, B3, A3, 0, D4, 0, F4, E4, D4, A3];
      bass = [E3, E3, B3, E3, D3, D3, A3, D3];
      bpm = 152;
    } else if (resolvedTheme === 'boss') {
      // Epic high-octane Boss Fight Theme with galloping minor bass, heroic arpeggios & driving percussion
      const Csharp3 = 138.59, Csharp4 = 277.18, Csharp5 = 554.37;
      melody = [
        D4, F4, A4, D5, C5, A4, F4, G4,
        A4, D5, F5, E5, D5, Csharp5, D5, A5,
        F5, D5, Bb4, G4, A4, C5, F5, E5,
        D5, C5, Bb4, A4, G4, E4, Csharp4, D4
      ];
      harmony = [
        A3, D4, F4, A4, G4, F4, D4, E4,
        F4, A4, D5, C5, Bb4, A4, A4, F5,
        D5, Bb4, G4, E4, F4, A4, D5, C5,
        Bb4, A4, G4, F4, E4, Csharp4, A3, A3
      ];
      bass = [
        D3, D3, A2, D3, F3, F3, C3, F3,
        G3, G3, D3, G3, A3, A3, E3, A3,
        Bb3, Bb3, F3, Bb3, C3, C3, G3, C3,
        D3, D3, A2, D3, Csharp3, Csharp3, A2, Csharp3
      ];
      bpm = 176;
    } else if (resolvedTheme === 'reptilian_boss') {
      // Menacing cosmic-alien boss theme for The Reptilian (E Phrygian / minor synth ostinato, pulsing bass & sharp brassy lead)
      const F2 = 87.31, Gsharp3 = 207.65, Dsharp4 = 311.13, Dsharp5 = 622.25;
      melody = [
        E4, 0, G4, E4, F4, E4, Dsharp4, E4,
        B4, 0, C5, B4, A4, G4, F4, E4,
        E4, G4, B4, D5, Dsharp5, B4, A4, G4,
        C5, B4, A4, G4, F4, Dsharp4, E4, 0
      ];
      harmony = [
        B3, 0, E4, 0, C4, 0, B3, 0,
        G4, 0, A4, 0, F4, 0, Dsharp4, 0,
        G3, B3, E4, G4, B4, G4, F4, D4,
        A4, G4, F4, E4, Dsharp4, B3, Gsharp3, B3
      ];
      bass = [
        E2, E2, F2, E2, E2, E2, G2, F2,
        E2, E2, A2, G2, F2, F2, E2, E2,
        E2, E2, G2, E2, B2, B2, A2, G2,
        F2, F2, E2, E2, B2, A2, E2, E2
      ];
      bpm = 162;
    } else if (resolvedTheme === 'victory') {
      // Glorious, triumphant fanfare victory theme
      melody = [
        C4, G4, C5, E5, G5, 0, E5, G5,
        F5, E5, D5, C5, D5, 0, G4, 0,
        E5, 0, E5, F5, G5, 0, E5, C5,
        D5, E5, D5, C5, C5, 0, 0, 0
      ];
      harmony = [
        E4, C5, E4, G4, C5, 0, G4, C5,
        A4, G4, F4, E4, G4, 0, D4, 0
      ];
      bass = [
        C3, C3, G3, G3, F3, F3, G3, G3,
        C3, C3, E3, E3, F3, G3, C3, C3
      ];
      bpm = 136;
    } else if (resolvedTheme === 'ambient_desert') {
      // Shimmering Phrygian-dominant desert dunes oud & mirage flute
      const Eb4 = 311.13, Eb5 = 622.25;
      melody = [
        D4, 0, Eb4, Fsharp4, G4, 0, A4, 0,
        Bb4, A4, G4, Fsharp4, Eb4, 0, D4, 0,
        A4, 0, Bb4, C5, D5, 0, Eb5, D5,
        Bb4, 0, A4, G4, Fsharp4, 0, D4, 0
      ];
      harmony = [
        A3, 0, D4, 0, D4, 0, Fsharp4, 0,
        G4, 0, D4, 0, A3, 0, D4, 0
      ];
      bass = [D3, 0, A2, 0, D3, 0, G2, 0, A2, 0, D3, 0, A2, 0, D3, 0];
      bpm = 90;
    } else if (resolvedTheme === 'desert') {
      // Adventurous sunlit desert caravan theme (World 7: the Desert lands)
      const Eb4 = 311.13, Eb5 = 622.25;
      melody = [
        D4, Fsharp4, G4, A4, Bb4, A4, G4, Fsharp4,
        Eb4, D4, Fsharp4, A4, D5, 0, Bb4, A4,
        G4, A4, Bb4, C5, D5, Eb5, D5, Bb4,
        A4, G4, Fsharp4, Eb4, D4, 0, A4, 0
      ];
      harmony = [
        A3, D4, D4, Fsharp4, G4, Fsharp4, D4, D4,
        Bb3, A3, D4, Fsharp4, A4, 0, G4, Fsharp4
      ];
      bass = [D3, A2, D3, A2, G2, D3, A2, D3];
      bpm = 138;
    } else if (resolvedTheme === 'ambient_coast') {
      // Breezy Peckerin Coast tide-harbor marimba & sea-breeze shimmer
      melody = [
        G4, 0, B4, D5, G5, 0, E5, D5,
        C5, 0, A4, 0, B4, 0, G4, 0,
        E4, 0, G4, C5, D5, 0, B4, A4,
        G4, 0, D4, 0, G4, 0, 0, 0
      ];
      harmony = [
        D4, 0, G4, 0, B4, 0, G4, 0,
        E4, 0, C4, 0, D4, 0, B3, 0
      ];
      bass = [G2, 0, D3, 0, C3, 0, G2, 0, E3, 0, C3, 0, D3, 0, G2, 0];
      bpm = 94;
    } else if (resolvedTheme === 'coast') {
      // Upbeat Peckerin Coast sea-voyage shanty adventure (World 8: Peckerin Coast)
      melody = [
        G4, B4, D5, G5, E5, D5, B4, G4,
        A4, C5, E5, D5, B4, 0, G4, 0,
        C5, E5, G5, E5, D5, B4, G4, B4,
        A4, G4, Fsharp4, A4, G4, 0, D5, 0
      ];
      harmony = [
        D4, G4, B4, D5, C5, B4, G4, D4,
        E4, A4, C5, A4, G4, 0, D4, 0
      ];
      bass = [G2, D3, G2, D3, C3, G2, D3, G2];
      bpm = 142;
    } else if (resolvedTheme === 'ambient_swamp') {
      // Misty bayou marimba, low bullfrog pulse & twilight crickets
      melody = [
        E4, 0, G4, 0, A4, 0, G4, 0,
        Fsharp4, 0, D4, 0, E4, 0, 0, 0,
        B3, 0, D4, 0, E4, 0, G4, 0,
        Fsharp4, 0, E4, 0, D4, 0, 0, 0
      ];
      harmony = [
        B3, 0, E4, 0, C4, 0, D4, 0,
        A3, 0, B3, 0, G3, 0, B3, 0
      ];
      bass = [E2, 0, B2, 0, C3, 0, G2, 0, A2, 0, E2, 0, B2, 0, E2, 0];
      bpm = 84;
    } else if (resolvedTheme === 'swamp') {
      // Groovy bayou blues-adventure groove for World 9: The Swamp Lands
      melody = [
        E4, G4, A4, Bb3, A4, G4, E4, 0,
        D4, E4, G4, A4, G4, 0, E4, 0,
        E4, G4, B4, A4, G4, E4, D4, 0,
        E4, D4, B3, D4, E4, 0, G4, 0
      ];
      harmony = [
        B3, E4, G4, E4, D4, B3, A3, 0,
        B3, D4, E4, D4, B3, 0, G3, 0
      ];
      bass = [E2, E2, G2, A2, E2, B2, A2, G2];
      bpm = 126;
    } else if (resolvedTheme === 'roostria') {
      // Shimmering D-Lydian wonder-filled alien planet discovery theme (World 10: The Roostria Planet)
      const Gsharp4 = 415.30, Fsharp5 = 739.99;
      melody = [
        D4, Fsharp4, A4, D5, E5, 0, D5, A4,
        Gsharp4, A4, B4, A4, Fsharp4, 0, E4, 0,
        D4, Fsharp4, A4, E5, Fsharp5, 0, E5, D5,
        B4, A4, Gsharp4, A4, D5, 0, A4, 0
      ];
      harmony = [
        A3, D4, Fsharp4, A4, Gsharp4, Fsharp4, E4, D4,
        E4, Fsharp4, Gsharp4, E4, D4, A3, B3, A3
      ];
      bass = [D3, 0, A2, 0, E3, 0, B2, 0, G3 * 0.5, 0, A2, 0, D3, 0, A2, 0];
      bpm = 124;
    } else if (resolvedTheme === 'ambient_wasteland' || resolvedTheme === 'wasteland') {
      // Upgraded atmospheric A-Dorian alien-frontier synth adventure (rich, mysterious & melodic, no boss music touched!)
      const Fsharp3 = 185.00;
      const Csharp4 = 277.18;
      melody = [
        A4, 0, E4, G4, A4, B4, C5, B4,
        A4, 0, Fsharp4, E4, D4, E4, Fsharp4, 0,
        G4, 0, B4, A4, G4, Fsharp4, E4, D4,
        E4, 0, A4, G4, Fsharp4, E4, Csharp4, 0
      ];
      harmony = [
        E4, 0, C4, 0, Fsharp4, 0, D4, 0,
        D4, 0, B3, 0, C4, 0, B3, 0,
        E4, 0, G4, 0, D4, 0, B3, 0,
        C4, 0, E4, 0, A3, 0, B3, 0
      ];
      bass = [
        A2, 0, E2, A2, D3, 0, A2, D3,
        G2, 0, D3, G2, E2, 0, B2, Fsharp3 * 0.5
      ];
      bpm = resolvedTheme === 'ambient_wasteland' ? 98 : 120;
    } else if (resolvedTheme === 'menu_epic') {
      // Heroic golden-dawn adventure overture in D Major for the Main Menu
      const Fsharp3 = 185.00;
      const Fsharp5 = 739.99;
      melody = [
        D4, 0, A4, 0, G4, Fsharp4, E4, Fsharp4,
        G4, 0, A4, B4, A4, 0, 0, 0,
        D5, 0, C5, B4, A4, 0, Fsharp4, G4,
        A4, 0, E4, Fsharp4, D4, 0, 0, 0,
        Fsharp5, 0, E5, D5, E5, 0, D5, B4,
        A4, 0, B4, D5, E5, 0, 0, 0,
        D5, 0, A4, B4, A4, G4, Fsharp4, E4,
        D4, 0, Fsharp4, A4, D5, 0, 0, 0
      ];
      harmony = [
        A3, 0, Fsharp4, 0, D4, 0, A3, 0,
        B3, 0, D4, 0, Fsharp4, 0, D4, 0,
        Fsharp4, 0, G4, 0, D4, 0, A3, 0,
        D4, 0, A3, 0, Fsharp3, 0, A3, 0
      ];
      bass = [D3, 0, A2, 0, G2, 0, D3, 0, G2, 0, A2, 0, D3, 0, A2, 0];
      bpm = 122;
    } else { // 'fields' / default restored meadow
      melody = [C5, E4, G4, C5, D5, F4, A4, D5, E5, G4, C5, B4, C5, 0, G4, 0];
      harmony = [G4, C4, E4, G4, A4, D4, F4, A4, C5, E4, G4, G4, E4, 0, E4, 0];
      bass = [C3, G3, F3, C3, C3, G3, F3, G3];
      bpm = 112;
    }

    const stepMs = (60 / bpm / 2) * 1000;
    const stepSec = stepMs / 1000;

    const triggerStep = () => {
      if (!this.ctx || !this.musicEnabled || this.ctx.state !== 'running') return;

      const tNow = this.ctx.currentTime;
      const melodyNote = melody[step % melody.length];
      const harmonyNote = harmony.length > 0 ? harmony[step % harmony.length] : 0;
      const bassNote = bass[Math.floor(step / 2) % bass.length];

      // 1. Expressive Lead Voice (biome-tailored synth timbre & envelope)
      if (melodyNote > 0) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        if (
          resolvedTheme === 'snowy' ||
          resolvedTheme === 'ambient_arctic' ||
          resolvedTheme === 'ambient_trail' ||
          resolvedTheme === 'ambient_volcanic' ||
          resolvedTheme === 'ambient_sanctuary'
        ) {
          osc.type = 'sine';
        } else if (resolvedTheme === 'victory' || resolvedTheme === 'boss' || resolvedTheme === 'reptilian_boss') {
          osc.type = 'sawtooth';
        } else {
          osc.type = 'triangle';
        }

        // Subtle organic kalimba pitch settle on jungle ambient plucks
        if (resolvedTheme === 'ambient_jungle') {
          osc.frequency.setValueAtTime(melodyNote * 1.015, tNow);
          osc.frequency.exponentialRampToValueAtTime(melodyNote, tNow + 0.025);
        } else {
          osc.frequency.setValueAtTime(melodyNote, tNow);
        }

        const leadVol =
          resolvedTheme === 'ambient_volcanic' ? 0.14 :
          resolvedTheme === 'ambient_arctic' ? 0.125 :
          isAmbient ? 0.135 :
          resolvedTheme === 'snowy' ? 0.16 :
          resolvedTheme === 'reptilian_boss' ? 0.2 :
          resolvedTheme === 'boss' ? 0.21 :
          resolvedTheme === 'victory' ? 0.19 : 0.17;

        const attackSec = isAmbient ? (resolvedTheme === 'ambient_jungle' ? 0.008 : 0.024) : 0.012;
        const decayMult =
          resolvedTheme === 'ambient_arctic' || resolvedTheme === 'ambient_volcanic' ? 2.35 :
          isAmbient ? 1.85 :
          resolvedTheme === 'snowy' ? 1.35 : 0.9;

        gain.gain.setValueAtTime(0.001, tNow);
        gain.gain.linearRampToValueAtTime(leadVol, tNow + attackSec);
        gain.gain.exponentialRampToValueAtTime(0.001, tNow + stepSec * decayMult);

        osc.connect(gain);
        gain.connect(trackGain);
        osc.start(tNow);
        osc.stop(tNow + stepSec * decayMult + 0.04);

        // Biome-specific harmonic sparkle / chime overtones
        if (
          (resolvedTheme === 'snowy' && step % 2 === 0) ||
          resolvedTheme === 'ambient_arctic' ||
          resolvedTheme === 'ambient_sanctuary' ||
          ((resolvedTheme === 'roostria' || resolvedTheme === 'wasteland' || resolvedTheme === 'ambient_wasteland') && step % 2 === 0)
        ) {
          const bell = this.ctx.createOscillator();
          const bGain = this.ctx.createGain();
          bell.type = 'sine';
          const mult = (resolvedTheme === 'wasteland' || resolvedTheme === 'ambient_wasteland') ? 1.5 : 2;
          bell.frequency.setValueAtTime(melodyNote * mult, tNow);
          bGain.gain.setValueAtTime(
            resolvedTheme === 'roostria' || resolvedTheme === 'wasteland' || resolvedTheme === 'ambient_wasteland'
              ? 0.044
              : resolvedTheme === 'ambient_arctic'
                ? 0.048
                : 0.042,
            tNow
          );
          bGain.gain.exponentialRampToValueAtTime(0.001, tNow + stepSec * 1.6);
          bell.connect(bGain);
          bGain.connect(trackGain);
          bell.start(tNow);
          bell.stop(tNow + stepSec * 1.65);
        } else if (resolvedTheme === 'ambient_volcanic') {
          // Resonant metallic fifth overtone for solemn obsidian cathedral bell
          const bell = this.ctx.createOscillator();
          const bGain = this.ctx.createGain();
          bell.type = 'sine';
          bell.frequency.setValueAtTime(melodyNote * 1.5, tNow);
          bGain.gain.setValueAtTime(0.036, tNow);
          bGain.gain.exponentialRampToValueAtTime(0.001, tNow + stepSec * 2.1);
          bell.connect(bGain);
          bGain.connect(trackGain);
          bell.start(tNow);
          bell.stop(tNow + stepSec * 2.15);
        }
      }

      // 2. Soft Warm Harmony Pad / Counter-Melody
      if (harmonyNote > 0 && (step % 2 === 0 || resolvedTheme === 'boss' || resolvedTheme === 'reptilian_boss')) {
        const hOsc = this.ctx.createOscillator();
        const hGain = this.ctx.createGain();
        hOsc.type = resolvedTheme === 'reptilian_boss' ? 'square' : isAmbient ? 'sine' : 'triangle';
        hOsc.frequency.setValueAtTime(harmonyNote, tNow);
        const hVol = resolvedTheme === 'reptilian_boss' ? 0.068 : resolvedTheme === 'boss' ? 0.095 : (isAmbient ? 0.058 : 0.075);
        const hDecay = isAmbient ? 2.1 : 1.5;
        hGain.gain.setValueAtTime(0.001, tNow);
        hGain.gain.linearRampToValueAtTime(hVol, tNow + (isAmbient ? 0.035 : 0.018));
        hGain.gain.exponentialRampToValueAtTime(0.001, tNow + stepSec * hDecay);
        hOsc.connect(hGain);
        hGain.connect(trackGain);
        hOsc.start(tNow);
        hOsc.stop(tNow + stepSec * hDecay + 0.05);
      }

      // 3. Warm Grounded Bass Pulse on Even Steps (plus relentless alien bass on Reptilian Boss!)
      if ((step % 2 === 0 || resolvedTheme === 'reptilian_boss') && bassNote > 0) {
        const bOsc = this.ctx.createOscillator();
        const bGain = this.ctx.createGain();
        bOsc.type = resolvedTheme === 'reptilian_boss' ? 'sawtooth' : resolvedTheme === 'boss' ? 'triangle' : 'sine';
        bOsc.frequency.setValueAtTime(bassNote, tNow);

        const bassVol =
          resolvedTheme === 'ambient_volcanic' ? 0.18 :
          isAmbient ? 0.125 :
          resolvedTheme === 'reptilian_boss' ? 0.18 :
          resolvedTheme === 'boss' ? 0.27 : 0.21;
        const bassDecay = isAmbient ? 2.4 : 1.85;
        bGain.gain.setValueAtTime(0.001, tNow);
        bGain.gain.linearRampToValueAtTime(bassVol, tNow + (isAmbient ? 0.03 : 0.01));
        bGain.gain.exponentialRampToValueAtTime(0.001, tNow + stepSec * bassDecay);

        bOsc.connect(bGain);
        bGain.connect(trackGain);
        bOsc.start(tNow);
        bOsc.stop(tNow + stepSec * bassDecay + 0.05);
      }

      // 4. Organic Acoustic/Retro Percussion Groove & Biome Ambient Textures
      const hasGroove =
        resolvedTheme === 'boss' ||
        resolvedTheme === 'reptilian_boss' ||
        resolvedTheme === 'victory' ||
        resolvedTheme === 'menu_epic' ||
        resolvedTheme === 'jungle' ||
        resolvedTheme === 'juvenile' ||
        resolvedTheme === 'trail' ||
        resolvedTheme === 'roostria' ||
        resolvedTheme === 'wasteland';

      if (hasGroove && step % 2 === 0) {
        const isSnare = step % 4 === 2;
        if (isSnare) {
          this.playNoiseBurst(
            0.065,
            resolvedTheme === 'reptilian_boss' ? 2800 : resolvedTheme === 'jungle' ? 1400 : 2200,
            'bandpass',
            resolvedTheme === 'boss' || resolvedTheme === 'reptilian_boss' ? 0.16 : 0.09,
            trackGain
          );
        } else {
          // Punchy warm kick drum
          const kOsc = this.ctx.createOscillator();
          const kGain = this.ctx.createGain();
          kOsc.type = 'sine';
          kOsc.frequency.setValueAtTime(resolvedTheme === 'reptilian_boss' ? 142 : 128, tNow);
          kOsc.frequency.exponentialRampToValueAtTime(42, tNow + 0.065);
          kGain.gain.setValueAtTime(resolvedTheme === 'boss' || resolvedTheme === 'reptilian_boss' ? 0.27 : 0.14, tNow);
          kGain.gain.exponentialRampToValueAtTime(0.001, tNow + 0.075);
          kOsc.connect(kGain);
          kGain.connect(trackGain);
          kOsc.start(tNow);
          kOsc.stop(tNow + 0.08);
        }
      } else if ((resolvedTheme === 'boss' || resolvedTheme === 'reptilian_boss' || resolvedTheme === 'jungle') && step % 2 === 1) {
        // Crisp off-beat hi-hat / shaker
        this.playNoiseBurst(0.028, resolvedTheme === 'reptilian_boss' ? 6200 : 5200, 'highpass', resolvedTheme === 'boss' || resolvedTheme === 'reptilian_boss' ? 0.078 : 0.045, trackGain);
      } else if (resolvedTheme === 'ambient_jungle' && step % 4 === 3) {
        // Gentle rainforest canopy shaker whisper
        this.playNoiseBurst(0.055, 3600, 'bandpass', 0.026, trackGain);
      } else if (resolvedTheme === 'ambient_volcanic' && step % 8 === 0) {
        // Subtle distant magma ember pulse
        this.playNoiseBurst(0.18, 320, 'lowpass', 0.04, trackGain);
      }

      step++;
    };

    // Start immediately on beat 0 for ambient tracks so transitions feel responsive and alive
    if (isAmbient) {
      triggerStep();
    }
    track.intervalId = window.setInterval(triggerStep, stepMs);
  }

  public playCountdownPip(count: number) {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'square';
    // 3 = 440Hz, 2 = 554Hz, 1 = 659Hz
    const freq = count === 1 ? 659.25 : (count === 2 ? 554.37 : 440.0);
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.005, now + 0.28);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(now);
    osc.stop(now + 0.28);
  }

  public playFightFanfare() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    [880, 1174.66, 1318.51].forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = idx === 0 ? 'sawtooth' : 'square';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.25, now + 0.15);

      gain.gain.setValueAtTime(0.35, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);

      osc.connect(gain);
      gain.connect(this.sfxGain);

      osc.start(now);
      osc.stop(now + 0.65);
    });
  }

  public playGateLatch(isOpening: boolean) {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;

    // 1. Crisp metallic brass latch click transient
    const clickTime = isOpening ? now : now + 0.022;
    const clickOsc = this.ctx.createOscillator();
    const clickGain = this.ctx.createGain();
    clickOsc.type = 'triangle';
    if (isOpening) {
      clickOsc.frequency.setValueAtTime(1760, clickTime);
      clickOsc.frequency.exponentialRampToValueAtTime(920, clickTime + 0.024);
    } else {
      clickOsc.frequency.setValueAtTime(1380, clickTime);
      clickOsc.frequency.exponentialRampToValueAtTime(720, clickTime + 0.026);
    }
    clickGain.gain.setValueAtTime(0.001, clickTime);
    clickGain.gain.linearRampToValueAtTime(0.28, clickTime + 0.003);
    clickGain.gain.exponentialRampToValueAtTime(0.001, clickTime + 0.028);
    clickOsc.connect(clickGain);
    clickGain.connect(this.sfxGain);
    clickOsc.start(clickTime);
    clickOsc.stop(clickTime + 0.032);

    // 2. Short bandpass-filtered noise snap for tactile mechanical click crispness
    const snapLen = Math.floor(this.ctx.sampleRate * 0.018);
    const snapBuffer = this.ctx.createBuffer(1, snapLen, this.ctx.sampleRate);
    const snapData = snapBuffer.getChannelData(0);
    for (let i = 0; i < snapLen; i++) {
      const env = Math.pow(1 - i / snapLen, 2.5);
      snapData[i] = (Math.random() * 2 - 1) * env;
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = snapBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(isOpening ? 2800 : 2200, clickTime);
    filter.Q.setValueAtTime(2.6, clickTime);
    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(0.32, clickTime);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, clickTime + 0.018);
    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(this.sfxGain);
    noise.start(clickTime);

    // 3. Subtle hollow cedar wood clack (follows latch on open, precedes latch snap on close)
    const woodTime = isOpening ? now + 0.02 : now;
    const woodOsc = this.ctx.createOscillator();
    const woodGain = this.ctx.createGain();
    woodOsc.type = 'sine';
    if (isOpening) {
      woodOsc.frequency.setValueAtTime(440, woodTime);
      woodOsc.frequency.exponentialRampToValueAtTime(220, woodTime + 0.042);
    } else {
      woodOsc.frequency.setValueAtTime(340, woodTime);
      woodOsc.frequency.exponentialRampToValueAtTime(155, woodTime + 0.046);
    }
    woodGain.gain.setValueAtTime(0.001, woodTime);
    woodGain.gain.linearRampToValueAtTime(0.24, woodTime + 0.004);
    woodGain.gain.exponentialRampToValueAtTime(0.001, woodTime + 0.048);
    woodOsc.connect(woodGain);
    woodGain.connect(this.sfxGain);
    woodOsc.start(woodTime);
    woodOsc.stop(woodTime + 0.052);
  }

  public playEnemyStep(
    type: 'wolf' | 'fox' | 'bear' | 'snake',
    volumeScale = 1.0,
    surface: 'grass' | 'wood' | 'snow' | 'stone' | 'jungle' | 'desert' | 'coast' | 'swamp' = 'grass'
  ) {
    if (!this.soundEnabled || volumeScale <= 0.04) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    const v = Math.min(1, Math.max(0.05, volumeScale));

    if (type === 'snake') {
      // Realistic dry belly-scale slither glide across foliage/sand
      const dur = 0.22;
      const len = Math.floor(this.ctx.sampleRate * dur);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const env = Math.sin(t * Math.PI);
        const scaleRipple = 0.65 + 0.35 * Math.sin(t * Math.PI * 8);
        data[i] = (Math.random() * 2 - 1) * env * scaleRipple;
      }
      const noise = this.ctx.createBufferSource();
      noise.buffer = buf;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      const baseF = surface === 'desert' ? 2400 : 1550;
      filter.frequency.setValueAtTime(baseF + Math.random() * 260, now);
      filter.frequency.linearRampToValueAtTime(baseF * 1.65, now + dur * 0.48);
      filter.frequency.exponentialRampToValueAtTime(baseF * 0.78, now + dur);
      filter.Q.setValueAtTime(3.0, now);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.24 * v, now + 0.038);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);
      noise.start(now);
      return;
    }

    const jitter = 0.9 + Math.random() * 0.2;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    if (type === 'bear') {
      // Heavy weighty grizzly paw thud with sub-bass resonance
      osc.type = 'sine';
      osc.frequency.setValueAtTime(92 * jitter, now);
      osc.frequency.exponentialRampToValueAtTime(32, now + 0.15);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.36 * v, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.17);
    } else if (type === 'fox') {
      // Quick soft padded fox paw tap
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(215 * jitter, now);
      osc.frequency.exponentialRampToValueAtTime(84, now + 0.045);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.16 * v, now + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.054);
    } else {
      // Timber wolf padded paw + faint claw click
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(148 * jitter, now);
      osc.frequency.exponentialRampToValueAtTime(54, now + 0.072);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.22 * v, now + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.078);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.082);
    }

    // Surface-accurate granular crunch layer
    const nDur = surface === 'snow' || surface === 'desert' ? 0.085 : type === 'bear' ? 0.08 : 0.04;
    const len = Math.floor(this.ctx.sampleRate * nDur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const t = i / len;
      data[i] = (Math.random() * 2 - 1) * (surface === 'snow' ? Math.sin(t * Math.PI) : Math.pow(1 - t, 1.9));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const fFreq =
      surface === 'snow' ? 2800 :
      surface === 'desert' ? 2500 :
      surface === 'stone' ? 2200 :
      surface === 'coast' ? 1850 :
      type === 'bear' ? 680 : 1480;
    filter.frequency.setValueAtTime(fFreq * jitter, now);
    filter.Q.setValueAtTime(1.6, now);
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime((type === 'bear' ? 0.24 : 0.14) * v, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + nDur);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.sfxGain);
    noise.start(now);
  }

  public playFarmerStep(isLunge = false, volumeScale = 1.0) {
    if (!this.soundEnabled || volumeScale <= 0.04) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    const v = Math.min(1, Math.max(0.08, volumeScale));
    const jitter = 0.92 + Math.random() * 0.16;

    // Realistic heavy leather work-boot heel strike + sole turf crunch
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime((isLunge ? 138 : 112) * jitter, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.095);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime((isLunge ? 0.34 : 0.26) * v, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.11);

    // Boot-sole gravel & dry grass crunch
    const len = Math.floor(this.ctx.sampleRate * 0.058);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.8);
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1320 * jitter, now);
    filter.Q.setValueAtTime(1.5, now);
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime((isLunge ? 0.22 : 0.15) * v, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.058);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.sfxGain);
    noise.start(now);
  }

  public playBossStep(isHeavy = false, volumeScale = 1.0) {
    if (!this.soundEnabled || volumeScale <= 0.04) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    const v = Math.min(1, Math.max(0.1, volumeScale));

    // Colossal Cockatrice talon earthquake thud + stone-scraping claws
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isHeavy ? 92 : 74, now);
    osc.frequency.exponentialRampToValueAtTime(24, now + 0.21);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime((isHeavy ? 0.46 : 0.34) * v, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.24);

    // Scaly talons grinding basalt rock
    const len = Math.floor(this.ctx.sampleRate * 0.095);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.6);
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1050, now);
    filter.Q.setValueAtTime(1.4, now);
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime((isHeavy ? 0.28 : 0.18) * v, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.sfxGain);
    noise.start(now);
  }

  public playWildlifeChime(kind: 'sheep' | 'monkey' | 'hare' | 'insect' | 'sand_cat' | 'seagull' | 'frog') {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    if (kind === 'sand_cat') {
      this.playSandCatPurr();
      return;
    }
    if (kind === 'seagull') {
      this.playSeagullCall();
      return;
    }
    if (kind === 'frog') {
      this.playFrogCroak(0);
      return;
    }

    const now = this.ctx.currentTime;
    const jitter = 0.94 + Math.random() * 0.12;

    if (kind === 'sheep') {
      // Realistic nasal vibrating sheep bleat ("baa-aaa") using twin formants + throat vibrato
      const osc = this.ctx.createOscillator();
      const f1 = this.ctx.createBiquadFilter();
      const f2 = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(225 * jitter, now);
      osc.frequency.linearRampToValueAtTime(255 * jitter, now + 0.08);
      osc.frequency.linearRampToValueAtTime(205 * jitter, now + 0.36);

      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      lfo.frequency.setValueAtTime(17, now);
      lfoGain.gain.setValueAtTime(18, now);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      lfo.start(now);
      lfo.stop(now + 0.38);

      f1.type = 'bandpass';
      f1.frequency.setValueAtTime(760 * jitter, now);
      f1.Q.value = 3.2;

      f2.type = 'peaking';
      f2.frequency.setValueAtTime(1780 * jitter, now);
      f2.gain.value = 7;
      f2.Q.value = 3.0;

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.24, now + 0.025);
      gain.gain.linearRampToValueAtTime(0.2, now + 0.24);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

      osc.connect(f1);
      f1.connect(f2);
      f2.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.4);
    } else if (kind === 'monkey') {
      // Realistic jungle capuchin/macaque 3-part excited chatter ("oo-aa-aa!")
      [
        { t: 0, f1: 680, f2: 1220, dur: 0.075 },
        { t: 0.095, f1: 780, f2: 1420, dur: 0.08 },
        { t: 0.19, f1: 860, f2: 1580, dur: 0.09 },
      ].forEach(c => {
        if (!this.ctx || !this.sfxGain) return;
        const osc = this.ctx.createOscillator();
        const filt = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(c.f1 * jitter, now + c.t);
        osc.frequency.exponentialRampToValueAtTime(c.f2 * jitter, now + c.t + c.dur * 0.55);
        osc.frequency.exponentialRampToValueAtTime(c.f1 * 0.88 * jitter, now + c.t + c.dur);
        filt.type = 'bandpass';
        filt.frequency.setValueAtTime(1650 * jitter, now + c.t);
        filt.Q.value = 3.2;
        g.gain.setValueAtTime(0.001, now + c.t);
        g.gain.linearRampToValueAtTime(0.22, now + c.t + 0.012);
        g.gain.exponentialRampToValueAtTime(0.001, now + c.t + c.dur);
        osc.connect(filt);
        filt.connect(g);
        g.connect(this.sfxGain);
        osc.start(now + c.t);
        osc.stop(now + c.t + c.dur + 0.01);
      });
    } else if (kind === 'hare') {
      // Realistic arctic hare soft nose-snuffle & snow-hop thump
      this.playNoiseBurst(0.065, 2900 * jitter, 'bandpass', 0.15, this.sfxGain, 0);
      const thump = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      thump.type = 'sine';
      thump.frequency.setValueAtTime(175 * jitter, now + 0.04);
      thump.frequency.exponentialRampToValueAtTime(62, now + 0.11);
      g.gain.setValueAtTime(0.18, now + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      thump.connect(g);
      g.connect(this.sfxGain);
      thump.start(now + 0.04);
      thump.stop(now + 0.13);
    } else {
      // Realistic cricket / cicada rapid stridulation chirp
      [0, 0.045, 0.09].forEach(offset => {
        if (!this.ctx || !this.sfxGain) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(4250 * jitter, now + offset);
        osc.frequency.exponentialRampToValueAtTime(3950 * jitter, now + offset + 0.032);
        g.gain.setValueAtTime(0.001, now + offset);
        g.gain.linearRampToValueAtTime(0.11, now + offset + 0.006);
        g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.035);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(now + offset);
        osc.stop(now + offset + 0.038);
      });
    }
  }

  public playFalconScreech() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    // Realistic desert falcon piercing "kree-ee-ee!" cry + wing-dive air rush
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2700, now);
    filter.frequency.exponentialRampToValueAtTime(1600, now + 0.42);
    filter.Q.setValueAtTime(4.0, now);

    osc.frequency.setValueAtTime(2450, now);
    osc.frequency.exponentialRampToValueAtTime(3150, now + 0.07);
    osc.frequency.exponentialRampToValueAtTime(1320, now + 0.42);

    // Subtle raptor vocal trill
    const trill = this.ctx.createOscillator();
    const tGain = this.ctx.createGain();
    trill.frequency.setValueAtTime(34, now);
    tGain.gain.setValueAtTime(65, now);
    trill.connect(tGain);
    tGain.connect(osc.frequency);
    trill.start(now);
    trill.stop(now + 0.44);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.46);
    this.playNoiseBurst(0.22, 2400, 'bandpass', 0.14, this.sfxGain, 0.02);
  }

  public playSandCatPurr() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    // Realistic soft desert kitten "mrrp-mew!" with gentle 24 Hz feline purr rattle
    const osc = this.ctx.createOscillator();
    const formant = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(860, now + 0.1);
    osc.frequency.exponentialRampToValueAtTime(490, now + 0.28);

    const purr = this.ctx.createOscillator();
    const pGain = this.ctx.createGain();
    purr.frequency.setValueAtTime(24, now);
    pGain.gain.setValueAtTime(22, now);
    purr.connect(pGain);
    pGain.connect(osc.frequency);
    purr.start(now);
    purr.stop(now + 0.3);

    formant.type = 'bandpass';
    formant.frequency.setValueAtTime(1450, now);
    formant.Q.value = 3.0;

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.2, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(formant);
    formant.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.31);
  }

  public playTreeChop() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const jitter = 0.93 + Math.random() * 0.14;
    // Realistic axe head biting deep into living timber: heavy wood knock + fibrous splinter crack
    const wood = this.ctx.createOscillator();
    const wGain = this.ctx.createGain();
    wood.type = 'triangle';
    wood.frequency.setValueAtTime(245 * jitter, now);
    wood.frequency.exponentialRampToValueAtTime(76, now + 0.085);
    wGain.gain.setValueAtTime(0.36, now);
    wGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    wood.connect(wGain);
    wGain.connect(this.sfxGain);
    wood.start(now);
    wood.stop(now + 0.11);

    // Crisp woodchip splinter bursts
    this.playNoiseBurst(0.055, 1650 * jitter, 'bandpass', 0.28, this.sfxGain, 0);
    this.playNoiseBurst(0.04, 3400 * jitter, 'highpass', 0.16, this.sfxGain, 0.022);
  }

  public playTreeFall() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    // 1. Straining snapping wood fibers (creak-crack!)
    const creak = this.ctx.createOscillator();
    const cFilter = this.ctx.createBiquadFilter();
    const cGain = this.ctx.createGain();
    creak.type = 'sawtooth';
    creak.frequency.setValueAtTime(165, now);
    creak.frequency.linearRampToValueAtTime(98, now + 0.28);
    cFilter.type = 'bandpass';
    cFilter.frequency.setValueAtTime(720, now);
    cFilter.Q.value = 3.2;
    cGain.gain.setValueAtTime(0.18, now);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    creak.connect(cFilter);
    cFilter.connect(cGain);
    cGain.connect(this.sfxGain);
    creak.start(now);
    creak.stop(now + 0.31);
    this.playNoiseBurst(0.12, 2200, 'bandpass', 0.2, this.sfxGain, 0.12);

    // 2. Heavy timber ground impact + rushing leafy canopy crash
    const thud = this.ctx.createOscillator();
    const tGain = this.ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(112, now + 0.32);
    thud.frequency.exponentialRampToValueAtTime(32, now + 0.6);
    tGain.gain.setValueAtTime(0.42, now + 0.32);
    tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
    thud.connect(tGain);
    tGain.connect(this.sfxGain);
    thud.start(now + 0.32);
    thud.stop(now + 0.64);
    this.playNoiseBurst(0.32, 620, 'lowpass', 0.34, this.sfxGain, 0.32);
    this.playNoiseBurst(0.36, 1850, 'bandpass', 0.22, this.sfxGain, 0.35);
  }

  public playRaftBuild() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    [0, 0.12, 0.24].forEach((offset, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = now + offset;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(280 + idx * 75, t);
      osc.frequency.exponentialRampToValueAtTime(140, t + 0.08);
      g.gain.setValueAtTime(0.24, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.1);
      this.playNoiseBurst(0.045, 1450, 'bandpass', 0.15, this.sfxGain, offset);
    });
  }

  public playRockCrunch() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.22);
    g.gain.setValueAtTime(0.36, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.26);
    this.playNoiseBurst(0.22, 1150, 'bandpass', 0.36, this.sfxGain, 0);
    this.playNoiseBurst(0.14, 3100, 'highpass', 0.18, this.sfxGain, 0.03);
  }

  public playSharkLunge() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    // Realistic surging ocean splash + heavy underwater jaw-snap surge
    this.playNoiseBurst(0.38, 1250, 'bandpass', 0.34, this.sfxGain, 0);
    this.playNoiseBurst(0.26, 3200, 'highpass', 0.2, this.sfxGain, 0.04);
    const snap = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    snap.type = 'triangle';
    snap.frequency.setValueAtTime(165, now + 0.05);
    snap.frequency.exponentialRampToValueAtTime(44, now + 0.26);
    g.gain.setValueAtTime(0.36, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    snap.connect(g);
    g.connect(this.sfxGain);
    snap.start(now + 0.05);
    snap.stop(now + 0.3);
  }

  // 4. CROCODILE & ALLIGATOR (Deep bayou chest bellow, jaw-clack snap, scaly hurt hiss, sneaking swim ripple)
  public playCrocBellow(kind: 'crocodile' | 'alligator' = 'crocodile') {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const isGator = kind === 'alligator';
    const dur = isGator ? 0.68 : 0.52;
    const jitter = 0.94 + Math.random() * 0.12;

    // Deep crocodilian vocal-fold rumble + sub-bass water-dance resonance
    const carrier = this.ctx.createOscillator();
    const sub = this.ctx.createOscillator();
    const formant = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    carrier.type = 'sawtooth';
    sub.type = 'triangle';
    const baseF = (isGator ? 58 : 78) * jitter;
    carrier.frequency.setValueAtTime(baseF * 0.92, now);
    carrier.frequency.linearRampToValueAtTime(baseF * 1.24, now + 0.14);
    carrier.frequency.exponentialRampToValueAtTime(baseF * 0.58, now + dur);

    sub.frequency.setValueAtTime((isGator ? 36 : 46) * jitter, now);
    sub.frequency.linearRampToValueAtTime((isGator ? 46 : 58) * jitter, now + 0.16);
    sub.frequency.exponentialRampToValueAtTime(26, now + dur);

    // Guttural reptilian throat rattle LFO
    const rattle = this.ctx.createOscillator();
    const rDepth = this.ctx.createGain();
    rattle.frequency.setValueAtTime(isGator ? 19 : 27, now);
    rDepth.gain.setValueAtTime(isGator ? 14 : 20, now);
    rattle.connect(rDepth);
    rDepth.connect(carrier.frequency);
    rattle.start(now);
    rattle.stop(now + dur + 0.04);

    formant.type = 'bandpass';
    formant.frequency.setValueAtTime((isGator ? 280 : 420) * jitter, now);
    formant.frequency.linearRampToValueAtTime((isGator ? 460 : 680) * jitter, now + 0.15);
    formant.frequency.exponentialRampToValueAtTime(isGator ? 190 : 280, now + dur);
    formant.Q.value = isGator ? 2.4 : 2.1;

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(isGator ? 0.48 : 0.42, now + 0.065);
    gain.gain.linearRampToValueAtTime(isGator ? 0.36 : 0.3, now + dur * 0.55);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    carrier.connect(formant);
    sub.connect(formant);
    formant.connect(gain);
    gain.connect(this.sfxGain);
    carrier.start(now);
    sub.start(now);
    carrier.stop(now + dur + 0.03);
    sub.stop(now + dur + 0.03);

    // Breathy snout hiss + bubbling swamp surface ripple
    this.playNoiseBurst(dur * 0.72, isGator ? 520 : 1080, 'bandpass', isGator ? 0.2 : 0.26, this.sfxGain, 0.03);
    this.playNoiseBurst(0.24, isGator ? 340 : 620, 'lowpass', 0.18, this.sfxGain, 0.08);
  }

  public playCrocSnap(kind: 'crocodile' | 'alligator' = 'crocodile') {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const isGator = kind === 'alligator';
    const jitter = 0.94 + Math.random() * 0.12;
    // Deep muddy bayou splash + resonant hollow jaw-clack snap
    this.playNoiseBurst(isGator ? 0.32 : 0.26, (isGator ? 680 : 940) * jitter, 'bandpass', 0.36, this.sfxGain, 0);
    this.playNoiseBurst(0.11, (isGator ? 1680 : 2350) * jitter, 'bandpass', 0.44, this.sfxGain, 0.035);
    const snap = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    snap.type = isGator ? 'triangle' : 'sawtooth';
    snap.frequency.setValueAtTime((isGator ? 128 : 168) * jitter, now + 0.028);
    snap.frequency.exponentialRampToValueAtTime(isGator ? 28 : 38, now + 0.23);
    g.gain.setValueAtTime(isGator ? 0.38 : 0.33, now + 0.028);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    snap.connect(g);
    g.connect(this.sfxGain);
    snap.start(now + 0.028);
    snap.stop(now + 0.27);
  }

  public playCrocTailSweep(kind: 'crocodile' | 'alligator' = 'crocodile') {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const isGator = kind === 'alligator';
    const jitter = 0.94 + Math.random() * 0.12;
    const dur = isGator ? 0.44 : 0.36;

    // Sweeping wet bayou tail-whip whoosh
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const t = i / len;
      const env = Math.pow(Math.sin(t * Math.PI), 0.75);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const startF = (isGator ? 260 : 340) * jitter;
    filter.frequency.setValueAtTime(startF, now);
    filter.frequency.exponentialRampToValueAtTime(startF * 3.6, now + dur * 0.36);
    filter.frequency.exponentialRampToValueAtTime(startF * 1.15, now + dur);
    filter.Q.setValueAtTime(1.6, now);

    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.001, now);
    nGain.gain.linearRampToValueAtTime(0.46, now + 0.06);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.sfxGain);
    noise.start(now);

    // Heavy flat water-slap sub thump at peak whip
    const thump = this.ctx.createOscillator();
    const tGain = this.ctx.createGain();
    thump.type = 'triangle';
    thump.frequency.setValueAtTime((isGator ? 115 : 145) * jitter, now + 0.055);
    thump.frequency.exponentialRampToValueAtTime(isGator ? 26 : 34, now + 0.28);
    tGain.gain.setValueAtTime(0.001, now + 0.055);
    tGain.gain.linearRampToValueAtTime(isGator ? 0.42 : 0.36, now + 0.075);
    tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    thump.connect(tGain);
    tGain.connect(this.sfxGain);
    thump.start(now + 0.055);
    thump.stop(now + 0.32);

    // Secondary splash spray crackle
    this.playNoiseBurst(0.2, (isGator ? 1280 : 1680) * jitter, 'bandpass', 0.26, this.sfxGain, 0.08);
  }

  public playCrocHurt(kind: 'crocodile' | 'alligator' = 'crocodile') {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const isGator = kind === 'alligator';
    const jitter = 0.94 + Math.random() * 0.12;

    // Armored scale thud + startled defensive reptile hiss-grunt
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime((isGator ? 132 : 172) * jitter, now);
    osc.frequency.linearRampToValueAtTime((isGator ? 156 : 210) * jitter, now + 0.045);
    osc.frequency.exponentialRampToValueAtTime(isGator ? 44 : 58, now + 0.26);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(isGator ? 420 : 620, now);
    filter.Q.value = 2.2;

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.4, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.3);

    this.playNoiseBurst(0.22, (isGator ? 1450 : 2150) * jitter, 'bandpass', 0.26, this.sfxGain, 0.01);
  }

  public playCrocSwim(volumeScale = 1.0, kind: 'crocodile' | 'alligator' = 'crocodile') {
    if (!this.soundEnabled || volumeScale <= 0.04) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const v = Math.min(1, Math.max(0.05, volumeScale));
    const isGator = kind === 'alligator';
    const dur = isGator ? 0.34 : 0.28;

    // Quiet muddy bayou tail-swish / surface ripple glide
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const t = i / len;
      const env = Math.sin(t * Math.PI);
      const lap = 0.65 + 0.35 * Math.sin(t * Math.PI * 5);
      data[i] = (Math.random() * 2 - 1) * env * lap;
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const baseF = isGator ? 520 : 680;
    filter.frequency.setValueAtTime(baseF + Math.random() * 110, now);
    filter.frequency.linearRampToValueAtTime(baseF * 1.38, now + dur * 0.45);
    filter.frequency.exponentialRampToValueAtTime(baseF * 0.68, now + dur);
    filter.Q.setValueAtTime(1.8, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.24 * v, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    noise.start(now);
  }

  public playFrogCroak(variantIndex = 0, volumeScale = 1.0) {
    if (!this.soundEnabled || volumeScale <= 0.04) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const v = Math.min(1, Math.max(0.06, volumeScale));
    const species = ((variantIndex % 3) + 3) % 3;
    const jitter = 0.94 + Math.random() * 0.12;

    if (species === 0) {
      // Deep Bayou Bullfrog resonant double-croak ("jug-o-rum")
      [0, 0.21].forEach((offset, idx) => {
        if (!this.ctx || !this.sfxGain) return;
        const t = now + offset;
        const dur = idx === 0 ? 0.16 : 0.24;
        const osc = this.ctx.createOscillator();
        const sub = this.ctx.createOscillator();
        const formant = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        sub.type = 'triangle';
        const f0 = (idx === 0 ? 112 : 98) * jitter;
        osc.frequency.setValueAtTime(f0, t);
        osc.frequency.exponentialRampToValueAtTime(f0 * 1.18, t + 0.04);
        osc.frequency.exponentialRampToValueAtTime(f0 * 0.72, t + dur);
        sub.frequency.setValueAtTime(f0 * 0.5, t);
        sub.frequency.exponentialRampToValueAtTime(f0 * 0.38, t + dur);

        // Vocal sac pulse rattle
        const lfo = this.ctx.createOscillator();
        const lfoG = this.ctx.createGain();
        lfo.frequency.setValueAtTime(24, t);
        lfoG.gain.setValueAtTime(16, t);
        lfo.connect(lfoG);
        lfoG.connect(osc.frequency);
        lfo.start(t);
        lfo.stop(t + dur + 0.02);

        formant.type = 'bandpass';
        formant.frequency.setValueAtTime(360 * jitter, t);
        formant.frequency.exponentialRampToValueAtTime(260 * jitter, t + dur);
        formant.Q.value = 3.2;

        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.26 * v, t + 0.022);
        g.gain.exponentialRampToValueAtTime(0.001, t + dur);

        osc.connect(formant);
        sub.connect(formant);
        formant.connect(g);
        g.connect(this.sfxGain);
        osc.start(t);
        sub.start(t);
        osc.stop(t + dur + 0.02);
        sub.stop(t + dur + 0.02);
      });
    } else if (species === 1) {
      // Bright Mossy Tree Frog crisp upward "rib-bit!" chirp
      [0, 0.11].forEach((offset, idx) => {
        if (!this.ctx || !this.sfxGain) return;
        const t = now + offset;
        const osc = this.ctx.createOscillator();
        const filt = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        const base = (idx === 0 ? 520 : 690) * jitter;
        osc.frequency.setValueAtTime(base, t);
        osc.frequency.exponentialRampToValueAtTime(base * 1.48, t + 0.05);
        osc.frequency.exponentialRampToValueAtTime(base * 0.92, t + 0.095);
        filt.type = 'bandpass';
        filt.frequency.setValueAtTime(1180 * jitter, t);
        filt.Q.value = 2.6;
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.22 * v, t + 0.014);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
        osc.connect(filt);
        filt.connect(g);
        g.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 0.11);
      });
    } else {
      // Golden Marsh Toad rhythmic buzzing trill
      const dur = 0.28;
      const osc = this.ctx.createOscillator();
      const lfo = this.ctx.createOscillator();
      const lfoG = this.ctx.createGain();
      const filt = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(240 * jitter, now);
      osc.frequency.linearRampToValueAtTime(280 * jitter, now + dur * 0.5);
      osc.frequency.exponentialRampToValueAtTime(190 * jitter, now + dur);
      lfo.frequency.setValueAtTime(34, now);
      lfoG.gain.setValueAtTime(32, now);
      lfo.connect(lfoG);
      lfoG.connect(osc.frequency);
      filt.type = 'bandpass';
      filt.frequency.setValueAtTime(640 * jitter, now);
      filt.Q.value = 2.8;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.24 * v, now + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(filt);
      filt.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      lfo.start(now);
      osc.stop(now + dur + 0.02);
      lfo.stop(now + dur + 0.02);
    }
  }

  public playSeagullCall() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const jitter = 0.94 + Math.random() * 0.12;
    // Realistic raspy coastal herring-gull "kyow-kyow!" cry
    [0, 0.24].forEach((offset, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = now + offset;
      const osc = this.ctx.createOscillator();
      const formant = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime((idx === 0 ? 1180 : 1280) * jitter, t);
      osc.frequency.exponentialRampToValueAtTime((idx === 0 ? 1820 : 1620) * jitter, t + 0.065);
      osc.frequency.exponentialRampToValueAtTime(860 * jitter, t + 0.21);

      formant.type = 'bandpass';
      formant.frequency.setValueAtTime(1950 * jitter, t);
      formant.Q.value = 3.6;

      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.2, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);

      osc.connect(formant);
      formant.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  public playEmote(
    emoteId: 'squawk' | 'happy_hop' | 'angry_ruffle' | 'heart_flutter' | 'royal_strut' | 'golden_crow',
    stage: 'egg' | 'baby' | 'juvenile' | 'teen' | 'adult' = 'baby'
  ) {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    const pitchScale =
      stage === 'baby' || stage === 'egg' ? 1.24 :
      stage === 'juvenile' ? 1.08 :
      stage === 'teen' ? 0.96 : 0.84;

    if (emoteId === 'squawk') {
      // Expressive two-part barnyard squawk + airy beak burst
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(1450 * pitchScale, now);
      f.Q.setValueAtTime(2.8, now);

      osc.frequency.setValueAtTime(420 * pitchScale, now);
      osc.frequency.exponentialRampToValueAtTime(860 * pitchScale, now + 0.08);
      osc.frequency.exponentialRampToValueAtTime(520 * pitchScale, now + 0.22);
      osc.frequency.exponentialRampToValueAtTime(760 * pitchScale, now + 0.3);
      osc.frequency.exponentialRampToValueAtTime(380 * pitchScale, now + 0.44);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.32, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.18, now + 0.22);
      gain.gain.linearRampToValueAtTime(0.28, now + 0.28);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.46);

      osc.connect(f);
      f.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.48);

      this.playNoiseBurst(0.12, 2200 * pitchScale, 'bandpass', 0.14, this.sfxGain, 0.02);
    } else if (emoteId === 'happy_hop') {
      // Bouncy joyful pentatonic chime + playful spring chirp
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        if (!this.ctx || !this.sfxGain) return;
        const t = now + idx * 0.075;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq * (0.94 + pitchScale * 0.08), t);
        osc.frequency.exponentialRampToValueAtTime(freq * 1.06 * (0.94 + pitchScale * 0.08), t + 0.055);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.24, t + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 0.22);
      });
    } else if (emoteId === 'angry_ruffle') {
      // Furious feather-ruffle bursts + indignant low grumpy squawk
      for (let i = 0; i < 4; i++) {
        this.playNoiseBurst(0.075, 1150 + i * 240, 'bandpass', 0.22, this.sfxGain, i * 0.07);
      }
      [0, 0.18].forEach((offset, idx) => {
        if (!this.ctx || !this.sfxGain) return;
        const t = now + offset;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        const base = (idx === 0 ? 310 : 265) * pitchScale;
        osc.frequency.setValueAtTime(base, t);
        osc.frequency.exponentialRampToValueAtTime(base * 0.68, t + 0.14);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.24, t + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 0.17);
      });
    } else if (emoteId === 'heart_flutter') {
      // Warm sparkling heart harp triad + gentle feather flutter
      this.playNoiseBurst(0.11, 2400, 'bandpass', 0.11, this.sfxGain, 0);
      this.playNoiseBurst(0.1, 2600, 'bandpass', 0.09, this.sfxGain, 0.14);
      const chord = [587.33, 739.99, 880.0, 1174.66];
      chord.forEach((freq, idx) => {
        if (!this.ctx || !this.sfxGain) return;
        const t = now + idx * 0.065;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.2, t + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 0.38);
      });
    } else if (emoteId === 'royal_strut') {
      // Regal trumpet-like mini fanfare with crystalline shimmer
      const fanfare = [
        { freq: 392.0, offset: 0, dur: 0.11 },
        { freq: 523.25, offset: 0.1, dur: 0.11 },
        { freq: 659.25, offset: 0.2, dur: 0.12 },
        { freq: 783.99, offset: 0.31, dur: 0.34 },
      ];
      fanfare.forEach(({ freq, offset, dur }) => {
        if (!this.ctx || !this.sfxGain) return;
        const t = now + offset;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.25, t + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + dur + 0.03);
      });
    } else {
      // 'golden_crow': Iconic heroic sunrise cock-a-doodle-doo with golden bell shimmer
      const crowNotes = [
        { f1: 392, f2: 523.25, offset: 0, dur: 0.12 },
        { f1: 523.25, f2: 659.25, offset: 0.12, dur: 0.1 },
        { f1: 587.33, f2: 783.99, offset: 0.22, dur: 0.13 },
        { f1: 783.99, f2: 1046.5, offset: 0.35, dur: 0.42 },
      ];
      crowNotes.forEach(({ f1, f2, offset, dur }) => {
        if (!this.ctx || !this.sfxGain) return;
        const t = now + offset;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(2400, t);

        osc.frequency.setValueAtTime(f1 * pitchScale, t);
        osc.frequency.exponentialRampToValueAtTime(f2 * pitchScale, t + dur * 0.7);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.22, t + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + dur + 0.03);
      });
      // Golden sunrise sparkle bell
      const sparkle = this.ctx.createOscillator();
      const sGain = this.ctx.createGain();
      sparkle.type = 'sine';
      sparkle.frequency.setValueAtTime(1567.98, now + 0.36);
      sGain.gain.setValueAtTime(0.001, now + 0.36);
      sGain.gain.linearRampToValueAtTime(0.16, now + 0.38);
      sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
      sparkle.connect(sGain);
      sGain.connect(this.sfxGain);
      sparkle.start(now + 0.36);
      sparkle.stop(now + 0.88);
    }
  }

  public playBrushSweep() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    const dur = 0.14;
    const bufferSize = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = Math.sin((i / bufferSize) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env * 0.65;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600, now);
    filter.frequency.linearRampToValueAtTime(3400, now + dur * 0.65);
    filter.frequency.linearRampToValueAtTime(2100, now + dur);
    filter.Q.setValueAtTime(1.8, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);

    noise.start(now);
    noise.stop(now + dur + 0.01);
  }

  public playDigDiscover() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = now + i * 0.065;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.26, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  public playCactusPrick() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    // Realistic brittle dry cactus needle snap + sharp thorn sting
    this.playNoiseBurst(0.032, 4600, 'highpass', 0.3, this.sfxGain, 0);
    this.playNoiseBurst(0.045, 2400, 'bandpass', 0.22, this.sfxGain, 0.02);

    const snap = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    snap.type = 'triangle';
    snap.frequency.setValueAtTime(1680, now);
    snap.frequency.exponentialRampToValueAtTime(420, now + 0.065);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.26, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.072);
    snap.connect(gain);
    gain.connect(this.sfxGain);
    snap.start(now);
    snap.stop(now + 0.08);
  }

  public playPlantRustle() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    const jitter = 0.88 + Math.random() * 0.24;
    const dur = 0.26;
    const bufferSize = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const t = i / bufferSize;
      // Natural two-gust brushing through real leaves & dry grass blades
      const gust = Math.sin(t * Math.PI) * (0.65 + 0.35 * Math.sin(t * Math.PI * 3.5));
      const leafCrackle = Math.random() > 0.96 ? 1.7 : 0.82;
      data[i] = (Math.random() * 2 - 1) * gust * leafCrackle * 0.45;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    // Layer 1: Soft leafy frond brush
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1550 * jitter, now);
    filter.frequency.linearRampToValueAtTime(2850 * jitter, now + dur * 0.45);
    filter.frequency.linearRampToValueAtTime(1250 * jitter, now + dur);
    filter.Q.setValueAtTime(1.8, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.004, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.055);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    noise.start(now);
    noise.stop(now + dur + 0.01);

    // Layer 2: Delicate dry stem / twig whisper in upper register
    this.playNoiseBurst(0.09, 4400 * jitter, 'highpass', 0.09, this.sfxGain, 0.04);
  }

  public stopEpicIntroFanfare(fadeSec = 0.18) {
    if (this.introFanfareGain && this.ctx) {
      const now = this.ctx.currentTime;
      const g = this.introFanfareGain;
      const sources = this.introFanfareOscillators;
      this.introFanfareGain = null;
      this.introFanfareOscillators = [];
      try {
        g.gain.cancelScheduledValues(now);
        g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), now);
        g.gain.linearRampToValueAtTime(0.0001, now + fadeSec);
      } catch {
        // Ignore ramp errors
      }
      window.setTimeout(() => {
        sources.forEach((src) => {
          try {
            src.stop();
            src.disconnect();
          } catch {
            // Already stopped
          }
        });
        try {
          g.disconnect();
        } catch {
          // Ignore
        }
      }, Math.ceil(fadeSec * 1000) + 60);
    }
  }

  /**
   * Plays a rich 4.6-second synthesized cinematic orchestral + 16-bit heroic fanfare
   * designed for the Cock a Doodle opening title intro!
   */
  public playEpicIntroFanfare(): boolean {
    if (!this.musicEnabled && !this.soundEnabled) return false;
    this.initContext();
    if (!this.ctx || !this.masterGain) return false;
    if (this.ctx.state !== 'running') {
      this.ctx.resume().catch(() => {});
      return false;
    }

    // Stop any previous fanfare cleanly
    this.stopEpicIntroFanfare(0.05);

    const ctx = this.ctx;
    const now = ctx.currentTime + 0.04;
    const fanfareScale = Math.max(
      this.musicEnabled ? this.musicVolume : 0,
      this.soundEnabled ? this.sfxVolume : 0
    );
    if (fanfareScale <= 0.001) return false;

    const fanfareBus = ctx.createGain();
    const peakGain = 0.48 * fanfareScale;
    fanfareBus.gain.setValueAtTime(0.001, now);
    fanfareBus.gain.linearRampToValueAtTime(peakGain, now + 0.14);
    fanfareBus.gain.setValueAtTime(peakGain, now + 4.1);
    fanfareBus.gain.linearRampToValueAtTime(0.0001, now + 4.85);
    fanfareBus.connect(this.masterGain);

    const fanfareFilter = ctx.createBiquadFilter();
    fanfareFilter.type = 'lowpass';
    fanfareFilter.frequency.setValueAtTime(1600, now);
    fanfareFilter.frequency.exponentialRampToValueAtTime(4200, now + 1.55);
    fanfareFilter.frequency.setValueAtTime(4200, now + 3.2);
    fanfareFilter.frequency.exponentialRampToValueAtTime(2400, now + 4.7);
    fanfareFilter.Q.value = 0.7;
    fanfareFilter.connect(fanfareBus);

    const sources: AudioScheduledSourceNode[] = [];
    this.introFanfareGain = fanfareBus;
    this.introFanfareOscillators = sources;

    const playBrassNote = (freq: number, startOffset: number, dur: number, vol = 0.24) => {
      const t0 = now + startOffset;
      // Dual slightly detuned sawtooth oscillators for lush cinematic brass horn chorus
      [-4.5, 4.5].forEach((detuneCents) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, t0);
        osc.detune.setValueAtTime(detuneCents, t0);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(vol * 0.55, t0 + 0.055);
        g.gain.setValueAtTime(vol * 0.46, t0 + Math.max(0.08, dur * 0.72));
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(g);
        g.connect(fanfareFilter);
        osc.start(t0);
        osc.stop(t0 + dur + 0.05);
        sources.push(osc);
      });
    };

    const playStringChord = (freqs: number[], startOffset: number, dur: number, vol = 0.14) => {
      const t0 = now + startOffset;
      freqs.forEach((f) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, t0);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(vol / freqs.length, t0 + 0.22);
        g.gain.setValueAtTime((vol / freqs.length) * 0.85, t0 + Math.max(0.26, dur - 0.35));
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(g);
        g.connect(fanfareFilter);
        osc.start(t0);
        osc.stop(t0 + dur + 0.06);
        sources.push(osc);
      });
    };

    const playTimpaniHit = (freq: number, startOffset: number, vol = 0.38) => {
      const t0 = now + startOffset;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * 1.38, t0);
      osc.frequency.exponentialRampToValueAtTime(freq, t0 + 0.065);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.88, t0 + 0.42);
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.46);
      osc.connect(g);
      g.connect(fanfareBus);
      osc.start(t0);
      osc.stop(t0 + 0.5);
      sources.push(osc);
    };

    const playHarpSparkle = (freq: number, startOffset: number, vol = 0.15) => {
      const t0 = now + startOffset;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0005, t0 + 0.65);
      osc.connect(g);
      g.connect(fanfareBus);
      osc.start(t0);
      osc.stop(t0 + 0.7);
      sources.push(osc);
    };

    // 1. Opening Cinematic Timpani Roll (0.0s -> 1.35s) building into Sign Drop!
    for (let i = 0; i < 12; i++) {
      const t = i * 0.105;
      const crescendo = 0.11 + (i / 12) * 0.25;
      playTimpaniHit(i % 2 === 0 ? 73.42 : 110.0, t, crescendo);
    }

    // 2. Sweeping Warm Orchestral String Pads (Dm -> Bb -> C -> Heroic D Major!)
    playStringChord([146.83, 220.0, 293.66], 0.0, 1.35, 0.34);     // D5 open mystery
    playStringChord([116.54, 174.61, 233.08, 293.66], 1.32, 0.82, 0.42); // Bb Major lift
    playStringChord([130.81, 196.0, 261.63, 329.63], 2.12, 0.68, 0.44);  // C Major rise
    playStringChord([146.83, 220.0, 293.66, 369.99, 440.0], 2.78, 1.95, 0.54); // Grand D Major climax!

    // 3. Heroic Brass Horn Fanfare Melody
    playBrassNote(293.66, 0.35, 0.42, 0.20); // D4
    playBrassNote(440.00, 0.74, 0.56, 0.24); // A4
    // Sign Drop Heroic Impact @ 1.35s!
    playTimpaniHit(73.42, 1.34, 0.56);
    this.playNoiseBurst(0.55, 2900, 'highpass', 0.19, fanfareBus, 1.34);
    playBrassNote(466.16, 1.34, 0.36, 0.26); // Bb4
    playBrassNote(440.00, 1.70, 0.40, 0.25); // A4
    playBrassNote(523.25, 2.12, 0.34, 0.28); // C5
    playBrassNote(587.33, 2.46, 0.32, 0.30); // D5
    // Grand Triumphant Resolution @ 2.78s!
    playTimpaniHit(73.42, 2.78, 0.62);
    playTimpaniHit(146.83, 2.79, 0.34);
    this.playNoiseBurst(0.75, 3400, 'highpass', 0.22, fanfareBus, 2.78);
    playBrassNote(739.99, 2.78, 0.65, 0.32); // F#5
    playBrassNote(587.33, 2.78, 1.65, 0.24); // D5 sustain
    playBrassNote(880.00, 3.38, 1.25, 0.26); // A5 crowning note!

    // 4. Sparkling Golden Harp Flourish right as the Cock a Doodle sign illuminates!
    const harpNotes = [587.33, 739.99, 880.0, 1174.66, 1479.98, 1760.0];
    harpNotes.forEach((freq, idx) => {
      playHarpSparkle(freq, 1.42 + idx * 0.065, 0.12);
      playHarpSparkle(freq, 2.86 + idx * 0.075, 0.15);
    });

    return true;
  }

  public stopMusic(fadeDuration = 0.28, preserveTheme = false) {
    if (!preserveTheme) {
      this.currentMusicTheme = null;
    }
    if (this.activeTrack) {
      const trackToStop = this.activeTrack;
      this.activeTrack = null;
      this.fadeOutTrack(trackToStop, fadeDuration);
    }
    if (fadeDuration <= 0.02) {
      Array.from(this.fadingTracks).forEach(track => this.disposeTrack(track));
    }
  }
  // --- World 10: The Roostria Planet Rocket & Alien Wasteland SFX ---

  public playRocketPiecePickup(pieceIndex: number = 1) {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const baseFreq = 392 * Math.pow(1.09, Math.max(0, pieceIndex - 1));
    const notes = [baseFreq, baseFreq * 1.25, baseFreq * 1.5];
    notes.forEach((freq, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = i === 2 ? 'triangle' : 'square';
      const t = now + i * 0.065;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(i === 2 ? 0.22 : 0.12, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.3);
    });
    this.playNoiseBurst(0.04, 3400, 'highpass', 0.14, this.sfxGain, 0);
  }

  public playRocketFix() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    // Ratcheting wrench clanks followed by harmonic lock-in chord
    [0, 0.11, 0.22].forEach((offset, i) => {
      this.playNoiseBurst(0.06, 2200 + i * 380, 'bandpass', 0.24, this.sfxGain!, offset);
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220 + i * 65, now + offset);
      osc.frequency.exponentialRampToValueAtTime(110 + i * 30, now + offset + 0.08);
      g.gain.setValueAtTime(0.16, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.09);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now + offset);
      osc.stop(now + offset + 0.1);
    });
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + 0.32 + idx * 0.055;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.18, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.5);
    });
  }

  public playRocketPushCreak() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(92, now);
    osc.frequency.linearRampToValueAtTime(138, now + 0.12);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.08, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 420;
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playRocketUprightThud() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.28);
    g.gain.setValueAtTime(0.42, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.36);
    this.playNoiseBurst(0.18, 680, 'lowpass', 0.32, this.sfxGain, 0);
    // Latch chime
    const latch = this.ctx.createOscillator();
    const lg = this.ctx.createGain();
    latch.type = 'triangle';
    latch.frequency.setValueAtTime(660, now + 0.12);
    latch.frequency.setValueAtTime(880, now + 0.2);
    lg.gain.setValueAtTime(0.16, now + 0.12);
    lg.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    latch.connect(lg);
    lg.connect(this.sfxGain);
    latch.start(now + 0.12);
    latch.stop(now + 0.44);
  }

  public playRocketButtonPress() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.playNoiseBurst(0.045, 2800, 'highpass', 0.28, this.sfxGain, 0);
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.setValueAtTime(640, now + 0.06);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  public playRocketCountdownBeep(num: number) {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const isFinal = num <= 1;
    const freq = isFinal ? 880 : 440 + (5 - Math.max(1, num)) * 80;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = isFinal ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    if (isFinal) osc.frequency.exponentialRampToValueAtTime(freq * 1.35, now + 0.24);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(isFinal ? 0.26 : 0.22, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + (isFinal ? 0.34 : 0.22));
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.36);
  }

  public playRocketBlastoff() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    // Deep rocket sub-rumble sweep
    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(52, now);
    sub.frequency.exponentialRampToValueAtTime(98, now + 0.6);
    sub.frequency.exponentialRampToValueAtTime(36, now + 2.8);
    const subLP = this.ctx.createBiquadFilter();
    subLP.type = 'lowpass';
    subLP.frequency.setValueAtTime(220, now);
    subLP.frequency.linearRampToValueAtTime(540, now + 0.8);
    subLP.frequency.linearRampToValueAtTime(180, now + 2.8);
    sg.gain.setValueAtTime(0.001, now);
    sg.gain.linearRampToValueAtTime(0.45, now + 0.15);
    sg.gain.setValueAtTime(0.38, now + 1.5);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 3.0);
    sub.connect(subLP);
    subLP.connect(sg);
    sg.connect(this.sfxGain);
    sub.start(now);
    sub.stop(now + 3.05);

    // Layered thruster roar noise bursts
    this.playNoiseBurst(0.95, 420, 'lowpass', 0.42, this.sfxGain, 0);
    this.playNoiseBurst(1.15, 780, 'bandpass', 0.3, this.sfxGain, 0.25);
    this.playNoiseBurst(1.4, 540, 'lowpass', 0.36, this.sfxGain, 0.9);
    this.playNoiseBurst(1.2, 1100, 'bandpass', 0.2, this.sfxGain, 1.5);
  }

  public playZlorpSquelch() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.08);
    osc.frequency.exponentialRampToValueAtTime(135, now + 0.2);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.18, now + 0.025);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  public playMushySplat(isBig = false) {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const durScale = isBig ? 1.25 : 1.0;

    // 1. Wet slushy bandpass-filtered squelch noise sweep
    const noiseDur = 0.28 * durScale;
    const bufferSize = Math.max(1, Math.floor(this.ctx.sampleRate * noiseDur));
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      // Slightly grainy/bubbly envelope for a mushy feel
      const env = Math.pow(1 - i / bufferSize, 1.35) * (0.7 + 0.3 * Math.sin(i * 0.045));
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.setValueAtTime(3.6, now);
    bp.frequency.setValueAtTime(isBig ? 980 : 1220, now);
    bp.frequency.exponentialRampToValueAtTime(isBig ? 210 : 280, now + noiseDur);
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(isBig ? 0.42 : 0.34, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + noiseDur);
    noise.connect(bp);
    bp.connect(ng);
    ng.connect(this.sfxGain);
    noise.start(now);
    noise.stop(now + noiseDur + 0.02);

    // 2. Squishy wobbling pitch-drop thump
    const squish = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    squish.type = 'triangle';
    squish.frequency.setValueAtTime(isBig ? 260 : 320, now);
    squish.frequency.exponentialRampToValueAtTime(isBig ? 72 : 95, now + 0.14 * durScale);
    squish.frequency.exponentialRampToValueAtTime(isBig ? 145 : 190, now + 0.19 * durScale);
    squish.frequency.exponentialRampToValueAtTime(52, now + 0.3 * durScale);
    sg.gain.setValueAtTime(0.001, now);
    sg.gain.linearRampToValueAtTime(isBig ? 0.32 : 0.25, now + 0.015);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.32 * durScale);
    squish.connect(sg);
    sg.connect(this.sfxGain);
    squish.start(now);
    squish.stop(now + 0.34 * durScale);

    // 3. Tiny slushy bubble pops trailing the splat
    const popOffsets = isBig ? [0.09, 0.16, 0.24] : [0.08, 0.15];
    popOffsets.forEach((off, idx) => {
      const pop = this.ctx!.createOscillator();
      const pg = this.ctx!.createGain();
      const t = now + off;
      pop.type = 'sine';
      const baseF = (isBig ? 210 : 280) + idx * 95;
      pop.frequency.setValueAtTime(baseF, t);
      pop.frequency.exponentialRampToValueAtTime(baseF * 1.9, t + 0.055);
      pg.gain.setValueAtTime(0.001, t);
      pg.gain.linearRampToValueAtTime(0.14, t + 0.01);
      pg.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
      pop.connect(pg);
      pg.connect(this.sfxGain!);
      pop.start(t);
      pop.stop(t + 0.08);
    });
  }

  public playReptilianDeathRoarScreech() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    // 1. Deep roaring chest bellow (loud sawtooth + sub square)
    const roar1 = this.ctx.createOscillator();
    const roar2 = this.ctx.createOscillator();
    const rLp = this.ctx.createBiquadFilter();
    const rg = this.ctx.createGain();
    roar1.type = 'sawtooth';
    roar2.type = 'square';
    roar1.frequency.setValueAtTime(190, now);
    roar1.frequency.exponentialRampToValueAtTime(125, now + 0.45);
    roar1.frequency.exponentialRampToValueAtTime(42, now + 1.35);
    roar2.frequency.setValueAtTime(95, now);
    roar2.frequency.exponentialRampToValueAtTime(34, now + 1.35);
    rLp.type = 'lowpass';
    rLp.frequency.setValueAtTime(1200, now);
    rLp.frequency.exponentialRampToValueAtTime(240, now + 1.4);
    rg.gain.setValueAtTime(0.001, now);
    rg.gain.linearRampToValueAtTime(0.42, now + 0.06);
    rg.gain.setValueAtTime(0.38, now + 0.72);
    rg.gain.exponentialRampToValueAtTime(0.001, now + 1.45);
    roar1.connect(rLp);
    roar2.connect(rLp);
    rLp.connect(rg);
    rg.connect(this.sfxGain);
    roar1.start(now);
    roar2.start(now);
    roar1.stop(now + 1.48);
    roar2.stop(now + 1.48);

    // 2. Piercing shocked alien screech with fast vibrato
    const screech = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const scg = this.ctx.createGain();
    screech.type = 'sawtooth';
    screech.frequency.setValueAtTime(820, now + 0.05);
    screech.frequency.exponentialRampToValueAtTime(1950, now + 0.38);
    screech.frequency.exponentialRampToValueAtTime(1420, now + 0.75);
    screech.frequency.exponentialRampToValueAtTime(420, now + 1.3);
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(28, now);
    lfoGain.gain.setValueAtTime(95, now);
    lfo.connect(lfoGain);
    lfoGain.connect(screech.frequency);
    scg.gain.setValueAtTime(0.001, now + 0.05);
    scg.gain.linearRampToValueAtTime(0.24, now + 0.16);
    scg.gain.setValueAtTime(0.2, now + 0.78);
    scg.gain.exponentialRampToValueAtTime(0.001, now + 1.32);
    screech.connect(scg);
    scg.connect(this.sfxGain);
    lfo.start(now);
    screech.start(now + 0.05);
    lfo.stop(now + 1.35);
    screech.stop(now + 1.35);

    // 3. Delayed atomic plasma detonation boom (~0.88s, matching visual detonation!)
    const boomT = now + 0.88;
    const boom = this.ctx.createOscillator();
    const bg = this.ctx.createGain();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(150, boomT);
    boom.frequency.exponentialRampToValueAtTime(28, boomT + 1.15);
    bg.gain.setValueAtTime(0.001, boomT);
    bg.gain.linearRampToValueAtTime(0.55, boomT + 0.03);
    bg.gain.exponentialRampToValueAtTime(0.001, boomT + 1.25);
    boom.connect(bg);
    bg.connect(this.sfxGain);
    boom.start(boomT);
    boom.stop(boomT + 1.3);
    this.playNoiseBurst(1.1, 780, 'lowpass', 0.36, this.sfxGain, 0.88);
    this.playNoiseBurst(0.65, 2200, 'bandpass', 0.22, this.sfxGain, 0.9);
  }

  public playZlorpSpit() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.16);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.2);
    this.playNoiseBurst(0.12, 920, 'bandpass', 0.18, this.sfxGain, 0);
  }

  public playGeyserHiss() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(78, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.18);
    osc.frequency.exponentialRampToValueAtTime(64, now + 0.55);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(320, now);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.16, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.62);
    this.playNoiseBurst(0.55, 1300, 'bandpass', 0.22, this.sfxGain, 0.02);
  }

  public playSamplerScan(rarityBoost = 0) {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const notes = rarityBoost >= 3 ? [523.25, 659.25, 783.99, 1046.5, 1318.5] : [493.88, 659.25, 880, 1174.66];
    notes.forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = i % 2 === 0 ? 'sine' : 'triangle';
      const t = now + i * 0.065;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.2, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  public playSampleSell() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const chimes = [587.33, 783.99, 1046.5, 1318.5];
    chimes.forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.055;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.22, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  public playReptilianRoar() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc2.type = 'square';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.62);
    osc2.frequency.setValueAtTime(192, now);
    osc2.frequency.exponentialRampToValueAtTime(68, now + 0.62);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.26, now + 0.06);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.68);
    osc.connect(g);
    osc2.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc2.start(now);
    osc.stop(now + 0.7);
    osc2.stop(now + 0.7);
  }

  public playReptilianSlash() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;
    this.playNoiseBurst(0.16, 1800, 'bandpass', 0.32, this.sfxGain, 0);
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.16);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playReptilianVenomSpit() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.24);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.28);
    this.playNoiseBurst(0.18, 2600, 'highpass', 0.16, this.sfxGain, 0.04);
  }

  public playReptilianSummon() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    [220, 330, 440, 587.33].forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'square';
      const t = now + idx * 0.07;
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.45, t + 0.18);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.12, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.22);
    });
  }

  public playLizardBite() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.09);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playLizardBombThrow() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.14);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playLizardBombExplode() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.playNoiseBurst(0.24, 920, 'lowpass', 0.34, this.sfxGain, 0);
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.24);
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  public playReptilianBite() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    // Heavy crunch snap + hiss
    this.playNoiseBurst(0.14, 1400, 'bandpass', 0.36, this.sfxGain, 0);
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(62, now + 0.16);
    g.gain.setValueAtTime(0.3, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playReptilianTailWhip() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;
    this.playNoiseBurst(0.24, 950, 'bandpass', 0.34, this.sfxGain, 0);
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(88, now + 0.22);
    g.gain.setValueAtTime(0.26, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  public playReptilianAtomicCharge(color: 'blue' | 'green' = 'blue') {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const base = color === 'blue' ? 120 : 102;
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc2.type = 'triangle';
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 5.2, now + 0.72);
    osc2.frequency.setValueAtTime(base * 1.5, now);
    osc2.frequency.exponentialRampToValueAtTime(base * 7.8, now + 0.72);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.2, now + 0.58);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.76);
    osc.connect(g);
    osc2.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc2.start(now);
    osc.stop(now + 0.78);
    osc2.stop(now + 0.78);
  }

  public playReptilianAtomicBreath() {
    if (!this.soundEnabled) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.playNoiseBurst(0.55, 1100, 'lowpass', 0.42, this.sfxGain, 0);
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc2.type = 'square';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.58);
    osc2.frequency.setValueAtTime(248, now);
    osc2.frequency.exponentialRampToValueAtTime(84, now + 0.58);
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
    osc.connect(g);
    osc2.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc2.start(now);
    osc.stop(now + 0.64);
    osc2.stop(now + 0.64);
  }
}

export const audio = new AudioManager();
