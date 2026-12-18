// Square/triangle-wave beeps in the spirit of the NES sound chip.

interface ToneOptions {
  type?: OscillatorType;
  vol?: number;
  slide?: number;
  delay?: number;
}

class Audio {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  muted = false;
  /** Silences sounds without touching the user's mute choice (attract mode). */
  suppressed = false;

  /** Browsers only allow audio after a user gesture. */
  unlock() {
    if (!this.ctx) {
      try {
        this.ctx = new AudioContext();
      } catch {
        return;
      }
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  private get live() {
    return this.ctx && !this.muted && !this.suppressed ? this.ctx : null;
  }

  tone(freq: number, dur: number, { type = 'square', vol = 0.1, slide, delay = 0 }: ToneOptions = {}) {
    const ctx = this.live;
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(slide, t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  noise(dur: number, vol = 0.12) {
    const ctx = this.live;
    if (!ctx) return;
    if (!this.noiseBuffer) {
      const len = ctx.sampleRate;
      this.noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource();
    const gain = ctx.createGain();
    src.buffer = this.noiseBuffer;
    gain.gain.setValueAtTime(vol, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    src.connect(gain).connect(ctx.destination);
    src.start();
    src.stop(ctx.currentTime + dur);
  }

  arpeggio(notes: number[], step: number, vol = 0.08) {
    notes.forEach((f, i) => this.tone(f, step * 1.2, { vol, delay: i * step }));
  }
}

export const audio = new Audio();

export const sfx = {
  hit: () => audio.tone(620, 0.07, { vol: 0.12, slide: 1000 }),
  serve: () => audio.tone(500, 0.1, { vol: 0.12, slide: 1300 }),
  toss: () => audio.tone(380, 0.08, { type: 'triangle', vol: 0.2, slide: 620 }),
  bounce: () => audio.tone(150, 0.05, { type: 'triangle', vol: 0.3 }),
  net: () => audio.noise(0.15),
  fault: () => {
    audio.tone(220, 0.12);
    audio.tone(150, 0.22, { delay: 0.13 });
  },
  pointWon: () => audio.arpeggio([523, 659, 784], 0.08),
  pointLost: () => audio.arpeggio([392, 330, 262], 0.1),
  select: () => audio.tone(880, 0.04, { vol: 0.08 }),
  matchWon: () => audio.arpeggio([523, 659, 784, 1046, 784, 1046], 0.11),
  /** A whoosh and a low roar for the flaming serve. */
  fireServe: () => {
    audio.noise(0.35, 0.2);
    audio.tone(300, 0.3, { vol: 0.14, slide: 70 });
    audio.tone(900, 0.12, { vol: 0.08, slide: 1800 });
  },
  smash: () => {
    audio.tone(700, 0.08, { vol: 0.14, slide: 1500 });
    audio.noise(0.06, 0.1);
  },
  type: () => audio.tone(1200, 0.02, { vol: 0.05 }),
  wrong: () => {
    audio.tone(160, 0.15, { vol: 0.12 });
    audio.tone(110, 0.25, { vol: 0.12, delay: 0.16 });
  },
  cheatOn: () => audio.arpeggio([392, 523, 659, 784, 1046, 1318, 1568], 0.06, 0.1),
};
