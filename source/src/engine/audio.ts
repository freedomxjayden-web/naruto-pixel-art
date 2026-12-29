// 16-bit Retro Ninja Synth Audio Engine (Web Audio API — zero external dependencies)

class RetroAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private muted = false;
  private bgmPlaying = false;
  private bgmTimer: number | null = null;
  private bgmStep = 0;

  // Intense Japanese Hirajoshi pentatonic battle riff (D minor / ninja vibe)
  private readonly leadNotes = [
    293.66, 329.63, 349.23, 440.0, 466.16, 440.0, 349.23, 329.63,
    293.66, 0, 440.0, 587.33, 523.25, 466.16, 440.0, 349.23,
    329.63, 349.23, 440.0, 466.16, 587.33, 659.25, 587.33, 466.16,
    440.0, 349.23, 329.63, 293.66, 261.63, 293.66, 349.23, 0,
  ];
  private readonly bassNotes = [
    146.83, 146.83, 146.83, 146.83, 116.54, 116.54, 130.81, 130.81,
    146.83, 146.83, 146.83, 146.83, 174.61, 174.61, 164.81, 164.81,
  ];

  public unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.45;
      this.masterGain.connect(this.ctx.destination);

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = 0.24;
      this.bgmGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.72;
      this.sfxGain.connect(this.masterGain);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(this.muted ? 0 : 0.45, this.ctx.currentTime);
    }
    return this.muted;
  }

  public startBgm() {
    this.unlock();
    if (this.bgmPlaying) return;
    this.bgmPlaying = true;
    this.bgmStep = 0;

    const tick = () => {
      if (!this.bgmPlaying || !this.ctx || !this.bgmGain) return;
      if (this.ctx.state === 'running' && !this.muted) {
        const now = this.ctx.currentTime;
        const lead = this.leadNotes[this.bgmStep % this.leadNotes.length];
        const bass = this.bassNotes[Math.floor(this.bgmStep / 2) % this.bassNotes.length];

        if (lead > 0) {
          this.playTone(lead, 'square', 0.11, 0.16, this.bgmGain, now);
        }
        if (this.bgmStep % 2 === 0) {
          this.playTone(bass, 'triangle', 0.18, 0.28, this.bgmGain, now);
        }
        // Taiko / chiptune percussion pulse
        if (this.bgmStep % 4 === 0) {
          this.playKick(now, this.bgmGain, 0.22);
        } else if (this.bgmStep % 4 === 2) {
          this.playNoise(0.05, 0.11, 1800, this.bgmGain, now);
        }
      }
      this.bgmStep++;
      this.bgmTimer = window.setTimeout(tick, 138); // ~108 BPM 16th groove
    };
    tick();
  }

  public stopBgm() {
    this.bgmPlaying = false;
    if (this.bgmTimer !== null) {
      clearTimeout(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  private playTone(
    freq: number,
    type: OscillatorType,
    duration: number,
    vol: number,
    dest: AudioNode,
    startTime: number,
    endFreq?: number
  ) {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);
    }
    gain.gain.setValueAtTime(vol, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.01);
  }

  private playKick(startTime: number, dest: AudioNode, vol = 0.4) {
    this.playTone(150, 'sine', 0.12, vol, dest, startTime, 38);
  }

  private playNoise(
    duration: number,
    vol: number,
    filterFreq: number,
    dest: AudioNode,
    startTime: number
  ) {
    if (!this.ctx) return;
    const sampleCount = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, startTime);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    src.start(startTime);
    src.stop(startTime + duration + 0.01);
  }

  public playSfx(name: string) {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const t = this.ctx.currentTime;
    const out = this.sfxGain;

    switch (name) {
      case 'lightHit':
        this.playKick(t, out, 0.35);
        this.playNoise(0.06, 0.25, 1600, out, t);
        break;
      case 'heavyHit':
        this.playKick(t, out, 0.55);
        this.playTone(190, 'sawtooth', 0.14, 0.28, out, t, 45);
        this.playNoise(0.12, 0.35, 900, out, t);
        break;
      case 'slash':
        this.playNoise(0.08, 0.22, 3400, out, t);
        this.playTone(720, 'triangle', 0.08, 0.15, out, t, 220);
        break;
      case 'rasengan':
        this.playTone(240, 'sawtooth', 0.32, 0.22, out, t, 680);
        this.playNoise(0.28, 0.25, 2200, out, t);
        break;
      case 'chidori':
        for (let i = 0; i < 4; i++) {
          this.playTone(950 + i * 240, 'square', 0.05, 0.14, out, t + i * 0.035, 1800);
        }
        this.playNoise(0.18, 0.22, 4200, out, t);
        break;
      case 'swap': // Amenotejikara!
        this.playTone(1200, 'sine', 0.08, 0.3, out, t, 260);
        this.playTone(320, 'square', 0.12, 0.2, out, t + 0.04, 1500);
        break;
      case 'susanoo':
        this.playTone(110, 'sawtooth', 0.35, 0.32, out, t, 65);
        this.playTone(220, 'square', 0.28, 0.18, out, t + 0.04, 140);
        break;
      case 'substitution': // Wood log clack + smoke poof
        this.playTone(420, 'triangle', 0.06, 0.35, out, t, 210);
        this.playNoise(0.16, 0.32, 1100, out, t + 0.03);
        break;
      case 'scroll':
        this.playTone(523, 'square', 0.1, 0.22, out, t, 784);
        this.playTone(784, 'triangle', 0.18, 0.22, out, t + 0.08, 1046);
        break;
      case 'summon':
        this.playKick(t, out, 0.65);
        this.playNoise(0.32, 0.4, 700, out, t + 0.04);
        this.playTone(180, 'sawtooth', 0.3, 0.25, out, t, 90);
        break;
      case 'ultimate':
        this.playTone(220, 'sawtooth', 0.5, 0.32, out, t, 880);
        this.playTone(440, 'square', 0.45, 0.25, out, t + 0.1, 1320);
        this.playKick(t, out, 0.6);
        this.playNoise(0.45, 0.35, 1400, out, t + 0.1);
        break;
      case 'orbGain':
        this.playTone(660, 'sine', 0.09, 0.18, out, t, 990);
        break;
      case 'ko':
        this.playKick(t, out, 0.7);
        this.playTone(300, 'sawtooth', 0.55, 0.3, out, t, 60);
        this.playNoise(0.4, 0.35, 600, out, t);
        break;
      case 'uiClick':
        this.playTone(580, 'square', 0.05, 0.16, out, t, 820);
        break;
      default:
        this.playKick(t, out, 0.25);
        break;
    }
  }
}

export const audio = new RetroAudioEngine();
