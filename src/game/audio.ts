import type { EmoteId, MusicTrackId, VehicleType } from './types';

export class ProceduralAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private ambientSource: AudioBufferSourceNode | null = null;
  private woodGain: GainNode | null = null;
  private desertGain: GainNode | null = null;
  private cityGain: GainNode | null = null;
  private iceGain: GainNode | null = null;
  private desertFilter: BiquadFilterNode | null = null;
  private iceFilter: BiquadFilterNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicTrack: MusicTrackId = 'meadow';
  private musicVolume = 0.8;
  private sfxVolume = 0.8;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private birdCooldown = 2.4;
  private chimeCooldown = 3.6;
  private muted = false;
  private initialized = false;

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.35;
      master.connect(ctx.destination);
      this.masterGain = master;

      const sfxBus = ctx.createGain();
      sfxBus.gain.value = this.sfxVolume * 1.25;
      sfxBus.connect(master);
      this.sfxGain = sfxBus;

      // Friendly warm monster truck rumble (sawtooth + triangle low-passed)
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 180;
      filter.Q.value = 2.0;

      const engineGain = ctx.createGain();
      engineGain.gain.value = 0.08;

      const osc1 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc1.frequency.value = 48;

      const osc2 = ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.value = 96;

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(sfxBus);

      osc1.start();
      osc2.start();

      this.engineOsc1 = osc1;
      this.engineOsc2 = osc2;
      this.engineFilter = filter;
      this.engineGain = engineGain;

      // Live biome ambient bed (looping soft noise routed through 4 biome-tuned filters)
      const ambLen = ctx.sampleRate * 3;
      const ambBuf = ctx.createBuffer(1, ambLen, ctx.sampleRate);
      const ambData = ambBuf.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < ambLen; i++) {
        const white = Math.random() * 2 - 1;
        // Soft pink-ish noise so wind & breeze feel warm and pleasant
        lastOut = (lastOut + 0.04 * white) / 1.04;
        ambData[i] = lastOut * 2.8;
      }
      const ambSrc = ctx.createBufferSource();
      ambSrc.buffer = ambBuf;
      ambSrc.loop = true;

      // Wood: gentle pine breeze
      const woodFilter = ctx.createBiquadFilter();
      woodFilter.type = 'lowpass';
      woodFilter.frequency.value = 420;
      const woodGain = ctx.createGain();
      woodGain.gain.value = 0.0;
      ambSrc.connect(woodFilter);
      woodFilter.connect(woodGain);
      woodGain.connect(sfxBus);

      // Desert: dry canyon wind
      const desertFilter = ctx.createBiquadFilter();
      desertFilter.type = 'bandpass';
      desertFilter.frequency.value = 680;
      desertFilter.Q.value = 1.6;
      const desertGain = ctx.createGain();
      desertGain.gain.value = 0.0;
      ambSrc.connect(desertFilter);
      desertFilter.connect(desertGain);
      desertGain.connect(sfxBus);

      // City: soft distant urban hum
      const cityFilter = ctx.createBiquadFilter();
      cityFilter.type = 'lowpass';
      cityFilter.frequency.value = 210;
      cityFilter.Q.value = 0.8;
      const cityGain = ctx.createGain();
      cityGain.gain.value = 0.0;
      ambSrc.connect(cityFilter);
      cityFilter.connect(cityGain);
      cityGain.connect(sfxBus);

      // Ice: crisp high whistling frost wind
      const iceFilter = ctx.createBiquadFilter();
      iceFilter.type = 'bandpass';
      iceFilter.frequency.value = 1240;
      iceFilter.Q.value = 3.2;
      const iceGain = ctx.createGain();
      iceGain.gain.value = 0.0;
      ambSrc.connect(iceFilter);
      iceFilter.connect(iceGain);
      iceGain.connect(sfxBus);

      ambSrc.start();
      this.ambientSource = ambSrc;
      this.woodGain = woodGain;
      this.desertGain = desertGain;
      this.cityGain = cityGain;
      this.iceGain = iceGain;
      this.desertFilter = desertFilter;
      this.iceFilter = iceFilter;

      // Background music bus (separate gain so music mixes smoothly beneath engine & SFX)
      const musicGain = ctx.createGain();
      musicGain.gain.value = this.getTargetMusicGain();
      musicGain.connect(master);
      this.musicGain = musicGain;

      this.initialized = true;
      this.restartMusicLoop();
    } catch {
      // Ignore audio errors if blocked by browser policy
    }
  }

  private getTargetMusicGain(): number {
    if (this.musicTrack === 'off') return 0;
    const base = this.musicTrack === 'synth' ? 0.28 : 0.33;
    return base * this.musicVolume;
  }

  public setMusicTrack(track: MusicTrackId): void {
    this.musicTrack = track;
    this.musicStep = 0;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.getTargetMusicGain(), this.ctx.currentTime, 0.08);
    }
    if (this.initialized) {
      this.restartMusicLoop();
    }
  }

  public getMusicTrack(): MusicTrackId {
    return this.musicTrack;
  }

  public setMusicVolume(volume: number): void {
    this.musicVolume = Math.max(0, Math.min(1, volume));
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.getTargetMusicGain(), this.ctx.currentTime, 0.05);
    }
  }

  public getMusicVolume(): number {
    return this.musicVolume;
  }

  public setSfxVolume(volume: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, volume));
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.sfxVolume * 1.25, this.ctx.currentTime, 0.05);
    }
  }

  public getSfxVolume(): number {
    return this.sfxVolume;
  }

  private restartMusicLoop(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (!this.ctx || !this.musicGain || this.musicTrack === 'off') return;

    const stepMs =
      this.musicTrack === 'meadow'
        ? 268 // ~112 BPM 8th-note feel
        : this.musicTrack === 'desert'
          ? 300 // 100 BPM laid-back groove
          : 250; // 120 BPM synthwave cruise

    // Play an immediate note so switching tracks gives instant musical feedback
    this.triggerMusicStep();
    this.musicTimer = window.setInterval(() => {
      this.triggerMusicStep();
    }, stepMs);
  }

  private playMusicNote(
    freq: number,
    dur: number,
    vol: number,
    type: OscillatorType,
    filterCut = 2400
  ): void {
    if (!this.ctx || !this.musicGain || this.muted || this.musicVolume <= 0.001 || freq <= 0) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterCut, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    osc.start(now);
    osc.stop(now + dur + 0.03);
  }

  private playMusicDrum(kind: 'kick' | 'hat' | 'snare', vol: number): void {
    if (!this.ctx || !this.musicGain || this.muted || this.musicVolume <= 0.001) return;
    const now = this.ctx.currentTime;
    if (kind === 'kick') {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(128, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.14);
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 0.18);
      return;
    }

    const dur = kind === 'hat' ? 0.045 : 0.11;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, kind === 'hat' ? 2.4 : 1.6);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = kind === 'hat' ? 'highpass' : 'bandpass';
    filter.frequency.value = kind === 'hat' ? 5200 : 1400;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    src.start(now);
  }

  private triggerMusicStep(): void {
    if (!this.ctx || !this.musicGain || this.muted || this.musicVolume <= 0.001 || this.ctx.state !== 'running') return;
    if (this.musicTrack === 'off') return;

    const s = this.musicStep % 16;
    const bar = Math.floor(this.musicStep / 16) % 4;
    this.musicStep++;

    if (this.musicTrack === 'meadow') {
      // Track 1: Sunny Cruise — bright major pentatonic explorer bounce (C - G - Am - F)
      const bassRoots = [130.81, 98.0, 110.0, 87.31];
      const leadPatterns: number[][] = [
        [523.25, 0, 659.25, 587.33, 523.25, 0, 392.0, 440.0],
        [493.88, 0, 587.33, 659.25, 587.33, 0, 493.88, 392.0],
        [523.25, 0, 659.25, 783.99, 659.25, 0, 523.25, 440.0],
        [440.0, 0, 523.25, 587.33, 523.25, 0, 392.0, 329.63],
      ];
      const chordPad = [
        [261.63, 329.63, 392.0],
        [196.0, 246.94, 293.66],
        [220.0, 261.63, 329.63],
        [174.61, 220.0, 261.63],
      ][bar];

      // Warm electric-piano style chord pulse
      if (s === 0 || s === 8) {
        chordPad.forEach((f) => this.playMusicNote(f, 0.9, 0.14, 'triangle', 1500));
      }
      // Bouncy bassline
      if (s % 4 === 0) this.playMusicNote(bassRoots[bar], 0.42, 0.34, 'triangle', 620);
      if (s % 4 === 2) this.playMusicNote(bassRoots[bar] * 1.5, 0.24, 0.18, 'triangle', 720);
      // Cheerful plucked melody
      if (s % 2 === 0) {
        const note = leadPatterns[bar][Math.floor(s / 2)];
        if (note > 0) this.playMusicNote(note, 0.34, 0.2, 'sine', 3000);
      }
      // Light driving percussion
      if (s % 4 === 0) this.playMusicDrum('kick', 0.28);
      if (s % 4 === 2) this.playMusicDrum('hat', 0.08);
      return;
    }

    if (this.musicTrack === 'desert') {
      // Track 2: Sunset Groove — warm D Dorian highway cruiser (Dm7 - G7 - Dm7 - Cmaj7)
      const bassRiffs: number[][] = [
        [73.42, 0, 73.42, 110.0, 0, 98.0, 110.0, 130.81],
        [98.0, 0, 98.0, 123.47, 0, 110.0, 98.0, 82.41],
        [73.42, 0, 73.42, 110.0, 0, 130.81, 110.0, 98.0],
        [65.41, 0, 65.41, 98.0, 0, 110.0, 98.0, 82.41],
      ];
      const leadNotes: number[] = [
        293.66, 0, 349.23, 0, 440.0, 392.0, 0, 349.23,
        329.63, 0, 293.66, 349.23, 392.0, 0, 261.63, 0,
      ];
      const bassF = bassRiffs[bar][s % 8];
      if (bassF > 0) this.playMusicNote(bassF, 0.28, 0.34, 'sawtooth', 420);
      if (s === 0 || s === 6) {
        const root = [293.66, 246.94, 293.66, 261.63][bar];
        this.playMusicNote(root, 0.55, 0.14, 'triangle', 1200);
        this.playMusicNote(root * 1.5, 0.55, 0.1, 'triangle', 1200);
      }
      const mel = leadNotes[s];
      if (mel > 0 && (bar % 2 === 0 || s < 10)) {
        this.playMusicNote(mel, 0.42, 0.18, 'triangle', 1800);
      }
      if (s % 4 === 0) this.playMusicDrum('kick', 0.34);
      if (s === 4 || s === 12) this.playMusicDrum('snare', 0.16);
      if (s % 2 === 1) this.playMusicDrum('hat', 0.08);
      return;
    }

    // Track 3: Aurora Synth — shimmering retro night-drive synthwave (Am - F - C - G)
    const arps: number[][] = [
      [220.0, 261.63, 329.63, 440.0],
      [174.61, 220.0, 261.63, 349.23],
      [196.0, 261.63, 329.63, 392.0],
      [196.0, 246.94, 293.66, 392.0],
    ];
    const subBass = [55.0, 43.65, 65.41, 49.0][bar];
    const arpFreq = arps[bar][s % 4] * (s >= 8 ? 2 : 1);
    this.playMusicNote(arpFreq, 0.24, 0.16, 'sawtooth', 1650);
    if (s % 2 === 0) this.playMusicNote(subBass * 2, 0.22, 0.28, 'sawtooth', 320);
    if (s === 0 || s === 8) {
      const bell = [880.0, 698.46, 783.99, 783.99][bar];
      this.playMusicNote(bell, 0.72, 0.14, 'sine', 3400);
    }
    if (s % 4 === 0) this.playMusicDrum('kick', 0.36);
    if (s === 4 || s === 12) this.playMusicDrum('snare', 0.19);
    if (s % 2 === 0) this.playMusicDrum('hat', 0.065);
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.35, this.ctx.currentTime, 0.05);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public updateEngine(
    speedRatio: number,
    throttle: boolean,
    boosting: boolean,
    vehicleType: VehicleType = 'truck'
  ): void {
    if (!this.ctx || !this.engineOsc1 || !this.engineOsc2 || !this.engineFilter || !this.engineGain) {
      return;
    }
    const now = this.ctx.currentTime;
    const clamped = Math.min(1.5, Math.max(0, speedRatio));
    const profiles: Record<VehicleType, { base: number; slope: number; boostAdd: number; harm: number; cutBase: number; cutSlope: number }> = {
      truck: { base: 44, slope: 62, boostAdd: 18, harm: 1.98, cutBase: 160, cutSlope: 380 },
      buggy: { base: 66, slope: 95, boostAdd: 28, harm: 1.5, cutBase: 240, cutSlope: 520 },
      crawler: { base: 36, slope: 48, boostAdd: 14, harm: 1.52, cutBase: 130, cutSlope: 280 },
      rally: { base: 78, slope: 132, boostAdd: 42, harm: 2.02, cutBase: 290, cutSlope: 680 },
    };
    const p = profiles[vehicleType];
    const baseFreq = p.base + clamped * p.slope + (boosting ? p.boostAdd : 0);
    this.engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.08);
    this.engineOsc2.frequency.setTargetAtTime(baseFreq * p.harm, now, 0.08);
    this.engineFilter.frequency.setTargetAtTime(
      p.cutBase + clamped * p.cutSlope + (throttle ? 130 : 0),
      now,
      0.08
    );
    this.engineGain.gain.setTargetAtTime(throttle || boosting ? 0.14 : 0.06, now, 0.1);
  }

  public playHorn(vehicleType: VehicleType = 'truck'): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;

    const hornChords: Record<VehicleType, [number, number]> = {
      truck: [349.23, 440.0],
      buggy: [523.25, 659.25],
      crawler: [261.63, 329.63],
      rally: [587.33, 739.99],
    };
    const freqs = hornChords[vehicleType];
    freqs.forEach((f) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.98, now + 0.32);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1400;

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.22, now + 0.03);
      gain.gain.setValueAtTime(0.22, now + 0.22);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.38);
    });
  }

  public playFriendBeep(isFriend = true): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const pattern = isFriend
      ? [
          { t: 0, f: 587.33, dur: 0.09 },
          { t: 0.13, f: 783.99, dur: 0.12 },
        ]
      : [{ t: 0, f: 415.3, dur: 0.13 }];
    pattern.forEach(({ t, f, dur }) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();
      osc.type = isFriend ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(f, now + t);
      filter.type = 'lowpass';
      filter.frequency.value = isFriend ? 1900 : 1050;
      gain.gain.setValueAtTime(0.001, now + t);
      gain.gain.linearRampToValueAtTime(isFriend ? 0.16 : 0.11, now + t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + t + dur);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now + t);
      osc.stop(now + t + dur + 0.02);
    });
  }

  public playStarChime(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      const start = now + idx * 0.055;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.18, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.32);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(start);
      osc.stop(start + 0.35);
    });
  }

  public playSplash(strength = 1.0): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const s = Math.min(1.4, Math.max(0.4, strength));

    // Crisp water spray hiss
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.32);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 1.3);
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1150, now);
    filter.frequency.exponentialRampToValueAtTime(380, now + 0.3);
    filter.Q.value = 1.1;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.26 * s, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.31);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    noise.start(now);

    // Bubbly low "kerplunk" drop
    const drop = this.ctx.createOscillator();
    const dropGain = this.ctx.createGain();
    drop.type = 'sine';
    drop.frequency.setValueAtTime(160, now);
    drop.frequency.exponentialRampToValueAtTime(340, now + 0.08);
    drop.frequency.exponentialRampToValueAtTime(110, now + 0.22);
    dropGain.gain.setValueAtTime(0.18 * s, now);
    dropGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    drop.connect(dropGain);
    dropGain.connect(this.sfxGain);
    drop.start(now);
    drop.stop(now + 0.24);
  }

  public playPropSmash(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;

    // Playful wooden pop + crunch
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(85, now + 0.14);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.17);

    const bufLen = Math.floor(this.ctx.sampleRate * 0.12);
    const buf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      ch[i] = (Math.random() * 2 - 1) * (1 - i / bufLen);
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1400;
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.18, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    noise.connect(bp);
    bp.connect(nGain);
    nGain.connect(this.sfxGain);
    noise.start(now);
  }

  public playAnimalChirp(kind: 'deer' | 'fox' | 'duck'): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;

    if (kind === 'duck') {
      // Friendly double quack
      [0, 0.14].forEach((offset) => {
        if (!this.ctx || !this.sfxGain) return;
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(420, now + offset);
        osc.frequency.exponentialRampToValueAtTime(290, now + offset + 0.09);
        filter.type = 'bandpass';
        filter.frequency.value = 1100;
        filter.Q.value = 2.6;
        gain.gain.setValueAtTime(0.001, now + offset);
        gain.gain.linearRampToValueAtTime(0.18, now + offset + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.11);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(now + offset);
        osc.stop(now + offset + 0.12);
      });
    } else if (kind === 'fox') {
      // Cheerful playful yip
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.exponentialRampToValueAtTime(980, now + 0.07);
      osc.frequency.exponentialRampToValueAtTime(540, now + 0.16);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.19);
    } else {
      // Gentle forest deer bleat/chirp
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(480, now);
      osc.frequency.linearRampToValueAtTime(640, now + 0.08);
      osc.frequency.exponentialRampToValueAtTime(440, now + 0.22);
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.25);
    }
  }

  public playFireworkBurst(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;

    // Bright pop + sparkling crackle
    const bufLen = Math.floor(this.ctx.sampleRate * 0.45);
    const buf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufLen, 1.5);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2200, now);
    filter.frequency.exponentialRampToValueAtTime(420, now + 0.42);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now);

    const sparkle = this.ctx.createOscillator();
    const sGain = this.ctx.createGain();
    sparkle.type = 'sine';
    sparkle.frequency.setValueAtTime(880 + Math.random() * 420, now);
    sparkle.frequency.exponentialRampToValueAtTime(260, now + 0.22);
    sGain.gain.setValueAtTime(0.12, now);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    sparkle.connect(sGain);
    sGain.connect(this.sfxGain);
    sparkle.start(now);
    sparkle.stop(now + 0.25);
  }

  public playCelebrationFanfare(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const start = now + idx * 0.09;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.22, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.55);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(start);
      osc.stop(start + 0.58);
    });
  }

  public playLandingThump(strength: number): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.16);
    const vol = Math.min(0.32, Math.max(0.06, strength * 0.22));
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playJump(vehicleType: VehicleType = 'truck'): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const jumpCfg: Record<VehicleType, { type: OscillatorType; start: number; end: number }> = {
      truck: { type: 'sine', start: 115, end: 320 },
      buggy: { type: 'triangle', start: 155, end: 460 },
      crawler: { type: 'sine', start: 92, end: 245 },
      rally: { type: 'triangle', start: 195, end: 540 },
    };
    const cfg = jumpCfg[vehicleType];

    // Crisp hydraulic spring pop + airy upward sweep
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = cfg.type;
    osc.frequency.setValueAtTime(cfg.start, now);
    osc.frequency.exponentialRampToValueAtTime(cfg.end, now + 0.16);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  public updateBiomeAmbience(
    dt: number,
    elapsed: number,
    weights: { wood: number; desert: number; city: number; ice: number },
    isStarlight: boolean
  ): void {
    if (!this.ctx || !this.sfxGain || !this.woodGain || !this.desertGain || !this.cityGain || !this.iceGain) {
      return;
    }
    const now = this.ctx.currentTime;
    const nightDim = isStarlight ? 0.72 : 1.0;

    this.woodGain.gain.setTargetAtTime(weights.wood * 0.22 * nightDim, now, 0.35);
    this.desertGain.gain.setTargetAtTime(weights.desert * 0.2 * nightDim, now, 0.35);
    this.cityGain.gain.setTargetAtTime(weights.city * 0.26, now, 0.35);
    this.iceGain.gain.setTargetAtTime(weights.ice * 0.16, now, 0.35);

    if (this.desertFilter) {
      this.desertFilter.frequency.setTargetAtTime(620 + Math.sin(elapsed * 0.35) * 160, now, 0.2);
    }
    if (this.iceFilter) {
      this.iceFilter.frequency.setTargetAtTime(1120 + Math.sin(elapsed * 0.55) * 260, now, 0.2);
    }

    if (this.muted) return;

    // Occasional cheerful woodland bird chirps in Wood biome
    if (weights.wood > 0.35 && !isStarlight) {
      this.birdCooldown -= dt;
      if (this.birdCooldown <= 0) {
        this.birdCooldown = 2.8 + Math.random() * 4.2;
        this.playBirdChirp(weights.wood * 0.08);
      }
    }

    // Occasional sparkling frost chime in Ice biome
    if (weights.ice > 0.35) {
      this.chimeCooldown -= dt;
      if (this.chimeCooldown <= 0) {
        this.chimeCooldown = 3.6 + Math.random() * 4.4;
        this.playFrostSparkle(weights.ice * 0.075);
      }
    }
  }

  private playBirdChirp(volume: number): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const base = 1850 + Math.random() * 750;
    [0, 0.11].forEach((offset, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base + idx * 240, now + offset);
      osc.frequency.exponentialRampToValueAtTime(base * 1.24 + idx * 140, now + offset + 0.075);
      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.linearRampToValueAtTime(volume, now + offset + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.095);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now + offset);
      osc.stop(now + offset + 0.11);
    });
  }

  private playFrostSparkle(volume: number): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [1046.5, 1318.5, 1568.0, 2093.0];
    const freq = notes[Math.floor(Math.random() * notes.length)];
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.58);
  }

  public playCameraShutter(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * 0.06);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.2);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1800;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.058);
    src.connect(hp);
    hp.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now);
  }

  public playBoostPad(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;

    // Bright upward dual-oscillator turbo sweep
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc1.type = 'sawtooth';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(220, now);
    osc1.frequency.exponentialRampToValueAtTime(880, now + 0.34);
    osc2.frequency.setValueAtTime(330, now);
    osc2.frequency.exponentialRampToValueAtTime(1320, now + 0.34);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(4200, now + 0.25);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.45);
    osc2.stop(now + 0.45);

    // Crisp sparkle chime at peak
    const chime = this.ctx.createOscillator();
    const chimeGain = this.ctx.createGain();
    chime.type = 'sine';
    chime.frequency.setValueAtTime(1046.5, now + 0.08);
    chime.frequency.exponentialRampToValueAtTime(1567.98, now + 0.28);
    chimeGain.gain.setValueAtTime(0.001, now + 0.08);
    chimeGain.gain.linearRampToValueAtTime(0.14, now + 0.11);
    chimeGain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    chime.connect(chimeGain);
    chimeGain.connect(this.sfxGain);
    chime.start(now + 0.08);
    chime.stop(now + 0.45);
  }

  public playEmote(emote: EmoteId): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notesByEmote: Record<EmoteId, number[]> = {
      wave: [523.25, 659.25, 783.99],
      laugh: [620, 740, 620, 820],
      heart: [440, 554.37, 659.25, 880],
      star: [587.33, 880, 1174.66],
    };
    const notes = notesByEmote[emote];
    notes.forEach((freq, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = now + i * 0.065;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = emote === 'laugh' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.14, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  public playBallBounce(intensity = 0.6): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const vol = Math.min(0.28, 0.08 + intensity * 0.16);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140 + intensity * 60, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.16);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public dispose(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    try {
      this.engineOsc1?.stop();
      this.engineOsc2?.stop();
      this.ambientSource?.stop();
      void this.ctx?.close();
    } catch {
      // Ignore cleanup errors
    }
    this.ctx = null;
    this.initialized = false;
  }
}
