/**
 * Web Audio API 기반 1998년 GM/FM 신스 4성부 군악 오케스트레이션 & 효과음 엔진
 * - 멜로디(브라스/현악) + 화음 패드 + 베이스 + 스네어/팀파니 군악 행진 리듬
 * - iOS Safari 오디오 잠금 해제 자동 처리
 */

export type BgmTrack = 'none' | 'title' | 'briefing' | 'quauda' | 'enemy' | 'boss' | 'victory';
export type SfxType =
  | 'click'
  | 'move'
  | 'formation'
  | 'fire'
  | 'volley'
  | 'melee'
  | 'grenade'
  | 'magic'
  | 'charge'
  | 'depot_boom'
  | 'phase';

const NOTE_FREQ: Record<string, number> = {
  G2: 98.0,
  A2: 110.0,
  Bb2: 116.54,
  C3: 130.81,
  D3: 146.83,
  Eb3: 155.56,
  E3: 164.81,
  F3: 174.61,
  G3: 196.0,
  Ab3: 207.65,
  A3: 220.0,
  Bb3: 233.08,
  B3: 246.94,
  C4: 261.63,
  D4: 293.66,
  Eb4: 311.13,
  E4: 329.63,
  F4: 349.23,
  G4: 392.0,
  Ab4: 415.3,
  A4: 440.0,
  Bb4: 466.16,
  C5: 523.25,
  D5: 587.33,
  Eb5: 622.25,
  F5: 698.46,
  G5: 783.99,
};

interface TrackPattern {
  tempoMs: number;
  wave: OscillatorType;
  melody: Array<string | null>;
  harmony: Array<string | null>;
  bass: Array<string | null>;
  /** 0: 없음, 1: 팀파니, 2: 스네어, 3: 팀파니+스네어 */
  perc: number[];
}

const BGM_PATTERNS: Record<Exclude<BgmTrack, 'none'>, TrackPattern> = {
  title: {
    tempoMs: 340,
    wave: 'triangle',
    melody: [
      'D4', null, 'A4', 'G4', 'F4', 'E4', 'D4', null,
      'F4', null, 'C5', 'Bb4', 'A4', null, 'G4', null,
      'A4', 'Bb4', 'C5', 'D5', 'C5', 'A4', 'G4', 'F4',
      'E4', 'F4', 'G4', 'E4', 'D4', null, null, null,
    ],
    harmony: [
      'F3', null, 'C4', null, 'D4', null, 'A3', null,
      'A3', null, 'F4', null, 'C4', null, 'Bb3', null,
      'F4', null, 'G4', null, 'E4', null, 'D4', null,
      'C4', null, 'E4', null, 'A3', null, null, null,
    ],
    bass: [
      'D3', null, 'A2', null, 'D3', null, 'A2', null,
      'F3', null, 'C3', null, 'G3', null, 'D3', null,
      'Bb2', null, 'F3', null, 'C3', null, 'A2', null,
      'A2', null, 'E3', null, 'D3', null, 'A2', null,
    ],
    perc: [
      1, 0, 0, 2, 1, 0, 2, 0, 1, 0, 0, 2, 1, 0, 2, 2,
      1, 0, 2, 0, 1, 0, 2, 0, 1, 2, 1, 2, 3, 0, 0, 0,
    ],
  },
  briefing: {
    tempoMs: 310,
    wave: 'triangle',
    melody: [
      'A4', null, 'E4', 'F4', 'G4', null, 'E4', null,
      'F4', 'G4', 'A4', 'C5', 'B4', null, 'A4', null,
      'D5', null, 'C5', 'B4', 'A4', 'G4', 'F4', 'E4',
      'F4', null, 'E4', 'D4', 'E4', null, null, null,
    ],
    harmony: [
      'C4', null, 'C4', null, 'B3', null, 'C4', null,
      'D4', null, 'F4', null, 'E4', null, 'C4', null,
      'F4', null, 'E4', null, 'D4', null, 'C4', null,
      'D4', null, 'B3', null, 'B3', null, null, null,
    ],
    bass: [
      'A2', null, 'E3', null, 'G2', null, 'C3', null,
      'D3', null, 'F3', null, 'E3', null, 'A2', null,
      'D3', null, 'A2', null, 'F3', null, 'C3', null,
      'D3', null, 'E3', null, 'A2', null, null, null,
    ],
    perc: [
      1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 2,
      1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 0, 0,
    ],
  },
  quauda: {
    tempoMs: 235,
    wave: 'sawtooth',
    melody: [
      'D4', 'D4', 'F4', 'A4', 'G4', 'F4', 'E4', 'A4',
      'D5', null, 'C5', 'Bb4', 'A4', null, 'G4', null,
      'F4', 'G4', 'A4', 'D5', 'C5', 'Bb4', 'A4', 'G4',
      'A4', 'F4', 'E4', 'D4', 'D4', null, 'A4', null,
    ],
    harmony: [
      'A3', null, 'D4', null, 'Bb3', null, 'C4', null,
      'F4', null, 'E4', null, 'F4', null, 'E4', null,
      'D4', null, 'F4', null, 'E4', null, 'F4', null,
      'F4', null, 'C4', null, 'A3', null, 'E4', null,
    ],
    bass: [
      'D3', 'D3', 'A2', 'D3', 'G2', 'G2', 'A2', 'A2',
      'Bb2', 'Bb2', 'F3', 'F3', 'C3', 'A2', 'G2', 'A2',
      'D3', 'F3', 'A2', 'D3', 'Bb2', 'G2', 'A2', 'A2',
      'D3', 'A2', 'E3', 'A2', 'D3', 'D3', 'A2', null,
    ],
    perc: [
      1, 2, 2, 1, 2, 0, 1, 2, 3, 0, 2, 2, 1, 0, 2, 2,
      1, 2, 2, 1, 2, 0, 1, 2, 1, 2, 1, 2, 3, 2, 1, 0,
    ],
  },
  enemy: {
    tempoMs: 255,
    wave: 'square',
    melody: [
      'C4', null, 'Eb4', 'D4', 'C4', 'B3', 'C4', null,
      'G4', null, 'Ab4', 'G4', 'F4', 'Eb4', 'D4', null,
      'Eb4', 'D4', 'C4', 'G3', 'Ab3', 'Bb3', 'C4', 'D4',
      'Eb4', 'C4', 'B3', 'G3', 'C4', null, null, null,
    ],
    harmony: [
      'G3', null, 'C4', null, 'Ab3', null, 'G3', null,
      'Eb4', null, 'F4', null, 'D4', null, 'B3', null,
      'C4', null, 'G3', null, 'F3', null, 'Ab3', null,
      'C4', null, 'G3', null, 'G3', null, null, null,
    ],
    bass: [
      'C3', null, 'G2', null, 'Ab3', null, 'G2', null,
      'F3', null, 'C3', null, 'G2', null, 'G2', null,
      'Ab3', null, 'Eb3', null, 'F3', null, 'G2', null,
      'C3', null, 'G2', null, 'C3', null, 'G2', null,
    ],
    perc: [
      1, 0, 1, 2, 1, 0, 2, 0, 1, 0, 1, 2, 1, 2, 2, 0,
      1, 0, 1, 2, 1, 0, 2, 2, 1, 0, 2, 2, 3, 0, 1, 0,
    ],
  },
  boss: {
    tempoMs: 215,
    wave: 'sawtooth',
    melody: [
      'D4', 'F4', 'A4', 'D5', 'C5', 'Bb4', 'A4', 'G4',
      'F4', 'E4', 'D4', 'F4', 'A4', null, 'A4', 'Bb4',
      'C5', 'D5', 'F5', 'E5', 'D5', 'C5', 'Bb4', 'A4',
      'G4', 'A4', 'Bb4', 'A4', 'D5', null, 'A4', null,
    ],
    harmony: [
      'A3', null, 'F4', null, 'E4', null, 'D4', null,
      'D4', null, 'A3', null, 'F4', null, 'F4', null,
      'G4', null, 'A4', null, 'F4', null, 'D4', null,
      'E4', null, 'G4', null, 'F4', null, 'E4', null,
    ],
    bass: [
      'D3', 'D3', 'A2', 'D3', 'C3', 'C3', 'G2', 'A2',
      'Bb2', 'Bb2', 'A2', 'A2', 'D3', 'D3', 'A2', 'D3',
      'F3', 'F3', 'C3', 'C3', 'Bb2', 'Bb2', 'F3', 'F3',
      'G2', 'A2', 'Bb2', 'A2', 'D3', 'D3', 'A2', 'A2',
    ],
    perc: [
      3, 2, 1, 2, 3, 2, 1, 2, 3, 2, 2, 1, 3, 2, 1, 2,
      3, 2, 1, 2, 3, 2, 1, 2, 3, 2, 3, 2, 3, 2, 1, 2,
    ],
  },
  victory: {
    tempoMs: 265,
    wave: 'triangle',
    melody: [
      'F4', 'A4', 'C5', null, 'D5', 'C5', 'A4', 'G4',
      'F4', 'G4', 'A4', 'C5', 'D5', null, 'F5', null,
      'G5', 'F5', 'D5', 'C5', 'D5', 'C5', 'A4', 'G4',
      'F4', 'A4', 'C5', 'F5', 'F5', null, null, null,
    ],
    harmony: [
      'C4', null, 'F4', null, 'F4', null, 'E4', null,
      'C4', null, 'F4', null, 'Bb4', null, 'C5', null,
      'C5', null, 'Bb4', null, 'A4', null, 'E4', null,
      'C4', null, 'A4', null, 'A4', null, null, null,
    ],
    bass: [
      'F3', null, 'C3', null, 'Bb2', null, 'F3', null,
      'D3', null, 'A2', null, 'Bb2', null, 'C3', null,
      'C3', null, 'G2', null, 'Bb2', null, 'C3', null,
      'F3', null, 'C3', null, 'F3', null, null, null,
    ],
    perc: [
      1, 0, 2, 0, 1, 0, 2, 2, 1, 0, 2, 0, 3, 0, 2, 0,
      1, 0, 2, 0, 1, 0, 2, 2, 1, 2, 1, 2, 3, 0, 0, 0,
    ],
  },
};

class SoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private volume = 0.42;
  private currentTrack: BgmTrack = 'none';
  private stepIndex = 0;
  private timerId: number | null = null;

  public unlock(): void {
    if (typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.stopBgmTimer();
    } else if (this.currentTrack !== 'none') {
      this.startBgmLoop();
    }
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
  }

  public playBgm(track: BgmTrack): void {
    if (this.currentTrack === track && this.timerId !== null) return;
    this.currentTrack = track;
    this.stepIndex = 0;
    this.stopBgmTimer();
    if (track !== 'none' && this.enabled) {
      this.startBgmLoop();
    }
  }

  private stopBgmTimer(): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  private startBgmLoop(): void {
    if (typeof window === 'undefined' || this.currentTrack === 'none') return;
    const pattern = BGM_PATTERNS[this.currentTrack];
    this.timerId = window.setInterval(() => {
      if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
      const idx = this.stepIndex % pattern.melody.length;
      const melNote = pattern.melody[idx];
      const harmNote = pattern.harmony[idx];
      const bassNote = pattern.bass[idx];
      const percHit = pattern.perc[idx] ?? 0;
      const dur = (pattern.tempoMs / 1000) * 0.88;

      if (melNote && NOTE_FREQ[melNote]) {
        this.playTone(NOTE_FREQ[melNote], dur, pattern.wave, 0.068 * this.volume);
      }
      if (harmNote && NOTE_FREQ[harmNote]) {
        this.playTone(NOTE_FREQ[harmNote], dur * 1.1, 'triangle', 0.042 * this.volume);
      }
      if (bassNote && NOTE_FREQ[bassNote]) {
        this.playTone(NOTE_FREQ[bassNote], dur, 'triangle', 0.088 * this.volume);
      }
      if (percHit === 1 || percHit === 3) {
        // 팀파니
        this.playTone(92, 0.14, 'sine', 0.11 * this.volume, 52);
      }
      if (percHit === 2 || percHit === 3) {
        // 군악 스네어
        this.playNoiseBurst(0.065, 0.055 * this.volume, 2800);
      }
      this.stepIndex++;
    }, pattern.tempoMs);
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType,
    gainLevel: number,
    endFreq?: number
  ): void {
    if (!this.ctx || !this.enabled || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1950, now);

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainLevel, now + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoiseBurst(duration: number, gainLevel: number, cutoff = 1200): void {
    if (!this.ctx || !this.enabled || this.ctx.state !== 'running') return;
    const bufferSize = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(gainLevel, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start();
  }

  public playSfx(sfx: SfxType): void {
    this.unlock();
    if (!this.enabled || !this.ctx) return;
    const v = Math.max(0.15, this.volume);

    switch (sfx) {
      case 'click':
        this.playTone(680, 0.06, 'triangle', 0.14 * v, 440);
        break;
      case 'move':
        this.playTone(210, 0.09, 'triangle', 0.14 * v, 145);
        break;
      case 'formation':
        this.playTone(392, 0.1, 'triangle', 0.16 * v);
        window.setTimeout(() => this.playTone(523, 0.14, 'triangle', 0.16 * v), 85);
        break;
      case 'fire':
        this.playNoiseBurst(0.24, 0.32 * v, 1450);
        this.playTone(140, 0.12, 'sawtooth', 0.14 * v, 45);
        break;
      case 'volley':
        [0, 90, 180].forEach((delay) => {
          window.setTimeout(() => {
            this.playNoiseBurst(0.28, 0.36 * v, 1600);
            this.playTone(130, 0.14, 'sawtooth', 0.16 * v, 40);
          }, delay);
        });
        break;
      case 'melee':
        this.playNoiseBurst(0.16, 0.25 * v, 2400);
        this.playTone(540, 0.12, 'sawtooth', 0.18 * v, 190);
        window.setTimeout(() => this.playTone(460, 0.14, 'sawtooth', 0.16 * v, 140), 110);
        break;
      case 'grenade':
        this.playTone(320, 0.18, 'sine', 0.12 * v, 120);
        window.setTimeout(() => {
          this.playNoiseBurst(0.55, 0.45 * v, 650);
          this.playTone(95, 0.42, 'sawtooth', 0.28 * v, 28);
        }, 160);
        break;
      case 'magic':
        this.playTone(240, 0.28, 'sine', 0.2 * v, 880);
        window.setTimeout(() => {
          this.playNoiseBurst(0.52, 0.38 * v, 2200);
          this.playTone(620, 0.45, 'sawtooth', 0.22 * v, 90);
        }, 200);
        break;
      case 'charge':
        this.playTone(294, 0.18, 'sine', 0.16 * v, 587);
        window.setTimeout(() => this.playTone(440, 0.28, 'triangle', 0.16 * v, 880), 140);
        break;
      case 'depot_boom':
        this.playNoiseBurst(0.65, 0.48 * v, 550);
        this.playTone(110, 0.48, 'sawtooth', 0.3 * v, 30);
        break;
      case 'phase':
        this.playTone(330, 0.14, 'triangle', 0.18 * v);
        window.setTimeout(() => this.playTone(440, 0.14, 'triangle', 0.18 * v), 110);
        window.setTimeout(() => this.playTone(587, 0.28, 'triangle', 0.2 * v), 220);
        break;
    }
  }
}

export const soundEngine = new SoundEngine();
