export type CrowdChantStyle = 'OLE' | 'GOAL_CHANT' | 'DRUM_RALLY' | 'ATTACK_WAVE' | 'JEER';

export class FootballAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private crowdGain: GainNode | null = null;
  private crowdFilter: BiquadFilterNode | null = null;
  private crowdSource: AudioBufferSourceNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private enabled = true;
  private volume = 0.72;
  private crowdChantsEnabled = true;
  private activeSfx = 0;
  private readonly maxConcurrent = 22;
  private chantCooldown = 3.5;
  private drumCooldown = 0;

  public configure(enabled: boolean, volume: number, crowdChantsEnabled = true): void {
    this.enabled = enabled;
    this.volume = Math.max(0, Math.min(1, volume));
    this.crowdChantsEnabled = crowdChantsEnabled;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.enabled ? this.volume : 0, this.ctx.currentTime, 0.05);
    }
  }

  public unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.enabled ? this.volume : 0;
      this.masterGain.connect(this.ctx.destination);
      this.noiseBuffer = this.createNoiseBuffer(2.5);
      this.startCrowdBed();
    } catch {
      // Audio unavailable
    }
  }

  private createNoiseBuffer(durationSec: number): AudioBuffer | null {
    if (!this.ctx) return null;
    const len = Math.floor(this.ctx.sampleRate * durationSec);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.08 * white) / 1.08;
      data[i] = last * 2.3;
    }
    return buffer;
  }

  private startCrowdBed(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    if (this.crowdSource) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 540;
    filter.Q.value = 0.65;

    this.crowdGain = this.ctx.createGain();
    this.crowdGain.gain.value = 0.065;

    src.connect(filter);
    filter.connect(this.crowdGain);
    this.crowdGain.connect(this.masterGain);
    src.start();
    this.crowdSource = src;
    this.crowdFilter = filter;
  }

  public setCrowdExcitement(level: number): void {
    if (!this.ctx || !this.crowdGain) return;
    const clamped = Math.max(0, Math.min(1, level));
    this.crowdGain.gain.setTargetAtTime(0.05 + clamped * 0.16, this.ctx.currentTime, 0.22);
    if (this.crowdFilter) {
      this.crowdFilter.frequency.setTargetAtTime(480 + clamped * 440, this.ctx.currentTime, 0.28);
    }
  }

  /** Periodic organic stadium ultras chants & drums reacting to match tension */
  public tickCrowdAtmosphere(dt: number, excitement: number, homeLeading: boolean): void {
    if (!this.crowdChantsEnabled || !this.canSpawn()) return;
    this.chantCooldown = Math.max(0, this.chantCooldown - dt);
    this.drumCooldown = Math.max(0, this.drumCooldown - dt);

    if (excitement > 0.72 && this.drumCooldown <= 0) {
      this.playUltrasDrumPulse(excitement > 0.88 ? 4 : 2);
      this.drumCooldown = excitement > 0.88 ? 4.2 : 6.4;
    }
    if (this.chantCooldown <= 0) {
      if (excitement > 0.82) {
        this.playCrowdChant('ATTACK_WAVE');
        this.chantCooldown = 11.5;
      } else if (homeLeading && Math.random() < 0.55) {
        this.playCrowdChant('OLE');
        this.chantCooldown = 16;
      } else {
        this.playCrowdChant('DRUM_RALLY');
        this.chantCooldown = 19;
      }
    }
  }

  private canSpawn(): boolean {
    return Boolean(
      this.enabled &&
        this.ctx &&
        this.masterGain &&
        this.ctx.state === 'running' &&
        this.activeSfx < this.maxConcurrent,
    );
  }

  private playDrumHit(start: number, volume = 0.22, pitch = 92): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(pitch, start);
    osc.frequency.exponentialRampToValueAtTime(34, start + 0.14);
    g.gain.setValueAtTime(0.001, start);
    g.gain.linearRampToValueAtTime(volume, start + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, start + 0.19);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(start);
    osc.stop(start + 0.21);
  }

  private playClapBurst(start: number, volume = 0.09): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1400 + Math.random() * 250;
    bp.Q.value = 1.4;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, start);
    g.gain.linearRampToValueAtTime(volume, start + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, start + 0.095);
    n.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    n.start(start);
    n.stop(start + 0.11);
  }

  private playChoirNote(start: number, freq: number, dur: number, volume = 0.075): void {
    if (!this.ctx || !this.masterGain) return;
    // Layered detuned saw/triangle through vocal formant bandpass mimics stadium choir
    [-0.01, 0, 0.012].forEach((detuneRatio) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = detuneRatio === 0 ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(freq * (1 + detuneRatio), start);

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(Math.min(1150, freq * 2.1), start);
      bp.Q.value = 2.0;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(volume * 0.42, start + 0.06);
      g.gain.setValueAtTime(volume * 0.36, start + Math.max(0.08, dur - 0.1));
      g.gain.exponentialRampToValueAtTime(0.001, start + dur);

      osc.connect(bp);
      bp.connect(g);
      g.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + dur + 0.03);
    });
  }

  public playUltrasDrumPulse(beats = 4): void {
    if (!this.crowdChantsEnabled || !this.canSpawn() || !this.ctx) return;
    const now = this.ctx.currentTime;
    const step = 0.36;
    for (let i = 0; i < beats; i++) {
      const t = now + i * step;
      this.playDrumHit(t, i % 2 === 0 ? 0.17 : 0.12, i % 2 === 0 ? 96 : 84);
      this.playClapBurst(t + 0.18, 0.075);
    }
  }

  /** Multi-layer procedural stadium crowd chant (Olé, Goal Celebration, Ultras Drum Rally, Wave, Jeer) */
  public playCrowdChant(style: CrowdChantStyle): void {
    if (!this.crowdChantsEnabled || !this.canSpawn() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    if (style === 'GOAL_CHANT') {
      // Celebratory stadium chant: BOOM-BOOM CLAP + rising anthem chord
      const melody = [
        { f: 261.63, t: 0.0, d: 0.48 }, // C4
        { f: 329.63, t: 0.52, d: 0.48 }, // E4
        { f: 392.0, t: 1.04, d: 0.85 }, // G4
        { f: 329.63, t: 1.94, d: 0.36 },
        { f: 392.0, t: 2.34, d: 0.9 },
      ];
      for (const n of melody) {
        this.playChoirNote(now + n.t, n.f, n.d, 0.13);
      }
      for (let i = 0; i < 6; i++) {
        this.playDrumHit(now + i * 0.48, 0.22, 102);
        this.playClapBurst(now + i * 0.48 + 0.24, 0.11);
      }
      return;
    }

    if (style === 'OLE') {
      // Classic "Olé! Olé! Olé!" rhythmic crowd swell
      this.playChoirNote(now + 0.0, 293.66, 0.32, 0.085); // D4
      this.playChoirNote(now + 0.36, 392.0, 0.56, 0.095); // G4
      this.playChoirNote(now + 1.05, 293.66, 0.32, 0.085);
      this.playChoirNote(now + 1.41, 440.0, 0.62, 0.1); // A4
      this.playDrumHit(now + 0.0, 0.14, 92);
      this.playDrumHit(now + 0.36, 0.16, 104);
      this.playDrumHit(now + 1.05, 0.14, 92);
      this.playDrumHit(now + 1.41, 0.16, 104);
      return;
    }

    if (style === 'ATTACK_WAVE') {
      // Rising tension roar as attacker enters penalty box
      if (this.noiseBuffer) {
        const n = this.ctx.createBufferSource();
        n.buffer = this.noiseBuffer;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(520, now);
        bp.frequency.exponentialRampToValueAtTime(1280, now + 0.95);
        bp.Q.value = 0.85;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.01, now);
        g.gain.linearRampToValueAtTime(0.18, now + 0.65);
        g.gain.exponentialRampToValueAtTime(0.001, now + 1.35);
        n.connect(bp);
        bp.connect(g);
        g.connect(this.masterGain);
        n.start(now);
        n.stop(now + 1.4);
      }
      this.playChoirNote(now + 0.1, 220, 0.95, 0.065);
      return;
    }

    if (style === 'JEER') {
      // Brief stadium whistle/boo for harsh foul or card
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(215, now);
      osc.frequency.linearRampToValueAtTime(165, now + 0.65);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 540;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.065, now + 0.12);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.76);
      return;
    }

    // DRUM_RALLY
    this.playDrumHit(now + 0.0, 0.16, 94);
    this.playDrumHit(now + 0.24, 0.12, 86);
    this.playDrumHit(now + 0.48, 0.18, 98);
    this.playClapBurst(now + 0.74, 0.09);
    this.playClapBurst(now + 0.96, 0.09);
  }

  /** Stadium brass goal horn fanfare */
  public playGoalHorn(): void {
    if (!this.canSpawn() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const freqs = [196.0, 246.94, 293.66]; // G major horn blast
    freqs.forEach((f) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(980, now);
      lp.frequency.linearRampToValueAtTime(620, now + 1.15);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.075, now + 0.05);
      g.gain.setValueAtTime(0.07, now + 0.85);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.35);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 1.4);
    });
  }

  public playCrowdCheerBurst(): void {
    if (!this.crowdChantsEnabled || !this.canSpawn() || !this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(680, now);
    bp.frequency.linearRampToValueAtTime(1120, now + 0.35);
    bp.frequency.linearRampToValueAtTime(600, now + 1.2);
    bp.Q.value = 0.6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.01, now);
    g.gain.linearRampToValueAtTime(0.28, now + 0.14);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.3);
    n.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    n.start(now);
    n.stop(now + 1.35);
    this.playClapBurst(now + 0.18, 0.1);
    this.playClapBurst(now + 0.48, 0.085);
  }

  public playKick(power = 0.5): void {
    if (!this.canSpawn() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const p = Math.max(0.15, Math.min(1, power));
    this.activeSfx++;

    // Low leather thump
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115 + p * 75, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.11 + p * 0.05);

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.28 + p * 0.34, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.15 + p * 0.06);

    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.24);
    osc.onended = () => {
      this.activeSfx = Math.max(0, this.activeSfx - 1);
    };

    // Crisp boot snap noise burst
    if (this.noiseBuffer) {
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 900 + p * 1200;
      bp.Q.value = 1.6;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.12 + p * 0.2, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      n.connect(bp);
      bp.connect(ng);
      ng.connect(this.masterGain);
      n.start(now);
      n.stop(now + 0.075);
    }
  }

  public playBounce(intensity = 0.4): void {
    if (!this.canSpawn() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const p = Math.max(0.1, Math.min(1, intensity));
    this.activeSfx++;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(95 + p * 35, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.075);
    g.gain.setValueAtTime(0.08 + p * 0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.1);
    osc.onended = () => {
      this.activeSfx = Math.max(0, this.activeSfx - 1);
    };
  }

  public playPostClang(): void {
    if (!this.canSpawn() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.activeSfx++;
    const freqs = [340, 512, 845];
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx === 0 ? 'square' : 'sine';
      osc.frequency.setValueAtTime(f, now);
      g.gain.setValueAtTime(0.14 / (idx + 1), now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.55 - idx * 0.1);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.6);
      if (idx === 0) {
        osc.onended = () => {
          this.activeSfx = Math.max(0, this.activeSfx - 1);
        };
      }
    });
  }

  public playNetSwish(): void {
    if (!this.canSpawn() || !this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    this.activeSfx++;
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(1700, now);
    hp.frequency.exponentialRampToValueAtTime(900, now + 0.25);
    hp.Q.value = 1.2;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    n.connect(hp);
    hp.connect(g);
    g.connect(this.masterGain);
    n.start(now);
    n.stop(now + 0.32);
    n.onended = () => {
      this.activeSfx = Math.max(0, this.activeSfx - 1);
    };
  }

  public playWhistle(kind: 'short' | 'double' | 'long' = 'short'): void {
    if (!this.canSpawn() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const triggerBlast = (start: number, dur: number) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      const g = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(2720, start);
      lfo.type = 'sine';
      lfo.frequency.value = 34;
      lfoGain.gain.value = 85;
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.16, start + 0.02);
      g.gain.setValueAtTime(0.14, start + dur - 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, start + dur);

      osc.connect(g);
      g.connect(this.masterGain);
      lfo.start(start);
      osc.start(start);
      lfo.stop(start + dur + 0.02);
      osc.stop(start + dur + 0.02);
    };

    if (kind === 'short') {
      triggerBlast(now, 0.22);
    } else if (kind === 'double') {
      triggerBlast(now, 0.16);
      triggerBlast(now + 0.22, 0.28);
    } else {
      triggerBlast(now, 0.55);
    }
  }

  public playGoalRoar(): void {
    if (!this.canSpawn() || !this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    this.activeSfx++;
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(620, now);
    filter.frequency.linearRampToValueAtTime(1080, now + 0.45);
    filter.frequency.linearRampToValueAtTime(520, now + 2.8);
    filter.Q.value = 0.55;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.01, now);
    g.gain.linearRampToValueAtTime(0.46, now + 0.22);
    g.gain.setValueAtTime(0.38, now + 1.6);
    g.gain.exponentialRampToValueAtTime(0.001, now + 3.0);

    n.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    n.start(now);
    n.stop(now + 3.1);
    n.onended = () => {
      this.activeSfx = Math.max(0, this.activeSfx - 1);
    };

    // Layer stadium brass horn + celebratory ultras chant automatically on every goal!
    this.playGoalHorn();
    if (this.crowdChantsEnabled) {
      this.playCrowdChant('GOAL_CHANT');
    }
  }

  /** Multi-stage aerial pyrotechnics boom & sparkle crackle for goal celebrations */
  public playFireworksBurst(shells = 3): void {
    if (!this.canSpawn() || !this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < shells; i++) {
      const t = now + i * 0.42 + Math.random() * 0.08;
      // Low mortar launch thump
      const sub = this.ctx.createOscillator();
      const sg = this.ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(145 - i * 12, t);
      sub.frequency.exponentialRampToValueAtTime(32, t + 0.28);
      sg.gain.setValueAtTime(0.001, t);
      sg.gain.linearRampToValueAtTime(0.28, t + 0.014);
      sg.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      sub.connect(sg);
      sg.connect(this.masterGain);
      sub.start(t);
      sub.stop(t + 0.36);

      // High shimmering crackle spray
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(1600 + i * 320, t + 0.08);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.001, t + 0.08);
      ng.gain.linearRampToValueAtTime(0.14, t + 0.11);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.62);
      n.connect(hp);
      hp.connect(ng);
      ng.connect(this.masterGain);
      n.start(t + 0.08);
      n.stop(t + 0.65);
    }
  }

  /** Full celebratory goal audio extravaganza synced with 3D fireworks, lights, and tifo */
  public playGoalCelebrationExtravaganza(isHome: boolean): void {
    this.playGoalRoar();
    if (!isHome) return;
    this.playFireworksBurst(4);
    if (!this.canSpawn() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime + 0.12;
    // Triumphant brass fanfare triad (C5 - E5 - G5 - C6)
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      const t = now + idx * 0.12;
      osc.frequency.setValueAtTime(f, t);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2100, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.09, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.85);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.88);
    });
  }

  public playTackle(): void {
    if (!this.canSpawn() || !this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    this.activeSfx++;
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'lowpass';
    bp.frequency.setValueAtTime(1200, now);
    bp.frequency.exponentialRampToValueAtTime(280, now + 0.22);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    n.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    n.start(now);
    n.stop(now + 0.27);
    n.onended = () => {
      this.activeSfx = Math.max(0, this.activeSfx - 1);
    };
  }

  public playGreenTimedChime(): void {
    if (!this.canSpawn() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    [880, 1318.5].forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.045;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  public playCrowdGasp(): void {
    if (!this.canSpawn() || !this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(760, now);
    bp.frequency.exponentialRampToValueAtTime(1180, now + 0.28);
    bp.Q.value = 0.9;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.01, now);
    g.gain.linearRampToValueAtTime(0.28, now + 0.12);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.78);
    n.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    n.start(now);
    n.stop(now + 0.82);
  }

  public playTeamFirePulse(): void {
    if (!this.canSpawn() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(160, now);
    lp.frequency.exponentialRampToValueAtTime(980, now + 0.32);
    osc.frequency.setValueAtTime(82, now);
    osc.frequency.exponentialRampToValueAtTime(164, now + 0.35);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.18, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.62);
    this.playCrowdCheerBurst();
  }

  public playComboPing(chain: number): void {
    if (!this.canSpawn() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    const freq = Math.min(1120, 420 + chain * 55);
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.055, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.15);
    if (chain === 4 && this.crowdChantsEnabled) {
      this.playCrowdChant('OLE');
    }
  }

  public playAnkleBreakerWhoosh(): void {
    if (!this.canSpawn() || !this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2200, now);
    bp.frequency.exponentialRampToValueAtTime(480, now + 0.18);
    bp.Q.value = 2.0;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    n.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    n.start(now);
    n.stop(now + 0.22);
    this.playCrowdCheerBurst();
  }

  public playSkillWhoosh(): void {
    if (!this.canSpawn() || !this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1400, now);
    bp.frequency.exponentialRampToValueAtTime(520, now + 0.14);
    bp.Q.value = 1.6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    n.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    n.start(now);
    n.stop(now + 0.18);
  }

  public playBicycleBoom(): void {
    if (!this.canSpawn() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(160, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.34);
    sg.gain.setValueAtTime(0.001, now);
    sg.gain.linearRampToValueAtTime(0.44, now + 0.012);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    sub.connect(sg);
    sg.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 0.42);

    if (this.noiseBuffer) {
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(420, now);
      bp.frequency.exponentialRampToValueAtTime(2400, now + 0.16);
      bp.Q.value = 1.6;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.24, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      n.connect(bp);
      bp.connect(ng);
      ng.connect(this.masterGain);
      n.start(now);
      n.stop(now + 0.28);
    }
    this.playCrowdCheerBurst();
  }

  public playFakeShotFeint(): void {
    if (!this.canSpawn() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(360, now);
    osc.frequency.exponentialRampToValueAtTime(150, now + 0.1);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playOffsideTrapCue(): void {
    if (!this.canSpawn() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    [520, 780].forEach((f, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.06;
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.09, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.14);
    });
  }

  public playUiClick(): void {
    if (!this.canSpawn() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.05);
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public dispose(): void {
    try {
      this.crowdSource?.stop();
      void this.ctx?.close();
    } catch {
      // ignore
    }
    this.ctx = null;
    this.masterGain = null;
    this.crowdGain = null;
    this.crowdFilter = null;
    this.crowdSource = null;
  }
}
